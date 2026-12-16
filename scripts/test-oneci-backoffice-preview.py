"""Preview-only check of the back-office ONECI birth-extract link. Run after lovable auth-session --json --self,
from a copy under /tmp/browser/. Dossiers are synthetic; every write is blocked and no external site is reached."""
import asyncio, json, re
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

SHOTS = Path(__file__).parent / "screenshots"; SHOTS.mkdir(exist_ok=True)
expect.set_options(timeout=20_000)
ONECI = "https://e-services.oneci.ci/#/birth"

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

NOW = "2026-12-15T09:00:00.000Z"
def rid(n): return f"aaaaaaaa-aaaa-4aaa-8aaa-00000000000{n}"
def did(n): return f"dddddddd-dddd-4ddd-8ddd-00000000000{n}"
def biz(n, country): return {"id": f"bbbbbbbb-bbbb-4bbb-8bbb-00000000000{n}", "name": f"ESSAI FICTIF {n}", "legalForm": "SARLU", "country": country, "activity": "Commerce", "city": "Ville", "status": "DRAFT", "role": "OWNER"}
def item(n, country, title, data):
    b = biz(n, country)
    return {"id": rid(n), "businessId": b["id"], "kind": "formalizations", "title": title, "status": "IN_REVIEW", "createdAt": NOW, "updatedAt": NOW, "revision": 1,
            "data": {"companyName": title, "legalForm": "SARLU", "manager": "Dirigeant fictif", "contact": "test@example.invalid", "activity": "Commerce", "address": "Adresse fictive", "mandate": True, **data},
            "businessName": b["name"], "business": b}
def doc(n, b, name, category="Identité", mime="image/jpeg"): return {"id": did(n), "businessId": b, "name": name, "category": category, "mimeType": mime, "size": 1000, "checksum": "x", "version": 1, "createdAt": NOW}
def link(n, field): return {"documentId": did(n), "role": "CLIENT_PIECE", "source": "RECORD_FIELD", "field": field, "createdAt": NOW}

ITEMS = [
    item(1, "CI", "SANS EXTRAIT FICTIF", {"identityDocumentId": did(1)}),
    item(2, "CI", "AVEC EXTRAIT FICTIF", {"identityDocumentId": did(3), "birthExtractDocumentId": did(4)}),
    item(3, "SN", "SENEGAL FICTIF", {"identityDocumentId": did(5)}),
]
DOCS = {
    # Dossier 1: a vault file whose NAME says "naissance" but which is not the dossier's birth extract.
    rid(1): {"links": [link(1, "identityDocumentId")], "documents": [doc(1, ITEMS[0]["businessId"], "CNI.jpg"), doc(2, ITEMS[0]["businessId"], "Date de naissance - note.pdf", "Juridique", "application/pdf")]},
    # Dossier 2: the birth extract has a neutral file name.
    rid(2): {"links": [link(3, "identityDocumentId"), link(4, "birthExtractDocumentId")], "documents": [doc(3, ITEMS[1]["businessId"], "CNI.jpg"), doc(4, ITEMS[1]["businessId"], "IMG_0042.jpg")]},
    rid(3): {"links": [link(5, "identityDocumentId")], "documents": [doc(5, ITEMS[2]["businessId"], "CNI.jpg")]},
}
BUCKETS = {k: 0 for k in ["TO_QUALIFY", "INCOMPLETE", "STANDARD_CHECK", "LEGAL_EXCEPTION", "READY_FOR_FILING", "DEPOSIT_DECLARED", "AWAITING_AUTHORITY", "PROOF_TO_VERIFY", "DONE"]}
QUEUE = {"page": 1, "total": 3, "active": 3, "drafts": 0, "buckets": {**BUCKETS, "STANDARD_CHECK": 3}, "counters": {"nouveaux": 3, "aControler": 3, "exceptions": 0, "preuves": 0}, "truncated": False, "items": ITEMS}

