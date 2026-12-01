// Hash routing (#/ask, #/documents/...) so the build works on any static
// host without server rewrite rules.
import { useEffect, useState } from 'react'

export type Route =
  | { name: 'landing' }
  | { name: 'ask' }
  | { name: 'documents' }
  | { name: 'document'; id: string }
  | { name: 'about' }
  | { name: 'admin'; tab: 'documents' | 'users' }
  | { name: 'accept-invite'; token: string }

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '') || '/'
  const parts = path.split('/').filter(Boolean)
  switch (parts[0]) {
    case undefined:
      return { name: 'landing' }
    case 'ask':
      return { name: 'ask' }
    case 'documents':
      return parts[1] ? { name: 'document', id: decodeURIComponent(parts[1]) } : { name: 'documents' }
    case 'about':
      return { name: 'about' }
    case 'admin':
      return { name: 'admin', tab: parts[1] === 'users' ? 'users' : 'documents' }
    case 'accept-invite':
      return parts[1] ? { name: 'accept-invite', token: decodeURIComponent(parts[1]) } : { name: 'landing' }
    default:
      return { name: 'landing' }
  }
}

export function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const onChange = () => {
      setHash(window.location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return parseRoute(hash)
}

export function href(path: string): string {
  return `#${path}`
}

export function navigate(path: string): void {
  window.location.hash = path
}
