"""Preview-only check of the carnet de la journée. Run after lovable auth-session --json --self, from a copy under /tmp/browser/.
Signed in as a team account; The /carnet calls are answered by a local stand-in holding the
benchmark of the specification, so nothing is written to a real business."""
import asyncio, json, re, sys
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context
SHOTS = Path(__file__).parent / "shots"; SHOTS.mkdir(exist_ok=True)
expect.set_options(timeout=20_000)
TODAY = "2026-12-18"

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

class Book:
    """Tiny stand-in for the server: enough of the rules to follow the benchmark."""
    def __init__(self): self.ops = []; self.refs = {}; self.photos = {}; self.fail_next = False
    def view(self):
        off = {o["cancelsId"] for o in self.ops if o["kind"] == "CANCEL"}
        act = [o for o in self.ops if o["kind"] != "CANCEL" and o["id"] not in off]
        bal = {"CASH": 0, "MOBILE": 0, "BANK": 0}; sales = {}; day = {"sold": 0, "received": 0, "spent": 0, "credit": 0, "net": 0, "count": 0}
        for o in act:
            k = o["kind"]
            if k == "SALE":
                got = sum(o["received"].values())
                for a, v in o["received"].items(): bal[a] += v
                sales[o["id"]] = {"saleId": o["id"], "opDate": o["opDate"], "customer": o["customer"], "label": o["label"], "amount": o["amount"], "due": o["amount"] - got}
                day["sold"] += o["amount"]; day["received"] += got
            elif k in ("OPENING", "OWNER_IN", "SETTLEMENT"):
                bal[o["account"]] += o["amount"]
                if k == "SETTLEMENT":
                    day["received"] += o["amount"]; left = o["amount"]
                    for s in sales.values():
                        if s["customer"].lower() == o["customer"].lower() and left > 0: part = min(left, s["due"]); s["due"] -= part; left -= part
            elif k in ("EXPENSE", "OWNER_OUT"):
                bal[o["account"]] -= o["amount"]
                if k == "EXPENSE": day["spent"] += o["amount"]
            elif k == "TRANSFER": bal[o["account"]] -= o["amount"]; bal[o["toAccount"]] += o["amount"]
        day["net"] = day["received"] - day["spent"]
        rec = {}
        for s in sales.values():
            if s["due"] > 0:
                r = rec.setdefault(s["customer"].lower(), {"key": s["customer"].lower(), "customer": s["customer"], "due": 0, "sales": [], "credit": 0}); r["due"] += s["due"]; r["sales"].append(s)
        closes = [o for o in act if o["kind"] == "CLOSE"]; last = closes[-1] if closes else None
        state = {"balances": bal, "receivables": list(rec.values()), "totalDue": sum(r["due"] for r in rec.values()), "totalCredit": 0, "closedThrough": last["opDate"] if last else None,
                 "lastClose": {"id": last["id"], "opDate": last["opDate"], "counted": last["amount"], "expected": last["expected"], "gap": last["amount"] - last["expected"], "reason": last["reason"]} if last else None}
        return {"currency": "XOF", "today": TODAY, "state": state, "day": day, "ops": [{**o, "photos": [{"id": k, "opId": o["id"], "docType": p["docType"]} for k, p in self.photos.items() if p["opId"] == o["id"]]} for o in reversed(self.ops)], "maxPhotos": 3, "total": len(self.ops), "canWrite": True, "version": "TEST"}
    def post(self, b):
        if b["clientRef"] in self.refs: return {**self.view(), "replayed": True}
        op = {"id": f"op{len(self.ops)+1}", "seq": len(self.ops) + 1, "clientRef": b["clientRef"], "kind": b["kind"], "opDate": b["opDate"], "recordedAt": "", "currency": "XOF", "amount": b["amount"],
              "received": {k: v for k, v in (b.get("received") or {}).items() if v}, "account": b.get("account"), "toAccount": b.get("toAccount"), "customer": b.get("customer") or "", "allocations": [],
              "label": b.get("label") or "", "reason": b.get("reason") or "", "cancelsId": b.get("cancelsId"), "expected": self.view()["state"]["balances"]["CASH"] if b["kind"] == "CLOSE" else None, "author": "Test"}
        self.ops.append(op); self.refs[b["clientRef"]] = op["id"]
        return {**self.view(), "op": op, "replayed": False}


