import { createContext } from 'react'
import type { User } from '../types'

export type AuthContextValue = {
  token: string
  user: User | null
  savedSignatureUrl: string
  sessionStatus: string
  setSessionStatus: (value: string) => void
  setSession: (token: string, user: User) => void
  clearSession: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
