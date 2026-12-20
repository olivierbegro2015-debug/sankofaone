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
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,360]:
   # visiteur
   ctx=await browser.new_context(viewport={'width':width,'height':1800});page=await ctx.new_page()
   page.on('pageerror',lambda e: print('PAGEERROR',e))
   await page.goto('http://localhost:8080/partenaires?pays=ci')
   sec=page.locator('#carte-jeunes')
   await expect(sec.get_by_role('heading',name='Parcours Carte Jeunes')).to_be_visible()
   await expect(sec).to_contain_text('−50 %')
   await expect(sec).to_contain_text('les autres paiements ne changent pas')
   a=sec.get_by_role('link',name='Créer mon compte')
   await expect(a).to_be_visible()
   href=await a.get_attribute('href'); assert 'next=%2Fpartenaires%3Fcarte%3D1' in href, href
   assert await sec.get_by_role('link',name='Je suis opérateur Carte Jeunes').count()==0
   assert await page.get_by_text('Devenir partenaire',exact=True).count()==0
   assert 'Partenaires' in await page.title(), await page.title()
   over=await page.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth'); assert over<=1, over
   await page.goto('http://localhost:8080/partenaires?pays=sn')
   await expect(page.get_by_role('heading',name=re.compile('Deviens'))).to_be_visible()
   assert await page.locator('#carte-jeunes').count()==0
   await ctx.close()
   # connecté
   ctx=await signed_in_context(browser,viewport={'width':width,'height':1800});page=await ctx.new_page()
   page.on('pageerror',lambda e: print('PAGEERROR',e))
   async def intercept(route):
    payload=route.request.post_data or '';m=re.search(r'"(/v2/[^\"]+)"',payload)
    if not m: return await route.continue_()
    path=m.group(1)
    async def ok(r): await route.fulfill(status=200,content_type='application/json',headers={'x-tss-serialized':'true'},body=envelope({'ok':True,'result':r}))
    if path=='/v2/youth-card' and '"POST"' not in payload:
     return await ok({'available':True,'status':'not_linked','cardLast4':None,'requestedAt':None,'verifiedAt':None,'validUntil':None,'note':None,'canAskAgain':True,'offer':{'pct':50},'discountsActive':True,'history':[]})
    if path=='/v2/partner/me': return await ok(None)
    if '"POST"' in payload: print('STRAY',path); return await ok({'ok':True})
    return await route.continue_()
   await page.route('**/*',intercept)
   await page.goto('http://localhost:8080/partenaires?carte=1')
   sec=page.locator('#carte-jeunes')
   await expect(sec.get_by_label('Numéro de ta Carte Jeune')).to_be_visible()
   await expect(sec.get_by_role('button',name='J’ai une Carte Jeune')).to_be_disabled()
   await expect(sec.locator('.yc-path-steps li.now')).to_have_text('2Mon numéro et la photo de ma carte')
   await expect(page.get_by_role('link',name='Partenaires').filter(visible=True).first).to_be_visible() if width==1280 else None
   over=await page.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth'); assert over<=1, over
   await page.screenshot(path=f'/tmp/browser/partners/in-{width}.png')
   await ctx.close()
   print('OK',width)
  await browser.close()
asyncio.run(main())