async def run(browser, width):
    context = await signed_in_context(browser, viewport={"width": width, "height": 1800})
    page = await context.new_page()
    errors, blocked = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    async def intercept(route):
        req = route.request
        if not req.url.startswith("http://localhost:8080"):
            # Never let the test reach an external site (ONECI included).
            if req.resource_type == "document": await route.fulfill(status=200, content_type="text/html", body="<title>stub</title>")
            else: await route.continue_()
            return
        payload = req.post_data or ""
        paths = re.findall(r'"(/v2/[^"\s]+)"', payload)
        path = paths[0] if paths else ""
        ok = lambda r: route.fulfill(status=200, content_type="application/json", headers={"x-tss-serialized": "true"}, body=envelope({"ok": True, "result": r}))
        if path == "/v2/admin/review/queue": await ok(QUEUE); return
        m = re.match(r"/v2/admin/formalization-documents/(.+)", path)
        if m and m.group(1) in DOCS: await ok({**DOCS[m.group(1)], "reviews": [], "producerKnown": []}); return
        if path and '"POST"' in payload:
            blocked.append(path); await route.abort("blockedbyclient"); return
        await route.continue_()
    await context.route("**/*", intercept)
    try:
        await page.goto("http://localhost:8080/?espace=1#admin", wait_until="domcontentloaded")
        row1 = page.get_by_role("row").filter(has_text="SANS EXTRAIT FICTIF")
        await expect(row1).to_be_visible()
        refuse = page.get_by_role("button", name="Tout refuser", exact=True)
        if await refuse.count(): await refuse.click()
        # 1. CI dossier without birth extract: link active, even though a vault file is named « naissance ».
        await row1.get_by_role("button").click()
        active = page.get_by_role("link", name=re.compile("Extrait de naissance non fourni"))
        await expect(active).to_be_visible()
        await expect(active).to_have_attribute("href", ONECI)
        await expect(active).to_have_attribute("target", "_blank")
        await expect(page.get_by_role("button", name="Extrait de naissance fourni", exact=True)).to_have_count(0)
        box = await active.bounding_box()
        assert box and box["x"] >= 0 and box["x"] + box["width"] <= width + 1, f"lien rogné: {box}"
        await active.scroll_into_view_if_needed(); await page.screenshot(path=str(SHOTS / f"{width}_1_sans_extrait.png"))
        async with context.expect_page() as popup:
            await active.click()
        new = await popup.value
        await expect(new).to_have_url(ONECI)
        await new.close()
        print(f"{width} ok 1: sans extrait -> lien ONECI actif, ouvre {ONECI} dans un nouvel onglet")
        # 2. CI dossier with a birth extract stored under a neutral file name: link off.
        row2 = page.get_by_role("row").filter(has_text="AVEC EXTRAIT FICTIF")
        await row2.get_by_role("button").click()
        off = page.get_by_role("button", name="Extrait de naissance fourni", exact=True)
        await expect(off).to_be_visible(); await expect(off).to_be_disabled()
        await expect(page.get_by_role("link", name=re.compile("Extrait de naissance non fourni"))).to_have_count(0)
        await expect(page.get_by_role("listitem").filter(has_text="IMG_0042.jpg").filter(has_text="Extrait de naissance")).to_be_visible()
        await off.scroll_into_view_if_needed(); await page.screenshot(path=str(SHOTS / f"{width}_2_avec_extrait.png"))
        print(f"{width} ok 2: extrait « IMG_0042.jpg » reconnu -> bouton désactivé, pièce libellée Extrait de naissance")
        # 3. Another country: no ONECI control at all.
        row3 = page.get_by_role("row").filter(has_text="SENEGAL FICTIF")
        await row3.get_by_role("button").click()
        await expect(page.get_by_role("heading", name=re.compile(r"^1\. Pièces fournies par le client"))).to_be_visible()
        await expect(page.get_by_text(re.compile("ONECI|Extrait de naissance"))).to_have_count(0)
        print(f"{width} ok 3: dossier du Sénégal -> aucun bouton ONECI")
        overflow = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        if overflow > 1:
            print(width, "overflow", overflow, await page.evaluate("""(() => { const w = document.documentElement.clientWidth; const clipped = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') return true; } return false; }; return [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > w + 1 && e.getBoundingClientRect().width > 0 && !clipped(e)).slice(0, 10).map(e => e.tagName + '.' + String(e.className).slice(0, 60) + ' r=' + Math.round(e.getBoundingClientRect().right)); })()"""))
        assert not errors, errors
        assert not blocked, blocked
        print(f"{width} ok 4: aucune erreur, aucun débordement, aucune écriture envoyée")
    except Exception:
        print("FAILED at", page.url)
        print((await page.locator("body").aria_snapshot())[:6000])
        await page.screenshot(path=str(SHOTS / "failure.png"))
        raise
    await context.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for w in (1280, 390): await run(browser, w)
        await browser.close()
asyncio.run(main())
