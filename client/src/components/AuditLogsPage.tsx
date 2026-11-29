import { useEffect, useState } from 'react'
import {
  ClipboardList, RefreshCw, Download, Search,
  ChevronLeft, ChevronRight, Eye,
} from 'lucide-react'
import { api } from '../lib/api'

interface AuditLog {
  id: string
  action: string
  entity: string
  entityId: string | null
  description: string
  oldValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
  createdAt: string
  user: {
    id: string
    name: string
    email: string
  } | null
}

interface Pagination {
  total: number
  page: number
  limit: number
  totalPages: number
}

function csvCell(value: string | number) {
  let text = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function AuditLogsPage({
  businessId,
}: {
  businessId: string
}) {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 0,
  })
  const [search, setSearch] = useState('')
  const [action, setAction] = useState('')
  const [entity, setEntity] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)

  async function loadLogs(targetPage = page) {
    setLoading(true)
    setError('')

    try {
      const response = await api.get(
        `/businesses/${businessId}/audit-logs`,
        {
          params: {
            page: targetPage,
            limit: 20,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(action ? { action } : {}),
            ...(entity ? { entity } : {}),
            ...(startDate ? { startDate } : {}),
            ...(endDate ? { endDate } : {}),
          },
        },
      )

      setLogs(response.data.logs)
      setPagination(response.data.pagination)
      setPage(targetPage)
    } catch (err) {
      const message = (err as {
        response?: { data?: { message?: string | string[] } }
      })?.response?.data?.message

      setError(
        Array.isArray(message)
          ? message.join(', ')
          : message || 'Unable to load audit logs. You may not have permission to view them.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadLogs(1)
  }, [businessId])

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void loadLogs(1)
  }

  function clearFilters() {
    setSearch('')
    setAction('')
    setEntity('')
    setStartDate('')
    setEndDate('')
    setPage(1)

    setLoading(true)
    setError('')
    api.get(`/businesses/${businessId}/audit-logs`, {
      params: { page: 1, limit: 20 },
    })
      .then((response) => {
        setLogs(response.data.logs)
        setPagination(response.data.pagination)
      })
      .catch(() => setError('Unable to load audit logs.'))
      .finally(() => setLoading(false))
  }

  function exportCsv() {
    const rows = [
      ['Date', 'User', 'Email', 'Action', 'Entity', 'Description', 'Entity ID'],
      ...logs.map((log) => [
        formatDate(log.createdAt),
        log.user?.name || 'System',
        log.user?.email || '',
        log.action,
        log.entity,
        log.description,
        log.entityId || '',
      ]),
    ]

    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-xl font-bold text-slate-900">Audit Logs</h3>
          <p className="mt-1 text-sm text-slate-500">
            Track important activities and changes in your business.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void loadLogs()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={exportCsv}
            disabled={!logs.length || loading}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
              <ClipboardList size={21} />
            </div>
            <div>
              <p className="text-sm text-slate-500">Total recorded activities</p>
              <p className="text-2xl font-bold text-slate-900">
                {pagination.total.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Showing on this page</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {logs.length}
          </p>
        </div>
      </div>

      <form
        onSubmit={applyFilters}
        className="rounded-xl border border-slate-200 bg-white p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="sm:col-span-2 lg:col-span-3">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              Search activity
            </span>
            <div className="relative">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search description, action, entity or user..."
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </label>

          <label>
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Action</span>
            <select
              value={action}
              onChange={(event) => setAction(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All actions</option>
              <option value="CREATE">Create</option>
              <option value="UPDATE">Update</option>
              <option value="DELETE">Delete</option>
            </select>
          </label>

          <label>
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Entity</span>
            <select
              value={entity}
              onChange={(event) => setEntity(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All entities</option>
              <option value="PRODUCT">Products</option>
              <option value="CUSTOMER">Customers</option>
              <option value="SUPPLIER">Suppliers</option>
              <option value="STOCK_LOCATION">Stock Locations</option>
              <option value="STOCK_MOVEMENT">Stock Movements</option>
              <option value="PURCHASE_ORDER">Purchase Orders</option>
              <option value="EXPENSE">Expenses</option>
              <option value="EXPENSE_CATEGORY">Expense Categories</option>
              <option value="BUSINESS_MEMBER">Team Members</option>
              <option value="ROLE">Roles</option>
              <option value="SALE">Sales</option>
              <option value="INVOICE">Invoices</option>
              <option value="PAYMENT">Payments</option>
            </select>
          </label>

          <label>
            <span className="mb-1.5 block text-sm font-medium text-slate-700">From date</span>
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </label>

          <label>
            <span className="mb-1.5 block text-sm font-medium text-slate-700">To date</span>
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Apply filters
          </button>
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Clear filters
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h4 className="font-semibold text-slate-900">Activity history</h4>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading audit logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList size={32} className="mx-auto text-slate-300" />
            <p className="mt-3 font-medium text-slate-700">No audit records found</p>
            <p className="mt-1 text-sm text-slate-500">
              Activities will appear here as they are recorded.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Date & time</th>
                    <th className="px-5 py-3 font-semibold">User</th>
                    <th className="px-5 py-3 font-semibold">Action</th>
                    <th className="px-5 py-3 font-semibold">Entity</th>
                    <th className="px-5 py-3 font-semibold">Description</th>
                    <th className="px-5 py-3 text-right font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(log.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-800">{log.user?.name || 'System'}</p>
                        <p className="text-xs text-slate-500">{log.user?.email || ''}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          log.action === 'CREATE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : log.action === 'DELETE'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-blue-50 text-blue-700'
                        }`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-700">{log.entity}</td>
                      <td className="max-w-sm px-5 py-4 text-slate-600">{log.description}</td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye size={14} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Page {pagination.page} of {Math.max(pagination.totalPages, 1)} · {pagination.total} records
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => void loadLogs(page - 1)}
                  disabled={loading || page <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft size={16} /> Previous
                </button>
                <button
                  onClick={() => void loadLogs(page + 1)}
                  disabled={loading || page >= pagination.totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <div>
                <h4 className="font-bold text-slate-900">Audit record details</h4>
                <p className="mt-1 text-xs text-slate-500">{formatDate(selectedLog.createdAt)}</p>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <div className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Action</p>
                  <p className="mt-1 font-semibold text-slate-800">{selectedLog.action}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Entity</p>
                  <p className="mt-1 font-semibold text-slate-800">{selectedLog.entity}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Performed by</p>
                  <p className="mt-1 font-semibold text-slate-800">{selectedLog.user?.name || 'System'}</p>
                  <p className="text-xs text-slate-500">{selectedLog.user?.email || ''}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Entity ID</p>
                  <p className="mt-1 break-all font-mono text-xs text-slate-700">{selectedLog.entityId || '—'}</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Description</p>
                <p className="mt-1 text-sm text-slate-800">{selectedLog.description}</p>
              </div>
              {selectedLog.oldValues && (
                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-700">Previous values</p>
                  <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    {JSON.stringify(selectedLog.oldValues, null, 2)}
                  </pre>
                </div>
              )}
              {selectedLog.newValues && (
                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-700">New values</p>
                  <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    {JSON.stringify(selectedLog.newValues, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
