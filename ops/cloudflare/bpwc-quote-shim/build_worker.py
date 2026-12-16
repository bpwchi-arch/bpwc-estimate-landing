"""Builds the Cloudflare Worker that applies the approved /quote fixes on top of
the Pages build. Same transforms as live/patch_quote.py, all-or-nothing."""
import json, re
from pathlib import Path

W = Path('/home/claude/work')
fixed_js = (W / 'live' / 'QuoteForm.fixed.js').read_text()
patch_py = (W / 'live' / 'patch_quote.py').read_text()
css = re.search(r'BRAND_CSS = """(.*?)"""', patch_py, re.S).group(1)
css = css.replace("url(/fonts/archivo-latin-wdth-normal.woff2)",
                  "url(https://cdn.jsdelivr.net/npm/@fontsource-variable/archivo@5.3.1/files/archivo-latin-wdth-normal.woff2)")

# [old, new] literal replacements, applied in order; every one must match exactly once.
R = [
  ['</head>', css + '</head>'],
  ['<body class="min-h-dvh flex flex-col">', '<body class="on-quote min-h-dvh flex flex-col">'],
  ['<div class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2', '<div class="mobile-cta-bar fixed inset-x-0 bottom-0 z-40 grid grid-cols-2'],
  ['<p class="eyebrow">Free quote</p> <h1 class="mt-3', '<h1 class="mt-0'],
  ['<input id="qf-name" name="name" class="input" type="text" autocomplete="name" required minlength="2">',
   '<input id="qf-name" name="name" class="input" type="text" autocomplete="name" autocapitalize="words" enterkeyhint="next" required aria-describedby="qf-name-error"><p id="qf-name-error" class="field-error" hidden></p>'],
  ['<input id="qf-phone" name="phone" class="input" type="tel" autocomplete="tel" inputmode="tel" required minlength="10" placeholder="(808) 555-0100">',
   '<input id="qf-phone" name="phone" class="input" type="tel" autocomplete="tel-national" inputmode="tel" enterkeyhint="next" required placeholder="808 555 0100" aria-describedby="qf-phone-error"><p id="qf-phone-error" class="field-error" hidden></p>'],
  ['<input id="qf-address" name="address" class="input" type="text" autocomplete="street-address" required placeholder="Street, town, ZIP (unit # if condo)">',
   '<input id="qf-address" name="address" class="input" type="text" autocomplete="street-address" autocapitalize="words" enterkeyhint="next" required placeholder="Street, town, ZIP (unit # if condo)" aria-describedby="qf-address-error"><p id="qf-address-error" class="field-error" hidden></p>'],
  ['<input id="qf-email" name="email" class="input" type="email" autocomplete="email">',
   '<input id="qf-email" name="email" class="input" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" enterkeyhint="next" aria-describedby="qf-email-error"><p id="qf-email-error" class="field-error" hidden></p>'],
  ['<input id="qf-days" name="preferred_days" class="input" type="text"', '<input id="qf-days" name="preferred_days" class="input" type="text" autocapitalize="sentences"'],
  ['<ul id="photo-previews"', '<p id="qf-photos-error" class="field-error" hidden></p> <ul id="photo-previews"'],
  ['<label for="qf-photos" class="btn-primary w-full cursor-pointer">', '<label for="qf-photos" class="btn-primary w-full cursor-pointer" aria-describedby="qf-photos-error">'],
  ['/_astro/QuoteForm.astro_astro_type_script_index_0_lang.LHMRTwGV.js', '/_astro/QuoteForm.astro_astro_type_script_index_0_lang.LHMRTwGV.js?v=nsu-2026-12-15'],
]

