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
CARNET={'currency':'XOF','today':'2026-12-19','state':{'balances':{'CASH':50000,'MOBILE':0,'BANK':0},'receivables':[{'key':'awa','customer':'Awa ESSAI','due':25000,'credit':0,'sales':[{'saleId':'s1','opDate':'2026-12-18','customer':'Awa ESSAI','label':'Vente','amount':25000,'due':25000,'dueDate':'2026-12-24'}]},{'key':'koffi','customer':'Koffi ESSAI','due':5000,'credit':0,'sales':[{'saleId':'s2','opDate':'2026-12-18','customer':'Koffi ESSAI','label':'Vente','amount':5000,'due':5000,'dueDate':None}]}],'totalDue':30000,'totalCredit':0,'closedThrough':None,'lastClose':None},'day':{'sold':0,'received':0,'spent':0,'credit':0,'net':0,'count':0},'ops':[{'id':'o1','seq':1,'clientRef':'ref-essai-1','kind':'OPENING','opDate':'2026-12-19','recordedAt':'2026-12-19T09:15:00Z','currency':'XOF','amount':50000,'received':{},'account':'CASH','toAccount':None,'customer':'','allocations':[],'label':'','reason':'','cancelsId':None,'expected':None,'author':'Essai'}],'total':1,'canWrite':True}

def inv(id,title,status,data): return {'id':id,'businessId':A,'kind':'invoices','status':status,'title':title,'revision':1,'createdAt':'2026-12-18T10:00:00Z','updatedAt':'2026-12-18T10:00:00Z','data':data}
INV=[inv('11111111-2222-4333-8444-555555555551','Devis ESSAI','DRAFT',{'docType':'QUOTE','client':'Awa ESSAI','quantity':3,'unitPrice':4500,'amount':13500,'reference':'DEV-20261218-111111','validUntil':'2027-01-15'}),
     inv('11111111-2222-4333-8444-555555555552','Facture ESSAI','APPROVED',{'client':'Koffi ESSAI','quantity':1,'unitPrice':17500,'amount':17500,'reference':'FAC-2026-000001','autoValidated':True})]
