import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Truck,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  Mail,
  Phone,
  MapPin,
  Power,
} from 'lucide-react'
import { api } from '../lib/api'

interface Supplier {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  address?: string | null
  taxPin?: string | null
  notes?: string | null
  isActive: boolean
  createdAt: string
}

interface SupplierForm {
  name: string
  email: string
  phone: string
  address: string
  taxPin: string
  notes: string
}

const emptyForm: SupplierForm = {
  name: '',
  email: '',
  phone: '',
  address: '',
  taxPin: '',
  notes: '',
}

function errorMessage(error: unknown): string {
  const response = (
    error as {
      response?: { data?: { message?: string | string[] } }
    }
  ).response?.data?.message

  if (Array.isArray(response)) return response.join(', ')
  return response || 'Something went wrong. Please try again.'
}

export default function SuppliersPage({
  businessId,
}: {
  businessId: string
}) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
  const [form, setForm] = useState<SupplierForm>(emptyForm)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadSuppliers() {
    setLoading(true)
    setError('')

    try {
      const response = await api.get(`/businesses/${businessId}/suppliers`)
      setSuppliers(response.data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSuppliers()
  }, [businessId])

  const filteredSuppliers = useMemo(() => {
    const term = search.toLowerCase().trim()

    if (!term) return suppliers

    return suppliers.filter((supplier) =>
      [
        supplier.name,
        supplier.email,
        supplier.phone,
        supplier.taxPin,
        supplier.address,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    )
  }, [suppliers, search])

  const activeCount = suppliers.filter((supplier) => supplier.isActive).length
  const inactiveCount = suppliers.length - activeCount

  function openCreateForm() {
    setEditingSupplier(null)
    setForm(emptyForm)
    setError('')
    setShowForm(true)
  }

  function openEditForm(supplier: Supplier) {
    setEditingSupplier(supplier)
    setForm({
      name: supplier.name,
      email: supplier.email || '',
      phone: supplier.phone || '',
      address: supplier.address || '',
      taxPin: supplier.taxPin || '',
      notes: supplier.notes || '',
    })
    setError('')
    setShowForm(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    const payload = {
      name: form.name.trim(),
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
      address: form.address.trim() || undefined,
      taxPin: form.taxPin.trim() || undefined,
      notes: form.notes.trim() || undefined,
    }

    try {
      if (editingSupplier) {
        await api.patch(
          `/businesses/${businessId}/suppliers/${editingSupplier.id}`,
          payload,
        )
        setSuccess('Supplier updated successfully.')
      } else {
        await api.post(`/businesses/${businessId}/suppliers`, payload)
        setSuccess('Supplier created successfully.')
      }

      setShowForm(false)
      setForm(emptyForm)
      setEditingSupplier(null)
      await loadSuppliers()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(supplier: Supplier) {
    const action = supplier.isActive ? 'deactivate' : 'reactivate'

    if (!window.confirm(`Are you sure you want to ${action} ${supplier.name}?`)) {
      return
    }

    setError('')
    setSuccess('')

    try {
      await api.patch(
        `/businesses/${businessId}/suppliers/${supplier.id}`,
        { isActive: !supplier.isActive },
      )
      setSuccess(`Supplier ${action}d successfully.`)
      await loadSuppliers()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function deleteSupplier(supplier: Supplier) {
    if (!window.confirm(
      `Permanently delete ${supplier.name}? This is only possible if the supplier has no purchase orders.`,
    )) {
      return
    }

    setError('')
    setSuccess('')

    try {
      await api.delete(
        `/businesses/${businessId}/suppliers/${supplier.id}`,
      )
      setSuccess('Supplier deleted successfully.')
      await loadSuppliers()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Suppliers</h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage supplier contacts and purchasing relationships.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => void loadSuppliers()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={16} /> Refresh
          </button>
          <button
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={17} /> Add supplier
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Total suppliers</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{suppliers.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Active suppliers</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">{activeCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Inactive suppliers</p>
          <p className="mt-2 text-2xl font-bold text-slate-500">{inactiveCount}</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4">
          <div className="relative max-w-md">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search suppliers by name, email, phone or PIN..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading suppliers...
          </div>
        ) : filteredSuppliers.length === 0 ? (
          <div className="p-12 text-center">
            <Truck className="mx-auto text-slate-300" size={38} />
            <p className="mt-3 font-semibold text-slate-700">
              {search ? 'No matching suppliers' : 'No suppliers yet'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Add a supplier to start managing your purchases.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Supplier</th>
                  <th className="px-5 py-3 font-semibold">Contact</th>
                  <th className="px-5 py-3 font-semibold">Tax PIN</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSuppliers.map((supplier) => (
                  <tr key={supplier.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{supplier.name}</p>
                      {supplier.address && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <MapPin size={12} /> {supplier.address}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {supplier.email && (
                        <p className="mb-1 flex items-center gap-2 text-slate-600">
                          <Mail size={13} /> {supplier.email}
                        </p>
                      )}
                      {supplier.phone && (
                        <p className="flex items-center gap-2 text-slate-600">
                          <Phone size={13} /> {supplier.phone}
                        </p>
                      )}
                      {!supplier.email && !supplier.phone && (
                        <span className="text-slate-400">No contact details</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {supplier.taxPin || '—'}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        supplier.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}>
                        {supplier.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => openEditForm(supplier)}
                          title="Edit supplier"
                          className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => void toggleActive(supplier)}
                          title={supplier.isActive ? 'Deactivate supplier' : 'Reactivate supplier'}
                          className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Power size={16} />
                        </button>
                        <button
                          onClick={() => void deleteSupplier(supplier)}
                          title="Delete supplier"
                          className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {editingSupplier ? 'Edit supplier' : 'Add supplier'}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Enter supplier contact and business details.
                </p>
              </div>
              <button
                onClick={() => setShowForm(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Supplier name *
                </label>
                <input
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="e.g. Acme Supplies Ltd"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    maxLength={150}
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    placeholder="supplier@example.com"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Phone</label>
                  <input
                    maxLength={20}
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                    placeholder="+254..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Tax PIN</label>
                  <input
                    maxLength={50}
                    value={form.taxPin}
                    onChange={(event) => setForm({ ...form, taxPin: event.target.value })}
                    placeholder="Supplier KRA PIN"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Address</label>
                  <input
                    maxLength={255}
                    value={form.address}
                    onChange={(event) => setForm({ ...form, address: event.target.value })}
                    placeholder="Supplier address"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Notes</label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                  placeholder="Additional supplier information..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingSupplier ? 'Save changes' : 'Create supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
