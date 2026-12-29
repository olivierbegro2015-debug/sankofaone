import asyncio,json,re,sys
from pathlib import Path
Path('/tmp/browser/stock-sales').mkdir(parents=True,exist_ok=True)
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
  return {'currency':'XOF','today':today,'state':{'balances':{'CASH':50000,'MOBILE':0,'BANK':0},'receivables':[],'totalDue':0,'totalCredit':0,'closedThrough':None,'lastClose':None},'day':{'sold':0,'received':0,'spent':0,'credit':0,'net':0,'count':0},'ops':[],'total':1,'canWrite':True,'stock':[{'id':'33333333-3333-4333-8333-333333333333','name':'Pagne ESSAI','qty':10}],**({'cashier':True} if cashier else {})}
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
      if 'stockId' in payload:
        view['stock'][0]['qty']=max(0,10-state['quantity'])
        view['ops']=[{'id':'stock-sale','clientRef':'sale-ref','seq':1,'kind':'SALE','opDate':state['today'],'recordedAt':state['today']+'T12:00:00Z','amount':85000,'received':{'CASH':85000},'account':None,'toAccount':None,'customer':'','allocations':[],'label':'','reason':'','cancelsId':None,'expected':None,'currency':'XOF','author':'Essai','stockId':'33333333-3333-4333-8333-333333333333','stockQuantity':state['quantity'],'stockBefore':10,'stockAfter':view['stock'][0]['qty'],'stockWarning':state['quantity']>10}]
        view['total']=1; view['op']=view['ops'][0]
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
   for role in ['OWNER','CASHIER']:
    state={'today':TODAY,'cut':False,'posted':[],'errors':[],'quantity':3}
    context,page,carnet=await setup(browser,width,role,state)
    try:
     await carnet.get_by_role('button',name='Enregistrer une vente',exact=True).click()
     await expect(carnet.get_by_test_id('sale-stock')).to_be_visible()
     await carnet.get_by_role('combobox',name='Article de mon stock',exact=True).select_option('33333333-3333-4333-8333-333333333333')
     await carnet.get_by_label('Quantité vendue',exact=True).fill('3')
     await carnet.get_by_label(re.compile('Montant de la vente')).fill('85000')
     await carnet.get_by_role('button',name='Tout reçu en espèces',exact=True).click()
     await carnet.get_by_role('button',name='Enregistrer',exact=True).click()
     await expect(carnet.get_by_text('C’est enregistré. Stock mis à jour.',exact=True)).to_be_visible()
     await expect(carnet.get_by_text('Stock après cette opération : 7',exact=False)).to_be_visible()
     assert 'stockQuantity' in state['posted'][0] and 'stockId' in state['posted'][0]
     await carnet.get_by_role('button',name='Enregistrer une vente',exact=True).click()
     await carnet.get_by_role('combobox',name='Article de mon stock',exact=True).select_option('33333333-3333-4333-8333-333333333333')
     await carnet.get_by_label('Quantité vendue',exact=True).fill('20')
     await expect(carnet.get_by_text('La quantité dépasse ton stock : la vente sera notée, le stock passera à zéro. Recompte ton stock.',exact=True)).to_be_visible()
     state['quantity']=20
     await carnet.get_by_label(re.compile('Montant de la vente')).fill('85000')
     await carnet.get_by_role('button',name='Tout reçu en espèces',exact=True).click()
     await carnet.get_by_role('button',name='Enregistrer',exact=True).click()
     await expect(carnet.get_by_text('C’est enregistré. Stock à zéro : la quantité vendue dépassait le stock noté. Recompte ton stock.',exact=True)).to_be_visible()
     await carnet.screenshot(path=f'/tmp/browser/stock-sales/{role}-{width}.png')
     assert not state['errors'],state['errors']
     print(f'{role} {width}: choix article, quantité, stock après vente, alerte dépassement : OK')
    except Exception:
     print('FAILED',page.url, 'POSTED', state['posted']); print(await page.locator('body').aria_snapshot()); raise
    finally: await context.close()
  await browser.close()
asyncio.run(main())
