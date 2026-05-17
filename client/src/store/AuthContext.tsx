import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { API_BASE_URL } from '../config/constants'
import { request } from '../services/api'
import type { User } from '../types'
import { AuthContext, type AuthContextValue } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(() => localStorage.getItem('sayig_token') ?? '')
  const [user, setUser] = useState<User | null>(null)
  const [savedSignatureUrl, setSavedSignatureUrl] = useState('')
  const [sessionStatus, setSessionStatus] = useState('')

  useEffect(() => {
    if (!token) return

    request<{ user: User }>('/auth/me', {
      headers: { authorization: `Bearer ${token}` },
    })
      .then((data) => setUser(data.user))
      .catch(() => {
        localStorage.removeItem('sayig_token')
        setToken('')
        setUser(null)
        setSavedSignatureUrl('')
      })
  }, [token])

  useEffect(() => {
    if (!token || !user?.hasSignatureImage) return undefined

    let objectUrl = ''

    fetch(`${API_BASE_URL}/users/me/signature-image`, {
      headers: { authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load signature image.')
        return response.blob()
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        setSavedSignatureUrl(objectUrl)
      })
      .catch(() => setSavedSignatureUrl(''))

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [token, user?.hasSignatureImage])

  const authValue = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      savedSignatureUrl,
      sessionStatus,
      setSessionStatus,
      setSession(nextToken, nextUser) {
        localStorage.setItem('sayig_token', nextToken)
        setToken(nextToken)
        setUser(nextUser)
        setSavedSignatureUrl('')
      },
      clearSession() {
        localStorage.removeItem('sayig_token')
        setToken('')
        setUser(null)
        setSavedSignatureUrl('')
        setSessionStatus('')
      },
    }),
    [savedSignatureUrl, sessionStatus, token, user],
  )

  return <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
}
