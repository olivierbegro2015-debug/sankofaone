import asyncio,json,re,sys
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
sys.path.insert(0,'/dev-server/scripts')
def envelope(result):
    index = 0
    def encode(value):
        nonlocal index
        if value is None: return {"t": 2, "s": 0}
        if isinstance(value, bool): return {"t": 2, "s": 2 if value else 3}
        if isinstance(value, str): return {"t": 1, "s": value}
        if isinstance(value, (int, float)): return {"t": 0, "s": value}
        current = index; index += 1
        if isinstance(value, list): return {"t": 9, "i": current, "a": [encode(v) for v in value], "o": 0}
        return {"t": 10, "i": current, "p": {"k": list(value), "v": [encode(v) for v in value.values()]}, "o": 0}
    wrapped = encode({"result": result, "error": None, "context": {}})
    wrapped["p"]["v"][1] = {"t": 2, "s": 1}
    wrapped["p"]["v"][2]["t"] = 11
    return json.dumps(wrapped)


import datetime
expect.set_options(timeout=20000)
A='a0000000-0000-4000-8000-000000000001'
TODAY=datetime.datetime.now(datetime.timezone.utc).date()
YESTERDAY=(TODAY-datetime.timedelta(days=1)).isoformat();TODAY=TODAY.isoformat()
def carnet_view(today,cashier):
  return {'currency':'XOF','today':today,'state':{'balances':{'CASH':50000,'MOBILE':0,'BANK':0},'receivables':[],'totalDue':0,'totalCredit':0,'closedThrough':None,'lastClose':None},'day':{'sold':0,'received':0,'spent':0,'credit':0,'net':0,'count':0},'ops':[],'total':1,'canWrite':True,**({'cashier':True} if cashier else {})}
async def setup(browser,width,role,state):
  context=await signed_in_context(browser,viewport={'width':width,'height':1800});page=await context.new_page()
  biz={'id':A,'name':'Entreprise A — ESSAI','country':'CI','legalForm':'SARLU','activity':'Commerce','city':'Abidjan','status':'ACTIVE','role':role,'lifeStage':'ACTIVE','initialIntent':'NEW_ACTIVITY'}
  proof={'id':'proofA','businessId':A,'kind':'formalizations','status':'OFFICIAL_PROOF_RECORDED','title':'Demande ESSAI','revision':1,'createdAt':'2026-12-18T10:00:00Z','updatedAt':'2026-12-18T10:00:00Z','data':{}}
  page.on('pageerror',lambda e: state['errors'].append(str(e)))
  async def intercept(route):
    payload=route.request.post_data or '';m=re.search(r'"(/v2/[^\"]+)"',payload)
    if not m: return await route.continue_()
    path=m.group(1)
    async def send(body): await route.fulfill(status=200,content_type='application/json',headers={'x-tss-serialized':'true'},body=envelope(body))
    async def ok(r): await send({'ok':True,'result':r})
    if path.endswith('/carnet'):
      view=carnet_view(state['today'],role=='CASHIER')
      if '"POST"' not in payload: return await ok(view)
      state['posted'].append(payload)
      if state['cut']: return await route.abort()
      if role=='CASHIER' and YESTERDAY in payload: return await send({'ok':False,'status':403,'code':'CASHIER_LIMITED','message':'Le caissier écrit seulement sur la journée en cours.'})
      return await ok(view)
    if '"POST"' in payload or '"PATCH"' in payload: return await ok({'ok':True})
    if path=='/v2/session': return await ok({'user':{'id':'essai','name':'Essai','email':'test@example.invalid'},'businesses':[biz],'mode':'development','isAdmin':False})
    if path.endswith('/workspace'): return await ok({'business':biz,'records':[proof],'documents':[],'audit':[],'connectors':[],'journal':[]})
    if path.endswith('/subscription'): return await ok({'plan':'PME','state':'ACTIVE','history':[]})
    if path.endswith('/procedures'): return await ok({'enabled':False,'events':[],'documents':[]})
    if path.endswith('/tracking'): return await ok({'events':[]})
    if path.endswith('/financial-statements'): return await ok({'open':False,'cases':[]})
    if path.endswith('/activity-book'): return await ok({'currency':'XOF','entries':[],'totals':{'resourcesCash':0,'resourcesOther':0,'uses':0,'net':0}})
    return await ok([])
  await context.route('**/*',intercept)
  await page.goto('http://localhost:8080/?espace=1#manage',wait_until='domcontentloaded')
  carnet=page.get_by_role('region',name='Mon carnet du jour',exact=True)
  await expect(carnet.get_by_role('button',name='Enregistrer une vente',exact=True)).to_be_visible()
  # La bannière des choix couvre le bas d'un petit écran : on y répond comme le ferait la personne.
  refuse=page.get_by_role('region',name='Tes choix sur ce site').get_by_role('button',name='Tout refuser',exact=True)
  if await refuse.count(): await refuse.click()
  return context,page,carnet
