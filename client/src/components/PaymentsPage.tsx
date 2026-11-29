import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  CreditCard, Search, RefreshCw, Eye, X, ChevronLeft, ChevronRight, Download,
} from 'lucide-react'
import { api } from '../lib/api'

interface Customer {
  id: string
  name: string
}

interface Invoice {
  id: string
  invoiceNumber: string
  total: number | string
  customer: Customer | null
}

interface Payment {
  id: string
  amount: number | string
  method: string
  reference?: string | null
  paidAt: string
  notes?: string | null
  invoice: Invoice
}

interface PaymentsResponse {
  payments: Payment[]
  totalCollected: number | string
  pagination: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

const paymentMethods = [
  'CASH', 'MPESA', 'BANK_TRANSFER', 'CARD', 'CHEQUE', 'OTHER',
]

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

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function methodLabel(method: string) {
  return method.replaceAll('_', ' ')
}

export default function PaymentsPage({
  businessId,
  currency,
}: {
  businessId: string
  currency: string
}) {
  const [data, setData] = useState<PaymentsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [method, setMethod] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Payment | null>(null)
  const [exporting, setExporting] = useState(false)

  async function loadPayments() {
    setLoading(true)
    setError('')

    try {
      const response = await api.get(
        `/businesses/${businessId}/payments`,
        {
          params: {
            page,
            limit: 20,
            ...(appliedSearch ? { search: appliedSearch } : {}),
            ...(method ? { method } : {}),
            ...(startDate ? { startDate } : {}),
            ...(endDate ? { endDate } : {}),
          },
        },
      )

      setData(response.data)
    } catch (err) {
      setError(getError(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadPayments()
  }, [businessId, page, appliedSearch, method, startDate, endDate])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setAppliedSearch(search.trim())
  }

  function clearFilters() {
    setSearch('')
    setAppliedSearch('')
    setMethod('')
    setStartDate('')
    setEndDate('')
    setPage(1)
  }

  const payments = data?.payments || []
  const pagination = data?.pagination

  async function exportPayments() {
    setExporting(true)
    setError('')

    try {
      const params = {
        limit: 100,
        ...(appliedSearch ? { search: appliedSearch } : {}),
        ...(method ? { method } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
      }

      const firstResponse = await api.get(
        `/businesses/${businessId}/payments`,
        { params: { ...params, page: 1 } },
      )

      const firstData = firstResponse.data as PaymentsResponse
      const allPayments: Payment[] = [...(firstData.payments || [])]

      for (
        let currentPage = 2;
        currentPage <= firstData.pagination.totalPages;
        currentPage += 1
      ) {
        const response = await api.get(
          `/businesses/${businessId}/payments`,
          { params: { ...params, page: currentPage } },
        )
        allPayments.push(...((response.data as PaymentsResponse).payments || []))
      }

      const columns = [
        'Date', 'Invoice', 'Customer', 'Payment Method',
        'Reference', 'Amount', 'Notes',
      ]

      const csvCell = (value: string | number) => {
        let text = String(value ?? '')
        if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
        return `"${text.replaceAll('"', '""')}"`
      }

      const rows = allPayments.map((payment) => [
        payment.paidAt,
        payment.invoice?.invoiceNumber || '',
        payment.invoice?.customer?.name || 'Walk-in customer',
        methodLabel(payment.method),
        payment.reference || '',
        Number(payment.amount || 0).toFixed(2),
        payment.notes || '',
      ])

      const csv = [columns, ...rows]
        .map((row) => row.map(csvCell).join(','))
        .join('\r\n')

      const blob = new Blob([`\uFEFF${csv}`], {
        type: 'text/csv;charset=utf-8;',
      })

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(getError(err))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-xl font-bold text-slate-900">Payments</h3>
          <p className="mt-1 text-sm text-slate-500">
            Track and review payments received from your customers.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            onClick={() => void exportPayments()}
            disabled={exporting || loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Download size={16} />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
          <button
            onClick={() => void loadPayments()}
            disabled={loading || exporting}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total collected</p>
            <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
              <CreditCard size={19} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {money(data?.totalCollected, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Based on the selected filters
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Payments received</p>
            <span className="rounded-lg bg-blue-50 p-2 text-blue-600">
              <CreditCard size={19} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {pagination?.total ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Matching payment records
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search invoice, customer or reference..."
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              Search
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={method}
              onChange={(event) => {
                setMethod(event.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All payment methods</option>
              {paymentMethods.map((item) => (
                <option key={item} value={item}>{methodLabel(item)}</option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(event) => {
                setStartDate(event.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />

            <input
              type="date"
              aria-label="End date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => {
                setEndDate(event.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />

            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear filters
            </button>
          </div>
        </form>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h4 className="font-semibold text-slate-900">Payment history</h4>
          <p className="mt-1 text-xs text-slate-500">
            Records of payments received against invoices
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading payments...
          </div>
        ) : payments.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <CreditCard size={34} className="mx-auto text-slate-300" />
            <h4 className="mt-3 font-semibold text-slate-800">
              No payments found
            </h4>
            <p className="mt-1 text-sm text-slate-500">
              Payments recorded against invoices will appear here.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-5 py-3 font-semibold">Invoice</th>
                    <th className="px-5 py-3 font-semibold">Customer</th>
                    <th className="px-5 py-3 font-semibold">Method</th>
                    <th className="px-5 py-3 font-semibold">Reference</th>
                    <th className="px-5 py-3 text-right font-semibold">Amount</th>
                    <th className="px-5 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(payment.paidAt)}
                      </td>
                      <td className="px-5 py-4 font-medium text-blue-600">
                        {payment.invoice?.invoiceNumber || '—'}
                      </td>
                      <td className="px-5 py-4 text-slate-700">
                        {payment.invoice?.customer?.name || 'Walk-in customer'}
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {methodLabel(payment.method)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-500">
                        {payment.reference || '—'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right font-semibold text-slate-900">
                        {money(payment.amount, currency)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => setSelected(payment)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <Eye size={14} /> View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Page {pagination?.page || 1} of {pagination?.totalPages || 1}
                {' · '}{pagination?.total || 0} payments
              </p>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  disabled={!pagination || page >= pagination.totalPages || loading}
                  onClick={() => setPage((current) => current + 1)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="font-bold text-slate-900">Payment details</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {selected.invoice?.invoiceNumber || 'Invoice payment'}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close payment details"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-xl bg-emerald-50 p-4">
                <p className="text-sm text-emerald-700">Amount received</p>
                <p className="mt-1 text-2xl font-bold text-emerald-800">
                  {money(selected.amount, currency)}
                </p>
              </div>

              {[
                ['Customer', selected.invoice?.customer?.name || 'Walk-in customer'],
                ['Invoice', selected.invoice?.invoiceNumber || '—'],
                ['Payment method', methodLabel(selected.method)],
                ['Reference', selected.reference || '—'],
                ['Date received', formatDate(selected.paidAt)],
                ['Notes', selected.notes || '—'],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-slate-100 pb-3 text-sm">
                  <span className="text-slate-500">{label}</span>
                  <span className="text-right font-medium text-slate-800">{value}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-end border-t border-slate-100 px-6 py-4">
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
