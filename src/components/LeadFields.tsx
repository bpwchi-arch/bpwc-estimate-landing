import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { MessageSquare, Upload, X } from 'lucide-react'

/**
 * Shared pieces for the two lead forms on the landing page (exact price and
 * schedule-at-range). Rules, from the 2026-12 No Slop UI audit:
 *
 *  - Every field has a visible label above it. Placeholders are examples only.
 *  - A field's error sits right under that field, with aria-invalid and
 *    aria-describedby, never in one banner at the bottom.
 *  - "You left something empty" and "we failed to send it" never share
 *    wording, colour treatment or position.
 *  - A failure never clears what the customer typed or picked.
 */

export const digits = (s: string) => s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')

export const formatPhone = (raw: string) => {
  const d = digits(raw)
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : raw.trim()
}

export type FieldErrors = Partial<Record<'name' | 'phone' | 'email' | 'address', string>>

export function validateLead(
  v: { name: string; phone: string; address: string; email: string },
  opts: { emailRequired: boolean }
): FieldErrors {
  const e: FieldErrors = {}
  if (!v.name.trim()) e.name = 'Add your name.'
  const d = digits(v.phone)
  if (!d) e.phone = 'Add your mobile number.'
  else if (d.length !== 10)
    e.phone = `That number has ${d.length} digit${d.length === 1 ? '' : 's'}. Use a 10-digit mobile, like 808 555 0100.`
  const em = v.email.trim()
  if (opts.emailRequired && !em) e.email = 'Add your email. Your estimate and dates go there.'
  else if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) e.email = 'That email is missing something. Check the @ and the ending.'
  if (!v.address.trim()) e.address = 'Add the address we will be cleaning.'
  return e
}

export const FIELD_ORDER: (keyof FieldErrors)[] = ['name', 'phone', 'email', 'address']

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  optional?: boolean
  hint?: string
  error?: string
  field: keyof FieldErrors | 'other'
}

export function TextField({ label, optional, hint, error, field, className, ...input }: FieldProps) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[15px] font-semibold text-pacific">
        {label}
        {optional && <span className="font-normal text-slate-500"> (optional)</span>}
      </label>
      <input
        id={id}
        data-field={field}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`mt-1.5 block w-full rounded-lg border bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-pacific/30 ${
          error ? 'border-danger focus:border-danger' : 'border-slate-300 focus:border-pacific'
        }`}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

/** Name, mobile and address: same keyboards and autofill on both forms. */
export const nameInput = { type: 'text', autoComplete: 'name', autoCapitalize: 'words', enterKeyHint: 'next' } as const
export const phoneInput = {
  type: 'tel',
  inputMode: 'tel',
  autoComplete: 'tel-national',
  enterKeyHint: 'next',
  placeholder: '808 555 0100',
} as const
export const emailInput = {
  type: 'email',
  inputMode: 'email',
  autoComplete: 'email',
  autoCapitalize: 'none',
  spellCheck: false,
  enterKeyHint: 'next',
} as const
export const addressInput = {
  type: 'text',
  autoComplete: 'street-address',
  autoCapitalize: 'words',
  enterKeyHint: 'done',
  placeholder: 'Street, town, ZIP (unit # for condos)',
} as const

const MAX_PHOTOS = 12

