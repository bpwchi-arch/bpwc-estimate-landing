// Blue Pacific Window Cleaning: /quote form script (replaces the <script> in QuoteForm.astro).
// Rebuilt from the live bundle (QuoteForm.astro_astro_type_script_index_0_lang.LHMRTwGV.js),
// pricing logic unchanged. What changed, from the 2026-12 No Slop UI audit:
//   1. Empty or malformed fields get an error right under the field (aria-invalid +
//      aria-describedby), all at once, and the first one gets focus. No browser bubbles.
//   2. The "add 2 photos" error sits beside the photo picker, not under the submit button.
//   3. Send failures have their own box above the submit button, with different copy for
//      offline vs our-server-failed. Raw server text ("Internal error") never shows.
//   4. Errors clear as each field is fixed once someone has tried to send.
//   5. A valid 10-digit phone is formatted as (808) 555-0100 when the field loses focus.

const PRICING = {
  minimumCharge: 250, firstTimeMultiplier: 1.3, exteriorOnlyFactor: 0.6,
  largeJobThreshold: 1000, largeJobMultiplier: 1.1,
  perPaneByFloor: { ground: 7, second: 12, third: 24 },
  perSlidingDoorPanel: 12, perLouverSet: 21, perHighInteriorPane: 21, perGlassRailing: 10,
  rangeSpread: 0.15,
};
const PLANS = [
  { key: 'annual', label: 'Once a year', pct: 5 },
  { key: 'semiannual', label: 'Twice a year', pct: 10 },
  { key: 'quarterly', label: 'Every 3 months', pct: 15 },
  { key: 'bimonthly', label: 'Every 2 months', pct: 20 },
];
const COUNTS = ['groundPanes', 'secondFloorPanes', 'thirdFloorPanes', 'slidingDoorPanels', 'louverSets', 'highInteriorPanes', 'glassRailings'];
const PHONE_DISPLAY = '(808) 207-2939';

const round5 = (n) => Math.round(n / 5) * 5;
function base(c) {
  const p = PRICING;
  return c.groundPanes * p.perPaneByFloor.ground + c.secondFloorPanes * p.perPaneByFloor.second +
    c.thirdFloorPanes * p.perPaneByFloor.third + c.slidingDoorPanels * p.perSlidingDoorPanel +
    c.louverSets * p.perLouverSet + c.highInteriorPanes * p.perHighInteriorPane + c.glassRailings * p.perGlassRailing;
}
function quote(c, service, firstTime = true) {
  let v = base(c);
  if (firstTime) v *= PRICING.firstTimeMultiplier;
  if (v > PRICING.largeJobThreshold) v *= PRICING.largeJobMultiplier;
  if (service === 'exterior') v *= PRICING.exteriorOnlyFactor;
  const point = Math.max(v, PRICING.minimumCharge);
  const low = Math.max(PRICING.minimumCharge, round5(point * (1 - PRICING.rangeSpread)));
  const high = Math.max(low, round5(point * (1 + PRICING.rangeSpread)));
  return { low, high, point, atMinimum: v > 0 && v < PRICING.minimumCharge };
}
function planRange(q, pct) {
  const low = Math.max(PRICING.minimumCharge, round5(q.low * (1 - pct / 100)));
  return { low, high: Math.max(low, round5(q.high * (1 - pct / 100))) };
}
const fmtRange = (q) => (q.atMinimum ? 'Starting at $' + q.low : '$' + q.low.toLocaleString() + ' – $' + q.high.toLocaleString());
const MIN_NOTE = 'This is our $' + PRICING.minimumCharge + " minimum service. It covers standard window cleaning; removing water spots or hard-water stains isn't included. Send a few photos and we'll confirm everything before your clean.";
function breakdown(c) {
  const s = (n) => (n === 1 ? '' : 's');
  const out = [];
  const panes = c.groundPanes + c.secondFloorPanes + c.thirdFloorPanes;
  if (panes) out.push(panes + ' pane' + s(panes) + ' of glass');
  if (c.slidingDoorPanels) out.push(c.slidingDoorPanels + ' sliding door panel' + s(c.slidingDoorPanels));
  if (c.louverSets) out.push(c.louverSets + ' louver set' + s(c.louverSets));
  if (c.highInteriorPanes) out.push(c.highInteriorPanes + ' high interior pane' + s(c.highInteriorPanes));
  if (c.glassRailings) out.push(c.glassRailings + ' glass railing' + s(c.glassRailings));
  return out;
}

