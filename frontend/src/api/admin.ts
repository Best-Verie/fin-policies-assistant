// Admin endpoints. Every call needs the signed-in user's token.
import type { AdminDocument, Language, Role, TeamMember } from '../types'
import { api } from './client'

export type Session = { token: string; user: TeamMember }

export const login = (email: string, password: string) => api<Session>('/api/auth/login', { json: { email, password } })

export const logout = (token: string) => api<void>('/api/auth/logout', { method: 'POST', token })

export const me = (token: string) => api<TeamMember>('/api/auth/me', { token })

export const inviteDetails = (inviteToken: string) =>
  api<{ name: string; email: string }>(`/api/auth/invite/${encodeURIComponent(inviteToken)}`)

export const acceptInvite = (inviteToken: string, password: string) =>
  api<Session>('/api/auth/accept-invite', { json: { token: inviteToken, password } })

export const adminDocuments = (token: string) => api<AdminDocument[]>('/api/admin/documents', { token })

export const uploadDocument = (token: string, form: FormData) =>
  api<{ id: string; status: string }>('/api/admin/documents', { form, token })

export const deleteDocument = (token: string, id: string) =>
  api<void>(`/api/admin/documents/${encodeURIComponent(id)}`, { method: 'DELETE', token })

export const listTeam = (token: string) => api<TeamMember[]>('/api/admin/users', { token })

export const inviteMember = (token: string, body: { name: string; email: string; role: Role; review_languages: Language[] }) =>
  api<{ user: TeamMember; invite_token: string }>('/api/admin/users', { json: body, token })

export const resendInvite = (token: string, id: number) =>
  api<{ invite_token: string }>(`/api/admin/users/${id}/invite`, { method: 'POST', token })

export const updateMember = (token: string, id: number, body: { role?: Role; status?: 'active' | 'deactivated' }) =>
  api<TeamMember>(`/api/admin/users/${id}`, { method: 'PATCH', json: body, token })

export const removeMember = (token: string, id: number) => api<void>(`/api/admin/users/${id}`, { method: 'DELETE', token })

/** Full link an invitee opens to set their password. Built from where the app is served, so nothing is hard-coded. */
export function inviteLink(inviteToken: string): string {
  const { origin, pathname } = window.location
  return `${origin}${pathname}#/accept-invite/${encodeURIComponent(inviteToken)}`
}
