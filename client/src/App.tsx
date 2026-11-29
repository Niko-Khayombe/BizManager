import { useEffect, useState } from 'react'
import { Boxes } from 'lucide-react'
import AuthScreen from './components/AuthScreen'
import Dashboard from './components/Dashboard'
import WorkspaceScreen from './components/WorkspaceScreen'
import ThemeToggle from './components/ThemeToggle'
import { api, type AuthUser, type BusinessMembership } from './lib/api'

type Theme = 'light' | 'dark'

function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [memberships, setMemberships] = useState<BusinessMembership[]>([])
  const [selectedMembership, setSelectedMembership] = useState<BusinessMembership | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)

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
        await refreshBusinesses()
      } catch {
        localStorage.removeItem('bizmanager_token')
        localStorage.removeItem('bizmanager_user')
        setUser(null)
      } finally {
        setCheckingSession(false)
      }
    }

    void restoreSession()
  }, [])

  async function handleAuthenticated(token: string, authenticatedUser: AuthUser) {
    localStorage.setItem('bizmanager_token', token)
    localStorage.setItem('bizmanager_user', JSON.stringify(authenticatedUser))
    setUser(authenticatedUser)
    await refreshBusinesses()
  }

  function handleLogout() {
    localStorage.removeItem('bizmanager_token')
    localStorage.removeItem('bizmanager_user')
    setUser(null)
    setMemberships([])
    setSelectedMembership(null)
  }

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
