# bpwc-quote-pricing-shim (Cloudflare Worker)

Copy of the Worker live on bluepacificwindowcleaning.com. The main site is a
direct upload to Cloudflare Pages (project `bpwc`) from a laptop build whose
Astro source has not been found, so /quote fixes are applied here.

Routes (zone bluepacificwindowcleaning.com):
- bluepacificwindowcleaning.com/_astro/QuoteForm.astro*  and www.
- bluepacificwindowcleaning.com/quote*  and www.

What it does: swaps in QuoteForm.fixed.js for build hash LHMRTwGV, rewrites the
/quote HTML (brand tokens, Archivo, error slots, failure box above submit, no
sticky bar). Anything it does not recognise passes through untouched.

Remove once the Astro source has the same changes: delete the four routes,
then the Worker. Previous version (pricing only) is in git history of the
dashboard; its logic is kept here as patchRates().
