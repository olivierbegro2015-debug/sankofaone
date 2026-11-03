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
- All business writes go through the single `sankofaApi` server function (src/one/api.functions.ts → engine.server.ts), which checks membership/role before using the admin client; tables only allow member SELECT via RLS. Why: keeps the original server-side validation rules un-bypassable.
- Audit rows and stored documents are immutable (DB triggers). Why: hash-chained evidence trail from the source app.
- Country contexts use a shared browser-safe country pack module, and the engine validates country selection; packs are preparatory and cannot authorize external operations. Why: country-specific presentation must not imply regulatory approval.
- Formalization, contract and invoice approvals go exclusively through the staff review endpoint. Why: clients cannot self-approve professional review.
- The African visual layer is imported after the legacy layout CSS and uses semantic tokens from global styles; generated imagery is bundled locally. Why: preserve working workflows while consistently theming the existing interfaces.
- Formalization uses shared preparatory checks and server-owned review/deposit/evidence fields; external proofs are recorded only by staff after documented human checks, never generated as official registrations. Why: distinguish official source documents from internal preparation and preserve the evidence trail.
- Payments go through CinetPay: amounts come only from the server price list in src/one/payments.ts, and payment status changes only after the notify route re-checks the transaction with CinetPay. Why: client or webhook bodies cannot be trusted for amounts or status.
- The public legal simulator is deterministic (src/one/simulator.ts) and versioned; the AI assistant only explains. Why: legal recommendations must be reproducible and reviewable.
- Kora contract templates live in src/one/kora.ts (browser-safe, versioned) and are rendered server-side to immutable PDFs when a contract is submitted for review. Why: one versioned source for form fields, clauses and legal references.
