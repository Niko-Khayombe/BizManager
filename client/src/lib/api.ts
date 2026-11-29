import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('bizmanager_token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const url = error.config?.url || ''

    const isAuthRequest =
      url.includes('/auth/login') ||
      url.includes('/auth/register')

    if (status === 401 && !isAuthRequest) {
      localStorage.removeItem('bizmanager_token')
      localStorage.removeItem('bizmanager_user')
      window.dispatchEvent(new Event('bizmanager:unauthorized'))
    }

    return Promise.reject(error)
  },
)

export interface AuthUser {
  id: string
  name: string
  email: string
}

export interface AuthResponse {
  accessToken: string
  tokenType: string
  expiresIn: number
  user: AuthUser
}

export interface Business {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  address?: string | null
  currency: string
}

export interface BusinessMembership {
  membershipId: string
  role: string
  roleKey: string
  business: Business
}