async def fill_sale(carnet):
  await carnet.get_by_role('button',name='Enregistrer une vente',exact=True).click()
  await carnet.get_by_label(re.compile('Montant de la vente')).fill('85000')
  await carnet.get_by_role('button',name='Tout reçu en espèces',exact=True).click()
  await carnet.get_by_role('button',name='Enregistrer',exact=True).click()
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,360]:
    # 1. Envoi coupé, coffre fermé : jamais « rien n'est enregistré », même après un nouvel essai sans réseau.
    state={'today':TODAY,'cut':True,'posted':[],'errors':[]}
    context,page,carnet=await setup(browser,width,'OWNER',state)
    await fill_sale(carnet)
    form=carnet.get_by_role('form',name='Enregistrer une vente')
    await expect(form.get_by_role('alert')).to_contain_text('peut-être déjà enregistrée')
    await expect(form.get_by_role('alert')).not_to_contain_text('rien n’est enregistré')
    await context.set_offline(True)
    await form.get_by_role('button',name='Enregistrer',exact=True).click()
    await expect(form.get_by_role('alert')).to_contain_text('peut-être déjà enregistrée')
    await context.set_offline(False)
    await form.get_by_role('button',name='Annuler',exact=True).click()
    await expect(carnet.get_by_text('Avant de la ressaisir',exact=False)).to_be_visible()
    assert not state['errors'],state['errors']
    await context.close();print('OK envoi coupé',width)
    # 2. Caissier : vente gardée la veille, refusée, redatée à sa demande puis envoyée avec la même référence.
    state={'today':YESTERDAY,'cut':False,'posted':[],'errors':[]}
    context,page,carnet=await setup(browser,width,'CASHIER',state)
    await carnet.get_by_role('button',name='Continuer mon carnet sans réseau',exact=True).click()
    await carnet.get_by_label('Phrase secrète',exact=True).fill('Phrase du carnet ESSAI 2026')
    await carnet.get_by_label('La même phrase, encore une fois',exact=True).fill('Phrase du carnet ESSAI 2026')
    await carnet.get_by_role('button',name='Activer le coffre de ce téléphone',exact=True).click()
    await expect(carnet.get_by_test_id('carnet-ready')).to_contain_text('prêt pour continuer sans réseau')
    await context.set_offline(True)
    await page.evaluate("window.dispatchEvent(new Event('offline'))")
    await fill_sale(carnet)
    pending=carnet.get_by_test_id('carnet-pending')
    await expect(pending).to_contain_text('Prête à envoyer')
    state['today']=TODAY
    await context.set_offline(False)
    await page.evaluate("window.dispatchEvent(new Event('online'))")
    redate=carnet.get_by_test_id('carnet-redate')
    await expect(redate).to_be_visible()
    await pending.get_by_role('button',name='Envoyer maintenant',exact=True).click()
    await expect(pending).to_contain_text('Refusée : à corriger')
    await redate.get_by_role('button',name=re.compile('Mettre à la date')).click()
    await expect(pending).to_contain_text('(du ')
    await expect(redate).to_have_count(0)
    await carnet.screenshot(path=f'/tmp/browser/carnet-doubt/cashier-{width}.png')
    await pending.get_by_role('button',name='Envoyer maintenant',exact=True).click()
    await expect(carnet.get_by_test_id('carnet-pending')).to_have_count(0)
    refs=[re.findall(r'[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}',x.split('clientRef',1)[1]) for x in state['posted']]
    assert len(state['posted'])==2 and TODAY in state['posted'][1],state['posted']
    assert refs[0] and refs[0][0]==refs[1][0],refs
    assert not state['errors'],state['errors']
    await context.close();print('OK caissier le lendemain',width)
  await browser.close()
asyncio.run(main())
