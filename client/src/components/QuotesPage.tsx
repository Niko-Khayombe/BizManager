import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Plus, Search, RefreshCw, X, FileCheck, Eye, Pencil,
  Send, CheckCircle, Ban, ArrowRightLeft,
} from 'lucide-react'
import { api } from '../lib/api'

type Status = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CONVERTED'

interface Customer {
  id: string
  name: string
}

interface Product {
  id: string
  name: string
  sku: string
  sellingPrice: number | string
  isActive: boolean
}

interface Location {
  id: string
  name: string
  isActive: boolean
}

interface Stock {
  productId: string
  locationId: string
  quantity: number | string
}

interface Item {
  id?: string
  productId: string
  description: string
  quantity: number | string
  unitPrice: number | string
  discount: number | string
  total: number | string
  product?: Product
}

interface Quote {
  id: string
  quoteNumber: string
  status: Status
  customer: Customer | null
  customerId?: string | null
  items: Item[]
  subtotal: number | string
  discount: number | string
  total: number | string
  validUntil?: string | null
  notes?: string | null
  createdAt: string
  sale?: { id: string; saleNumber: string; status: string } | null
}

interface FormItem {
  productId: string
  quantity: string
  unitPrice: string
  discount: string
}

const blankItem: FormItem = {
  productId: '',
  quantity: '1',
  unitPrice: '',
  discount: '0',
}

const blankForm = {
  customerId: '',
  validUntil: '',
  notes: '',
  items: [{ ...blankItem }],
}

function errorMessage(error: unknown) {
  const message = (
    error as { response?: { data?: { message?: string | string[] } } }
  )?.response?.data?.message

  return Array.isArray(message)
    ? message.join(', ')
    : message || 'Something went wrong. Please try again.'
}

