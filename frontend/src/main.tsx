import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import PrefsProvider from './app/PrefsProvider.tsx'
import SessionProvider from './app/SessionProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PrefsProvider>
      <SessionProvider>
        <App />
      </SessionProvider>
    </PrefsProvider>
  </StrictMode>,
)