export function PhotoPicker({
  photos,
  onChange,
  smsHref,
  phoneDisplay,
  onTextPhotos,
}: {
  photos: File[]
  onChange: (next: File[]) => void
  smsHref: string
  phoneDisplay: string
  onTextPhotos: () => void
}) {
  const id = useId()
  const [skipped, setSkipped] = useState('')
  const [urls, setUrls] = useState<string[]>([])

  useEffect(() => {
    const next = photos.map((f) => URL.createObjectURL(f))
    setUrls(next)
    return () => next.forEach((u) => URL.revokeObjectURL(u))
  }, [photos])

  const add = (list: FileList | null) => {
    const incoming = Array.from(list ?? [])
    const ok = incoming.filter((f) => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name))
    const notPhotos = incoming.length - ok.length
    // A second pick ADDS to the first. It used to replace it, so a customer who
    // chose 2 photos, then 2 more, silently sent only the last 2.
    const merged = [...photos, ...ok]
    const over = Math.max(0, merged.length - MAX_PHOTOS)
    onChange(merged.slice(0, MAX_PHOTOS))
    const notes = [
      notPhotos ? `${notPhotos} file${notPhotos === 1 ? ' was' : 's were'} not a photo` : '',
      over ? `${over} over the ${MAX_PHOTOS}-photo limit` : '',
    ].filter(Boolean)
    setSkipped(notes.length ? `Skipped: ${notes.join(', ')}.` : '')
  }

  return (
    <fieldset className="rounded-xl border border-slate-200 bg-glass/40 p-4">
      <legend className="sr-only">Photos of your home</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-pacific bg-white px-4 py-3 text-[15px] font-semibold text-pacific hover:bg-pacific-50">
          <Upload className="h-4 w-4" aria-hidden />
          {photos.length ? 'Add more photos' : 'Upload photos'}
          <input
            type="file"
            accept="image/*,.heic,.heif"
            multiple
            className="sr-only"
            aria-describedby={`${id}-count`}
            onChange={(e) => {
              add(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
        <a
          href={smsHref}
          onClick={onTextPhotos}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-[15px] font-semibold text-slate-700 hover:border-pacific"
        >
          <MessageSquare className="h-4 w-4" aria-hidden />
          Text photos instead
        </a>
      </div>
      <p id={`${id}-count`} className="mt-3 text-sm text-slate-700" aria-live="polite">
        {photos.length === 0
          ? 'No photos added. You can still send this and text them to us.'
          : `${photos.length} photo${photos.length === 1 ? '' : 's'} added.`}{' '}
        {skipped && <span className="text-slate-500">{skipped}</span>}
      </p>
      {photos.length > 0 && (
        <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {urls.map((src, i) => (
            <li key={src} className="relative aspect-square overflow-hidden rounded-md border border-slate-200 bg-white">
              <img src={src} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(photos.filter((_, j) => j !== i))}
                aria-label={`Remove photo ${i + 1}`}
                className="absolute right-0.5 top-0.5 flex h-7 w-7 items-center justify-center rounded-md bg-slate-900/75 text-white"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-slate-500">
        Texting? Send them to {phoneDisplay} a few at a time so they come through.
      </p>
    </fieldset>
  )
}

export type SendFailure = 'offline' | 'server' | 'upload'

/** Shown only when sending failed. Never used for empty or invalid fields. */
export function SendFailureNotice({
  kind,
  smsHref,
  phoneDisplay,
}: {
  kind: SendFailure
  smsHref: string
  phoneDisplay: string
}) {
  const textLink = (
    <a href={smsHref} className="font-semibold underline underline-offset-2">
      text us at {phoneDisplay}
    </a>
  )
  const copy: Record<SendFailure, { title: string; body: ReactNode }> = {
    offline: {
      title: 'Your phone looks offline, so nothing was sent.',
      body: <>Everything you entered is still here. Reconnect and tap Try again, or {textLink}.</>,
    },
    upload: {
      title: 'Your photos did not upload.',
      body: (
        <>
          Nothing else was lost. Tap Try again, or remove the photos, send the form, and {textLink} with them.
        </>
      ),
    },
    server: {
      title: 'Your request did not go through on our end.',
      body: <>Nothing is wrong with what you entered, and it is all still here. Tap Try again, or {textLink}.</>,
    },
  }
  return (
    <div role="alert" className="rounded-lg border border-danger/30 bg-danger-bg px-4 py-3 text-sm text-slate-900">
      <p className="font-semibold">{copy[kind].title}</p>
      <p className="mt-1 leading-relaxed">{copy[kind].body}</p>
    </div>
  )
}

export function classifyFailure(err: unknown, stage: 'upload' | 'submit'): SendFailure {
  // fetch() rejects with a TypeError when the request never reached a server.
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || err instanceof TypeError) return 'offline'
  return stage === 'upload' ? 'upload' : 'server'
}

/** Focus and center the first field that has an error. */
export function focusFirstError(root: HTMLElement | null, errors: FieldErrors) {
  const first = FIELD_ORDER.find((k) => errors[k])
  if (!first || !root) return
  const el = root.querySelector<HTMLElement>(`[data-field="${first}"]`)
  el?.focus({ preventScroll: true })
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}
