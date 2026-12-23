import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright,expect
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,360]:
   ctx=await browser.new_context(viewport={'width':width,'height':1800});page=await ctx.new_page();errs=[];requests=[]
   page.on('pageerror',lambda e: errs.append(str(e)))
   page.on('request',lambda r: requests.append(r.url))
   try:
    response=await page.goto('http://localhost:8080/pays/ci',wait_until='domcontentloaded')
    await expect(page.get_by_role('region',name='Que veux-tu faire ?',exact=True)).to_be_visible()
    # preload provided by React during SSR, same responsive AVIF as the visible image.
    html=await response.text()
    assert 'rel="preload"' in html and 'as="image"' in html, 'image must begin from SSR head'
    hero=page.get_by_role('region',name='Présentation',exact=True)
    await expect(hero).to_be_visible()
    await page.wait_for_function("document.querySelector('.v31-hero-img').complete && document.querySelector('.v31-hero-img').naturalWidth > 0")
    selected=await hero.locator('img').get_attribute('src')
    actual=await hero.locator('img').evaluate('e=>e.currentSrc')
    assert 'avif' in actual,actual
    sources=[u for u in requests if 'hero-ci-700' in u or 'v5-hero-entrepreneure.' in u]
    assert len(sources)==1,sources
    print('image head preload, one source',width,actual.split('/')[-1])
    for label,path in [('Nos offres','/offres'),('Partenaires','/partenaires'),('Guichet numérique','/guichet-numerique'),('Le concepteur','/olivier-begro'),('Tutoriels','/tutoriels')]:
     if width==360:
      await page.get_by_role('button',name='Ouvrir le menu',exact=True).click()
     nav=page.get_by_role('complementary',name='Navigation principale',exact=True)
     await nav.get_by_role('link',name=label,exact=True).click()
     await expect(page).to_have_url(__import__('re').compile(r'http://localhost:8080'+path+r'(?:\?|$)'))
     await expect(page.get_by_role('main')).to_be_visible()
     await expect(page.get_by_role('heading').filter(visible=True).first).to_be_visible()
     if path!='/partenaires': assert 'country=CI' in page.url,page.url
     else: assert 'pays=ci' in page.url,page.url
     await page.get_by_role('link',name='SANKOFA ONE, accueil',exact=True).click()
     await expect(page).to_have_url('http://localhost:8080/pays/ci')
     await expect(page.get_by_role('region',name='Que veux-tu faire ?',exact=True)).to_be_visible()
     print('menu link + logo',width,label,'OK')
    assert not errs,errs
    await page.screenshot(path=f'/tmp/browser/navigation-speed/public-{width}.png')
   except:
    print(await page.locator('body').aria_snapshot());raise
   finally:await ctx.close()
  await browser.close()
asyncio.run(main())