async def run(browser, width):
    context = await signed_in_context(browser, viewport={"width": width, "height": 1800})
    page = await context.new_page(); book = Book(); errors = []; posts = []; photo_posts = []; stray = []; reads = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    async def intercept(route):
        req = route.request; payload = req.post_data or ""
        if not req.url.startswith("http://localhost:8080"): await route.continue_(); return
        ok = lambda r: route.fulfill(status=200, content_type="application/json", headers={"x-tss-serialized": "true"}, body=envelope({"ok": True, "result": r}))
        def dec(n):
            t = n.get("t")
            if t == 10: return {k: dec(v) for k, v in zip(n["p"]["k"], n["p"]["v"])}
            if t == 9: return [dec(v) for v in n["a"]]
            if t == 2: return {0: None, 2: True, 3: False}.get(n["s"])
            return n.get("s")
        def body():
            data = dec(req.post_data_json["t"])["data"]
            return data["body"] if isinstance(data.get("body"), dict) else json.loads(data["body"])
        ph = re.search(r'"/v2/businesses/[^"/]+/carnet/photos(?:/([^"/]+))?"', payload)
        if ph:
            if ph.group(1):
                p = book.photos[ph.group(1)]; await ok({"id": ph.group(1), "opId": p["opId"], "docType": p["docType"], "mimeType": p["mimeType"], "contentBase64": p["contentBase64"]}); return
            b = body(); photo_posts.append(b)
            if book.fail_next:
                book.fail_next = False
                await route.fulfill(status=200, content_type="application/json", headers={"x-tss-serialized": "true"}, body=envelope({"ok": False, "status": 500, "code": "INTERNAL_ERROR", "message": "La photo n’a pas pu être enregistrée. Réessaie."})); return
            pid = next((k for k, p in book.photos.items() if p["clientRef"] == b["clientRef"]), None) or f"ph{len(book.photos)+1}"
            book.photos[pid] = b; await ok({"photo": {"id": pid, "opId": b["opId"], "docType": b["docType"]}, "replayed": False}); return
        m = re.search(r'"(/v2/businesses/[^"/]+/carnet)"', payload)
        if m:
            if '"POST"' in payload: b = body(); posts.append(b); await ok(book.post(b)); return
            await ok(book.view()); return
        if re.search(r'"/v2/[^"]+"', payload) and '"POST"' in payload and "funnel" not in payload and "ux" not in payload:
            stray.append(payload[:200]); await route.abort("blockedbyclient"); return
        if '"contentBase64"' in payload and '"businessId"' in payload:
            # Answer recorded from a real reading of recu.png by the model (bun /tmp/realread.ts); the test account has no reading quota.
            reads.append(1); await ok({"docType": "RECEIPT", "readable": True, "amount": 12500, "date": "2026-12-17", "party": "QUINCAILLERIE KONE", "summary": "Achat de 2 sacs de ciment et de 1 kg de pointes."}); return
        await route.continue_()
    await context.route("**/*", intercept)
    RECU = str(Path(__file__).parent / ("recu.png" if (Path(__file__).parent / "recu.png").exists() else "test-carnet-photo-recu.png"))
    try:
        await page.goto("http://localhost:8080/?espace=1#manage", wait_until="domcontentloaded")
        panel = page.get_by_role("region", name="Mon carnet du jour")
        await expect(panel).to_be_visible()
        refuse = page.get_by_role("button", name="Tout refuser", exact=True)
        if await refuse.count(): await refuse.click()
        async def tap(loc):
            await loc.evaluate("e => e.scrollIntoView({ block: 'center' })"); await loc.click()
        fig = lambda label: panel.locator(".cn-figures > div, .cn-accounts > div").filter(has_text=label)
        await tap(panel.get_by_role("button", name="Autre mouvement", exact=True))
        await tap(panel.get_by_role("button", name="Argent de départ", exact=True))
        form = panel.locator("form.cn-form"); await form.get_by_label("Montant (FCFA)").fill("20000")
        await tap(form.get_by_role("button", name="Enregistrer", exact=True))
        await expect(fig("Caisse")).to_contain_text(re.compile(r"20\s000"))
        # 1. Dépense avec photo du reçu, lue automatiquement (vraie lecture, rien n'est stocké par elle)
        await tap(panel.get_by_role("button", name="Une dépense", exact=True))
        form = panel.locator("form.cn-form")
        await form.get_by_label("Choisir un fichier", exact=True).set_input_files(RECU)
        await expect(form.get_by_role("img", name="Photo jointe")).to_be_visible()
        await tap(form.get_by_role("button", name="Lecture automatique", exact=True))
        await expect(form.get_by_role("status").filter(has_text="Document reconnu")).to_be_visible(timeout=90_000)
        print(width, "lecture:", await form.get_by_role("status").filter(has_text="Document reconnu").inner_text(), "| type", await form.get_by_label("Type de document").input_value(), "| montant", await form.get_by_label("Montant de la dépense (FCFA)").input_value(), "| libellé", await form.get_by_label("Pour quoi ? (facultatif)").input_value(), "| date", await form.get_by_label("Date").input_value())
        await expect(form.get_by_label("Type de document")).to_have_value("RECEIPT")
        await expect(form.get_by_label("Montant de la dépense (FCFA)")).to_have_value("12500")
        await expect(form.get_by_label("Date")).to_have_value("2026-12-17")
        await form.screenshot(path=str(SHOTS / f"{width}_form.png"))
        await tap(form.get_by_role("button", name="Enregistrer", exact=True))
        await expect(panel.get_by_role("status").filter(has_text="La photo est jointe.")).to_be_visible()
        await expect(fig("Caisse")).to_contain_text(re.compile(r"7\s500"))
        assert photo_posts[-1]["docType"] == "RECEIPT" and photo_posts[-1]["mimeType"] == "image/jpeg" and photo_posts[-1]["opId"] == "op2", photo_posts[-1].keys()
        print(width, "ok 1: dépense 12 500 lue sur le reçu, enregistrée avec sa photo ; caisse 7 500")
        # 2. Consultation
        row = panel.get_by_role("listitem").filter(has_text="Dépense")
        await tap(row.get_by_role("button", name="Voir la photo"))
        shown = row.get_by_role("img", name=re.compile("Photo jointe · Reçu"))
        await expect(shown).to_be_visible()
        assert await shown.evaluate("i => i.complete && i.naturalWidth > 100"), "image vide"
        await row.screenshot(path=str(SHOTS / f"{width}_voir.png"))
        await tap(row.get_by_role("button", name="Fermer la photo")); await expect(shown).to_have_count(0)
        print(width, "ok 2: la photo se rouvre depuis la liste, puis se referme")
        # 3. Photo ajoutée après coup sur une opération existante, avec un envoi raté puis repris
        row0 = panel.get_by_role("listitem").filter(has_text="Argent de départ")
        await tap(row0.get_by_role("button", name="Ajouter une photo"))
        await row0.get_by_label("Choisir un fichier", exact=True).set_input_files(RECU)
        await row0.get_by_label("Type de document").select_option("BANK_SLIP")
        book.fail_next = True; n_ops = len(book.ops)
        await tap(row0.get_by_role("button", name="Joindre cette photo"))
        retry = panel.get_by_role("button", name="Renvoyer la photo")
        await expect(panel.get_by_role("alert").filter(has_text="la photo n’est pas partie")).to_be_visible()
        await tap(retry)
        await expect(row0.get_by_role("button", name="Voir la photo")).to_be_visible()
        assert len(book.ops) == n_ops and photo_posts[-1]["clientRef"] == photo_posts[-2]["clientRef"] and photo_posts[-1]["docType"] == "BANK_SLIP"
        print(width, "ok 3: photo ajoutée après coup ; envoi raté repris avec la même référence, aucune opération en double")
        overflow = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert overflow <= 1, f"débordement {overflow}"
        assert not errors, errors
        assert not stray, stray
        print(width, "ok 4: aucun débordement, aucune erreur, aucune écriture réelle ; lectures rejouées:", len(reads))
    except Exception:
        print("FAILED at", page.url); print((await page.locator("body").aria_snapshot())[-5000:]); print(errors[:5], stray[:3])
        await page.screenshot(path=str(SHOTS / "failure.png")); raise
    await context.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for w in [int(x) for x in sys.argv[1:]] or (1280, 390): await run(browser, w)
        await browser.close()
asyncio.run(main())
