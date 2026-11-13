<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Sankofa One
- Client record forms use mounted controlled fields in short guided steps with a final review; optional document details stay expandable. Why: reduce cognitive load without changing validation or submission authorization.
- All business writes go through the single `sankofaApi` server function (src/one/api.functions.ts → engine.server.ts), which checks membership/role before using the admin client; tables only allow member SELECT via RLS. Why: keeps the original server-side validation rules un-bypassable.
- Audit rows and stored documents are immutable (DB triggers). Why: hash-chained evidence trail from the source app.
- Country contexts use a shared browser-safe country pack module, and the engine validates country selection; packs are preparatory and cannot authorize external operations. Why: country-specific presentation must not imply regulatory approval.
- Formalization approvals go only through staff review; complete contracts/invoices are auto-approved server-side with random staff spot-checks. Why: minimal human review without client self-approval.
- The African visual layer is imported after the legacy layout CSS and uses semantic tokens from global styles; generated imagery is bundled locally. Why: preserve working workflows while consistently theming the existing interfaces.
- Formalization uses shared preparatory checks and server-owned review/deposit/evidence fields; external proofs are recorded only by staff after documented authenticity checks, never generated as official registrations. Why: distinguish official source documents from internal preparation and preserve the evidence trail.
- Payments go through JoonaPay: amounts come only from the server price list in src/one/payments.ts; the webhook verifies X-Webhook-Signature (HMAC-SHA256) then re-fetches the payment from JoonaPay before changing status. Why: client or webhook bodies cannot be trusted for amounts or status.
- The public legal simulator is deterministic (src/one/simulator.ts) and versioned; the AI assistant only explains. Why: legal recommendations must be reproducible and reviewable.
- Contract value validation is shared by drafts, submission and PDF generation; Ivorian templates cannot be submitted for other countries. Why: prevent incomplete contracts and unsupported national-law claims.
- Offline (V5.4): no private HTML/API cached in clear, no auto-replayed writes; only an opt-in per-account encrypted vault (src/one/offlineVault.ts, mirrored by public/offline.js) synced manually via the idempotent engine sync/commit endpoint (rules in offlineSync.ts). Why: no leaks on shared devices, no duplicates.
- Record mutations use revision checks; database triggers append serialized audit evidence within each mutation transaction. Why: preserve approved states and prevent concurrent audit forks.
- Payment preparation and finalization use service-only transactional database functions; finalization includes referral rewards and notifications. Why: reserve first-payment discounts once and keep confirmed payments terminal.
- ID card/passport OCR (src/one/identity.functions.ts) only proposes values the client confirms before they are stored. Why: AI reading is not an identity verification.
- Electronic signatures append a certificate page and are stored as a new immutable "Signés" document via the engine sign endpoint (owner only, consent required). Why: the original stays intact and any change after signing is detectable.
- Publisher legal info, contacts and social links live in src/one/legal.ts and feed the shared SiteFooter and legal pages. Why: one source for company details.
- Lease estimates and lease clauses share one fee calculation. Why: consistent fees.
- Public DGI portal buttons share TaxPortalLinks; they never imply active tax certification or API access. Why: keep official destinations consistent across simulator, formalization and management.
- Every country choice uses CountrySearchSelect (bundled flag graphics, search rules in src/one/countrySearch.ts over the generated local catalogue countryData.ts); values stay ISO 3166-1 alpha-2, residence pickers may list every country while registration and phone-code pickers stay on the platform countries the server accepts. Why: emoji flags render inconsistently, pickers must work offline, and the server only validates platform countries.
- Email signup asks only first name, last name, email and password (shared Zod schema + profile-creation trigger); phone numbers are linked through the WhatsApp code flow, and the signup confirmation message is identical whether or not the address already has an account. Why: one contact channel per method and no account enumeration.
- Android/iOS use Capacitor shells loading the hosted HTTPS app; keep SSR and authorization server-side, with no bundled secrets or duplicated backend. Why: preserve existing workflows without pretending the server app is a static native bundle.
- National presentation separates authority identification from source-scoped document requirements; Ivorian regulatory quotes are CI-only. Sankofa FCFA prices are shown in the national currency via treaty pegs or a dated published daily rate marked indicative (src/one/countryPresentation.ts, exchange.functions.ts). Why: show local amounts without passing off a market rate as an official tariff.
- Shared body and heading font tokens govern public and client screens, with an Arabic fallback; legacy layout font overrides must use these tokens. Why: preserve consistent typography across languages and screens.
- Dashboard readiness score, deadlines, fiscal calendar and invoice pilot come from the browser-safe deterministic module src/one/insights.ts over workspace data. Why: one reproducible rule set; the score is an internal indicator, not certification.
- Module access requires first a formalization at OFFICIAL_PROOF_RECORDED, then a qualifying subscription paid for that same business (shared rules in src/one/payments.ts, enforced in the engine); admins bypass via has_role. Why: clients cannot unlock modules from the browser.
- Alerts derive from audit actions (src/one/alerts.ts); Djeli acts only via the confirmed allowlist in src/one/djeliActions.ts, prefills need submit confirmation; admin country scope (ALL/CI global) is src/one/adminScope.ts, enforced in the engine. Why: consent, country isolation.
- Creation pack drafts come from the expert library: routing and official CEPICI links in src/one/cepiciLibrary.ts, Word templates embedded in src/one/libraryTemplates.server.ts filled server-side (libraryPack.server.ts) without inventing missing values; official CEPICI originals are linked, never copied. Why: authentic forms stay with the authority, Sankofa drafts stay marked non-official.
- Partner access (notaries, lawyers, accountants, brokers, marketplaces…) is a partner_applications row reviewed only by global admins through the engine; approval requires confirming the professional registration was checked. Why: regulated professions must be verified before acting for clients.
- Djeli defaults to the country's official language (officialLang) and offers only that country's traditional languages; the assistant prompt is country-scoped. Why: never transpose one country's process to another.
- The legal register (associates, decisions) is the `registry` record kind in the Secure module, with cap table, treasury and back-office steering computed by pure modules (insights.ts, adminStats.ts). Why: reuse existing record permissions, audit and subscription gating.
- Djeli contract review runs through the engine contract-review endpoint (subscription-gated, country-scoped prompt) and AI answers pass normalizeReview (src/one/contractReview.ts), stripping verdicts and appending the not-legal-advice notice. Why: AI flags risks but must never certify a contract.
- Automated-agent access is decided by the pure botAccess() in src/lib/botAccess.ts (used by securityMiddleware, tested in src/test/bot-access.test.ts) and mirrored in public/robots.txt: training crawlers stay blocked, ChatGPT reading agents get only an explicit GET/HEAD public-page allowlist. Why: let ChatGPT read public pages without opening APIs, private or tokenised routes.
- The sitemap (src/lib/sitemap.ts) is built only from the botAccess public-page allowlist and platform country pages, on the primary public URL. Why: search engines must never be pointed at API, private or tokenised routes.