worker = r"""/**
 * bpwc-quote-pricing-shim  (updated 2026-12-15)
 *
 * The BPWC site is a direct upload to Cloudflare Pages from Austin's laptop, and
 * that Astro source has not been found, so live fixes ride on this Worker.
 *
 * 1. Pricing (2026-12-01): rewrites the old rate card in the QuoteForm script.
 * 2. No Slop UI form fixes (2026-12-15, approved by Austin):
 *    - serves the rebuilt QuoteForm script (inline field errors, distinct
 *      offline/server failures, phone formatting; new rates included)
 *    - rewrites /quote HTML: brand tokens + Archivo, error slots under each
 *      field, failure box above the submit button, no sticky bar on /quote.
 *
 * Every change is guarded: the script swap happens only for the exact build
 * hash LHMRTwGV, and the HTML rewrite only when every expected snippet is
 * found once. A new deploy of the site therefore passes through untouched.
 * REMOVE once the same changes are in the Astro source.
 */
const KNOWN_SCRIPT = 'QuoteForm.astro_astro_type_script_index_0_lang.LHMRTwGV.js'
const FIXED_JS = __FIXED_JS__
const HTML_EDITS = __HTML_EDITS__

const OLD_RATES =
  'minimumCharge:250,firstTimeMultiplier:1.3,exteriorOnlyFactor:.7,' +
  'perPaneByFloor:{ground:6,second:10,third:20},perSlidingDoorPanel:10,' +
  'perLouverSet:18,perHighInteriorPane:18,perGlassRailing:10,rangeSpread:.15'
const NEW_RATES =
  'minimumCharge:250,firstTimeMultiplier:1.3,exteriorOnlyFactor:.6,' +
  'largeJobThreshold:1e3,largeJobMultiplier:1.1,' +
  'perPaneByFloor:{ground:7,second:12,third:24},perSlidingDoorPanel:12,' +
  'perLouverSet:21,perHighInteriorPane:21,perGlassRailing:10,rangeSpread:.15'
const OLD_CALC = /(\w)&&\((\w)\*=p\.firstTimeMultiplier\),(\w)==="exterior"&&\(\2\*=p\.exteriorOnlyFactor\)/
const NEW_CALC = '$1&&($2*=p.firstTimeMultiplier),$2>p.largeJobThreshold&&($2*=p.largeJobMultiplier),$3==="exterior"&&($2*=p.exteriorOnlyFactor)'

export function patchRates(src) {
  if (src.includes('largeJob')) return { src, patched: false, reason: 'source already has new rates' }
  if (!src.includes(OLD_RATES) || !OLD_CALC.test(src)) return { src, patched: false, reason: 'old patterns not found' }
  return { src: src.replace(OLD_RATES, NEW_RATES).replace(OLD_CALC, NEW_CALC), patched: true }
}

const count = (s, sub) => s.split(sub).length - 1

export function patchQuoteHtml(html) {
  if (!html.includes(KNOWN_SCRIPT)) return { html, patched: false, reason: 'different build' }
  let out = html
  for (const [a, b] of HTML_EDITS) {
    if (count(out, a) !== 1) return { html, patched: false, reason: 'snippet not found: ' + a.slice(0, 40) }
    out = out.replace(a, b)
  }
  // Move the progress bar + failure box above the submit button.
  const m = out.match(/ <div id="form-progress"[\s\S]*?<\/div><\/div> <p id="form-error"[^>]*><\/p>/)
  const btn = '<button type="submit" class="btn-primary w-full text-lg" data-submit>'
  if (!m || count(out, btn) !== 1) return { html, patched: false, reason: 'failure box layout changed' }
  out = out.replace(m[0], '')
  out = out.replace(btn, m[0].replace('role="alert"', 'role="alert" aria-live="assertive"') + ' ' + btn)
  return { html: out, patched: true }
}

export default {
  async fetch(request) {
    const url = new URL(request.url)
    const res = await fetch(request)
    const type = res.headers.get('content-type') || ''
    if (!res.ok) return res
    const headers = new Headers(res.headers)
    headers.delete('content-length')
    headers.delete('etag')

    if (url.pathname.includes('/_astro/QuoteForm.astro') && /javascript/.test(type)) {
      if (url.pathname.endsWith(KNOWN_SCRIPT)) {
        headers.set('x-bpwc-pricing-shim', 'quote-form-2026-12-15')
        return new Response(FIXED_JS, { status: res.status, headers })
      }
      const { src, patched, reason } = patchRates(await res.text())
      headers.set('x-bpwc-pricing-shim', patched ? 'rates-2026-11-26' : `passthrough: ${reason}`)
      return new Response(src, { status: res.status, headers })
    }

    if (/^\/quote\/?$/.test(url.pathname) && /text\/html/.test(type)) {
      const { html, patched, reason } = patchQuoteHtml(await res.text())
      headers.set('x-bpwc-quote-shim', patched ? 'form-2026-12-15' : `passthrough: ${reason}`)
      return new Response(html, { status: res.status, headers })
    }
    return res
  },
}
"""
worker = worker.replace('__FIXED_JS__', json.dumps(fixed_js)).replace('__HTML_EDITS__', json.dumps(R))
(W / 'worker' / 'worker.js').write_text(worker)
print(len(worker))
