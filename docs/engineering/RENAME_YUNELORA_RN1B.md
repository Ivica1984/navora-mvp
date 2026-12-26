# RN-1b – «Yunelora» in all visible app texts

**Owner:** `eng` · **Status:** IMPLEMENTED on branch `feature/rn-1b-yunelora-texts` (draft PR), not merged · **Basis:** founder FE-155 (rename, five answers), FE-159 (RN-1b in full before F1-FOCUS), `po` contract approval 2026-12-09 15:39 on [#2364](https://github.com/Ivica1984/navora-mvp/issues/2364) · **Stacks on:** RN-1a (#2367, merged `3d2b1f82`), F1-CORR (#2382, merged `61c923e5`).

Only the product name changes. No function, rule, permission, layout, style, flow or technical identifier changes.

## 1. Changed (IMPLEMENTED)

Found with the guard `tests/unit/rn-1b-visible-name.test.ts` on `61c923e5` (red: 42 hits; the contract inventory named 41, it missed `features/work/rules.ts:24` «… NAVORA schickt nichts automatisch …», which is in the same notice and is changed too).

| Where a person reads it | File:line (on `61c923e5`) |
|---|---|
| Browser tab title and description | `app/layout.tsx:10,11` (now `PRODUCT_NAME`) |
| Sign-in heading «Bei Yunelora anmelden» and lead line «Yunelora-Zugang» | `(auth)/login/page.tsx:19` (now `PRODUCT_NAME`), `:22` |
| `/admin` denied text, invitation note | `admin/admin-client.tsx:92,395` |
| Analytics step spans lead | `analytics/step-spans.tsx:26` |
| `/field` cover card | `field/cover-section.tsx:65,100` |
| `/heim` (rule gaps, absence, classes, minimum staffing, assign hint) | `heim/page.tsx:400,1215,1299,1316,1481,1482` |
| `/intake` | `intake/intake-client.tsx:306,326` |
| Contract end notice | `features/contract-end/rules.ts:158` |
| Home plan texts | `features/home-plan/rules.ts:225,312,1242,1245` |
| Invoice label, send hint, price label | `features/invoices/rules.ts:9,127,130` |
| Order offer hint, order list caps | `features/orders/offer-rules.ts:103`, `features/orders/rules.ts:41,52` |
| Push text and its description; service worker text and notification title | `features/push/rules.ts:8,35`, `public/sw.js:3,11` |
| Reach rule | `features/reach/rules.ts:53` |
| Signal page notes | `features/signals/rules.ts:243`, `features/signals/run-health.ts:46` |
| Working-time notice (five paragraphs, two headings) | `features/work/rules.ts:21,22,23,24,26,40,43` |
| `/operations` next step of «Bezugspflege ohne Zugang» (database) | migration `20261021000222`, row `exception_rules.successor_needed.next_step` |

`src/lib/brand.ts` holds `PRODUCT_NAME = "Yunelora"` for the name-only places (title, sign-in heading). Full sentences keep the literal word so that `uxa` reviews and tests assert whole sentences (contract, `po` answer 2). The sidebar keeps its RN-1a literal (not touched again, as contracted).

## 2. Kept on purpose (with reason)

- **Export header line** `features/work/rules.ts:314` `# NAVORA Arbeitszeit <Monat> …`: founder answer 2 (b), content, columns and format of the export stay unchanged; only the file name changed in RN-1a. On the RN-3 residual list. The guard allows exactly this text and fails if it disappears silently.
- **Technical identifiers (FE-155 (4)):** push tag `navora-signal` (`public/sw.js:13`), `NAVORA_MIGRATION`, `NAVORA_CI_FAKE_CALLS`, `navora-staging`, `…@navora.test` accounts (founder answer 1), setting keys `navora.*`, advisory lock keys, cron job names, historical migrations (0092 not rewritten), generated `database.types.ts`.
- **Code comments** (never shown): unchanged, listed for RN-3.
- **Test titles** that name the old word as a description (`hd1`, `hd3a`, …): not product text.
- **Working-time notice version** `work1-notice-v3`: unchanged. Only the name changes, the information content is the same (the precedent of the `po` decision noted at `NOTICE_VERSION`). Consequence: a nurse who has already confirmed the notice is not asked to read it again. The comment at `NOTICE_HEADINGS` asks for one `lca` look on any other wording of these lines; the contract set gate `uxa` only. Question to `po` in the ready report.

## 3. Tests

- Guard (new): `tests/unit/rn-1b-visible-name.test.ts`, TypeScript parser over all string literals, template parts and JSX text of `src/**/*.{ts,tsx}` and `public/sw.js`; whole-word match on «NAVORA»/«Navora», so identifiers never match.
- Existing assertions changed to the new full sentence with the same matcher (none weakened): e2e `auth`, `bk-b1s-reach`, `contract-end`, `push` (2), `ux1` (2); unit `bk-b1s-uxr209-reach-rule`, `bk-c2-offer-states`, `bk-f-invoice-rules`, `contract-end-rules`, `hd-pen-hand-f1-f1`, `push-rules`, `ux1-contrast` (now also forbids «NAVORA» on the sign-in page), `ux1-field-order` (3), `work-rules` (2; CSV header assertion unchanged).
- New: e2e `auth.spec.ts` browser title «Yunelora»; pgTAP 227 (new text, no rule text with the old name, idempotent update, RLS and grants unchanged); `staging-smoke` sign-in step asserts «Bei Yunelora anmelden» and the title.
- `ui-screenshots` are CI artifacts, not committed baselines: nothing to update; the job takes the changed screens at 390 and 1440 px.
