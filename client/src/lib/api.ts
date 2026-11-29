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
