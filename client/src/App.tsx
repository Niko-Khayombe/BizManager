import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { Boxes } from 'lucide-react'
import AuthScreen from './components/AuthScreen'
import Dashboard from './components/Dashboard'
import WorkspaceScreen from './components/WorkspaceScreen'
import ThemeToggle from './components/ThemeToggle'
import { api, type AuthUser, type Business, type BusinessMembership } from './lib/api'

type Theme = 'light' | 'dark'

function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [memberships, setMemberships] = useState<BusinessMembership[]>([])
  const [selectedMembership, setSelectedMembership] = useState<BusinessMembership | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [sessionRetry, setSessionRetry] = useState(0)

  const [theme, setTheme] = useState<Theme>(() => {
    return localStorage.getItem('bizmanager_theme') === 'dark' ? 'dark' : 'light'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('bizmanager_theme', theme)
  }, [theme])

  function toggleTheme() {
    setTheme((current) => current === 'dark' ? 'light' : 'dark')
  }

  async function refreshBusinesses() {
    const response = await api.get<BusinessMembership[]>('/businesses')
    const businessMemberships = response.data

    setMemberships(businessMemberships)

    if (businessMemberships.length === 1) {
      setSelectedMembership(businessMemberships[0])
    } else {
      setSelectedMembership(null)
    }
  }

  useEffect(() => {
    async function restoreSession() {
      const token = localStorage.getItem('bizmanager_token')

      if (!token) {
        setCheckingSession(false)
        return
      }

      try {
        const response = await api.get<{
          user: { userId: string; email: string }
        }>('/auth/profile')

        const savedUser = localStorage.getItem('bizmanager_user')
        const previousUser = savedUser ? JSON.parse(savedUser) as AuthUser : null

        const restoredUser: AuthUser = {
          id: response.data.user.userId,
          email: response.data.user.email,
          name: previousUser?.name || response.data.user.email.split('@')[0],
        }

        setUser(restoredUser)
        localStorage.setItem('bizmanager_user', JSON.stringify(restoredUser))
        setSessionError('')
        await refreshBusinesses()
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 401) {
          localStorage.removeItem('bizmanager_token')
          localStorage.removeItem('bizmanager_user')
          setUser(null)
          setSessionError('')
        } else {
          console.error('Could not restore session:', error)
          setSessionError(
            'We could not connect to BizManager. Check your internet connection and try again.',
          )
        }
      } finally {
        setCheckingSession(false)
      }
    }

    void restoreSession()
  }, [sessionRetry])

  async function handleAuthenticated(token: string, authenticatedUser: AuthUser) {
    localStorage.setItem('bizmanager_token', token)
    localStorage.setItem('bizmanager_user', JSON.stringify(authenticatedUser))
    setUser(authenticatedUser)
    await refreshBusinesses()
  }

  function handleBusinessUpdated(updatedBusiness: Business) {
    setSelectedMembership((current) =>
      current ? { ...current, business: updatedBusiness } : current,
    )
    setMemberships((current) =>
      current.map((membership) =>
        membership.business.id === updatedBusiness.id
          ? { ...membership, business: updatedBusiness }
          : membership,
      ),
    )
  }

  function handleLogout() {
    localStorage.removeItem('bizmanager_token')
    localStorage.removeItem('bizmanager_user')
    setUser(null)
    setMemberships([])
    setSelectedMembership(null)
    setSessionError('')
  }

  useEffect(() => {
    function handleUnauthorized() {
      handleLogout()
    }

    window.addEventListener('bizmanager:unauthorized', handleUnauthorized)

    return () => {
      window.removeEventListener('bizmanager:unauthorized', handleUnauthorized)
    }
  }, [])

  let screen

  if (checkingSession) {
    screen = (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Boxes size={25} />
          </div>
          <p className="text-sm text-slate-500">Loading BizManager...</p>
        </div>
      </div>
    )
  } else if (sessionError) {
    screen = (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Boxes size={25} />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Connection problem</h1>
          <p className="mt-2 text-sm text-slate-600">{sessionError}</p>
          <button
            onClick={() => {
              setSessionError('')
              setCheckingSession(true)
              setSessionRetry((current) => current + 1)
            }}
            className="mt-6 w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Retry connection
          </button>
          <button
            onClick={handleLogout}
            className="mt-3 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Return to sign in
          </button>
        </div>
      </div>
    )
  } else if (!user) {
    screen = <AuthScreen onAuthenticated={handleAuthenticated} />
  } else if (!selectedMembership) {
    screen = (
      <WorkspaceScreen
        memberships={memberships}
        onSelect={setSelectedMembership}
        onCreated={refreshBusinesses}
      />
    )
  } else {
    screen = (
      <Dashboard
        user={user}
        business={selectedMembership.business}
        onLogout={handleLogout}
        onSwitchBusiness={() => setSelectedMembership(null)}
        onBusinessUpdated={handleBusinessUpdated}
      />
    )
  }

  return (
    <>
      {screen}
      <ThemeToggle theme={theme} onToggle={toggleTheme} />
    </>
  )
}

export default App
