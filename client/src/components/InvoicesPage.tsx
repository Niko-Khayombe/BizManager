import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  FileText, Plus, Search, RefreshCw, X, Eye,
  Send, Ban, CreditCard, Printer,
} from 'lucide-react'
import { api } from '../lib/api'

interface Customer {
  id: string
  name: string
  email?: string | null
  phone?: string | null
}

interface Sale {
  id: string
  saleNumber: string
  customer: Customer | null
  total: number | string
}

interface InvoiceItem {
  id: string
  description: string
  quantity: number | string
  unitPrice: number | string
  total: number | string
}

interface Payment {
  id: string
  amount: number | string
  method: string
  reference?: string | null
  paidAt: string
  notes?: string | null
}

interface Invoice {
  id: string
  invoiceNumber: string
  status: 'DRAFT' | 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'CANCELLED'
  customer: Customer | null
  sale?: Sale
  items?: InvoiceItem[]
  payments?: Payment[]
  issueDate: string
  dueDate?: string | null
  subtotal: number | string
  discount: number | string
  tax: number | string
  total: number | string
  paidAmount?: number | string
  outstandingBalance?: number | string
  notes?: string | null
}

const paymentMethods = ['CASH', 'MPESA', 'BANK_TRANSFER', 'CARD', 'CHEQUE', 'OTHER']

function getError(error: unknown) {
  const message = (error as {
    response?: { data?: { message?: string | string[] } }
  })?.response?.data?.message

  return Array.isArray(message)
    ? message.join(', ')
    : message || 'Something went wrong. Please try again.'
}

