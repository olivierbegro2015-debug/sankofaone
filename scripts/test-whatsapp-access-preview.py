import asyncio,json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
ROOT=Path('/tmp/browser/whatsapp-access')
async def main():
 results=[]
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for name,viewport in [('ordinateur',{'width':1280,'height':1800}),('telephone',{'width':507,'height':489})]:
   context=await signed_in_context(browser,viewport=viewport)
   page=await context.new_page(); errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   await page.goto('http://localhost:8080/whatsapp?country=CI',wait_until='networkidle')
   reject=page.get_by_role('button',name='Tout refuser',exact=True)
   if await reject.count(): await reject.click()
   preview=page.get_by_role('region',name='Essai local des menus WhatsApp')
   async def send(command):
    await preview.get_by_label('Message de test WhatsApp').fill(command)
    await preview.get_by_role('button',name='Tester',exact=True).click()
    await expect(preview.get_by_label('Message de test WhatsApp')).to_have_value('')
    return await preview.get_by_role('log').inner_text()
   await send('PNRI'); await send('Awa'); await send('Couture'); await send('Abidjan'); await send('25000')
   log=await send('OUVRIR stock'); assert '#stock' in log
   await preview.screenshot(path=str(ROOT/f'{name}-stock-link.png'))
   log=await send('CONTINUER'); assert 'dépensé' in log
   log=await send('10000'); assert '15 000 FCFA' in log
   await preview.screenshot(path=str(ROOT/f'{name}-pnri-resumed.png'))
   await send('ANNULER')
   log=await send('OUVRIR invoices')
   links=await preview.get_by_role('link').evaluate_all('(els)=>els.map(e=>e.href)')
   assert len(links)==1 and 'next=' in links[0]
   await preview.get_by_role('button',name='Tester avec un compte fictif',exact=True).click()
   await send('OUVRIR invoices'); await send('1'); await send('Facture fictive de contrôle')
   log=await send('GERER'); assert 'Factures et devis' in log
   await preview.get_by_role('button',name='Suite →',exact=True).click()
   assert '2/2' in await preview.get_by_role('log').inner_text()
   log=await send('CONTINUER'); assert 'Nom du client' in log
   await send('Client fictif'); await send('Prestation fictive'); await send('2'); log=await send('1000')
   assert 'récapitulatif' in log
   log=await send('CONFIRMER'); assert 'rien' in log and 'enregistré' in log
   await preview.screenshot(path=str(ROOT/f'{name}-invoice-review.png'))
   await send('ANNULER')
   # Every public shortcut retains its anchor; all five languages reach the same tool.
   for lang,term in [('fr','stock'),('en','stock'),('pt','stock'),('es','inventarios'),('ar','المخزون')]:
    await send(f'LANGUE {lang}')
    assert 'stock' in await send(f'RECHERCHE {term}')
    log=await send('OUVRIR stock'); assert f'wa_lang={lang}#stock' in log
    await expect(preview.get_by_role('link')).to_have_attribute('href',f'https://www.sankofaone.com/outils-gestion?country=CI&wa_lang={lang}#stock')
   await send('LANGUE fr')
   destinations=[]
   for command,anchor in [('PAIE','paie'),('CONGES','conges'),('STOCK','stock'),('ACHATS','achats'),('CLIENTS','clients'),('RAPPROCHEMENT','rapprochement'),('OUVRIR compare-funding','financement'),('SUIVI PNRI',None),('OUVRIR tutorials',None),('OUVRIR offers',None),('OUVRIR partner',None),('OUVRIR compass',None),('OUVRIR osc',None),('OUVRIR entreprenant',None)]:
    await send(command)
    link=preview.get_by_role('link').last
    href=await link.get_attribute('href'); assert href and href.startswith('https://www.sankofaone.com/')
    destinations.append((href,anchor))
   for href,anchor in destinations:
    path=urlsplit(href)
    # Exercise the selected existing destination against the updated app; no replacement of served modules.
    target=await context.new_page(); target.on('pageerror',lambda e:errors.append(str(e)))
    response=await target.goto('http://localhost:8080'+path.path+('?' + path.query if path.query else '')+('#'+path.fragment if path.fragment else ''),wait_until='networkidle')
    assert response and response.status==200,(href,response.status if response else None)
    if anchor:
     await target.locator('#'+anchor).wait_for(state='visible')
     if anchor=='stock': await target.locator('#stock').screenshot(path=str(ROOT/f'{name}-stock-destination.png'))
    assert not await target.get_by_text('Something went wrong',exact=True).count(),href
    assert not await target.evaluate('document.documentElement.scrollWidth>innerWidth'),href
    await target.close()
   await send('PAYS SN'); assert '#paie' not in await send('PAIE')
   # Verify authenticated redirects emitted by protected shortcuts, without submitting anything.
   for space in ['home','create','manage','secure','grow','documents','settings','support']:
    target=await context.new_page();target.on('pageerror',lambda e:errors.append(str(e)))
    next_path='/?espace=1#'+space
    from urllib.parse import urlencode
    await target.goto('http://localhost:8080/pays/ci?'+urlencode({'mode':'signin','next':next_path,'wa_lang':'fr'}),wait_until='networkidle')
    await target.wait_for_url('**/?espace=1#'+space,timeout=30000)
    await expect(target.get_by_role('button',name='Se déconnecter',exact=True).first).to_be_visible(timeout=30000)
    assert not await target.get_by_text('Something went wrong',exact=True).count()
    await target.close()
   assert not errors,errors
   results.append({'viewport':name,'public_destinations':len(destinations),'authenticated_spaces':8,'languages':5,'pnri_resume':'ok','fictional_invoice':'review only','errors':errors})
   await context.close()
  await browser.close()
 ROOT.joinpath('results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
 print(json.dumps(results,ensure_ascii=False))
asyncio.run(main())
