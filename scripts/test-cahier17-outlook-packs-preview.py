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
REG.append(reg('pu1','Grossiste ESSAI',{'entryType':'PURCHASE','name':'Riz','supplier':'Grossiste ESSAI','purchaseAmount':65000,'purchaseStage':'RECEIVED','purchaseDue':'2026-12-22'}))
REG.append(reg('pu2','Loyer ESSAI',{'entryType':'PURCHASE','name':'Loyer','supplier':'Loyer ESSAI','purchaseAmount':20000,'purchaseStage':'INVOICED','purchaseDue':'2027-01-10'}))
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
     return await ok({'currency':'XOF','today':'2026-12-19','state':{'balances':{'CASH':50000,'MOBILE':0,'BANK':0},'receivables':[{'key':'awa','customer':'Awa ESSAI','due':25000,'credit':0,'sales':[{'saleId':'s1','opDate':'2026-12-18','customer':'Awa ESSAI','label':'Vente','amount':25000,'due':25000}]}],'totalDue':25000,'totalCredit':0,'closedThrough':None,'lastClose':None},'day':{'sold':0,'received':0,'spent':0,'credit':0,'net':0,'count':0},'ops':[{'id':'o1','seq':1,'clientRef':'ref-essai-1','kind':'OPENING','opDate':'2026-12-19','recordedAt':'2026-12-19T09:15:00Z','currency':'XOF','amount':50000,'received':{},'account':'CASH','toAccount':None,'customer':'','allocations':[],'label':'','reason':'','cancelsId':None,'expected':None,'author':'Essai'}],'total':1,'canWrite':True})
    return await ok([])
   await context.route('**/*',intercept)
   try:
    await page.goto('http://localhost:8080/?espace=1#secure',wait_until='domcontentloaded')
    await page.get_by_role('button',name=re.compile('Voir mes associés et mes décisions')).first.click()
    await page.get_by_role('button',name='Nouvelle inscription').first.click()
    dlg=page.locator('.one-r-dialog')
    await dlg.get_by_role('combobox').first.select_option('STOCK')
    await dlg.get_by_label('Nom du dossier *').fill('Savon ESSAI')
    await dlg.get_by_role('textbox',name='Article').fill('Savon ESSAI')
    await dlg.get_by_role('button',name='Continuer',exact=True).click()
    await dlg.get_by_role('button',name='Compter en cartons',exact=True).click()
    await dlg.get_by_label('Nombre de cartons').fill('2')
    await dlg.get_by_role('button',name='Mettre ce total dans la quantité',exact=True).click()
    await expect(dlg.get_by_role('alert').filter(has_text='Écris combien de pièces il y a dans un carton.')).to_be_visible()
    await dlg.get_by_label('Pièces par carton').fill('12')
    await dlg.get_by_label('Pièces déjà sorties').fill('7')
    await dlg.get_by_role('button',name='Mettre ce total dans la quantité',exact=True).click()
    await expect(dlg.get_by_label(re.compile('Quantité en stock'))).to_have_value('17')
    assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    await page.screenshot(path=f'/tmp/browser/c17/stock-{width}.png')
    await dlg.get_by_role('button',name='Annuler',exact=True).click()
    await expect(dlg).to_have_count(0)
    await page.goto('http://localhost:8080/?espace=1#manage',wait_until='domcontentloaded')
    carnet=page.get_by_role('region',name='Mon carnet du jour')
    await expect(carnet.get_by_test_id('carnet-asof')).to_contain_text('Dernier solde connu : 19 décembre')
    box=page.get_by_test_id('cash-outlook')
    await expect(box.get_by_role('heading',name='Prévoir ma caisse')).to_be_visible()
    due=box.get_by_role('list',name='Mes échéances de caisse')
    await expect(due.get_by_role('listitem')).to_have_count(1)
    await expect(due).to_contain_text('Grossiste ESSAI')
    await expect(box.get_by_role('status')).to_contain_text('il me manquera 15')
    await expect(box.get_by_role('status')).to_contain_text('il me restera 10')
    await box.get_by_role('button',name='30 jours',exact=True).click()
    await expect(due.get_by_role('listitem')).to_have_count(2)
    await expect(box.get_by_role('status')).to_contain_text('il me manquera 35')
    await box.get_by_label(re.compile('Autre chose à payer')).fill('5000')
    await expect(box.get_by_role('status')).to_contain_text('il me manquera 40')
    await carnet.get_by_role('button',name='Masquer les montants',exact=True).click()
    await expect(box.get_by_role('status')).to_contain_text('il me manquera ••••')
    await expect(due).not_to_contain_text('65')
    await carnet.get_by_role('button',name='Afficher les montants',exact=True).click()
    await box.evaluate("e => e.scrollIntoView({ block: 'start' })")
    assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    await page.screenshot(path=f'/tmp/browser/c17/s-{width}.png')
    print('OK',width)
   except:
    print(await page.locator('body').aria_snapshot());raise
   finally:await context.close()
  await browser.close()
asyncio.run(main())
