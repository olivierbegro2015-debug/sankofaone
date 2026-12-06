"""Preview-only browser regression tests. Run after lovable auth-session --json --self.

Copy this script to /tmp/browser/partner-ci-errors/ before running it.
Every partner response is synthetic; every business mutation is intercepted.
No activation request can reach Cloud. No credentials are printed or saved.
"""
import asyncio
import json
import re
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

ROOT = Path(__file__).parent
SHOTS = ROOT / "screenshots"
APP_ID = "22222222-2222-4222-8222-222222222222"
ADMIN_ID = "11111111-1111-4111-8111-111111111111"
ORG = "DOSSIER FICTIF — TEST APERÇU"


def envelope(result):
    # TanStack's JSON/Seroval envelope, restricted to JSON-compatible test data.
    index = 0

    def encode(value):
        nonlocal index
        if value is None:
            return {"t": 2, "s": 0}
        if isinstance(value, bool):
            return {"t": 2, "s": 2 if value else 3}
        if isinstance(value, str):
            return {"t": 1, "s": value}
        if isinstance(value, (int, float)):
            return {"t": 0, "s": value}
        current = index
        index += 1
        if isinstance(value, list):
            return {"t": 9, "i": current, "a": [encode(v) for v in value], "o": 0}
        return {"t": 10, "i": current, "p": {"k": list(value), "v": [encode(v) for v in value.values()]}, "o": 0}

    wrapped = encode({"result": result, "error": None, "context": {}})
    wrapped["p"]["v"][1] = {"t": 2, "s": 1}
    wrapped["p"]["v"][2]["t"] = 11
    return json.dumps(wrapped)


def candidate(scenario):
    app = {"id": APP_ID, "name": "Partenaire fictif", "email": "test@example.invalid",
           "profession": "editeur_logiciel", "organization": ORG, "country": "CI",
           "registrationNumber": "NON OFFICIEL", "phone": "TEST", "message": None,
           "status": "PENDING", "createdAt": "2026-12-06T00:00:00.000Z",
           "contract": {"status": "DRAFT" if scenario == "unsigned" else "SIGNED", "fileId": None,
                        "signedAt": None, "signerName": "Signataire fictif", "countersignedAt": None}}
    if scenario in ("unsigned", "stale", "activation-conflict"):
        identity = ["CI", "editeur_logiciel", "ANCIEN DOSSIER" if scenario == "stale" else ORG, "NON OFFICIEL"]
        app["verification"] = {"issuer": "REGISTRE FICTIF", "source": "SOURCE FICTIVE",
                               "checkedOn": "2026-12-05", "note": "Test uniquement", "confirmed": True,
                               "identity": json.dumps(identity, ensure_ascii=False, separators=(",", ":")),
                               "checkedBy": ADMIN_ID, "recordedAt": "2026-12-06T00:00:00.000Z"}
    return app