async def run(browser,width,role):
   context=await signed_in_context(browser,viewport={'width':width,'height':1800});page=await context.new_page();posted=[];asked=[]
   page.on('pageerror',lambda e: print('PAGEERROR',e)); page.on('console',lambda m: print('CONSOLE',m.text[:600]) if m.type=='error' else None)
   biz={**BA,'role':role}
   async def intercept(route):
    payload=route.request.post_data or '';m=re.search(r'"(/v2/[^\"]+)"',payload)
    if not m: return await route.continue_()
    path=m.group(1);asked.append(path)
    async def ok(r): await route.fulfill(status=200,content_type='application/json',headers={'x-tss-serialized':'true'},body=envelope({'ok':True,'result':r}))
    if path.endswith('/carnet') and '/invoices/' in path:
     if '"POST"' in payload: posted.append(path); return await ok({'linked':True,'opDate':'2026-12-19','cancelledBefore':False,'amount':17500,'canLink':False})
     return await ok({'linked':False,'opDate':None,'cancelledBefore':False,'amount':17500,'canLink':True})
    if path.endswith('/carnet'):
     return await ok({**CARNET,**({'cashier':True} if role=='CASHIER' else {})})
    if '"POST"' in payload or '"PATCH"' in payload:
     if 'ux' not in path and 'funnel' not in path: posted.append(path)
     return await ok({'ok':True})
    if path=='/v2/session':return await ok({'user':{'id':'essai','name':'Essai','email':'test@example.invalid'},'businesses':[biz],'mode':'development','isAdmin':False})
    if path.endswith('/workspace'): return await ok({'business':biz,'records':[record('proofA',A,'OFFICIAL_PROOF_RECORDED')]+INV,'documents':[],'audit':[],'connectors':[],'journal':[]})
    if path.endswith('/fne'): return await ok({'configured':False,'apiUrl':None,'keyHint':None,'updatedAt':None,'submissions':[]})
    if path.endswith('/subscription'):return await ok({'plan':'PME','state':'ACTIVE','history':[]})
    if path.endswith('/procedures'): return await ok({'enabled':False,'events':[],'documents':[]})
    if path.endswith('/tracking'): return await ok({'events':[]})
    if path.endswith('/financial-statements'): return await ok({'open':False,'cases':[]})
    if path.endswith('/activity-book'): return await ok({'currency':'XOF','entries':[],'totals':{'resourcesCash':0,'resourcesOther':0,'uses':0,'net':0}})
    return await ok([])
   await context.route('**/*',intercept)
   await page.goto('http://localhost:8080/?espace=1#manage',wait_until='domcontentloaded')
   carnet=page.get_by_role('region',name='Mon carnet du jour')
   if role=='CASHIER':
    await expect(page.get_by_test_id('carnet-cashier')).to_be_visible()
    await expect(page.get_by_role('heading',name='Carnet de caisse')).to_be_visible()
    await expect(carnet.get_by_role('button',name='Enregistrer une vente')).to_be_visible()
    await expect(carnet.get_by_role('button',name='Autre mouvement')).to_have_count(0)
    await expect(carnet.get_by_text('Banque',exact=True)).to_have_count(0)
    await expect(carnet.get_by_role('button',name='Préparer une relance')).to_have_count(0)
    await expect(page.get_by_test_id('cash-outlook')).to_have_count(0)
    await expect(page.get_by_role('button',name='Gérer')).to_have_count(0)
    await carnet.get_by_role('button',name='Enregistrer une vente').click()
    form=page.get_by_role('form',name='Enregistrer une vente')
    await expect(form.get_by_label('En espèces')).to_be_visible()
    await expect(form.get_by_label('À la banque')).to_have_count(0)
    await expect(form.get_by_label('Date')).to_have_count(0)
    assert not any(p.endswith('/workspace') for p in asked), 'workspace read for a cashier'
    await page.screenshot(path=f'cashier-{width}.png')
   else:
    await expect(carnet).to_be_visible()
    side=page.get_by_role('complementary',name='Navigation principale')
    await expect(side.get_by_role('button',name='Gérer')).to_have_count(1)
    await expect(side.get_by_role('link',name='Partenaires')).to_have_count(0)
    await expect(side.get_by_role('link',name='Guichet numérique')).to_have_count(0)
    await expect(side.get_by_role('link',name='Tutoriels')).to_have_count(1)
    await page.get_by_role('button',name=re.compile('Faire une facture')).first.click()
    await expect(page.get_by_role('dialog')).to_be_visible()
    await page.keyboard.press('Escape')
    await expect(page.get_by_role('dialog')).to_have_count(0)
    sec=page.get_by_role('region',name='Devis & factures')
    if await sec.count()==0:
     print(await page.locator('body').aria_snapshot()); raise SystemExit('no invoices section')
    await expect(sec.get_by_role('button',name='Nouveau devis')).to_be_visible()
    await sec.get_by_role('button',name=re.compile('^Devis ESSAI')).click()
    await expect(sec.get_by_test_id('quote-actions').get_by_role('button',name='Transformer en facture')).to_be_visible()
    await expect(sec.get_by_text('Devis — pas encore accepté').first).to_be_visible()
    await sec.get_by_role('button',name=re.compile('^Facture ESSAI')).click()
    box=sec.get_by_test_id('invoice-carnet')
    try: await expect(box).to_be_visible(timeout=6000)
    except Exception: print('ASKED',[p for p in asked if 'invoices' in p]); print((await page.locator('body').inner_text())[:1500]); raise
    await box.get_by_role('button',name='Écrire cette facture dans mon carnet').click()
    await box.get_by_label('En espèces').fill('10000')
    await expect(box.get_by_text('7 500 FCFA',exact=True)).to_be_visible()
    await box.get_by_role('button',name='Écrire dans le carnet').click()
    await expect(sec.get_by_test_id('invoice-in-carnet')).to_be_visible()
    assert len([p for p in posted if p.endswith('/carnet')])==1, posted
    await sec.get_by_role('button',name='Nouveau devis').click()
    dlg=page.get_by_role('dialog')
    await expect(dlg.get_by_role('heading',name='Préparer un devis')).to_be_visible()
    await page.screenshot(path=f'owner-{width}.png')
   print('OK',role,width)
   await context.close()
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,360]:
   for role in ['CASHIER','OWNER']: await run(browser,width,role)
  await browser.close()
asyncio.run(main())
