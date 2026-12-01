// SAMPLE DATA. Answers, amounts and quotes are placeholders, not real policy text.
import type { Answer, Citation, Language } from '../types'
import { getDocument } from './documents'

export type AnswerKey = 'bank' | 'capital' | 'tax' | 'filing' | 'momo'
export type Outcome = AnswerKey | 'none' | 'error'

export type MockAnswer = Answer & { simple_text: string }

function cite(id: number, docId: string, pages: string, language: Language, excerpt: string): Citation {
  const d = getDocument(docId)
  if (!d) throw new Error(`Unknown mock document ${docId}`)
  return {
    id,
    doc_id: d.id,
    document_title: d.title,
    institution: d.institution,
    legal_status: d.legal_status,
    pages,
    language,
    excerpt,
    publication_date: d.publication_date,
    effective_date: d.effective_date,
    is_current: d.is_current,
    source_url: d.source_url,
  }
}

export const ANSWERS: Record<AnswerKey, MockAnswer> = {
  bank: {
    status: 'answered',
    language: 'en',
    warnings: [],
    text: 'To open a personal bank account, you need a valid ID: your national ID card, or a passport if you are not a Rwandan citizen [1]. Before opening the account, the bank must confirm who you are and where you live. This check is called customer due diligence [1]. Some banks also offer a basic account with fewer requirements for people on low incomes [2].',
    simple_text: 'Bring your ID card or passport [1]. The bank checks who you are and where you live before it opens your account [1]. Some banks have a simple account that needs fewer papers [2].',
    citations: [
      cite(1, 'bnr-aml-2023', '12-13', 'en', "Before establishing a business relationship, a bank shall identify the customer and verify that identity using a valid national identity card or, for non-citizens, a valid passport, and shall obtain proof of the customer's residential address."),
      cite(2, 'bnr-deposit-2022', '4', 'en', 'Banks are encouraged to offer a basic deposit account with simplified opening requirements to support access to financial services for low-income customers.'),
    ],
  },
  capital: {
    status: 'answered',
    language: 'fr',
    warnings: ['conflicting_sources'],
    text: "Selon le règlement de 2022, une banque commerciale doit disposer d'un capital minimum libéré de 20 milliards de francs rwandais [1]. Une note explicative plus ancienne de la BNR indique 5 milliards [2]. Les deux documents sont listés ci-dessous : vérifiez les pages citées ou contactez la BNR.",
    simple_text: 'Le règlement récent demande 20 milliards de francs rwandais [1]. Un document plus ancien parle de 5 milliards [2]. Vérifiez auprès de la BNR.',
    citations: [
      cite(1, 'bnr-capital-2022', '7', 'fr', 'Le capital minimum libéré exigé pour obtenir une licence de banque commerciale est fixé à vingt milliards de francs rwandais (20 000 000 000 FRW).'),
      cite(2, 'bnr-licensing-2018', '3', 'fr', "Toute banque commerciale doit justifier d'un capital minimum de cinq milliards de francs rwandais au moment de la demande de licence."),
    ],
  },
  tax: {
    status: 'answered',
    language: 'rw',
    warnings: [],
    text: "Ubucuruzi buto busora umusoro ku nyungu buri mwaka [1]. Iyo igicuruzwa cy'umwaka kitarenze urugero rwagenwe n'itegeko, bushobora guhitamo gutanga umusoro w'igipimo kimwe aho gusora ku nyungu nyayo [1]. Iyo igicuruzwa kirenze urugero rwa TVA, bugomba kwiyandikisha ku musoro ku nyongeragaciro (TVA) [2].",
    simple_text: 'Ubucuruzi buto butanga umusoro ku nyungu [1]. Niba ugurisha byinshi, wiyandikisha no kuri TVA [2].',
    citations: [
      cite(1, 'rra-income-2018', '18-19', 'en', 'A taxpayer whose annual turnover does not exceed the threshold set by this Law may elect to pay a flat or lump-sum tax instead of tax on actual profit.'),
      cite(2, 'rra-smallbiz-2024', '6', 'en', 'A business must register for VAT once its turnover exceeds the registration threshold in any twelve-month period.'),
    ],
  },
  filing: {
    status: 'answered',
    language: 'en',
    warnings: ['relies_on_outdated'],
    text: 'Annual income tax returns must be filed, and the tax paid, by 31 March of the year after the tax period [1]. The guide this comes from has been replaced by a 2024 edition, so confirm the date there before you file.',
    simple_text: 'File and pay your yearly income tax by 31 March [1]. Check the newest guide to be sure.',
    citations: [
      cite(1, 'rra-filing-2021', '5', 'en', 'The annual income tax declaration shall be filed and the tax due paid not later than 31 March of the year following the tax period.'),
    ],
  },
  momo: {
    status: 'answered',
    language: 'en',
    warnings: ['relies_on_proposal'],
    text: "Today, mobile money providers set their own transfer fees, but they must publish them and give customers notice before any change [1]. A draft policy from MINECOFIN proposes a cap on fees for small transfers [2]. That draft may not be in force, so each provider's published fees still apply.",
    simple_text: 'Each provider sets its own fees and must tell you before changing them [1]. The government has proposed a limit on fees for small transfers, but it is not a rule yet [2].',
    citations: [
      cite(1, 'bnr-momo-2021', '9', 'en', 'A mobile money service provider shall publish all applicable fees and charges and shall notify customers at least thirty days before any change takes effect.'),
      cite(2, 'minecofin-payments-2025', '14', 'en', 'It is proposed that charges on person-to-person transfers below an amount to be set by the Central Bank be capped, subject to stakeholder consultation.'),
    ],
  },
}

/** Rough keyword routing so typed questions reach a sample answer. */
export function matchOutcome(question: string): Outcome {
  const q = question.toLowerCase()
  if (/capital|imari shingiro/.test(q)) return 'capital'
  if (/deadline|filing|file my|déclaration|declaration|itariki/.test(q)) return 'filing'
  if (/tax|impôt|impot|taxe|umusoro|misoro|tva|vat/.test(q)) return 'tax'
  if (/mobile|momo|fee|frais/.test(q)) return 'momo'
  if (/bank|banque|banki|account|compte|konti/.test(q)) return 'bank'
  return 'none'
}
