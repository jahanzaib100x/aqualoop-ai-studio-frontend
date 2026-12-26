/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { API_BASE_URL, ApiRequestError, fetchUserSites } from '../services/apiClient'
import { isSupabaseConfigured, supabase } from '../services/supabaseClient'
import type { SitesListResponse } from '../types/api'
import { selectPrimarySites } from '../utils/siteSelection'

type SiteSummary = SitesListResponse['sites'][number]

interface AuthContextValue {
  isConfigured: boolean
  session: Session | null
  user: User | null
  sites: SiteSummary[]
  activeSite: SiteSummary | null
  setActiveSiteId: (siteId: string) => void
  authLoading: boolean
  authError: string | null
  sessionExpired: boolean
  syntheticPreviewMode: boolean
  enterSyntheticPreview: () => void
  exitSyntheticPreview: () => void
  signIn: (email: string, password: string) => Promise<boolean>
  signInWithDemoRole: (role: 'manager' | 'resident') => Promise<boolean>
  signOut: () => Promise<void>
  refreshSites: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sites, setSites] = useState<SiteSummary[]>([])
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured)
  const [authError, setAuthError] = useState<string | null>(null)
  const [sessionExpired, setSessionExpired] = useState<boolean>(false)
  const [syntheticPreviewMode, setSyntheticPreviewMode] = useState<boolean>(
    !isSupabaseConfigured,
  )

  const loadSites = useCallback(async (accessToken: string) => {
    try {
      const res = await fetchUserSites(accessToken)
      const primarySites = selectPrimarySites(res.sites)
      setSites(primarySites)
      const preferredDefault =
        primarySites.find((s) => s.mode === 'simulation') ||
        primarySites.find((s) => s.mode === 'real') ||
        primarySites[0]
      setActiveSiteId((prev) =>
        prev && primarySites.some((s) => s.id === prev) ? prev : preferredDefault?.id || null,
      )
      setAuthError(null)
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        setSessionExpired(true)
        setAuthError('Your session has expired or is invalid. Please sign in again.')
        setSession(null)
        setSites([])
        if (supabase) {
          await supabase.auth.signOut()
        }
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to load authorized sites from API.',
        )
      }
    }
  }, [])

  // Restore existing session on mount & listen for Supabase auth state changes
  useEffect(() => {
    if (!supabase) {
      return
    }

    let mounted = true

    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!mounted) return
        if (error) {
          setAuthError(error.message)
          setAuthLoading(false)
          return
        }
        setSession(data.session)
        if (data.session?.access_token) {
          setSyntheticPreviewMode(false)
          await loadSites(data.session.access_token)
        }
        if (mounted) setAuthLoading(false)
      })
      .catch(() => {
        if (mounted) setAuthLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)

      if (event === 'SIGNED_OUT') {
        setSites([])
        setActiveSiteId(null)
        return
      }

      if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') &&
        nextSession?.access_token
      ) {
        setSessionExpired(false)
        setSyntheticPreviewMode(false)
        await loadSites(nextSession.access_token)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [loadSites])

  const signIn = async (email: string, password: string): Promise<boolean> => {
    if (!supabase) {
      setAuthError(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local.',
      )
      return false
    }

    setAuthLoading(true)
    setAuthError(null)
    setSessionExpired(false)

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error || !data.session) {
      setAuthError(error?.message || 'Sign-in failed.')
      setAuthLoading(false)
      return false
    }

    setSession(data.session)
    setSyntheticPreviewMode(false)
    await loadSites(data.session.access_token)
    setAuthLoading(false)
    return true
  }

  const signInWithDemoRole = async (role: 'manager' | 'resident'): Promise<boolean> => {
    if (!supabase) {
      setAuthError(
        'Supabase is not configured. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
      )
      return false
    }

    setAuthLoading(true)
    setAuthError(null)
    setSessionExpired(false)

    try {
      const response = await fetch(`${API_BASE_URL.replace(/\/+$/, '')}/auth/demo-login`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role }),
      })

      if (!response.ok) {
        let message = `Demo sign-in failed (HTTP ${response.status}).`
        try {
          const parsed = (await response.json()) as { error?: { message?: string } }
          if (parsed?.error?.message) {
            message = parsed.error.message
          }
        } catch {
          // Ignore non-JSON error body
        }
        setAuthError(message)
        setAuthLoading(false)
        return false
      }

      const tokens = (await response.json()) as {
        access_token?: string
        refresh_token?: string
      }
      if (!tokens.access_token || !tokens.refresh_token) {
        setAuthError('Demo sign-in response did not include session tokens.')
        setAuthLoading(false)
        return false
      }

      const { data, error } = await supabase.auth.setSession({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
      })
      if (error || !data.session) {
        setAuthError(error?.message || 'Unable to establish demo session.')
        setAuthLoading(false)
        return false
      }

      setSession(data.session)
      setSyntheticPreviewMode(false)
      await loadSites(data.session.access_token)
      setAuthLoading(false)
      return true
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Network error during server-side demo sign-in.',
      )
      setAuthLoading(false)
      return false
    }
  }

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut()
    }
    setSession(null)
    setSites([])
    setActiveSiteId(null)
    setAuthError(null)
    setSessionExpired(false)
  }

  const refreshSites = async () => {
    if (session?.access_token) {
      await loadSites(session.access_token)
    }
  }

  const enterSyntheticPreview = () => {
    setSyntheticPreviewMode(true)
  }

  const exitSyntheticPreview = () => {
    setSyntheticPreviewMode(false)
  }

  const activeSite = sites.find((s) => s.id === activeSiteId) || sites[0] || null

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        session,
        user: session?.user ?? null,
        sites,
        activeSite,
        setActiveSiteId,
        authLoading,
        authError,
        sessionExpired,
        syntheticPreviewMode,
        enterSyntheticPreview,
        exitSyntheticPreview,
        signIn,
        signInWithDemoRole,
        signOut,
        refreshSites,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
