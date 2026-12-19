import asyncio,re
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
expect.set_options(timeout=20000)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for width in [1280,360]:
   context=await browser.new_context(viewport={'width':width,'height':1800})
   page=await context.new_page()
   page.on('pageerror',lambda e: print('PAGEERROR',e))
   try:
    await page.goto('http://localhost:8080/pays/ci',wait_until='domcontentloaded')
    choices=page.get_by_role('region',name='Que veux-tu faire ?',exact=True)
    # Named section from aria-labelledby is exposed as a region.
    await expect(page.get_by_text('Je travaille déjà sans être enregistré',exact=True)).to_be_visible()
    await expect(page.get_by_text('Je veux créer une entreprise',exact=True)).to_be_visible()
    await expect(page.get_by_text('Mon entreprise est enregistrée',exact=True)).to_be_visible()
    account=page.get_by_role('region',name='Mon compte',exact=True)
    await expect(account).to_have_attribute('aria-busy','false')
    await expect(account.get_by_role('link',name='Suivre ma demande',exact=True)).to_be_visible()
    await expect(account.get_by_role('link',name='Je me connecte',exact=True)).to_be_visible()
    assert (await account.bounding_box())['y'] < (await choices.bounding_box())['y']
    assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    await choices.screenshot(path=f'/tmp/browser/simplification/choices-{width}.png')
    await expect(page.get_by_role('link',name=re.compile('Je veux créer une entreprise'))).to_have_attribute('href',re.compile('intention=creer'))
    await page.get_by_role('combobox',name='Langue / Language',exact=True).select_option('en')
    await expect(page.get_by_text('I already work without being registered',exact=True)).to_be_visible()
    await expect(page.get_by_text('I want to start a business',exact=True)).to_be_visible()
    await expect(page.get_by_text('My business is registered',exact=True)).to_be_visible()
    await page.get_by_role('combobox',name='Language',exact=True).filter(visible=True).select_option('fr')
    await expect(page.get_by_text('Je travaille déjà sans être enregistré',exact=True)).to_be_visible()
    await page.get_by_role('link',name='Suivre ma demande',exact=True).click()
    await expect(page.get_by_role('heading',name='Bon retour parmi nous',exact=True)).to_be_visible()
    print('Accueil et suivi vérifiés',width)
   except:
    print(await page.locator('body').aria_snapshot());raise
   finally: await context.close()
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  page=await context.new_page()
  try:
   await page.goto('http://localhost:8080/?espace=1#home',wait_until='domcontentloaded')
   await expect(page.get_by_role('combobox',name='Mon entreprise',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name='Visite guidée',exact=True)).to_be_visible()
   await expect(page.get_by_role('dialog',name='Visite guidée',exact=True)).to_have_count(0)
   print('Visite non imposée vérifiée')
   await page.get_by_role('button',name='Visite guidée',exact=True).click()
   await expect(page.get_by_role('dialog',name='Visite guidée',exact=True)).to_be_visible()
   await page.get_by_role('dialog',name='Visite guidée',exact=True).get_by_role('button',name='Fermer',exact=True).click()
   print('Visite à la demande vérifiée')
   await page.get_by_role('button',name='Back-office',exact=True).click()
   await expect(page.get_by_role('heading',name='Centre opérateur',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name=re.compile('Tous en cours'))).not_to_contain_text('—')
   await expect(page.get_by_text('La liste n’a pas pu être chargée',exact=True)).to_have_count(0)
   await expect(page.get_by_text('Chargement…',exact=True)).to_have_count(0)
   print('File réelle lue sans erreur au back-office')
   print('MODULES',await page.evaluate("performance.getEntriesByType('resource').map(x=>x.name).filter(x=>x.includes('api') && x.includes('.js')).slice(0,15)"))
  except:
   print(await page.locator('body').aria_snapshot());raise
  await browser.close()
asyncio.run(main())
