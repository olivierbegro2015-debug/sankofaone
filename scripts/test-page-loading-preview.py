"""Read-only page loading regression: public pages must not fetch the client app.
Run after `lovable auth-session --json --self` to also check account pages.
No records, messages, payments or partner activations are created.
"""
import asyncio
import json
import re
from pathlib import Path
from urllib.parse import urljoin
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

OUTPUT = Path('/tmp/browser/other-pages/preview')
PATHS = ['/offres', '/simulateur', '/boussole', '/transition', '/annuaire',
         '/partenaires', '/olivier-begro', '/osc', '/guichet-numerique',
         '/outils-gestion', '/suivi-pnri', '/tutoriels', '/whatsapp',
         '/confidentialite', '/data-deletion', '/assistant-ia']

async def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    rows = []
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        for mobile in (False, True):
            for path in PATHS:
                context = await signed_in_context(browser, **({'viewport': {'width': 507, 'height': 489}} if mobile else {}))
                page = await context.new_page()
                requests, errors = [], []
                page.on('request', lambda r: requests.append(r.url))
                page.on('pageerror', lambda e: errors.append(str(e)))
                response = await page.goto('http://localhost:8080' + path, wait_until='networkidle')
                assert response and response.status == 200, path
                await expect(page.locator('h1').first).to_be_visible()
                assert not any(re.search(r'/OneApp(?:[.-]|$)', u) for u in requests), (path, 'unnecessary client app download')
                assert not errors, (path, errors)
                assert not await page.evaluate('document.documentElement.scrollWidth > innerWidth'), path
                if path == '/outils-gestion':
                    await expect(page.get_by_role('button', name='Se déconnecter', exact=True).first).to_be_visible()
                    fields = page.locator('textarea')
                    await fields.nth(0).fill('02/03/2026;15000;Orange Money')
                    await fields.nth(1).fill('02/03/2026;15000;Vente')
                    await expect(page.get_by_test_id('rec-summary')).to_contain_text('1 opérations retrouvées')
                    await expect(page.get_by_role('button', name='Enregistrer ce rapprochement')).to_be_enabled()
                if path == '/tutoriels':
                    video = page.locator('video[aria-label="Vidéo du tutoriel"]')
                    assert await video.evaluate('e => e.poster.endsWith(".webp")')
                    assert await video.evaluate('e => e.preload === "none"')
                    assert not any(u.endswith('.mp4') for u in requests), 'video downloaded before play'
                    image = await video.evaluate('e => new Promise(resolve => {const i = new Image(); i.onload = () => resolve(i.naturalWidth); i.onerror = () => resolve(0); i.src = e.poster;})')
                    assert image == 1280
                    guide = page.locator('a[download="sankofa-one-guide-complet.docx"]')
                    href = await guide.get_attribute('href')
                    assert href, 'guide link missing'
                    guide_response = await context.request.get(urljoin(page.url, href))
                    assert guide_response.status == 200
                    assert (await guide_response.body())[:2] == b'PK', 'invalid Word file'
                if path in ('/tutoriels', '/outils-gestion', '/partenaires'):
                    await page.screenshot(path=str(OUTPUT / (('mobile' if mobile else 'desktop') + path.replace('/', '-') + '.png')))
                rows.append({'path': path, 'device': 'mobile' if mobile else 'desktop', 'status': response.status, 'client_app_requested': False, 'runtime_errors': errors})
                print('PASS', rows[-1]['device'], path, flush=True)
                await context.close()
        # Index still loads the real account application when explicitly opened.
        context = await signed_in_context(browser)
        page = await context.new_page()
        await page.goto('http://localhost:8080/?espace=1#dashboard', wait_until='networkidle')
        await expect(page.get_by_role('button', name='Se déconnecter', exact=True).first).to_be_visible()
        print('PASS client space remains available', flush=True)
        await context.close()
        await browser.close()
    (OUTPUT / 'results.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2))

asyncio.run(main())
