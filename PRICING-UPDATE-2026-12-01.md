# Calculator pricing update — new rates live 2026-11-26

Source of truth: BPWC_BiddingCalculator_v4 (Google Sheet), 'Window Estimate' + 'Controls' tabs,
and the rulebook PRICING line "NEW RATES LIVE (Austin 11/26/2026)".

| Item                                   | Old   | New   |
|----------------------------------------|-------|-------|
| 1st-floor pane                          | $6    | $7    |
| 2nd-floor pane                          | $10   | $12   |
| 3rd-floor pane                          | $20   | $24   |
| Sliding door / large fixed panel        | $10   | $12   |
| Louvers (per set)                       | $18   | $21   |
| High interior pane                      | $18   | $21   |
| Exterior Only factor (glass only)       | 0.70  | 0.60  |
| Large-job rule (new)                    | none  | Full Service > $1,000 → ×1.10 (before exterior factor) |
| Minimum / first-time / solar / hard-water | $250 / 1.30 / $9 / $250 | unchanged |
| Plan discounts 5/10/15/20%              | unchanged |
| Glass railing (not in the sheet)        | $10   | $10 — Austin to confirm |

Sheet formula mirrored: E37 = subtotal × first-time × IF(subtotal × first-time > 1000, 1.10, 1); E39 = E37 × 0.60.

## 1. Landing page (estimate.bpwchi.com, this repo, Vercel)
Done on branch `pricing-rates-2026-11-26` (commit 5e5ad3d, only src/lib/pricing.ts). Build passes.
Push from the cloud session was refused (Claude GitHub App not installed for bpwchi-arch).
Either install the app and push, or apply the patch locally:
    git am /tmp/claude-0/-home-user/f776ce1f-89d9-58aa-bb92-ea6da9ccd826/scratchpad/pricing-rates-2026-11-26.patch && git push

## 2. Website (bluepacificwindowcleaning.com/quote, Cloudflare Pages project "bpwc", deployed from laptop repo bpwc-live)
Live bundle /_astro/QuoteForm.astro_astro_type_script_index_0_lang.LHMRTwGV.js still has the OLD rates
(6/10/20, slider 10, louvers 18, high 18, factor .7) and no ×1.10 rule.
In bpwc-live, the quote form's pricing object mirrors this repo's src/lib/pricing.ts: apply the same
values as the table above and add, in the calc, after the first-time multiplier and before the exterior factor:
    if (price > 1000) price *= 1.1
Then deploy as usual (wrangler pages deploy → project bpwc). Commit first — production was deployed from a dirty tree.

Optional stop-gap (NOT deployed; the session's permission check blocked it): a Cloudflare Worker that rewrites the
old constants in that one script on the fly. Code + test:
/tmp/claude-0/-home-user/f776ce1f-89d9-58aa-bb92-ea6da9ccd826/scratchpad/shim/worker.js
/tmp/claude-0/-home-user/f776ce1f-89d9-58aa-bb92-ea6da9ccd826/scratchpad/shim/test.mjs
Route: bluepacificwindowcleaning.com/_astro/QuoteForm.astro* (+ www). Passes through untouched once bpwc-live ships the new rates.
