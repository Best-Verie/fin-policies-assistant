// Shapes returned by the backend API (see the design brief, section 8, plus
// the fields the backend adds for linking documents together).

export type Language = 'en' | 'fr' | 'rw'

export type LegalStatus = 'law' | 'regulation' | 'policy' | 'guideline' | 'proposal' | 'explanatory'

export type Citation = {
  id: number // matches the [1] marker in the answer text
  document_title: string
  institution: string // "BNR" | "MINECOFIN" | "RRA" | "CMA" | ...
  legal_status: LegalStatus
  pages: string // "12-13"
  language: Language // language of the cited passage
  excerpt: string
  publication_date: string | null // "2023-01-15"
  effective_date: string | null
  is_current: boolean
  source_url: string | null
  doc_id?: string | null // library id of the cited document
  original_languages?: Language[]
  replaced_by?: string | null // library id of the newer version
}

export type AnswerStatus = 'answered' | 'insufficient_evidence' | 'error'

export type Warning = 'relies_on_proposal' | 'relies_on_outdated' | 'conflicting_sources'

export type Answer = {
  status: AnswerStatus
  language: Language
  text: string // contains markers like [1], [2]
  citations: Citation[]
  warnings: Warning[]
  // "passages": Gemini was busy, so this lists the best passages instead.
  mode?: 'generated' | 'passages' | 'none'
}

export type DocumentSummary = {
  id: string
  title: string
  institution: string
  legal_status: LegalStatus
  publication_date: string | null
  effective_date: string | null
  version?: string | null
  original_languages: Language[]
  page_count: number
  is_current: boolean
  source_url: string | null
  replaced_by?: string | null
  replaced_by_title?: string | null
}

export type ProcessingStatus = 'uploaded' | 'extracting' | 'chunking' | 'embedding' | 'ready' | 'failed'

export type AdminDocument = DocumentSummary & {
  status: ProcessingStatus
  failure_reason: string | null
  source_file: string
  created_at: string
  updated_at: string
  chunks: { rw: number; en: number; fr: number }
}

export type Role = 'admin' | 'editor' | 'reviewer'

export type TeamMember = {
  id: number
  email: string
  name: string
  role: Role
  status: 'active' | 'invited' | 'deactivated'
  review_languages: Language[]
  created_at: string | null
  last_login_at: string | null
}
