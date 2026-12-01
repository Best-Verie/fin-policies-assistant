// Shapes the real answer API will return (see the design brief, section 8).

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
  // Proposed extension: lets the UI link a citation to its library entry.
  doc_id?: string
}

export type AnswerStatus = 'answered' | 'insufficient_evidence' | 'error'

export type Warning = 'relies_on_proposal' | 'relies_on_outdated' | 'conflicting_sources'

export type Answer = {
  status: AnswerStatus
  language: Language
  text: string // contains markers like [1], [2]
  citations: Citation[]
  warnings: Warning[]
  // Extension: "passages" means no LLM wrote this, it lists the best passages.
  mode?: 'generated' | 'passages' | 'none'
}

export type DocumentSummary = {
  id: string
  title: string
  institution: string
  legal_status: LegalStatus
  publication_date: string | null
  effective_date: string | null
  original_languages: Language[]
  page_count: number
  is_current: boolean
  source_url: string | null
  // Proposed extension: id of the document that replaced this one.
  replaced_by?: string | null
}

export type Institution = 'BNR' | 'MINECOFIN' | 'RRA' | 'CMA'
