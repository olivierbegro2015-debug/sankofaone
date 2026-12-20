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

expect.set_options(timeout=20000)
A='a0000000-0000-4000-8000-000000000001';B='b0000000-0000-4000-8000-000000000001';R='r0000000-0000-4000-8000-000000000001'
def business(id,name): return {'id':id,'name':name,'country':'CI','legalForm':'SARLU','activity':'Commerce','city':'Abidjan','status':'ACTIVE','role':'OWNER','lifeStage':'ACTIVE','initialIntent':'NEW_ACTIVITY'}
BA=business(A,'Entreprise A — ESSAI');BB=business(B,'Entreprise B — ESSAI')
def record(id,bid,status,note=''): return {'id':id,'businessId':bid,'kind':'formalizations','status':status,'title':'Demande ESSAI','revision':1,'createdAt':'2026-12-18T10:00:00Z','updatedAt':'2026-12-18T10:00:00Z','data':{'companyName':'Entreprise A — ESSAI','activity':'Commerce','address':'Abidjan','manager':'Awa','reviewType':'HUMAN','reviewNote':note,**({'identityDocumentId':'doc-cni-1','reviewPieces':json.dumps([{'key':'identityDocumentId','reason':'Photo floue : les quatre coins ne se voient pas','documentId':'doc-cni-1'}])} if status=='DRAFT' else {})}}
DOCS=[{'id':'doc-cni-1','name':'cni-essai.jpg','category':'Identité','mimeType':'image/jpeg','size':1000,'createdAt':'2026-12-18T10:00:00Z','version':1}]
def reg(id,title,data): return {'id':id,'businessId':A,'kind':'registry','status':'OPEN','title':title,'revision':1,'createdAt':'2026-12-18T10:00:00Z','updatedAt':'2026-12-18T10:00:00Z','data':data}
REG=[reg('as1','Awa ESSAI',{'entryType':'ASSOCIATE','name':'Awa ESSAI','shares':60,'role':'Gérante'}),reg('as2','Koffi ESSAI',{'entryType':'ASSOCIATE','name':'Koffi ESSAI','shares':40,'role':'Associé'}),reg('st1','Sac de riz ESSAI',{'entryType':'STOCK','name':'Sac de riz ESSAI','stockQty':30,'unitCost':1000,'minQty':5}),reg('pr1','Mariam ESSAI',{'entryType':'PROSPECT','name':'Mariam ESSAI','crmStage':'NEW','nextAction':'2026-12-01'})]
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,360]:
   context=await signed_in_context(browser,viewport={'width':width,'height':1800});page=await context.new_page();stray=[];posted=[]
   page.on('response',lambda r: print('404',r.url) if r.status==404 else None)
   page.on('pageerror',lambda e: print('PAGEERROR',e))
   page.on('console',lambda m: print('ERROR',m.text) if m.type=='error' else None)
   async def intercept(route):
    payload=route.request.post_data or '';m=re.search(r'"(/v2/[^\"]+)"',payload)
    if not m: return await route.continue_()
    path=m.group(1)
    async def ok(r): await route.fulfill(status=200,content_type='application/json',headers={'x-tss-serialized':'true'},body=envelope({'ok':True,'result':r}))
    if path=='/v2/youth-card':
     base={'available':True,'cardLast4':None,'requestedAt':None,'verifiedAt':None,'validUntil':None,'note':None,'canAskAgain':True,'offer':{'pct':50},'discountsActive':True,'history':[]}
     if '"POST"' in payload:
      posted.append(payload)
      return await ok({**base,'status':'verified','cardLast4':'AB12','verifiedAt':'2026-12-19T12:00:00Z','validUntil':'2027-12-31','autoVerified':True,'canAskAgain':False})
     return await ok({**base,'status':'not_linked'})
    if '"POST"' in payload or '"PATCH"' in payload:
     if 'ux' not in path and 'funnel' not in path: stray.append(path)
     return await ok({'ok':True})
    if path=='/v2/session':return await ok({'user':{'id':'essai','name':'Essai','email':'test@example.invalid'},'businesses':[BA,BB],'mode':'development','isAdmin':False})
    if path.endswith('/workspace'):
     b=BA if A in path else BB
     return await ok({'business':b,'records':[record('proofA',A,'OFFICIAL_PROOF_RECORDED')]+REG if A in path else [record('proof',B,'OFFICIAL_PROOF_RECORDED')],'documents':DOCS if A in path else [],'audit':[],'connectors':[],'journal':[]})
    if path.endswith('/subscription'):return await ok({'plan':'PME','state':'ACTIVE','history':[]})
    if path.endswith('/procedures'): return await ok({'enabled':False,'events':[],'documents':[]})
    if path.endswith('/tracking'): return await ok({'events':[]})
    if path=='/v2/notifications':return await ok([{'id':'n1','title':'Déclaration de TVA','body':'À préparer','createdAt':'2026-12-18T08:00:00Z','readAt':None},{'id':'n2','title':'Déclaration de TVA','body':'À préparer','createdAt':'2026-12-20T08:00:00Z','readAt':None},{'id':'n3','title':'Facture en retard','body':'Client ESSAI','createdAt':'2026-12-19T08:00:00Z','readAt':None}])
    if path.endswith('/financial-statements'): return await ok({'open':False,'cases':[]})
    if path.endswith('/activity-book'):
     today='2026-12-19'
     entries=[{'id':'rec','operationDate':today,'recordedAt':today,'nature':'RESOURCE','counterpart':'Client','amount':20000,'currency':'XOF','payment':'CASH','label':'Vente','author':'Essai'},{'id':'dep','operationDate':today,'recordedAt':today,'nature':'USE','counterpart':'Fournisseur','amount':7000,'currency':'XOF','payment':'CASH','label':'Achat','author':'Essai'},{'id':'fix','operationDate':today,'recordedAt':today,'nature':'USE','counterpart':'Fournisseur','amount':-7000,'currency':'XOF','payment':'CASH','label':'Correction de : Achat','author':'Essai','correctsId':'dep'}]
     return await ok({'currency':'XOF','entries':entries,'totals':{'resourcesCash':20000,'resourcesOther':0,'uses':0,'net':20000}})
    if path.endswith('/carnet'):
     return await ok({'currency':'XOF','today':'2026-12-19','state':{'balances':{'CASH':0,'MOBILE':0,'BANK':0},'receivables':[],'totalDue':0,'totalCredit':0,'closedThrough':None,'lastClose':None},'day':{'sold':0,'received':0,'spent':0,'credit':0,'net':0,'count':0},'ops':[],'total':0,'canWrite':True})
    return await ok([])
   await context.route('**/*',intercept)
   try:
    await page.goto('http://localhost:8080/?espace=1#secure',wait_until='domcontentloaded')
    await page.get_by_role('button',name=re.compile('Voir mes associés et mes décisions')).first.click()
    await page.get_by_text('Que veulent dire ces mots ?',exact=True).click()
    await expect(page.get_by_text('Un morceau du capital. Plus tu as de parts, plus ta voix compte.',exact=True)).to_be_visible()
    await page.get_by_text('Dans combien de jours je serai en rupture ?',exact=True).click()
    box=page.get_by_label('Sorties par jour · Sac de riz ESSAI')
    await expect(page.get_by_text('Écris tes sorties par jour',exact=True)).to_be_visible()
    await box.fill('3')
    await expect(page.get_by_text('Environ 10 jours',exact=True)).to_be_visible()
    pl=page.get_by_role('list',name='Prochaine action par prospect')
    await expect(pl).to_contain_text('Mariam ESSAI — Relancer maintenant : la date est passée')
    await page.get_by_role('button',name='Afficher les notifications').click()
    panel=page.get_by_role('region',name='Notifications',exact=True)
    await expect(panel.locator('.c5-row').filter(has_text='Déclaration de TVA')).to_have_count(1)
    await expect(panel.locator('.c5-row').filter(has_text='Facture en retard')).to_have_count(1)
    await expect(panel.get_by_label('2 rappels identiques')).to_have_text('×2')
    await expect(panel).to_contain_text('Dernière mise à jour :')
    assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    await page.screenshot(path=f'/tmp/browser/lotb2/s-{width}.png')
    print('OK',width)
   except:
    print(await page.locator('body').aria_snapshot());raise
   finally:await context.close()
  await browser.close()
asyncio.run(main())