function money(value: number | string, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

function statusClass(status: Status) {
  const styles: Record<Status, string> = {
    DRAFT: 'bg-amber-50 text-amber-700',
    SENT: 'bg-blue-50 text-blue-700',
    ACCEPTED: 'bg-emerald-50 text-emerald-700',
    REJECTED: 'bg-rose-50 text-rose-700',
    EXPIRED: 'bg-slate-100 text-slate-600',
    CONVERTED: 'bg-violet-50 text-violet-700',
  }
  return styles[status]
}

export default function QuotesPage({
  businessId,
  currency,
}: {
  businessId: string
  currency: string
}) {
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [locations, setLocations] = useState<Location[]>([])
  const [stocks, setStocks] = useState<Stock[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Quote | null>(null)
  const [form, setForm] = useState({ ...blankForm })
  const [selected, setSelected] = useState<Quote | null>(null)
  const [converting, setConverting] = useState<Quote | null>(null)
  const [conversionItems, setConversionItems] = useState<
    Array<FormItem & { locationId: string }>
  >([])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadData() {
    setLoading(true)
    setError('')
    try {
      const [q, c, p, l, s] = await Promise.all([
        api.get(`/businesses/${businessId}/quotes`, { params: { limit: 100 } }),
        api.get<Customer[]>(`/businesses/${businessId}/customers`),
        api.get<Product[]>(`/businesses/${businessId}/products`),
        api.get<Location[]>(`/businesses/${businessId}/stock-locations`),
        api.get<{ stocks: Stock[] }>(`/businesses/${businessId}/stock-levels`),
      ])
      setQuotes(q.data.quotes)
      setCustomers(c.data)
      setProducts(p.data)
      setLocations(l.data)
      setStocks(s.data.stocks)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [businessId])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return quotes.filter((quote) => {
      const matches =
        !term ||
        quote.quoteNumber.toLowerCase().includes(term) ||
        (quote.customer?.name || 'walk-in customer').toLowerCase().includes(term)
      return matches && (!filter || quote.status === filter)
    })
  }, [quotes, search, filter])

  const activeProducts = products.filter((p) => p.isActive)
  const activeLocations = locations.filter((l) => l.isActive)

  const subtotal = form.items.reduce(
    (sum, item) => sum + Math.max(0, Number(item.quantity) || 0) *
      Math.max(0, Number(item.unitPrice) || 0), 0,
  )
  const discounts = form.items.reduce(
    (sum, item) => sum + Math.max(0, Number(item.discount) || 0), 0,
  )
  const total = Math.max(0, subtotal - discounts)

  function createNew() {
    setEditing(null)
    setForm({ ...blankForm, items: [{ ...blankItem }] })
    setError('')
    setFormOpen(true)
  }

  function editQuote(quote: Quote) {
    setEditing(quote)
    setSelected(null)
    setForm({
      customerId: quote.customerId || quote.customer?.id || '',
      validUntil: quote.validUntil?.slice(0, 10) || '',
      notes: quote.notes || '',
      items: quote.items.map((item) => ({
        productId: item.productId,
        quantity: String(item.quantity),
        unitPrice: String(item.unitPrice),
        discount: String(item.discount),
      })),
    })
    setError('')
    setFormOpen(true)
  }

  function updateItem(index: number, changes: Partial<FormItem>) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, i) =>
        i === index ? { ...item, ...changes } : item,
      ),
    }))
  }

  async function saveQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const items = form.items.map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        discount: Number(item.discount || 0),
      }))

      if (!items.length || items.some((item) => !item.productId)) {
        throw new Error('Select a product for every quotation item.')
      }

      for (const item of items) {
        if (item.quantity <= 0 || item.unitPrice < 0 || item.discount < 0) {
          throw new Error('Enter valid quantities, prices and discounts.')
        }
        if (item.discount > item.quantity * item.unitPrice) {
          throw new Error('An item discount cannot exceed its total value.')
        }
      }

      const payload = {
        customerId: form.customerId || undefined,
        validUntil: form.validUntil || undefined,
        notes: form.notes.trim() || undefined,
        items,
      }

      if (editing) {
        await api.patch(`/businesses/${businessId}/quotes/${editing.id}`, payload)
        setSuccess('Quotation updated successfully.')
      } else {
        await api.post(`/businesses/${businessId}/quotes`, payload)
        setSuccess('Quotation created successfully as a draft.')
      }

      setFormOpen(false)
      setEditing(null)
      await loadData()
    } catch (err) {
      setError(err instanceof Error && !('response' in err)
        ? err.message : errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(quote: Quote, status: Status) {
    const prompts: Partial<Record<Status, string>> = {
      SENT: 'Mark this quotation as sent?',
      ACCEPTED: 'Accept this quotation?',
      REJECTED: 'Reject this quotation?',
      EXPIRED: 'Mark this quotation as expired?',
    }
    if (prompts[status] && !window.confirm(prompts[status])) return

    setError('')
    setSuccess('')
    try {
      await api.patch(
        `/businesses/${businessId}/quotes/${quote.id}/status`,
        { status },
      )
      setSelected(null)
      setSuccess(`${quote.quoteNumber} updated to ${status}.`)
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function viewQuote(quote: Quote) {
    setError('')
    try {
      const response = await api.get(
        `/businesses/${businessId}/quotes/${quote.id}`,
      )
      setSelected(response.data.quote || response.data)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  function stockAvailable(productId: string, locationId: string) {
    const stock = stocks.find(
      (s) => s.productId === productId && s.locationId === locationId,
    )
    return Number(stock?.quantity || 0)
  }

  function startConversion(quote: Quote) {
    setSelected(null)
    setConverting(quote)
    setConversionItems(quote.items.map((item) => ({
      productId: item.productId,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
      discount: String(item.discount),
      locationId: '',
    })))
    setError('')
  }

  async function convertToSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!converting) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      for (const item of conversionItems) {
        if (!item.locationId) {
          throw new Error('Select a stock location for every item.')
        }
        if (Number(item.quantity) <= 0) {
          throw new Error('Sale quantities must be greater than zero.')
        }
        if (Number(item.quantity) > stockAvailable(item.productId, item.locationId)) {
          const product = products.find((p) => p.id === item.productId)
          throw new Error(`Insufficient stock for ${product?.name || 'a selected product'}.`)
        }
      }

      const response = await api.post(`/businesses/${businessId}/sales`, {
        quoteId: converting.id,
        customerId: converting.customer?.id || undefined,
        notes: converting.notes || undefined,
        items: conversionItems.map((item) => ({
          productId: item.productId,
          locationId: item.locationId,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          discount: Number(item.discount || 0),
        })),
      })

      setSuccess(response.data?.message || 'Draft sale created from quotation.')
      setConverting(null)
      await loadData()
    } catch (err) {
      setError(err instanceof Error && !('response' in err)
        ? err.message : errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const draftCount = quotes.filter((q) => q.status === 'DRAFT').length
  const acceptedCount = quotes.filter((q) => q.status === 'ACCEPTED').length
  const quotedValue = quotes
    .filter((q) => q.status !== 'REJECTED' && q.status !== 'EXPIRED')
    .reduce((sum, q) => sum + Number(q.total), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-2xl font-bold text-slate-900">Quotations</h3>
          <p className="mt-1 text-sm text-slate-500">
            Prepare quotations, track customer decisions and convert accepted quotes into sales.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void loadData()} disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-600">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={createNew}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
            <Plus size={17} /> New quotation
          </button>
        </div>
      </div>

      {error && <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"><span>{error}</span><button onClick={() => setError('')}><X size={17} /></button></div>}
      {success && <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"><span>{success}</span><button onClick={() => setSuccess('')}><X size={17} /></button></div>}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Total quotations</p><p className="mt-2 text-2xl font-bold">{quotes.length}</p><p className="mt-1 text-xs text-slate-400">Latest 100 quotations</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Draft / accepted</p><p className="mt-2 text-2xl font-bold">{draftCount} / {acceptedCount}</p><p className="mt-1 text-xs text-slate-400">Awaiting action / ready for sale</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Quoted value</p><p className="mt-2 text-2xl font-bold">{money(quotedValue, currency)}</p><p className="mt-1 text-xs text-slate-400">Excludes rejected and expired quotes</p></div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3">
            <Search size={17} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quotation number or customer..."
              className="w-full py-2.5 text-sm outline-none" />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm">
            <option value="">All statuses</option>
            {(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED'] as Status[]).map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-5 py-3">Quotation</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Items</th><th className="px-5 py-3">Valid until</th><th className="px-5 py-3">Total</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((quote) => <tr key={quote.id} className="hover:bg-slate-50/70">
                <td className="whitespace-nowrap px-5 py-4 font-semibold">{quote.quoteNumber}</td>
                <td className="whitespace-nowrap px-5 py-4">{quote.customer?.name || 'Walk-in customer'}</td>
                <td className="px-5 py-4">{quote.items?.length || 0}</td>
                <td className="whitespace-nowrap px-5 py-4 text-slate-500">{quote.validUntil ? new Date(quote.validUntil).toLocaleDateString('en-KE') : '—'}</td>
                <td className="whitespace-nowrap px-5 py-4 font-semibold">{money(quote.total, currency)}</td>
                <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(quote.status)}`}>{quote.status}</span></td>
                <td className="px-5 py-4"><div className="flex justify-end gap-1">
                  <button onClick={() => void viewQuote(quote)} title="View" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><Eye size={17} /></button>
                  {quote.status === 'DRAFT' && <>
                    <button onClick={() => editQuote(quote)} title="Edit draft" className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"><Pencil size={17} /></button>
                    <button onClick={() => void changeStatus(quote, 'SENT')} title="Mark sent" className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"><Send size={17} /></button>
                  </>}
                  {quote.status === 'SENT' && <>
                    <button onClick={() => void changeStatus(quote, 'ACCEPTED')} title="Accept" className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"><CheckCircle size={17} /></button>
                    <button onClick={() => void changeStatus(quote, 'REJECTED')} title="Reject" className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Ban size={17} /></button>
                  </>}
                  {quote.status === 'ACCEPTED' && <button onClick={() => startConversion(quote)} title="Convert to sale" className="rounded-lg p-2 text-violet-600 hover:bg-violet-50"><ArrowRightLeft size={17} /></button>}
                </div></td>
              </tr>)}
              {!loading && filtered.length === 0 && <tr><td colSpan={7} className="px-5 py-14 text-center"><FileCheck size={30} className="mx-auto text-slate-300" /><p className="mt-3 font-semibold">No quotations found</p><p className="mt-1 text-sm text-slate-400">Create a quotation or change your filters.</p></td></tr>}
              {loading && <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-400">Loading quotations...</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {formOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
        <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b p-5"><div><h3 className="text-lg font-bold">{editing ? `Edit ${editing.quoteNumber}` : 'Create quotation'}</h3><p className="text-sm text-slate-500">Add customer, products and pricing.</p></div><button onClick={() => !saving && setFormOpen(false)}><X size={20} /></button></div>
          <form onSubmit={saveQuote} className="space-y-5 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">Customer<select value={form.customerId} onChange={(e) => setForm((f) => ({ ...f, customerId: e.target.value }))} className="mt-1.5 w-full rounded-lg border p-2.5 font-normal"><option value="">Walk-in / no customer</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label className="text-sm font-medium">Valid until<input type="date" value={form.validUntil} onChange={(e) => setForm((f) => ({ ...f, validUntil: e.target.value }))} className="mt-1.5 w-full rounded-lg border p-2.5 font-normal" /></label>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between"><h4 className="font-semibold">Quotation items</h4><button type="button" onClick={() => setForm((f) => ({ ...f, items: [...f.items, { ...blankItem }] }))} className="text-sm font-semibold text-blue-600"><Plus size={15} className="mr-1 inline" />Add item</button></div>
              {form.items.map((item, index) => <div key={index} className="grid gap-3 rounded-xl border p-3 sm:grid-cols-12">
                <label className="text-xs font-semibold text-slate-500 sm:col-span-4">Product<select required value={item.productId} onChange={(e) => { const product = products.find((p) => p.id === e.target.value); updateItem(index, { productId: e.target.value, unitPrice: product ? String(product.sellingPrice) : '' }) }} className="mt-1 w-full rounded-lg border p-2 text-sm font-normal"><option value="">Select product</option>{activeProducts.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}</select></label>
                <label className="text-xs font-semibold text-slate-500 sm:col-span-2">Quantity<input required type="number" min="0.001" step="0.001" value={item.quantity} onChange={(e) => updateItem(index, { quantity: e.target.value })} className="mt-1 w-full rounded-lg border p-2 text-sm font-normal" /></label>
                <label className="text-xs font-semibold text-slate-500 sm:col-span-2">Unit price<input required type="number" min="0" step="0.01" value={item.unitPrice} onChange={(e) => updateItem(index, { unitPrice: e.target.value })} className="mt-1 w-full rounded-lg border p-2 text-sm font-normal" /></label>
                <label className="text-xs font-semibold text-slate-500 sm:col-span-2">Discount<input type="number" min="0" step="0.01" value={item.discount} onChange={(e) => updateItem(index, { discount: e.target.value })} className="mt-1 w-full rounded-lg border p-2 text-sm font-normal" /></label>
                <div className="flex items-end justify-between sm:col-span-2"><span className="pb-2 text-xs font-semibold">{money(Math.max(0, Number(item.quantity) * Number(item.unitPrice) - Number(item.discount)), currency)}</span><button type="button" disabled={form.items.length === 1} onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== index) }))} className="mb-1 p-2 text-rose-500 disabled:opacity-30"><X size={16} /></button></div>
              </div>)}
            </div>
            <label className="block text-sm font-medium">Notes<textarea rows={3} maxLength={1000} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className="mt-1.5 w-full rounded-lg border p-2.5 font-normal" /></label>
            <div className="rounded-xl bg-slate-50 p-4 text-sm"><div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{money(subtotal, currency)}</span></div><div className="mt-2 flex justify-between text-slate-500"><span>Discount</span><span>{money(discounts, currency)}</span></div><div className="mt-3 flex justify-between border-t pt-3 text-base font-bold"><span>Total</span><span>{money(total, currency)}</span></div></div>
            {error && <p className="text-sm text-rose-600">{error}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="rounded-lg border px-4 py-2.5 text-sm font-semibold">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving...' : editing ? 'Save changes' : 'Create draft'}</button></div>
          </form>
        </div>
      </div>}

      {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b p-5"><div><h3 className="text-lg font-bold">{selected.quoteNumber}</h3><span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(selected.status)}`}>{selected.status}</span></div><button onClick={() => setSelected(null)}><X size={20} /></button></div>
        <div className="space-y-5 p-5">
          <div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-slate-500">Customer</p><p className="font-semibold">{selected.customer?.name || 'Walk-in customer'}</p></div><div><p className="text-xs text-slate-500">Created</p><p className="font-semibold">{new Date(selected.createdAt).toLocaleDateString('en-KE')}</p></div><div><p className="text-xs text-slate-500">Valid until</p><p className="font-semibold">{selected.validUntil ? new Date(selected.validUntil).toLocaleDateString('en-KE') : 'Not specified'}</p></div>{selected.sale && <div><p className="text-xs text-slate-500">Linked sale</p><p className="font-semibold">{selected.sale.saleNumber}</p></div>}</div>
          <div className="overflow-x-auto rounded-xl border"><table className="w-full text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">Item</th><th className="p-3">Qty</th><th className="p-3">Unit price</th><th className="p-3 text-right">Total</th></tr></thead><tbody className="divide-y">{selected.items.map((item, i) => <tr key={item.id || i}><td className="p-3 font-medium">{item.description || item.product?.name}</td><td className="p-3">{item.quantity}</td><td className="p-3">{money(item.unitPrice, currency)}</td><td className="p-3 text-right font-semibold">{money(item.total, currency)}</td></tr>)}</tbody></table></div>
          <div className="ml-auto max-w-xs space-y-2 text-sm"><div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{money(selected.subtotal, currency)}</span></div><div className="flex justify-between text-slate-500"><span>Discount</span><span>{money(selected.discount, currency)}</span></div><div className="flex justify-between border-t pt-3 text-base font-bold"><span>Total</span><span>{money(selected.total, currency)}</span></div></div>
          {selected.notes && <p className="whitespace-pre-wrap text-sm text-slate-600">{selected.notes}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            {selected.status === 'DRAFT' && <><button onClick={() => editQuote(selected)} className="rounded-lg border px-3 py-2 text-sm font-semibold">Edit draft</button><button onClick={() => void changeStatus(selected, 'SENT')} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Mark as sent</button></>}
            {selected.status === 'SENT' && <><button onClick={() => void changeStatus(selected, 'REJECTED')} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-600">Reject</button><button onClick={() => void changeStatus(selected, 'ACCEPTED')} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">Accept</button></>}
            {selected.status === 'ACCEPTED' && <button onClick={() => startConversion(selected)} className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white">Convert to sale</button>}
          </div>
        </div>
      </div></div>}

      {converting && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b p-5"><div><h3 className="text-lg font-bold">Convert {converting.quoteNumber}</h3><p className="text-sm text-slate-500">Choose a stock location for each item.</p></div><button onClick={() => !saving && setConverting(null)}><X size={20} /></button></div>
        <form onSubmit={convertToSale} className="space-y-4 p-5">
          <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">This creates a draft sale. Stock is deducted only when the sale is completed.</div>
          {conversionItems.map((item, index) => { const product = products.find((p) => p.id === item.productId); return <div key={index} className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2"><div><p className="font-semibold">{product?.name || converting.items[index]?.description}</p><p className="text-xs text-slate-500">Quantity: {item.quantity}</p></div><label className="text-xs font-semibold text-slate-500">Stock location<select required value={item.locationId} onChange={(e) => setConversionItems((current) => current.map((entry, i) => i === index ? { ...entry, locationId: e.target.value } : entry))} className="mt-1 w-full rounded-lg border p-2.5 text-sm font-normal"><option value="">Select location</option>{activeLocations.map((location) => <option key={location.id} value={location.id}>{location.name} · Available: {stockAvailable(item.productId, location.id)}</option>)}</select></label></div> })}
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setConverting(null)} disabled={saving} className="rounded-lg border px-4 py-2.5 text-sm font-semibold">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Converting...' : 'Create draft sale'}</button></div>
        </form>
      </div></div>}
    </div>
  )
}
