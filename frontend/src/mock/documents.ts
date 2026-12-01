// SAMPLE DATA. Titles, dates and figures are placeholders, not real policy text.
import type { DocumentSummary } from '../types'

export type MockDocument = DocumentSummary & { chunks: { rw: number; en: number; fr: number } }

export const DOCUMENTS: MockDocument[] = [
  { id: 'bnr-aml-2023', title: 'Regulation on Anti-Money Laundering and Customer Due Diligence', institution: 'BNR', legal_status: 'regulation', publication_date: '2023-01-15', effective_date: '2023-03-01', original_languages: ['en', 'fr', 'rw'], page_count: 46, is_current: true, source_url: 'https://www.bnr.rw', replaced_by: null, chunks: { rw: 118, en: 124, fr: 121 } },
  { id: 'bnr-deposit-2022', title: 'Guideline on Opening and Operating Deposit Accounts', institution: 'BNR', legal_status: 'guideline', publication_date: '2022-06-10', effective_date: '2022-07-01', original_languages: ['en', 'fr'], page_count: 18, is_current: true, source_url: 'https://www.bnr.rw', replaced_by: null, chunks: { rw: 0, en: 41, fr: 39 } },
  { id: 'bnr-capital-2022', title: 'Regulation on Minimum Capital Requirements for Banks', institution: 'BNR', legal_status: 'regulation', publication_date: '2022-09-01', effective_date: '2023-01-01', original_languages: ['en', 'fr', 'rw'], page_count: 32, is_current: true, source_url: 'https://www.bnr.rw', replaced_by: null, chunks: { rw: 77, en: 80, fr: 82 } },
  { id: 'bnr-licensing-2018', title: 'Explanatory Note: Licensing of Commercial Banks', institution: 'BNR', legal_status: 'explanatory', publication_date: '2018-04-20', effective_date: null, original_languages: ['en', 'fr'], page_count: 12, is_current: true, source_url: 'https://www.bnr.rw', replaced_by: null, chunks: { rw: 0, en: 26, fr: 27 } },
  { id: 'rra-income-2018', title: 'Law on Direct Taxes on Income', institution: 'RRA', legal_status: 'law', publication_date: '2018-08-31', effective_date: '2018-09-01', original_languages: ['en', 'fr', 'rw'], page_count: 88, is_current: true, source_url: 'https://www.rra.gov.rw', replaced_by: null, chunks: { rw: 231, en: 240, fr: 236 } },
  { id: 'rra-smallbiz-2024', title: 'Small Business Tax Guide', institution: 'RRA', legal_status: 'explanatory', publication_date: '2024-02-01', effective_date: '2024-02-01', original_languages: ['rw', 'en'], page_count: 24, is_current: true, source_url: 'https://www.rra.gov.rw', replaced_by: null, chunks: { rw: 58, en: 55, fr: 0 } },
  { id: 'rra-filing-2021', title: 'Annual Tax Filing Guide 2021', institution: 'RRA', legal_status: 'guideline', publication_date: '2021-01-10', effective_date: '2021-01-10', original_languages: ['en'], page_count: 20, is_current: false, source_url: 'https://www.rra.gov.rw', replaced_by: 'rra-filing-2024', chunks: { rw: 0, en: 44, fr: 0 } },
  { id: 'rra-filing-2024', title: 'Annual Tax Filing Guide 2024', institution: 'RRA', legal_status: 'guideline', publication_date: '2024-01-08', effective_date: '2024-01-15', original_languages: ['en', 'rw'], page_count: 22, is_current: true, source_url: 'https://www.rra.gov.rw', replaced_by: null, chunks: { rw: 49, en: 47, fr: 0 } },
  { id: 'minecofin-payments-2025', title: 'Draft National Policy on Digital Payment Charges', institution: 'MINECOFIN', legal_status: 'proposal', publication_date: '2025-07-01', effective_date: null, original_languages: ['en'], page_count: 30, is_current: true, source_url: 'https://www.minecofin.gov.rw', replaced_by: null, chunks: { rw: 0, en: 66, fr: 0 } },
  { id: 'bnr-momo-2021', title: 'Regulation Governing Mobile Money Services', institution: 'BNR', legal_status: 'regulation', publication_date: '2021-05-12', effective_date: '2021-06-01', original_languages: ['en', 'fr', 'rw'], page_count: 28, is_current: true, source_url: 'https://www.bnr.rw', replaced_by: null, chunks: { rw: 64, en: 69, fr: 67 } },
  { id: 'cma-cis-2019', title: 'Rules on Collective Investment Schemes', institution: 'CMA', legal_status: 'regulation', publication_date: '2019-11-02', effective_date: '2020-01-01', original_languages: ['en'], page_count: 40, is_current: false, source_url: 'https://www.cma.rw', replaced_by: null, chunks: { rw: 0, en: 93, fr: 0 } },
  { id: 'minecofin-fsdp-2023', title: 'Financial Sector Development Strategy 2023–2028', institution: 'MINECOFIN', legal_status: 'policy', publication_date: '2023-10-01', effective_date: '2023-10-01', original_languages: ['en'], page_count: 64, is_current: true, source_url: 'https://www.minecofin.gov.rw', replaced_by: null, chunks: { rw: 0, en: 150, fr: 0 } },
  { id: 'cma-investor-2024', title: "Investor Guide to Rwanda's Capital Market", institution: 'CMA', legal_status: 'explanatory', publication_date: '2024-05-20', effective_date: null, original_languages: ['en', 'fr', 'rw'], page_count: 16, is_current: true, source_url: 'https://www.cma.rw', replaced_by: null, chunks: { rw: 35, en: 33, fr: 34 } },
]

export function getDocument(id: string | null | undefined): MockDocument | undefined {
  return id ? DOCUMENTS.find((d) => d.id === id) : undefined
}

export const INSTITUTION_URLS: Record<string, string> = {
  BNR: 'https://www.bnr.rw',
  RRA: 'https://www.rra.gov.rw',
  MINECOFIN: 'https://www.minecofin.gov.rw',
  CMA: 'https://www.cma.rw',
}
