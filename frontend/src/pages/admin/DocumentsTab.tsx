import { useCallback, useEffect, useState, type DragEvent, type FormEvent } from 'react'
import * as adminApi from '../../api/admin'
import { errorText, useAdminCall } from '../../app/useAdminCall'
import { useSession } from '../../app/session'
import { Badge } from '../../components/Badges'
import { RefreshIcon, UploadIcon } from '../../components/Icons'
import { btn, card, cx, field, input, label } from '../../components/ui'
import type { AdminDocument, ProcessingStatus } from '../../types'

const STAGES: ProcessingStatus[] = ['uploaded', 'extracting', 'chunking', 'embedding', 'ready']
const STAGE_LABEL: Record<ProcessingStatus, string> = {
  uploaded: 'Uploaded',
  extracting: 'Extracting text',
  chunking: 'Chunking',
  embedding: 'Embedding',
  ready: 'Ready',
  failed: 'Failed',
}
const LANG_NAMES = { en: 'English', fr: 'French', rw: 'Kinyarwanda' } as const
// Suggestions only: any institution code can be typed.
const KNOWN_INSTITUTIONS = ['BNR', 'MINECOFIN', 'RRA', 'CMA']

const busy = (d: AdminDocument) => d.status !== 'ready' && d.status !== 'failed'