async def run_case(browser, scenario, mobile):
    context = await signed_in_context(browser, **({"viewport": {"width": 507, "height": 489}} if mobile else {}))
    page = await context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    app = candidate(scenario)
    attempts = []
    unexpected = []
    first = True
    pending = asyncio.Event()

    async def intercept(route):
        nonlocal first
        req = route.request
        payload = req.post_data or ""
        paths = re.findall(r'"(/v2/[^"\s]+)"', payload)
        path = paths[0] if paths else ""
        if path.startswith("/v2/admin/partners"):
            if '"POST"' not in payload:
                result = {"ok": False, "status": 503, "code": "UNAVAILABLE", "message": "Liste indisponible — essai fictif."} if scenario == "list-error" else {"ok": True, "result": [app]}
            else:
                attempts.append(path)
                if scenario == "network" and first:
                    first = False
                    await route.abort("failed")
                    return
                if scenario == "pending" and first:
                    pending.set()
                    await asyncio.sleep(0.8)
                if first:
                    first = False
                    status, code, message = {
                        "forbidden": (403, "FORBIDDEN", "Réservé aux administrateurs globaux."),
                        "conflict": (409, "CONCURRENT_UPDATE", "La candidature a changé. Actualise avant de recommencer le contrôle."),
                        "future": (400, "INVALID_INPUT", "La date du contrôle doit être valide et ne peut pas être dans le futur."),
                        "server": (500, "INTERNAL_ERROR", "Enregistrement indisponible — essai fictif."),
                        "pending": (503, "UNAVAILABLE", "Enregistrement indisponible — essai fictif."),
                        "activation-conflict": (409, "CONCURRENT_UPDATE", "La candidature a changé. Actualise avant de décider."),
                    }.get(scenario, (400, "INVALID_INPUT", "Contrôle incomplet — essai fictif."))
                    result = {"ok": False, "status": status, "code": code, "message": message}
                else:
                    # Retry acknowledges only a fictitious control, never an activation.
                    app["verification"] = candidate("activation-conflict")["verification"]
                    result = {"ok": True, "result": {"ok": True}}
            await route.fulfill(status=200, content_type="application/json", headers={"x-tss-serialized": "true"}, body=envelope(result))
            return
        if (path and '"POST"' in payload) or (req.method not in ("GET", "HEAD", "OPTIONS") and "/_serverFn/" not in req.url):
            unexpected.append("blocked mutation")
            await route.abort("blockedbyclient")
            return
        await route.continue_()

    await context.route("**/*", intercept)
    await page.goto("http://localhost:8080/?espace=1#admin", wait_until="networkidle")
    await page.evaluate("sessionStorage.setItem('sankofa-bo-tab','partners')")
    await page.reload(wait_until="networkidle")
    await page.get_by_text("Partenaires professionnels", exact=True).wait_for()
    refuse_cookies = page.get_by_role("button", name="Tout refuser", exact=True)
    if await refuse_cookies.is_visible():
        await refuse_cookies.click()
    if scenario == "list-error":
        await expect(page.get_by_role("alert").filter(has_text="Liste indisponible")).to_be_visible()
        assert not attempts
    else:
        article = page.locator("article").filter(has_text=ORG)
        await expect(article).to_be_visible()
        activate = article.get_by_role("button", name="Activer et contresigner", exact=True)
        save = article.get_by_role("button", name="Enregistrer le contrôle", exact=True)
        if scenario == "activation-conflict":
            await expect(activate).to_be_enabled()
            await activate.click()
            await expect(page.get_by_role("alert").filter(has_text="La candidature a changé")).to_be_visible()
            assert attempts == [f"/v2/admin/partners/{APP_ID}"]
            assert app["status"] == "PENDING"
        elif scenario in ("unsigned", "stale"):
            await expect(activate).to_be_disabled()
            assert not attempts
        else:
            await expect(activate).to_be_disabled()
            await expect(save).to_be_disabled()
            await article.get_by_label("Organisme ou registre consulté").fill("REGISTRE FICTIF")
            await article.get_by_label("Source du contrôle : lien ou référence du justificatif").fill("x" if scenario == "short-source" else "SOURCE FICTIVE")
            await article.get_by_label("Date du contrôle").fill("2099-01-01" if scenario == "future" else "2026-12-05")
            await article.get_by_label("Résultat du contrôle").fill("Test uniquement — aucun contrôle officiel.")
            if scenario == "consent":
                await expect(save).to_be_disabled()
                assert not attempts
            else:
                await article.get_by_label("J’ai vérifié l’inscription ou l’agrément auprès de la source indiquée.").check()
                await save.click()
                if scenario == "short-source":
                    assert not attempts
                    assert not await article.get_by_label("Source du contrôle : lien ou référence du justificatif").evaluate("el => el.validity.valid")
                else:
                    if scenario == "pending":
                        await pending.wait()
                        await expect(article.get_by_role("button", name="Enregistrement…", exact=True)).to_be_disabled()
                        assert len(attempts) == 1
                    await expect(article.get_by_role("alert")).to_be_visible()
                    await expect(activate).to_be_disabled()
                    assert app.get("verification") is None
                    await save.click()
                    await expect(activate).to_be_enabled()
                    await expect(article.get_by_role("checkbox")).not_to_be_checked()
                    assert len(attempts) == 2
                    assert all(path.endswith("/verify") for path in attempts)
        assert app["status"] == "PENDING"
    assert not errors, "Browser runtime error"
    assert not unexpected, "Unexpected mutation blocked; investigate before completion"
    SHOTS.mkdir(parents=True, exist_ok=True)
    await page.get_by_text("Partenaires professionnels", exact=True).scroll_into_view_if_needed()
    await page.screenshot(path=str(SHOTS / f"{'mobile' if mobile else 'desktop'}-{scenario}.png"))
    if scenario == "activation-conflict":
        alert = page.get_by_role("alert").filter(has_text="La candidature a changé")
        await alert.evaluate("el => el.scrollIntoView({block: 'center'})")
        await alert.screenshot(path=str(SHOTS / f"{'mobile' if mobile else 'desktop'}-conflict-alert.png"))
    print("PASS", "mobile" if mobile else "desktop", scenario, "no real writes")
    await context.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for mobile in (False, True):
            for scenario in ("consent", "short-source", "future", "forbidden", "conflict", "server", "network", "pending", "unsigned", "stale", "activation-conflict", "list-error"):
                print("RUN", "mobile" if mobile else "desktop", scenario, flush=True)
                await run_case(browser, scenario, mobile)
        await browser.close()
    print("PASS 24 preview scenarios; all partner writes intercepted; no actual activation")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception as error:
        # Avoid Playwright's raw HTTP diagnostics, which may contain session headers.
        print("FAIL", type(error).__name__, "— preview scenario stopped; no mutation forwarded")
        import traceback
        print([(frame.name, frame.lineno) for frame in traceback.extract_tb(error.__traceback__) if frame.filename == __file__])
        raise SystemExit(1) from None