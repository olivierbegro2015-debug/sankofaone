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
    def __init__(self): self.ops = []; self.refs = {}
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
        return {"currency": "XOF", "today": TODAY, "state": state, "day": day, "ops": list(reversed(self.ops)), "total": len(self.ops), "canWrite": True, "version": "TEST"}
    def post(self, b):
        if b["clientRef"] in self.refs: return {**self.view(), "replayed": True}
        op = {"id": f"op{len(self.ops)+1}", "seq": len(self.ops) + 1, "clientRef": b["clientRef"], "kind": b["kind"], "opDate": b["opDate"], "recordedAt": "", "currency": "XOF", "amount": b["amount"],
              "received": {k: v for k, v in (b.get("received") or {}).items() if v}, "account": b.get("account"), "toAccount": b.get("toAccount"), "customer": b.get("customer") or "", "allocations": [],
              "label": b.get("label") or "", "reason": b.get("reason") or "", "cancelsId": b.get("cancelsId"), "expected": self.view()["state"]["balances"]["CASH"] if b["kind"] == "CLOSE" else None, "author": "Test"}
        self.ops.append(op); self.refs[b["clientRef"]] = op["id"]
        return {**self.view(), "op": op, "replayed": False}

async def run(browser, width):
    context = await signed_in_context(browser, viewport={"width": width, "height": 1800})
    page = await context.new_page(); book = Book(); errors = []; posts = []; stray = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "carnet" in m.text.lower() else None)
    async def intercept(route):
        req = route.request; payload = req.post_data or ""
        if not req.url.startswith("http://localhost:8080"):
            if "wa.me" in req.url: await route.fulfill(status=200, content_type="text/html", body="<title>stub</title>")
            else: await route.continue_()
            return
        m = re.search(r'"(/v2/businesses/[^"/]+/carnet)"', payload)
        ok = lambda r: route.fulfill(status=200, content_type="application/json", headers={"x-tss-serialized": "true"}, body=envelope({"ok": True, "result": r}))
        if m:
            if '"POST"' in payload:
                def dec(n):
                    t = n.get("t")
                    if t == 10: return {k: dec(v) for k, v in zip(n["p"]["k"], n["p"]["v"])}
                    if t == 9: return [dec(v) for v in n["a"]]
                    if t == 2: return {0: None, 2: True, 3: False}.get(n["s"])
                    return n.get("s")
                data = dec(req.post_data_json["t"])["data"]
                found = [data["body"] if isinstance(data.get("body"), dict) else json.loads(data["body"])]
                posts.append(found[0]); await ok(book.post(found[0])); return
            await ok(book.view()); return
        if re.search(r'"/v2/[^"]+"', payload) and '"POST"' in payload and "funnel" not in payload and "ux" not in payload:
            stray.append(payload[:200]); await route.abort("blockedbyclient"); return
        await route.continue_()
    await context.route("**/*", intercept)
    try:
        await page.goto("http://localhost:8080/?espace=1#manage", wait_until="domcontentloaded")
        panel = page.get_by_role("region", name="Mon carnet du jour")
        await expect(panel).to_be_visible()
        refuse = page.get_by_role("button", name="Tout refuser", exact=True)
        if await refuse.count(): await refuse.click()
        async def tap(loc):
            # The phone's fixed bottom bar can sit over a control at the very bottom of the window: bring it to the middle first.
            await loc.evaluate("e => e.scrollIntoView({ block: 'center' })"); await loc.click()
        fig = lambda label: panel.locator(".cn-figures > div, .cn-accounts > div").filter(has_text=label)
        async def record(button, fill, save="Enregistrer"):
            await panel.get_by_role("button", name=button, exact=True).click()
            form = panel.locator("form.cn-form")
            for label, value in fill: await form.get_by_label(label).fill(value)
            return form
        # Argent de départ 20 000
        await tap(panel.get_by_role("button", name="Autre mouvement", exact=True))
        await tap(panel.get_by_role("button", name="Argent de départ", exact=True))
        form = panel.locator("form.cn-form"); await form.get_by_label("Montant (FCFA)").fill("20000")
        await tap(form.get_by_role("button", name="Enregistrer", exact=True))
        await expect(fig("Caisse")).to_contain_text(re.compile(r"20\s000"))
        # Vente 85 000 dont 60 000 reçus : client exigé
        form = await record("Enregistrer une vente", [("Montant de la vente (FCFA)", "85000"), ("En espèces", "60000")])
        await expect(form.locator(".cn-rest")).to_contain_text(re.compile(r"25\s000"))
        await tap(form.get_by_role("button", name="Enregistrer", exact=True))
        await expect(form.get_by_role("alert")).to_contain_text("nom ou le contact du client")
        who = form.get_by_label("Qui te doit cet argent ? (nom ou téléphone)")
        await expect(who).to_have_attribute("aria-invalid", "true")
        await who.fill("Fatou"); await form.screenshot(path=str(SHOTS / f"{width}_vente.png"))
        await tap(form.get_by_role("button", name="Enregistrer", exact=True))
        # Dépense 32 000
        form = await record("Une dépense", [("Montant de la dépense (FCFA)", "32000")])
        await tap(form.get_by_role("button", name="Enregistrer", exact=True))
        await expect(fig("Vendu aujourd’hui")).to_contain_text(re.compile(r"85\s000"))
        await expect(fig("Reçu aujourd’hui")).to_contain_text(re.compile(r"60\s000"))
        await expect(fig("Reste à recevoir")).to_contain_text(re.compile(r"25\s000"))
        await expect(fig("Caisse")).to_contain_text(re.compile(r"48\s000"))
        print(f"{width} ok 1: cas étalon -> vendu 85 000, reçu 60 000, reste 25 000, caisse 48 000")
        # Relance préparée puis annulée : rien n'est envoyé
        row = panel.get_by_role("listitem").filter(has_text="Fatou").filter(has_text="Préparer une relance")
        await tap(row.get_by_role("button", name="Préparer une relance"))
        await expect(row.get_by_label("Message à envoyer toi-même (tu peux le changer)")).to_have_value(re.compile(r"Bonjour Fatou, il reste 25.000 FCFA"))
        await expect(row.get_by_role("link", name="Ouvrir WhatsApp")).to_have_attribute("href", re.compile(r"^https://wa\.me/\?text="))
        before = len(posts); await tap(row.get_by_role("button", name="Annuler", exact=True))
        assert len(posts) == before
        await expect(fig("Reste à recevoir")).to_contain_text(re.compile(r"25\s000"))
        print(f"{width} ok 2: relance préparée, annulée, créance intacte")
        # Règlement 10 000 puis transfert 8 000
        await tap(row.get_by_role("button", name="Il m’a payé"))
        form = panel.locator("form.cn-form"); await expect(form.get_by_label("Quel client te paie ?")).to_have_value("Fatou")
        await form.get_by_label("Montant reçu (FCFA)").fill("10000"); await tap(form.get_by_role("button", name="Enregistrer", exact=True))
        await expect(fig("Caisse")).to_contain_text(re.compile(r"58\s000")); await expect(fig("Reste à recevoir")).to_contain_text(re.compile(r"15\s000"))
        await tap(panel.get_by_role("button", name="Autre mouvement", exact=True))
        await tap(panel.get_by_role("button", name="Transfert", exact=True))
        form = panel.locator("form.cn-form"); await form.get_by_label("Montant (FCFA)").fill("8000")
        await tap(form.get_by_role("button", name="Enregistrer", exact=True))
        await expect(fig("Caisse")).to_contain_text(re.compile(r"50\s000")); await expect(fig("Mobile Money")).to_contain_text(re.compile(r"8\s000"))
        await expect(fig("Vendu aujourd’hui")).to_contain_text(re.compile(r"85\s000"))
        print(f"{width} ok 3: règlement -> caisse 58 000, créance 15 000 ; transfert -> 50 000 / 8 000, ventes inchangées")
        # Clôture 49 000 comptés
        form = await record("Clôturer ma journée", [("Argent compté dans la caisse (FCFA)", "49000")])
        await expect(form.locator(".cn-rest")).to_contain_text(re.compile(r"Il manque 1\s000"))
        await form.screenshot(path=str(SHOTS / f"{width}_cloture.png"))
        await tap(form.get_by_role("button", name="Clôturer", exact=True))
        await expect(panel.get_by_text(re.compile(r"manque de 1\s000"))).to_be_visible()
        await expect(fig("Dépensé aujourd’hui")).to_contain_text(re.compile(r"32\s000"))
        await expect(panel.get_by_role("listitem").filter(has_text="Dépense").get_by_role("button", name="Annuler")).to_have_count(0)
        print(f"{width} ok 4: clôture -> manque de 1 000 affiché, dépenses toujours 32 000, journée protégée")
        assert len({p["clientRef"] for p in posts}) == len(posts) == 6, [p["kind"] for p in posts]
        overflow = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert overflow <= 1, f"débordement {overflow}"
        small = await panel.locator(".cn-actions .c5-btn, .cn-form input, .cn-choice .c5-opt").evaluate_all("els => els.filter(e => e.getBoundingClientRect().height < 43.5 && e.offsetParent).map(e => e.textContent || e.getAttribute('type'))")
        assert not small, small
        await panel.screenshot(path=str(SHOTS / f"{width}_carnet.png"))
        assert not errors, errors
        assert not stray, stray
        print(f"{width} ok 5: 6 envois distincts, aucun débordement, cibles ≥ 44 px, aucune erreur ni écriture réelle")
    except Exception:
        print("FAILED at", page.url, "posts", [p["kind"] for p in posts]); print((await page.locator("body").aria_snapshot())[:5000]); print(errors[:5], stray[:3])
        await page.screenshot(path=str(SHOTS / "failure.png")); raise
    await context.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for w in [int(x) for x in sys.argv[1:]] or (1280, 390): await run(browser, w)
        await browser.close()
asyncio.run(main())