function money(value: number | string | undefined, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

function formatDate(value?: string | null) {
  return value
    ? new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium' }).format(new Date(value))
    : '—'
}

function statusStyle(status: Invoice['status']) {
  const styles: Record<Invoice['status'], string> = {
    DRAFT: 'bg-amber-50 text-amber-700',
    ISSUED: 'bg-violet-50 text-violet-700',
    PARTIALLY_PAID: 'bg-blue-50 text-blue-700',
    PAID: 'bg-emerald-50 text-emerald-700',
    OVERDUE: 'bg-rose-50 text-rose-700',
    CANCELLED: 'bg-slate-100 text-slate-500',
  }
  return styles[status]
}

export default function InvoicesPage({
  businessId,
  currency,
}: {
  businessId: string
  currency: string
}) {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [saleId, setSaleId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [notes, setNotes] = useState('')
  const [selected, setSelected] = useState<Invoice | null>(null)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [payment, setPayment] = useState({
    amount: '',
    method: 'CASH',
    reference: '',
    paidAt: new Date().toISOString().slice(0, 10),
    notes: '',
  })

  async function loadData() {
    setLoading(true)
    setError('')

    try {
      const [invoiceResponse, salesResponse] = await Promise.all([
        api.get(`/businesses/${businessId}/invoices`, {
          params: { limit: 100 },
        }),
        api.get(`/businesses/${businessId}/sales`, {
          params: { limit: 100, status: 'COMPLETED' },
        }),
      ])

      setInvoices(invoiceResponse.data.data || [])
      setSales(salesResponse.data.sales || [])
    } catch (err) {
      setError(getError(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [businessId])

  const invoicedSaleIds = useMemo(
    () => new Set(invoices.map((invoice) => invoice.sale?.id).filter(Boolean)),
    [invoices],
  )

  const availableSales = sales.filter(
    (sale) => !invoicedSaleIds.has(sale.id),
  )

  const filteredInvoices = invoices.filter((invoice) => {
    const term = search.trim().toLowerCase()

    const matchesSearch =
      !term ||
      invoice.invoiceNumber.toLowerCase().includes(term) ||
      (invoice.customer?.name || 'walk-in customer').toLowerCase().includes(term) ||
      (invoice.sale?.saleNumber || '').toLowerCase().includes(term)

    return matchesSearch &&
      (!statusFilter || invoice.status === statusFilter)
  })

  const outstandingTotal = invoices
    .filter((invoice) =>
      !['PAID', 'CANCELLED', 'DRAFT'].includes(invoice.status),
    )
    .reduce(
      (sum, invoice) =>
        sum + Number(
          invoice.outstandingBalance ??
          (Number(invoice.total) - Number(invoice.paidAmount || 0)),
        ),
      0,
    )

  const paidTotal = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.paidAmount || 0),
    0,
  )

  async function openInvoice(id: string) {
    setError('')

    try {
      const response = await api.get(
        `/businesses/${businessId}/invoices/${id}`,
      )
      setSelected(response.data)
      setPaymentOpen(false)
    } catch (err) {
      setError(getError(err))
    }
  }

  async function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!saleId) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const response = await api.post(
        `/businesses/${businessId}/invoices`,
        {
          saleId,
          ...(dueDate
            ? { dueDate: new Date(`${dueDate}T23:59:59`).toISOString() }
            : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        },
      )

      setCreateOpen(false)
      setSaleId('')
      setDueDate('')
      setNotes('')
      setSuccess(`Invoice ${response.data.invoiceNumber} created.`)

      await loadData()
      await openInvoice(response.data.id)
    } catch (err) {
      setError(getError(err))
    } finally {
      setSaving(false)
    }
  }

  async function invoiceAction(action: 'issue' | 'cancel') {
    if (!selected) return

    if (
      action === 'cancel' &&
      !window.confirm('Cancel this invoice? This cannot be undone.')
    ) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await api.post(
        `/businesses/${businessId}/invoices/${selected.id}/${action}`,
      )

      setSuccess(
        action === 'issue'
          ? 'Invoice issued successfully.'
          : 'Invoice cancelled successfully.',
      )

      await loadData()
      await openInvoice(selected.id)
    } catch (err) {
      setError(getError(err))
    } finally {
      setSaving(false)
    }
  }

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await api.post(
        `/businesses/${businessId}/invoices/${selected.id}/payments`,
        {
          amount: Number(payment.amount),
          method: payment.method,
          ...(payment.reference.trim()
            ? { reference: payment.reference.trim() }
            : {}),
          ...(payment.paidAt
            ? { paidAt: new Date(`${payment.paidAt}T12:00:00`).toISOString() }
            : {}),
          ...(payment.notes.trim()
            ? { notes: payment.notes.trim() }
            : {}),
        },
      )

      setPayment({
        amount: '',
        method: 'CASH',
        reference: '',
        paidAt: new Date().toISOString().slice(0, 10),
        notes: '',
      })
      setPaymentOpen(false)
      setSuccess('Payment recorded successfully.')

      await loadData()
      await openInvoice(selected.id)
    } catch (err) {
      setError(getError(err))
    } finally {
      setSaving(false)
    }
  }

  const canPay =
    selected &&
    ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(selected.status) &&
    Number(selected.outstandingBalance) > 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-xl font-bold text-slate-900">Invoices</h3>
          <p className="mt-1 text-sm text-slate-500">
            Create invoices from completed sales and track customer payments.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={16} /> Refresh
          </button>
          <button
            onClick={() => {
              setCreateOpen(true)
              setError('')
              setSuccess('')
            }}
            disabled={availableSales.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus size={17} /> Create invoice
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Metric title="Total invoices" value={String(invoices.length)} />
        <Metric title="Outstanding balance" value={money(outstandingTotal, currency)} />
        <Metric title="Payments received" value={money(paidTotal, currency)} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoice, customer or sale..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
          >
            <option value="">All statuses</option>
            {['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED'].map((status) => (
              <option key={status} value={status}>
                {status.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading invoices...
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="p-12 text-center">
            <FileText size={30} className="mx-auto text-slate-300" />
            <p className="mt-3 font-semibold text-slate-700">No invoices found</p>
            <p className="mt-1 text-sm text-slate-500">
              {invoices.length
                ? 'Try changing your search or filter.'
                : 'Create an invoice from a completed sale to get started.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Invoice</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Issue date</th>
                  <th className="px-5 py-3">Due date</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((invoice) => (
                  <tr key={invoice.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">
                        {invoice.invoiceNumber}
                      </p>
                      <p className="text-xs text-slate-400">
                        {invoice.sale?.saleNumber || 'Sale'}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      {invoice.customer?.name || 'Walk-in customer'}
                    </td>
                    <td className="px-5 py-4 text-slate-500">
                      {formatDate(invoice.issueDate)}
                    </td>
                    <td className="px-5 py-4 text-slate-500">
                      {formatDate(invoice.dueDate)}
                    </td>
                    <td className="px-5 py-4 text-right font-semibold">
                      {money(invoice.total, currency)}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(invoice.status)}`}>
                        {invoice.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => void openInvoice(invoice.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                      >
                        <Eye size={14} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="font-bold text-slate-900">Create invoice</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Select a completed sale that has not been invoiced.
                </p>
              </div>
              <button onClick={() => setCreateOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={createInvoice} className="space-y-4 p-5">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Completed sale
                </span>
                <select
                  required
                  value={saleId}
                  onChange={(event) => setSaleId(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="">Choose a sale</option>
                  {availableSales.map((sale) => (
                    <option key={sale.id} value={sale.id}>
                      {sale.saleNumber} — {sale.customer?.name || 'Walk-in'} — {money(sale.total, currency)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Due date (optional)
                </span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Notes (optional)
                </span>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                  placeholder="Payment terms or additional information"
                />
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">
                  Close
                </button>
                <button disabled={saving || !saleId} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {saving ? 'Creating...' : 'Create draft invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-6">
          <div className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white p-4 sm:px-6">
              <div>
                <h3 className="font-bold text-slate-900">{selected.invoiceNumber}</h3>
                <span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(selected.status)}`}>
                  {selected.status.replace('_', ' ')}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => window.print()} title="Print invoice" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                  <Printer size={18} />
                </button>
                <button onClick={() => setSelected(null)} title="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                  <X size={19} />
                </button>
              </div>
            </div>

            <div id="invoice-print-area" className="space-y-6 p-5 sm:p-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Bill to</p>
                  <p className="mt-2 font-bold text-slate-900">
                    {selected.customer?.name || 'Walk-in customer'}
                  </p>
                  {selected.customer?.email && <p className="text-sm text-slate-500">{selected.customer.email}</p>}
                  {selected.customer?.phone && <p className="text-sm text-slate-500">{selected.customer.phone}</p>}
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Invoice details</p>
                  <p className="mt-2 text-sm text-slate-700">Issued: {formatDate(selected.issueDate)}</p>
                  <p className="text-sm text-slate-700">Due: {formatDate(selected.dueDate)}</p>
                  <p className="text-sm text-slate-700">Sale: {selected.sale?.saleNumber || '—'}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[450px] text-left text-sm">
                  <thead className="border-y border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-3">Description</th>
                      <th className="px-3 py-3 text-right">Qty</th>
                      <th className="px-3 py-3 text-right">Unit price</th>
                      <th className="px-3 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(selected.items || []).map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-3">{item.description}</td>
                        <td className="px-3 py-3 text-right">{Number(item.quantity).toLocaleString()}</td>
                        <td className="px-3 py-3 text-right">{money(item.unitPrice, currency)}</td>
                        <td className="px-3 py-3 text-right font-medium">{money(item.total, currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="ml-auto max-w-xs space-y-2 text-sm">
                <AmountRow label="Subtotal" value={money(selected.subtotal, currency)} />
                <AmountRow label="Discount" value={money(selected.discount, currency)} />
                <AmountRow label="Tax" value={money(selected.tax, currency)} />
                <AmountRow label="Total" value={money(selected.total, currency)} strong />
                <AmountRow label="Paid" value={money(selected.paidAmount, currency)} />
                <AmountRow label="Balance due" value={money(selected.outstandingBalance, currency)} strong />
              </div>

              {selected.notes && (
                <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                  <p className="mb-1 font-semibold text-slate-700">Notes</p>
                  {selected.notes}
                </div>
              )}

              <div>
                <h4 className="mb-3 font-bold text-slate-900">Payment history</h4>
                {selected.payments?.length ? (
                  <div className="space-y-2">
                    {selected.payments.map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3 text-sm">
                        <div>
                          <p className="font-semibold text-slate-800">
                            {item.method.replace('_', ' ')} {item.reference ? `· ${item.reference}` : ''}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDate(item.paidAt)} {item.notes ? `· ${item.notes}` : ''}
                          </p>
                        </div>
                        <p className="font-bold text-emerald-700">{money(item.amount, currency)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">No payments recorded yet.</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50 p-4 sm:px-6">
              {selected.status === 'DRAFT' && (
                <button disabled={saving} onClick={() => void invoiceAction('issue')} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  <Send size={15} /> Issue invoice
                </button>
              )}
              {['DRAFT', 'ISSUED', 'OVERDUE'].includes(selected.status) && (
                <button disabled={saving} onClick={() => void invoiceAction('cancel')} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50">
                  <Ban size={15} /> Cancel
                </button>
              )}
              {canPay && (
                <button onClick={() => setPaymentOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                  <CreditCard size={15} /> Record payment
                </button>
              )}
            </div>

            {paymentOpen && (
              <div className="border-t border-slate-200 bg-white p-5 sm:px-6">
                <form onSubmit={recordPayment} className="mx-auto max-w-xl space-y-3">
                  <h4 className="font-bold text-slate-900">Record payment</h4>
                  <p className="text-xs text-slate-500">
                    Outstanding balance: {money(selected.outstandingBalance, currency)}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-600">
                      Amount ({currency})
                      <input
                        required type="number" min="0.01"
                        max={Number(selected.outstandingBalance)} step="0.01"
                        value={payment.amount}
                        onChange={(event) => setPayment({ ...payment, amount: event.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-600">
                      Payment method
                      <select
                        value={payment.method}
                        onChange={(event) => setPayment({ ...payment, method: event.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal"
                      >
                        {paymentMethods.map((method) => (
                          <option key={method} value={method}>{method.replace('_', ' ')}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-slate-600">
                      Payment date
                      <input
                        type="date" value={payment.paidAt}
                        onChange={(event) => setPayment({ ...payment, paidAt: event.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-600">
                      Reference (optional)
                      <input
                        maxLength={100} value={payment.reference}
                        onChange={(event) => setPayment({ ...payment, reference: event.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Notes (optional)
                    <input
                      maxLength={1000} value={payment.notes}
                      onChange={(event) => setPayment({ ...payment, notes: event.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"
                    />
                  </label>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setPaymentOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600">
                      Close
                    </button>
                    <button
                      disabled={saving || !payment.amount || Number(payment.amount) <= 0 || Number(payment.amount) > Number(selected.outstandingBalance)}
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save payment'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #invoice-print-area, #invoice-print-area * { visibility: visible !important; }
          #invoice-print-area {
            position: absolute;
            inset: 0;
            width: 100%;
            padding: 24px;
          }
        }
      `}</style>
    </div>
  )
}

function Metric({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  )
}

function AmountRow({
  label,
  value,
  strong = false,
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div className={`flex justify-between ${strong ? 'border-t border-slate-200 pt-3 font-bold text-slate-900' : 'text-slate-500'}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}
