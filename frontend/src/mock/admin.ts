// SAMPLE DATA for the admin screens. Names and emails are made up.
import type { Language } from '../types'

export type Role = 'admin' | 'editor' | 'reviewer'
export type MemberStatus = 'active' | 'invited' | 'deactivated'

export type TeamMember = {
  id: string
  name: string
  email: string
  role: Role
  status: MemberStatus
  last: string
  reviews: Language[]
  you?: boolean
}

export const TEAM: TeamMember[] = [
  { id: 'u1', name: 'Aline Uwase', email: 'aline.uwase@example.rw', role: 'admin', status: 'active', last: 'Today, 09:12', reviews: [], you: true },
  { id: 'u2', name: 'Jean Bosco Niyonzima', email: 'jb.niyonzima@example.rw', role: 'editor', status: 'active', last: 'Yesterday', reviews: [] },
  { id: 'u3', name: 'Claudine Mukamana', email: 'c.mukamana@example.rw', role: 'reviewer', status: 'active', last: '3 days ago', reviews: ['rw'] },
  { id: 'u4', name: 'Patrick Habimana', email: 'p.habimana@example.rw', role: 'editor', status: 'invited', last: 'Invited 18 Nov 2026', reviews: [] },
  { id: 'u5', name: 'Diane Ingabire', email: 'd.ingabire@example.rw', role: 'reviewer', status: 'active', last: 'Last week', reviews: ['fr', 'rw'] },
  { id: 'u6', name: 'Eric Mugisha', email: 'e.mugisha@example.rw', role: 'editor', status: 'deactivated', last: '2 months ago', reviews: [] },
]

export const STAGES = ['Uploaded', 'Extracting text', 'Chunking', 'Embedding', 'Ready'] as const

export type QueueItem = { id: string; name: string; stage: number; failed: boolean; reason: string }

export const QUEUE: QueueItem[] = [
  { id: 'q1', name: 'BNR_Monetary_Policy_Statement_2025.pdf', stage: 3, failed: false, reason: '' },
  { id: 'q2', name: 'RRA_Customs_Procedures_scan.pdf', stage: 1, failed: true, reason: 'Scanned PDF needs OCR. No text layer found on any of its 34 pages.' },
  { id: 'q3', name: 'CMA_Listing_Rules_2025.pdf', stage: 2, failed: false, reason: '' },
  { id: 'q4', name: 'MINECOFIN_Budget_Framework_2025-26.pdf', stage: 4, failed: false, reason: '' },
]
