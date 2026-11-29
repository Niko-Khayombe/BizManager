import { useState, type FormEvent } from 'react'
import { AxiosError } from 'axios'
import { Building2, Boxes, Plus, ArrowRight } from 'lucide-react'
import { api, type BusinessMembership } from '../lib/api'

interface WorkspaceScreenProps {
  memberships: BusinessMembership[]
  onSelect: (membership: BusinessMembership) => void
  onCreated: () => Promise<void>
}

export default function WorkspaceScreen({
  memberships,
  onSelect,
  onCreated,
}: WorkspaceScreenProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [currency, setCurrency] = useState('KES')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      await api.post('/businesses', {
        name,
        email: email || undefined,
        phone: phone || undefined,
        address: address || undefined,
        currency,
      })

      setName('')
      setEmail('')
      setPhone('')
      setAddress('')
      await onCreated()
    } catch (err) {
      const axiosError = err as AxiosError<{ message?: string | string[] }>
      const message = axiosError.response?.data?.message
      setError(
        Array.isArray(message)
          ? message.join(', ')
          : message || 'Could not create your business. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white">
            <Boxes size={29} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Choose your workspace</h1>
          <p className="mt-2 text-sm text-slate-500">
            Select a business to continue, or create a new workspace.
          </p>
        </div>

        {memberships.length > 0 && (
          <section className="mb-8">
            <h2 className="mb-3 text-sm font-semibold text-slate-700">Your businesses</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {memberships.map((membership) => (
                <button
                  key={membership.membershipId}
                  onClick={() => onSelect(membership)}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-400 hover:shadow-md"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Building2 size={21} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{membership.business.name}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {membership.role} · {membership.business.currency}
                    </p>
                  </div>
                  <ArrowRight size={17} className="text-slate-400" />
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Plus size={20} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Create a business</h2>
              <p className="text-xs text-slate-500">Set up a new business workspace.</p>
            </div>
          </div>

          {error && (
            <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label htmlFor="business-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                Business name *
              </label>
              <input
                id="business-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                minLength={2}
                maxLength={150}
                placeholder="e.g. Edwin Retail Store"
                className="w-full rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="business-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Business email
                </label>
                <input
                  id="business-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={254}
                  placeholder="business@example.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label htmlFor="business-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Phone number
                </label>
                <input
                  id="business-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  maxLength={20}
                  placeholder="+254..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="business-address" className="mb-1.5 block text-sm font-medium text-slate-700">
                Business address
              </label>
              <input
                id="business-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                maxLength={255}
                placeholder="Town, street or location"
                className="w-full rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label htmlFor="business-currency" className="mb-1.5 block text-sm font-medium text-slate-700">
                Business currency
              </label>
              <select
                id="business-currency"
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                {['KES', 'USD', 'EUR', 'GBP', 'UGX', 'TZS'].map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? 'Creating business...' : 'Create business workspace'}
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
