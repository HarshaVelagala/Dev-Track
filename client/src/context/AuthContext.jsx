import { useCallback, useEffect, useMemo, useState } from 'react'
import { getCurrentUser, login as loginRequest, register as registerRequest } from '../services/authApi'
import { AuthContext } from './authContextValue'
const TOKEN_KEY = 'devtrack-token'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(sessionStorage.getItem(TOKEN_KEY)))

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY)
    setToken(null)
    setUser(null)
    setLoading(false)
  }, [])

  useEffect(() => {
    const expireSession = () => logout()
    window.addEventListener('devtrack-session-expired', expireSession)
    return () => window.removeEventListener('devtrack-session-expired', expireSession)
  }, [logout])

  useEffect(() => {
    if (!token) {
      return
    }
    let active = true
    getCurrentUser()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser)
      })
      .catch(() => {
        if (active) logout()
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [token, logout])

  const acceptSession = useCallback((result) => {
    sessionStorage.setItem(TOKEN_KEY, result.token)
    setToken(result.token)
    setUser(result.user)
    return result
  }, [])

  const login = useCallback(async (credentials) => (
    acceptSession(await loginRequest(credentials))
  ), [acceptSession])

  const register = useCallback(async (details) => (
    acceptSession(await registerRequest(details))
  ), [acceptSession])

  const value = useMemo(() => ({
    token, user, loading, login, register, logout,
  }), [token, user, loading, login, register, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
