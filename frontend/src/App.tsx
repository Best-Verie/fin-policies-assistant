import { useState } from 'react'
import { usePrefs } from './app/prefs'
import { useRoute } from './app/router'
import { useConversation } from './app/useConversation'
import AppShell from './components/AppShell'
import SourceViewer from './components/SourceViewer'
import AboutPage from './pages/AboutPage'
import AcceptInvitePage from './pages/AcceptInvitePage'
import AdminPage from './pages/AdminPage'
import AskPage from './pages/AskPage'
import { DocumentDetailPage, DocumentsPage } from './pages/DocumentsPage'
import LandingPage from './pages/LandingPage'
import type { Citation } from './types'

export default function App() {
  const route = useRoute()
  const { lang } = usePrefs()
  // Lives here so the conversation survives moving between screens.
  const conversation = useConversation(lang)
  const [viewing, setViewing] = useState<Citation | null>(null)

  if (route.name === 'landing') return <LandingPage />

  let page
  switch (route.name) {
    case 'ask':
      page = <AskPage conversation={conversation} onViewSource={setViewing} />
      break
    case 'documents':
      page = <DocumentsPage />
      break
    case 'document':
      page = <DocumentDetailPage id={route.id} />
      break
    case 'about':
      page = <AboutPage />
      break
    case 'admin':
      page = <AdminPage tab={route.tab} />
      break
    case 'accept-invite':
      page = <AcceptInvitePage token={route.token} />
      break
  }

  return (
    <AppShell route={route}>
      {page}
      {viewing && <SourceViewer citation={viewing} onClose={() => setViewing(null)} />}
    </AppShell>
  )
}
