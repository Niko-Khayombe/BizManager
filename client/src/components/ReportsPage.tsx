import { useEffect, useState } from 'react'
import {
  BarChart3, TrendingUp, Wallet, CreditCard,
  FileText, ShoppingCart, Download, RefreshCw,
} from 'lucide-react'
import { api } from '../lib/api'

interface FinancialReport {
  period: {
    fromDate: string | null
    toDate: string | null
  }
  sales: {
    revenue: number | string
    completedCount: number
  }
  payments: {
    collected: number | string
    paymentCount: number
  }
  expenses: {
    total: number | string
    expenseCount: number
  }
  estimatedOperatingProfit: number | string
  invoices: {
    outstandingBalance: number | string
    outstandingCount: number
  }
  purchases: {
    receivedTotal: number | string
    pendingTotal: number | string
  }
}

function money(value: number | string | undefined, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

function csvCell(value: string | number) {
  let text = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

export default function ReportsPage({
  businessId,
  currency,
}: {
  businessId: string
  currency: string
}) {
  const [report, setReport] = useState<FinancialReport | null>(null)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadReport() {
    setLoading(true)
    setError('')

    try {
      const response = await api.get(
        `/businesses/${businessId}/reports/financial`,
        {
          params: {
            ...(fromDate ? { fromDate } : {}),
            ...(toDate ? { toDate } : {}),
          },
        },
      )

      setReport(response.data)
    } catch (err) {
      const message = (err as {
        response?: { data?: { message?: string | string[] } }
      })?.response?.data?.message

      setError(
        Array.isArray(message)
          ? message.join(', ')
          : message || 'Unable to load financial report.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadReport()
  }, [businessId])

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void loadReport()
  }

  function clearFilters() {
    setFromDate('')
    setToDate('')
    setTimeout(() => {
      setLoading(true)
      setError('')
      api.get(`/businesses/${businessId}/reports/financial`)
        .then((response) => setReport(response.data))
        .catch(() => setError('Unable to load financial report.'))
        .finally(() => setLoading(false))
    }, 0)
  }

  function exportReport() {
    if (!report) return

    const rows = [
      ['Financial Report', 'Value'],
      ['From date', report.period.fromDate || 'All time'],
      ['To date', report.period.toDate || 'Present'],
      ['Sales revenue', report.sales.revenue],
      ['Completed sales', report.sales.completedCount],
      ['Payments collected', report.payments.collected],
      ['Payment count', report.payments.paymentCount],
      ['Expenses', report.expenses.total],
      ['Expense count', report.expenses.expenseCount],
      ['Estimated operating profit', report.estimatedOperatingProfit],
      ['Outstanding invoice balance', report.invoices.outstandingBalance],
      ['Outstanding invoices', report.invoices.outstandingCount],
      ['Received purchases', report.purchases.receivedTotal],
      ['Pending purchases', report.purchases.pendingTotal],
      ['Currency', currency],
    ]

    const csv = rows
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n')

    const blob = new Blob([`\uFEFF${csv}`], {
      type: 'text/csv;charset=utf-8;',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `financial-report-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const cards = report ? [
    {
      label: 'Sales revenue',
      value: money(report.sales.revenue, currency),
      detail: `${report.sales.completedCount} completed sales`,
      icon: TrendingUp,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Payments collected',
      value: money(report.payments.collected, currency),
      detail: `${report.payments.paymentCount} payments received`,
      icon: CreditCard,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Total expenses',
      value: money(report.expenses.total, currency),
      detail: `${report.expenses.expenseCount} expenses recorded`,
      icon: Wallet,
      color: 'text-rose-600 bg-rose-50',
    },
    {
      label: 'Estimated operating profit',
      value: money(report.estimatedOperatingProfit, currency),
      detail: 'Revenue minus recorded expenses',
      icon: BarChart3,
      color: 'text-violet-600 bg-violet-50',
    },
  ] : []

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-xl font-bold text-slate-900">Financial Reports</h3>
          <p className="mt-1 text-sm text-slate-500">
            Review your business financial performance.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void loadReport()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={exportReport}
            disabled={!report || loading}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      <form
        onSubmit={applyFilters}
        className="rounded-xl border border-slate-200 bg-white p-5"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-600">
              From date
            </label>
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) => setFromDate(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-600">
              To date
            </label>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) => setToDate(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Apply filters
            </button>
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading financial report...
        </div>
      ) : report ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => {
              const Icon = card.icon
              return (
                <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">{card.label}</p>
                    <span className={`rounded-lg p-2 ${card.color}`}>
                      <Icon size={19} />
                    </span>
                  </div>
                  <p className="mt-3 break-words text-2xl font-bold text-slate-900">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{card.detail}</p>
                </div>
              )
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h4 className="font-semibold text-slate-900">Invoice position</h4>
              <div className="mt-5 flex items-center gap-3">
                <FileText className="text-amber-600" size={22} />
                <div>
                  <p className="text-sm text-slate-500">Outstanding balance</p>
                  <p className="text-xl font-bold text-slate-900">
                    {money(report.invoices.outstandingBalance, currency)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {report.invoices.outstandingCount} outstanding invoices
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h4 className="font-semibold text-slate-900">Purchases position</h4>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-3">
                  <ShoppingCart className="text-emerald-600" size={22} />
                  <div>
                    <p className="text-xs text-slate-500">Received purchases</p>
                    <p className="font-bold text-slate-900">
                      {money(report.purchases.receivedTotal, currency)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <ShoppingCart className="text-amber-600" size={22} />
                  <div>
                    <p className="text-xs text-slate-500">Pending purchases</p>
                    <p className="font-bold text-slate-900">
                      {money(report.purchases.pendingTotal, currency)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Operating profit is an estimate calculated as completed sales revenue minus recorded expenses. It does not include cost of goods sold, taxes or other adjustments.
          </p>
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          No financial report is available.
        </div>
      )}
    </div>
  )
}
