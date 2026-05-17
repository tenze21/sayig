import { useContext } from 'react'
import { AuthContext } from './auth-context'

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthContext is missing.')
  return auth
}