const digits = (s) => s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const fmtPhone = (s) => { const d = digits(s); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : s; };

const form = document.getElementById('quote-form');
if (form) {
  const $ = (sel) => form.querySelector(sel);
  const variant = form.dataset.variant;
  const photoInput = $('input[name="photos"]');
  const photoStatus = $('#photo-status');
  const previews = $('#photo-previews');
  const failBox = $('#form-error');
  const progress = $('#form-progress');
  const bar = $('[data-bar]');
  const submitBtn = $('[data-submit]');
  const submitLabel = $('[data-submit-label]');
  const photoLabel = $('[data-photo-label]');
  const minPhotos = Number(form.dataset.minPhotos || 2);
  const maxPhotos = Number(form.dataset.maxPhotos || 12);
  const intent = $('[data-intent]');
  const texting = $('[data-texting]');
  let photos = [];
  let tried = false;

  // ---------- calculator (unchanged behavior) ----------
  if (variant === 'bpwc') {
    const counts = () => Object.fromEntries(COUNTS.map((k) => [k, Math.max(0, Math.min(999, Number($(`#qf-${k}`).value) || 0))]));
    const service = () => ($('input[name="service"]:checked')?.value === 'exterior' ? 'exterior' : 'full');
    const rangeEl = $('[data-range]'), lines = $('[data-range-lines]'), note = $('[data-range-note]');
    const plans = $('[data-plans]'), paths = $('[data-paths]'), serviceHint = $('[data-service-hint]');
    const render = () => {
      const c = counts(), svc = service();
      serviceHint.textContent = svc === 'full' ? 'Inside, outside, screens, frames and tracks.' : 'Outside surfaces only. Screens not included.';
      if (!(base(c) > 0)) {
        rangeEl.textContent = '—'; lines.classList.add('hidden');
        note.textContent = 'Add your panes above to see a price.';
        plans.classList.add('hidden'); paths.hidden = true; return;
      }
      const q = quote(c, svc, true);
      rangeEl.textContent = fmtRange(q);
      lines.innerHTML = breakdown(c).map((l) => `<li>${l}</li>`).join('') +
        `<li>${svc === 'full' ? 'Full service: inside, outside, screens, frames & tracks' : 'Exterior only'}</li>`;
      lines.classList.remove('hidden');
      note.textContent = q.atMinimum ? MIN_NOTE : 'Send photos and we lock in the exact number.';
      $('[data-get-note]')?.classList.remove('hidden');
      if (q.atMinimum) plans.classList.add('hidden');
      else {
        plans.classList.remove('hidden');
        $('[data-plan-range="0"]').textContent = fmtRange(q);
        for (const p of PLANS) $(`[data-plan-range="${p.pct}"]`).textContent = fmtRange(planRange(q, p.pct));
      }
      paths.hidden = false;
    };
    form.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
      const input = document.getElementById(b.dataset.for);
      input.value = String(Math.max(0, (Number(input.value) || 0) + Number(b.dataset.step)));
      render();
    }));
    form.querySelectorAll('[data-count], input[name="service"]').forEach((el) => el.addEventListener('input', render));
    const sections = form.querySelectorAll('[data-path-section]');
    const choose = (path) => {
      intent.value = path;
      sections.forEach((s) => { s.hidden = s.dataset.pathSection !== path; });
      form.querySelectorAll('[data-choose]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.choose === path)));
      const email = $('input[name="email"]'), opt = $('[data-email-opt]');
      email.required = path === 'range_accepted';
      opt.textContent = path === 'range_accepted' ? '(for your estimate)' : '(optional)';
      submitLabel.textContent = path === 'range_accepted' ? 'Schedule me' : 'Send my estimate request';
      if (tried) validate();
      document.getElementById(path === 'range_accepted' ? 'step-schedule' : 'step-photos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    form.querySelectorAll('[data-choose]').forEach((b) => b.addEventListener('click', () => choose(b.dataset.choose)));
    sections.forEach((s) => { s.hidden = s.dataset.pathSection !== 'exact_price'; });
    render();
  }

  form.querySelectorAll('[data-toggle]').forEach((t) => {
    const target = $(t.dataset.toggle);
    const sync = () => { if (target) { target.hidden = !t.checked; if (!t.checked) target.value = ''; } };
    t.addEventListener('change', sync); sync();
  });

  // ---------- field errors: beside the field, never in the failure box ----------
  const needsPhotos = () => intent.value !== 'range_accepted' && !(texting && texting.checked);
  const FIELDS = ['name', 'phone', 'address', 'email', 'photos'];
  const fieldEl = (k) => (k === 'photos' ? $('label[for="qf-photos"]') : $(`[name="${k}"]`));

  function errorsNow() {
    const v = (k) => ($(`[name="${k}"]`)?.value || '').trim();
    const e = {};
    if (!v('name')) e.name = 'Add your name.';
    const d = digits(v('phone'));
    if (!d) e.phone = 'Add your mobile number. Your price comes by text.';
    else if (d.length !== 10) e.phone = `That number has ${d.length} digit${d.length === 1 ? '' : 's'}. Use a 10-digit mobile, like 808 555 0100.`;
    if (!v('address')) e.address = 'Add the address we will be cleaning.';
    const em = v('email'), emailRequired = intent.value === 'range_accepted';
    if (emailRequired && !em) e.email = 'Add your email. Your estimate and dates go there.';
    else if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) e.email = 'That email is missing something. Check the @ and the ending.';
    if (needsPhotos() && photos.length < minPhotos)
      e.photos = photos.length === 0
        ? `Add at least ${minPhotos} photos, or tick "I'm texting my photos" below.`
        : `Add ${minPhotos - photos.length} more photo so we can price every window.`;
    return e;
  }

  function show(errors) {
    for (const k of FIELDS) {
      const slot = document.getElementById(`qf-${k}-error`);
      const el = fieldEl(k);
      if (!slot) continue;
      slot.textContent = errors[k] || '';
      slot.hidden = !errors[k];
      if (el) {
        if (errors[k]) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
      }
    }
  }
  const validate = () => { const e = errorsNow(); show(e); return e; };

  form.addEventListener('input', () => { if (tried) validate(); });
  form.addEventListener('change', () => { if (tried) validate(); });
  const phoneEl = $('[name="phone"]');
  phoneEl.addEventListener('blur', () => { if (digits(phoneEl.value).length === 10) phoneEl.value = fmtPhone(phoneEl.value); });

  // ---------- send failures: their own box, their own words ----------
  const FAIL = {
    offline: ['Your phone looks offline, so nothing was sent.', `Everything you entered is still here. Reconnect and tap Try again, or text your photos to ${PHONE_DISPLAY}.`],
    server: ['Your request did not go through on our end.', `Nothing is wrong with what you entered, and it is all still here. Tap Try again, or text us at ${PHONE_DISPLAY}.`],
  };
  const showFailure = (kind, detail) => {
    const [title, body] = FAIL[kind];
    failBox.innerHTML = '';
    const t = document.createElement('strong'); t.className = 'block'; t.textContent = title;
    const b = document.createElement('span'); b.className = 'mt-1 block font-normal'; b.textContent = detail || body;
    failBox.append(t, b);
    failBox.classList.remove('hidden');
    failBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const hideFailure = () => failBox.classList.add('hidden');

  // ---------- photos (adds on each pick, as before) ----------
  const renderPhotos = () => {
    previews.innerHTML = '';
    photos.forEach((file, i) => {
      const li = document.createElement('li');
      li.className = 'relative aspect-square overflow-hidden rounded-lg border border-black/10 bg-white';
      const img = document.createElement('img');
      img.alt = `Photo ${i + 1}`; img.className = 'h-full w-full object-cover'; img.loading = 'lazy';
      try { img.src = URL.createObjectURL(file); img.onload = () => URL.revokeObjectURL(img.src); } catch {}
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-md bg-black/70 text-white';
      rm.setAttribute('aria-label', `Remove photo ${i + 1}`); rm.textContent = '×';
      rm.addEventListener('click', () => { photos.splice(i, 1); renderPhotos(); if (tried) validate(); });
      li.append(img, rm); previews.append(li);
    });
    const n = photos.length;
    photoStatus.textContent = n === 0 ? `No photos yet. We need at least ${minPhotos} to send an exact price.`
      : n < minPhotos ? `${n} added. Add ${minPhotos - n} more so we can price it exactly.`
      : `${n} photo${n > 1 ? 's' : ''} added.`;
    photoStatus.className = 'text-sm font-medium text-[var(--fg)]';
    photoLabel.textContent = n ? 'Add more photos' : variant === 'bpwc' ? 'Upload photos' : 'Take or choose photos';
  };
  photoInput.addEventListener('change', () => {
    let skipped = 0, over = 0;
    for (const f of Array.from(photoInput.files || [])) {
      if (!/^image\//.test(f.type) && !/\.(heic|heif)$/i.test(f.name)) { skipped++; continue; }
      if (photos.length >= maxPhotos) { over++; continue; }
      photos.push(f);
    }
    photoInput.value = '';
    renderPhotos();
    if (skipped || over) photoStatus.textContent += ` Skipped ${[skipped && `${skipped} file${skipped > 1 ? 's' : ''} that ${skipped > 1 ? 'were' : 'was'} not a photo`, over && `${over} over the ${maxPhotos}-photo limit`].filter(Boolean).join(' and ')}.`;
    if (tried) validate();
  });

  async function shrink(file) {
    if (file.size < 900000) return file;
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size < 2500000) return file;
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.84));
      return blob ? new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch { return file; }
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    hideFailure();
    tried = true;
    const errors = validate();
    const first = FIELDS.find((k) => errors[k]);
    if (first) {
      const el = first === 'photos' ? $('#step-photos') : fieldEl(first);
      if (first !== 'photos') el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    phoneEl.value = fmtPhone(phoneEl.value);
    submitBtn.disabled = true;
    submitLabel.textContent = photos.length ? 'Preparing photos…' : 'Sending…';
    progress.classList.remove('hidden'); bar.style.width = '5%';
    const data = new FormData(form);
    data.delete('photos');
    (await Promise.all(photos.map(shrink))).forEach((f) => data.append('photos', f, f.name));
    submitLabel.textContent = photos.length ? `Sending ${photos.length} photo${photos.length > 1 ? 's' : ''}…` : 'Sending…';
    await new Promise((done) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', form.action);
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) bar.style.width = `${Math.max(5, Math.round((e.loaded / e.total) * 95))}%`; };
      const reset = () => { submitBtn.disabled = false; submitLabel.textContent = 'Try again'; progress.classList.add('hidden'); };
      xhr.onload = () => {
        let body = {};
        try { body = JSON.parse(xhr.responseText); } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && body.ok) {
          bar.style.width = '100%';
          window.location.assign(body.redirect || '/thank-you');
        } else {
          // A 4xx with a message is our own validation talking to the customer; anything else is ours to own.
          const own = xhr.status >= 400 && xhr.status < 500 && typeof body.error === 'string' && body.error.length > 12;
          showFailure('server', own ? body.error : undefined);
          reset();
        }
        done();
      };
      xhr.onerror = () => { showFailure('offline'); reset(); done(); };
      xhr.send(data);
    });
  });

  renderPhotos();
}
