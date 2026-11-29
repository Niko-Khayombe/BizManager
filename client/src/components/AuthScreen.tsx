import { useState, type FormEvent } from 'react'
import { AxiosError } from 'axios'
import {
  Boxes,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
  Check,
  X,
  ArrowLeft,
} from 'lucide-react'
import { api, type AuthResponse, type AuthUser } from '../lib/api'

interface AuthScreenProps {
  onAuthenticated: (token: string, user: AuthUser) => void
}

type AuthMode = 'login' | 'register' | 'forgot' | 'reset'

const resetToken = new URLSearchParams(window.location.search).get('token') || ''

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(
    resetToken ? 'reset' : 'login',
  )
  const [showPassword, setShowPassword] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [resetRequested, setResetRequested] = useState(false)

  const isRegistering = mode === 'register'
  const isResetting = mode === 'reset'

  const passwordRequirements = [
    { label: 'At least 8 characters', valid: password.length >= 8 },
    { label: 'One uppercase letter (A-Z)', valid: /[A-Z]/.test(password) },
    { label: 'One lowercase letter (a-z)', valid: /[a-z]/.test(password) },
    { label: 'One number (0-9)', valid: /\d/.test(password) },
    {
      label: 'One special symbol (@, #, !, $)',
      valid: /[^A-Za-z0-9\s]/.test(password),
    },
    { label: 'Maximum 72 characters', valid: password.length <= 72 },
  ]

  const isPasswordStrong = passwordRequirements.every((item) => item.valid)
  const passwordStrength = passwordRequirements.filter(
    (item) => item.valid,
  ).length

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode)
    setError('')
    setSuccess('')
    setPassword('')
    setShowPassword(false)
  }

  function getErrorMessage(err: unknown) {
    const axiosError = err as AxiosError<{ message?: string | string[] }>
    const message = axiosError.response?.data?.message

    return Array.isArray(message)
      ? message.join(', ')
      : message || 'Unable to connect. Check that the server is running.'
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if ((isRegistering || isResetting) && !isPasswordStrong) {
      setError('Please meet all password requirements.')
      return
    }

    setLoading(true)

    try {
      if (mode === 'forgot') {
        await api.post('/auth/forgot-password', { email })

        setResetRequested(true)
        setSuccess(
          'If an account exists with that email, password-reset instructions will be sent. Check your inbox.',
        )
        return
      }

      if (isResetting) {
        if (!resetToken) {
          setError('The password-reset link is missing or invalid.')
          return
        }

        const response = await api.post('/auth/reset-password', {
          token: resetToken,
          newPassword: password,
        })

        setSuccess(response.data.message || 'Your password has been reset successfully.')
        window.history.replaceState({}, '', '/')
        setPassword('')
        setMode('login')
        return
      }

      if (isRegistering) {
        await api.post('/auth/register', {
          name,
          email,
          password,
        })
      }

      const response = await api.post<AuthResponse>('/auth/login', {
        email,
        password,
      })

      const { accessToken, user } = response.data

      localStorage.setItem('bizmanager_token', accessToken)
      onAuthenticated(accessToken, user)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const heading = {
    login: 'Welcome back',
    register: 'Create your account',
    forgot: 'Forgot your password?',
    reset: 'Choose a new password',
  }[mode]

  const description = {
    login: 'Sign in to continue to your workspace.',
    register: 'Get started with your BizManager account.',
    forgot: 'Enter your email address and we will send you password-reset instructions.',
    reset: 'Create a new, secure password for your account.',
  }[mode]

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-200">
            <Boxes size={30} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            BizManager
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage your business with confidence.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">{heading}</h2>
          <p className="mt-1 text-sm text-slate-500">{description}</p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mt-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
            >
              {success}
            </div>
          )}

          {!(mode === 'forgot' && resetRequested) && (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {isRegistering && (
                <div>
                  <label
                    htmlFor="name"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <UserRound
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                      minLength={2}
                      maxLength={100}
                      autoComplete="name"
                      placeholder="Your full name"
                      className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              )}

              {mode !== 'reset' && (
                <div>
                  <label
                    htmlFor="email"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                      maxLength={254}
                      autoComplete="email"
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              )}

              {mode === 'login' || isRegistering || isResetting ? (
                <div>
                  <label
                    htmlFor="password"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    {isResetting ? 'New password' : 'Password'}
                  </label>

                  <div className="relative">
                    <LockKeyhole
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                      minLength={isRegistering || isResetting ? 8 : 1}
                      maxLength={72}
                      pattern={
                        isRegistering || isResetting
                          ? '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9\\s]).{8,72}'
                          : undefined
                      }
                      title="Use at least 8 characters with uppercase, lowercase, a number, and a symbol."
                      autoComplete={
                        isRegistering || isResetting
                          ? 'new-password'
                          : 'current-password'
                      }
                      placeholder={
                        isRegistering || isResetting
                          ? 'Create a strong password'
                          : 'Enter your password'
                      }
                      className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-11 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>

                  {(isRegistering || isResetting) && (
                    <div className="mt-3 rounded-lg bg-slate-50 p-3">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-700">
                          Password requirements
                        </p>
                        <span
                          className={`text-xs font-semibold ${
                            isPasswordStrong ? 'text-green-600' : 'text-slate-500'
                          }`}
                        >
                          {isPasswordStrong
                            ? 'Strong password'
                            : `${passwordStrength}/6 completed`}
                        </span>
                      </div>

                      <div className="mb-3 flex gap-1">
                        {passwordRequirements.map((item) => (
                          <div
                            key={item.label}
                            className={`h-1.5 flex-1 rounded-full ${
                              item.valid ? 'bg-green-500' : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="space-y-2">
                        {passwordRequirements.map((item) => (
                          <div
                            key={item.label}
                            className="flex items-center gap-2 text-xs"
                          >
                            {item.valid ? (
                              <Check size={14} className="text-green-600" />
                            ) : (
                              <X size={14} className="text-slate-400" />
                            )}
                            <span
                              className={
                                item.valid ? 'text-green-700' : 'text-slate-500'
                              }
                            >
                              {item.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}

              {mode === 'login' && (
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => changeMode('forgot')}
                    className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  loading ||
                  ((isRegistering || isResetting) && !isPasswordStrong)
                }
                className="w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'register'
                    ? 'Create account'
                    : mode === 'forgot'
                      ? 'Send reset instructions'
                      : mode === 'reset'
                        ? 'Reset password'
                        : 'Sign in'}
              </button>
            </form>
          )}

          <div className="mt-6 text-center text-sm text-slate-500">
            {mode === 'login' || mode === 'register' ? (
              <>
                {isRegistering
                  ? 'Already have an account?'
                  : "Don't have an account?"}{' '}
                <button
                  type="button"
                  onClick={() => changeMode(isRegistering ? 'login' : 'register')}
                  className="font-semibold text-blue-600 hover:text-blue-700"
                >
                  {isRegistering ? 'Sign in' : 'Create account'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  changeMode('login')
                  setResetRequested(false)
                }}
                className="inline-flex items-center gap-2 font-semibold text-blue-600 hover:text-blue-700"
              >
                <ArrowLeft size={16} />
                Back to sign in
              </button>
            )}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          © 2026 BizManager. All rights reserved.
        </p>
      </div>
    </div>
  )
}