export default function DocumentsTab() {
  const { user } = useSession()
  const call = useAdminCall()
  const [docs, setDocs] = useState<AdminDocument[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const canUpload = user?.role === 'admin' || user?.role === 'editor'
  const canDelete = user?.role === 'admin'

  const load = useCallback(async () => {
    try {
      setDocs(await call(adminApi.adminDocuments))
      setLoadError('')
    } catch (err) {
      setLoadError(errorText(err))
    }
  }, [call])

  useEffect(() => {
    let cancelled = false
    call(adminApi.adminDocuments).then(
      (d) => !cancelled && setDocs(d),
      (err) => !cancelled && setLoadError(errorText(err)),
    )
    return () => {
      cancelled = true
    }
  }, [call])

  // While anything is processing, refresh every few seconds.
  const processing = docs?.some(busy) ?? false
  useEffect(() => {
    if (!processing) return
    const timer = setInterval(load, 3000)
    return () => clearInterval(timer)
  }, [processing, load])

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const dropped = e.dataTransfer.files?.[0]
    if (dropped) setFile(dropped)
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!file) {
      setMessage({ text: 'Choose a PDF first.', error: true })
      return
    }
    const form = e.currentTarget
    const data = new FormData(form)
    data.set('file', file)
    data.set('is_current', data.get('is_current') ? 'true' : 'false')
    for (const key of ['publication_date', 'effective_date', 'version', 'source_url', 'superseded_by']) {
      if (!data.get(key)) data.delete(key)
    }
    setUploading(true)
    setMessage(null)
    try {
      await call((token) => adminApi.uploadDocument(token, data))
      setMessage({ text: `Uploaded ${file.name}. Processing has started.`, error: false })
      setFile(null)
      form.reset()
      await load()
    } catch (err) {
      setMessage({ text: errorText(err), error: true })
    } finally {
      setUploading(false)
    }
  }

  const remove = async (id: string) => {
    try {
      await call((token) => adminApi.deleteDocument(token, id))
      setConfirmDelete(null)
      await load()
    } catch (err) {
      setMessage({ text: errorText(err), error: true })
    }
  }

  const ready = (docs ?? []).filter((d) => d.status === 'ready')

  return (
    <>
      <p className="mt-4 mb-0 max-w-[660px] text-[16.5px] text-muted">
        {canUpload
          ? 'Add a source PDF and its details. It becomes searchable once processing reaches Ready.'
          : 'Documents the assistant can cite. Reviewers can see them but not upload or delete.'}
      </p>
      <div className={cx('mt-5 grid items-start gap-5', canUpload && 'xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]')}>
        {canUpload && (
          <form className={card} onSubmit={submit}>
            <label
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={cx(
                'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-7 text-center focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus',
                dragOver ? 'border-primary bg-primary-soft' : 'border-line bg-bg hover:border-primary hover:bg-primary-soft',
              )}
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <UploadIcon />
              </span>
              <strong className="[overflow-wrap:anywhere]">{file ? file.name : 'Drop a PDF here or click to choose'}</strong>
              <span className="text-sm text-muted">{file ? 'Fill in the details below, then upload.' : 'PDF with a text layer (not a scan)'}</span>
              <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>

            <div className="mt-4.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className={cx(field, 'sm:col-span-2')}>
                <label htmlFor="a-title" className={label}>
                  Title
                </label>
                <input id="a-title" name="title" required minLength={3} className={input} />
              </div>
              <div className={field}>
                <label htmlFor="a-inst" className={label}>
                  Institution
                </label>
                <input id="a-inst" name="institution" required list="institutions" placeholder="e.g. BNR" className={input} />
                <datalist id="institutions">
                  {KNOWN_INSTITUTIONS.map((i) => (
                    <option key={i} value={i} />
                  ))}
                </datalist>
              </div>
              <div className={field}>
                <label htmlFor="a-type" className={label}>
                  Document type
                </label>
                <select id="a-type" name="legal_status" required className={input}>
                  <option value="law">Law</option>
                  <option value="regulation">Regulation</option>
                  <option value="policy">Policy</option>
                  <option value="guideline">Guideline</option>
                  <option value="proposal">Proposal</option>
                  <option value="explanatory">Explanatory</option>
                </select>
              </div>
              <div className={field}>
                <label htmlFor="a-pub" className={label}>
                  Publication date
                </label>
                <input id="a-pub" name="publication_date" type="date" className={input} />
              </div>
              <div className={field}>
                <label htmlFor="a-eff" className={label}>
                  Effective date
                </label>
                <input id="a-eff" name="effective_date" type="date" className={input} />
              </div>
              <div className={field}>
                <label htmlFor="a-ver" className={label}>
                  Version
                </label>
                <input id="a-ver" name="version" placeholder="optional" className={input} />
              </div>
              <div className={field}>
                <label htmlFor="a-url" className={label}>
                  Source URL
                </label>
                <input id="a-url" name="source_url" type="url" placeholder="https://" className={input} />
              </div>
              <fieldset className="m-0 border-0 p-0 sm:col-span-2">
                <legend className={cx(label, 'mb-1.5 p-0')}>Original languages</legend>
                <div className="flex flex-wrap gap-x-4.5 gap-y-1">
                  {(['en', 'fr', 'rw'] as const).map((l) => (
                    <label key={l} className="flex min-h-10 cursor-pointer items-center gap-2.5">
                      <input type="checkbox" name="original_languages" value={l} className="h-[18px] w-[18px] accent-primary" />
                      <span>{LANG_NAMES[l]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className={field}>
                <span className={label}>Status</span>
                <label className="flex min-h-10 cursor-pointer items-center gap-2.5">
                  <input type="checkbox" name="is_current" defaultChecked className="h-[18px] w-[18px] accent-primary" />
                  <span>Is current (in force)</span>
                </label>
              </div>
              <div className={field}>
                <label htmlFor="a-sup" className={label}>
                  Superseded by
                </label>
                <select id="a-sup" name="superseded_by" className={input}>
                  <option value="">Nothing (latest version)</option>
                  {ready.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-4.5 flex flex-wrap items-center gap-3">
              <button type="submit" disabled={uploading} className={cx(btn.primary, btn.md)}>
                {uploading ? 'Uploading…' : 'Upload and process'}
              </button>
              {message && (
                <span role="status" className={cx('text-sm font-semibold', message.error ? 'text-err' : 'text-ok')}>
                  {message.text}
                </span>
              )}
            </div>
          </form>
        )}

        <section className={card}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-lg font-bold">Processing</h2>
            <button type="button" className={cx(btn.ghost, btn.sm)} onClick={load} aria-label="Refresh">
              <RefreshIcon size={16} />
            </button>
          </div>
          {loadError && (
            <p className="mt-3 mb-0 text-sm text-err" role="alert">
              {loadError}
            </p>
          )}
          {docs === null && !loadError && <p className="mt-3 mb-0 text-sm text-muted">Loading…</p>}
          {docs?.length === 0 && <p className="mt-3 mb-0 text-sm text-muted">No documents yet.</p>}
          <ul className="mt-3 flex list-none flex-col gap-3 p-0">
            {(docs ?? []).map((d) => {
              const stage = STAGES.indexOf(d.status)
              const failed = d.status === 'failed'
              return (
                <li key={d.id} className="rounded-xl border border-line bg-bg px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[14.5px] font-semibold [overflow-wrap:anywhere]">{d.title}</span>
                    <Badge tone={failed ? 'err' : d.status === 'ready' ? 'ok' : 'neutral'}>{STAGE_LABEL[d.status]}</Badge>
                  </div>
                  <p className="m-0 text-xs text-muted [overflow-wrap:anywhere]">{d.source_file}</p>
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded bg-surface-2" aria-hidden="true">
                    <span
                      className={cx('block h-full rounded transition-[width] duration-400', failed ? 'bg-err' : 'bg-primary')}
                      style={{ width: `${failed ? 100 : (Math.max(stage, 0) / 4) * 100}%` }}
                    />
                  </div>
                  {failed && <p className="mt-2 mb-0 text-[13.5px] text-err">{d.failure_reason}</p>}
                  {canDelete && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {confirmDelete === d.id ? (
                        <>
                          <span className="text-sm text-err">Delete this document and its passages? This can't be undone.</span>
                          <button type="button" className={cx(btn.danger, btn.sm)} onClick={() => remove(d.id)}>
                            Delete
                          </button>
                          <button type="button" className={cx(btn.ghost, btn.sm)} onClick={() => setConfirmDelete(null)}>
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button type="button" className={cx(btn.ghost, btn.sm)} onClick={() => setConfirmDelete(d.id)} aria-label={`Delete ${d.title}`}>
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <h2 className="mt-8 mb-0 text-lg font-bold">Processed documents</h2>
      <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[780px] border-collapse text-sm">
          <caption className="sr-only">Processed documents with passage counts per language</caption>
          <thead>
            <tr className="bg-surface-2 text-left text-[12.5px] text-muted">
              <th scope="col" className="px-3.5 py-2.5 font-bold">Title</th>
              <th scope="col" className="px-3.5 py-2.5 font-bold">Institution</th>
              <th scope="col" className="px-3.5 py-2.5 font-bold">Status</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-bold">rw</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-bold">en</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-bold">fr</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-bold">Total</th>
            </tr>
          </thead>
          <tbody>
            {ready.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3.5 py-4 text-center text-muted">
                  Nothing processed yet.
                </td>
              </tr>
            )}
            {ready.map((d) => (
              <tr key={d.id} className="border-t border-line align-top">
                <td className="px-3.5 py-2.5">{d.title}</td>
                <td className="px-3.5 py-2.5">{d.institution}</td>
                <td className="px-3.5 py-2.5">
                  <Badge tone={d.is_current ? 'ok' : 'warn'}>{d.is_current ? 'Ready' : 'Ready · outdated'}</Badge>
                </td>
                <td className="px-3.5 py-2.5 text-right tabular-nums">{d.chunks.rw}</td>
                <td className="px-3.5 py-2.5 text-right tabular-nums">{d.chunks.en}</td>
                <td className="px-3.5 py-2.5 text-right tabular-nums">{d.chunks.fr}</td>
                <td className="px-3.5 py-2.5 text-right font-bold tabular-nums">{d.chunks.rw + d.chunks.en + d.chunks.fr}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
