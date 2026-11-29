import { useEffect, useState, type FormEvent } from 'react'
import { Building2, Save } from 'lucide-react'
import type { Business } from '../lib/api'
import { api } from '../lib/api'

interface SettingsPageProps {
  business: Business
  onBusinessUpdated: (business: Business) => void
}

const currencies = ['KES', 'USD', 'EUR', 'GBP', 'UGX', 'TZS']

export default function SettingsPage({
  business,
  onBusinessUpdated,
}: SettingsPageProps) {
  const [form, setForm] = useState({
    name: business.name,
    email: business.email || '',
    phone: business.phone || '',
    address: business.address || '',
    currency: business.currency || 'KES',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    setForm({
      name: business.name,
      email: business.email || '',
      phone: business.phone || '',
      address: business.address || '',
      currency: business.currency || 'KES',
    })
  }, [business])

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
    setSuccess('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const response = await api.patch<Business>(
        `/businesses/${business.id}`,
        {
          name: form.name.trim(),
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          currency: form.currency,
        },
      )

      onBusinessUpdated(response.data)
      setSuccess('Business settings saved successfully.')
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to save settings. Please try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  const inputClass =
    'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h3 className="text-xl font-bold text-slate-900">Workspace settings</h3>
        <p className="mt-1 text-sm text-slate-500">
          Manage your business information and default currency.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Building2 size={20} />
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">Business profile</h4>
              <p className="text-sm text-slate-500">
                These details identify your business workspace.
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Business name *
              <input
                required
                minLength={2}
                maxLength={150}
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Business email
              <input
                type="email"
                maxLength={254}
                value={form.email}
                onChange={(event) => updateField('email', event.target.value)}
                className={inputClass}
                placeholder="business@example.com"
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Phone number
              <input
                type="tel"
                maxLength={20}
                value={form.phone}
                onChange={(event) => updateField('phone', event.target.value)}
                className={inputClass}
                placeholder="+254..."
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Default currency
              <select
                value={form.currency}
                onChange={(event) => updateField('currency', event.target.value)}
                className={inputClass}
              >
                {currencies.map((currency) => (
                  <option key={currency} value={currency}>{currency}</option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Business address
              <textarea
                rows={3}
                maxLength={255}
                value={form.address}
                onChange={(event) => updateField('address', event.target.value)}
                className={inputClass}
                placeholder="Enter your business address"
              />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h4 className="font-semibold text-slate-900">Workspace information</h4>
          <p className="mt-1 text-sm text-slate-500">
            Your unique workspace identifier.
          </p>
          <div className="mt-4 rounded-lg bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Business ID</p>
            <p className="mt-1 break-all font-mono text-sm text-slate-700">
              {business.id}
            </p>
          </div>
        </section>

        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || form.name.trim().length < 2}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save size={17} />
            {saving ? 'Saving...' : 'Save settings'}
          </button>
        </div>
      </form>
    </div>
  )
}
