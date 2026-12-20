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
import urllib.request
LOCK_ID=re.search(r'createClientRpc\("([0-9a-f]+)"',urllib.request.urlopen('http://localhost:8080/src/one/idleLock.functions.ts').read().decode()).group(1)
A='a0000000-0000-4000-8000-000000000001';B='b0000000-0000-4000-8000-000000000001';R='r0000000-0000-4000-8000-000000000001'
def business(id,name): return {'id':id,'name':name,'country':'CI','legalForm':'SARLU','activity':'Commerce','city':'Abidjan','status':'ACTIVE','role':'OWNER','lifeStage':'ACTIVE','initialIntent':'NEW_ACTIVITY'}
BA=business(A,'Entreprise A — ESSAI');BB=business(B,'Entreprise B — ESSAI')
def record(id,bid,status,note=''): return {'id':id,'businessId':bid,'kind':'formalizations','status':status,'title':'Demande ESSAI','revision':1,'createdAt':'2026-12-18T10:00:00Z','updatedAt':'2026-12-18T10:00:00Z','data':{'companyName':'Entreprise A — ESSAI','activity':'Commerce','address':'Abidjan','manager':'Awa','reviewType':'HUMAN','reviewNote':note,**({'identityDocumentId':'doc-cni-1','reviewPieces':json.dumps([{'key':'identityDocumentId','reason':'Photo floue : les quatre coins ne se voient pas','documentId':'doc-cni-1'}])} if status=='DRAFT' else {})}}
DOCS=[{'id':'doc-cni-1','name':'cni-essai.jpg','category':'Identité','mimeType':'image/jpeg','size':1000,'createdAt':'2026-12-18T10:00:00Z','version':1}]
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,360]:
   context=await signed_in_context(browser,viewport={'width':width,'height':1800});page=await context.new_page();stray=[];calls=[]
   await context.add_init_script("try{localStorage.setItem('sankofa.idleLockTestMs','2000')}catch(e){}")
   page.on('response',lambda r: print('404',r.url) if r.status==404 else None)
   page.on('pageerror',lambda e: print('PAGEERROR',e))
   page.on('console',lambda m: print('ERROR',m.text) if m.type=='error' else None)
   async def intercept(route):
    payload=route.request.post_data or '';m=re.search(r'"(/v2/[^\"]+)"',payload)
    if '/auth/v1/logout' in route.request.url:
     raise AssertionError('déconnexion réelle tentée')
    if LOCK_ID in route.request.url:
     calls.append(route.request.url)
     return await route.fulfill(status=200,content_type='application/json',headers={'x-tss-serialized':'true'},body=envelope({'ok':True,'secondCode':True}))
    if not m: return await route.continue_()
    path=m.group(1)
    async def ok(r): await route.fulfill(status=200,content_type='application/json',headers={'x-tss-serialized':'true'},body=envelope({'ok':True,'result':r}))
    if '"POST"' in payload or '"PATCH"' in payload:
     if 'ux' not in path and 'funnel' not in path: stray.append(path)
     return await ok({'ok':True})
    if path=='/v2/session':return await ok({'user':{'id':'essai','name':'Essai','email':'test@example.invalid'},'businesses':[BB],'mode':'development','isAdmin':True})
    if path.endswith('/workspace'):
     b=BA if A in path else BB
     return await ok({'business':b,'records':[record(R,A,'DRAFT','CNI illisible')] if A in path else [record('proof',B,'OFFICIAL_PROOF_RECORDED')],'documents':DOCS if A in path else [],'audit':[],'connectors':[],'journal':[]})
    if path.endswith('/subscription'):return await ok({'plan':'PME','state':'ACTIVE'})
    if path.endswith('/procedures'): return await ok({'enabled':False,'events':[],'documents':[]})
    if path.endswith('/tracking'): return await ok({'events':[]})
    if path=='/v2/notifications':return await ok([])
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
    await page.goto('http://localhost:8080/?espace=1#home',wait_until='domcontentloaded')
    await expect(page.get_by_role('complementary',name='Navigation principale')).to_be_attached()
    dlg=page.get_by_role('alertdialog',name='Écran verrouillé')
    await expect(dlg).to_be_visible()
    await expect(dlg.get_by_text('Personne n’a touché l’écran depuis 15 minutes. Pour protéger les dossiers, reconnecte-toi.',exact=True)).to_be_visible()
    await expect(dlg.get_by_role('button',name='Me reconnecter',exact=True)).to_be_focused()
    await page.wait_for_function('true')
    assert len(calls)==1, calls
    box=await dlg.bounding_box(); vp=page.viewport_size
    assert box['width']>=vp['width']-1 and box['height']>=vp['height']-1, box
    assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    await page.screenshot(path=f'/tmp/browser/idle/idle-{width}.png')
    print('Verrou d’inactivité vérifié',width)
   except Exception:
    print(await page.locator('body').aria_snapshot()); raise
   finally:
    await context.close()
  await browser.close()
asyncio.run(main())
