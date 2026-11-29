import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { useCallback, useEffect, useState } from 'react'
import type { AuthUser, Business } from '../lib/api'
import CustomersPage from './CustomersPage'
import ProductsPage from './ProductsPage'
import InventoryPage from './InventoryPage'
import SuppliersPage from './SuppliersPage'
import PurchasesPage from './PurchasesPage'
import ExpensesPage from './ExpensesPage'
import SalesPage from './SalesPage'
import InvoicesPage from './InvoicesPage'
import PaymentsPage from './PaymentsPage'
import ReportsPage from './ReportsPage'
import AuditLogsPage from './AuditLogsPage'
import SettingsPage from './SettingsPage'
import QuotesPage from './QuotesPage'
import AiAssistantPage from './AiAssistantPage'
import { api } from '../lib/api'
import {
  LayoutDashboard, ShoppingCart, Package, Users, Truck,
  Receipt, FileText, FileCheck, BarChart3, Settings, Bell, Search,
  Plus, MoreHorizontal, CreditCard,
  Menu, X, Wallet, Boxes, CircleDollarSign, LogOut,
  Activity, RefreshCw, ClipboardList, Sparkles,
} from 'lucide-react'

interface DashboardProps {
  user: AuthUser
  business: Business
  onLogout: () => void
  onSwitchBusiness: () => void
  onBusinessUpdated: (business: Business) => void
}

interface DashboardSale {
  id: string
  saleNumber: string
  customer: { name: string } | null
  total: string | number
  completedAt: string | null
  status: string
}

interface LowStockProduct {
  id: string
  name: string
  sku: string
  totalQuantity: string | number
  minimumStock: string | number
}

interface StockMovement {
  id: string
  type: string
  quantity: string | number
  createdAt: string
  product: { name: string; sku: string }
}

interface DashboardData {
  summary: {
    totalRevenue: string | number
    totalCompletedSales: number
    monthlyRevenue: string | number
    monthlySalesCount: number
    outstandingInvoiceTotal: string | number
    outstandingInvoiceCount: number
    lowStockCount: number
  }
  recentSales: DashboardSale[]
  outstandingInvoices: Array<{ id: string }>
  lowStockProducts: LowStockProduct[]
  recentStockMovements: StockMovement[]

  monthlyRevenueHistory: Array<{
    month: string
    revenue: string | number
    salesCount: number
  }>
}

const navigation = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Sales', icon: ShoppingCart },
  { label: 'Products', icon: Package },
  { label: 'Inventory', icon: Boxes },
  { label: 'Customers', icon: Users },
  { label: 'Suppliers', icon: Truck },
  { label: 'Purchases', icon: Receipt },
  { label: 'Expenses', icon: Wallet },
  { label: 'Invoices', icon: FileText },
  { label: 'Payments', icon: CreditCard },
  { label: 'Quotations', icon: FileCheck },
  { label: 'Reports', icon: BarChart3 },
  { label: 'Audit Logs', icon: ClipboardList },
]

function Dashboard({ user, business, onLogout, onSwitchBusiness, onBusinessUpdated }: DashboardProps) {
  const [activePage, setActivePage] = useState('Dashboard')
  const [aiOpen, setAiOpen] = useState(false)
  const [createSaleRequest, setCreateSaleRequest] = useState(false)
  const [restockRequest, setRestockRequest] = useState<{
    productId: string
    quantity: number
  } | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const handleRestockRequestHandled = useCallback(() => {
    setRestockRequest(null)
  }, [])

  const handleSaleRequestHandled = useCallback(() => {
    setCreateSaleRequest(false)
  }, [])

  const openNewSale = () => {
    setActivePage('Sales')
    setCreateSaleRequest(true)
  }

  const currency = business.currency || 'KES'

  const formatMoney = (value: string | number) =>
    new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(Number(value ?? 0))

  const formatDate = (value: string | null) => {
    if (!value) return 'Date unavailable'
    return new Intl.DateTimeFormat('en-KE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value))
  }

  const formatQuantity = (value: string | number) =>
    Number(value ?? 0).toLocaleString('en-KE', {
      maximumFractionDigits: 3,
    })

  const loadDashboard = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get<DashboardData>(
        `/businesses/${business.id}/dashboard`,
      )
      setDashboard(response.data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load dashboard data.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    const fetchDashboard = async () => {
      setLoading(true)
      setError('')

      try {
        const response = await api.get<DashboardData>(
          `/businesses/${business.id}/dashboard`,
        )
        if (!cancelled) setDashboard(response.data)
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load dashboard data.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void fetchDashboard()

    return () => {
      cancelled = true
    }
  }, [business.id])

  const summary = dashboard?.summary

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 flex-col overflow-hidden bg-white text-slate-900 dark:bg-[#0B1220] dark:text-white transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-20 items-center justify-between border-b border-slate-200 px-6 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500">
              <Boxes size={23} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">BizManager</h1>
              <p className="text-xs text-slate-400">Business management</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden" aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Workspace</p>
          <button onClick={onSwitchBusiness} className="mb-6 flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-sm font-bold text-emerald-300">
              {business.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{business.name}</p>
              <p className="text-xs text-slate-400">{currency} workspace</p>
            </div>
            <MoreHorizontal size={18} className="text-slate-400" />
          </button>

          <nav className="space-y-1">
            {navigation.map(({ label, icon: Icon }) => (
              <button
                key={label}
                onClick={() => { setActivePage(label); setSidebarOpen(false) }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                  activePage === label
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white'
                }`}
              >
                <Icon size={18} />
                <span>{label}</span>
                {label === 'Inventory' && summary && summary.lowStockCount > 0 && (
                  <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                    {summary.lowStockCount}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <p className="mb-3 mt-8 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Preferences</p>
          <button
            onClick={() => { setActivePage('Settings'); setSidebarOpen(false) }}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${activePage === 'Settings' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white'}`}
          >
            <Settings size={18} /> Settings
          </button>
        </div>

        <div className="mt-auto border-t border-slate-200 p-4 dark:border-white/10">
          <div className="flex items-center gap-3 rounded-xl p-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-400/20 text-sm font-bold text-indigo-200">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="text-xs text-slate-400">{user.email}</p>
            </div>
            <button onClick={onLogout} title="Sign out" aria-label="Sign out" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      <main className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
              <Menu size={21} />
            </button>
            <div>
              <p className="text-xs text-slate-400">Workspace / {activePage}</p>
              <h2 className="text-lg font-bold text-slate-900">{activePage}</h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 md:flex">
              <Search size={16} className="text-slate-400" />
              <input className="w-40 bg-transparent text-sm outline-none placeholder:text-slate-400" placeholder="Search anything..." />
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] text-slate-400">⌘ K</kbd>
            </div>
            <button aria-label="Refresh dashboard" onClick={loadDashboard} className="rounded-lg border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50">
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
            <button aria-label="Notifications" className="relative rounded-lg border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50">
              <Bell size={18} />
            </button>
            <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 sm:flex">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-4 sm:p-8">
          {activePage === 'Sales' ? (
            <SalesPage
              businessId={business.id}
              currency={currency}
              initialCreate={createSaleRequest}
              onCreateHandled={handleSaleRequestHandled}
            />
          ) : activePage === 'Invoices' ? (
            <InvoicesPage businessId={business.id} currency={currency} />
          ) : activePage === 'Payments' ? (
            <PaymentsPage businessId={business.id} currency={currency} />
          ) : activePage === 'Reports' ? (
            <ReportsPage businessId={business.id} currency={currency} />
          ) : activePage === 'Audit Logs' ? (
            <AuditLogsPage businessId={business.id} />
          ) : activePage === 'Settings' ? (
            <SettingsPage business={business} onBusinessUpdated={onBusinessUpdated} />
          ) : activePage === 'Quotations' ? (
            <QuotesPage businessId={business.id} currency={currency} />
          ) : activePage === 'Customers' ? (
            <CustomersPage businessId={business.id} />
          ) : activePage === 'Suppliers' ? (
            <SuppliersPage businessId={business.id} />
          ) : activePage === 'Purchases' ? (
            <PurchasesPage
              businessId={business.id}
              currency={business.currency}
              restockRequest={restockRequest}
              onRestockRequestHandled={handleRestockRequestHandled}
            />
          ) : activePage === 'Expenses' ? (
            <ExpensesPage businessId={business.id} currency={business.currency} />
          ) : activePage === 'Products' ? (
            <ProductsPage businessId={business.id} currency={business.currency} />
          ) : activePage === 'Inventory' ? (
            <InventoryPage
              businessId={business.id}
              currency={currency}
              onRestock={(productId, quantity) => {
                setRestockRequest({ productId, quantity })
                setActivePage('Purchases')
              }}
            />
          ) : activePage !== 'Dashboard' ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
              <h3 className="text-xl font-bold text-slate-900">{activePage}</h3>
              <p className="mt-2 text-sm text-slate-500">
                This section is coming soon. We are building it step by step.
              </p>
            </div>
          ) : (
            <>
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-2xl font-bold tracking-tight text-slate-900">Good morning, {user.name.split(' ')[0]} 👋</h3>
              <p className="mt-1 text-sm text-slate-500">Here's what's happening with your business today.</p>
            </div>
            <button
              onClick={openNewSale}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus size={17} /> New sale
            </button>
          </div>

          {error && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <span>{error}</span>
              <button onClick={loadDashboard} className="font-semibold underline">Try again</button>
            </div>
          )}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard title="Total revenue" value={loading ? 'Loading...' : formatMoney(summary?.totalRevenue ?? 0)} detail="From completed sales" icon={Wallet} iconBg="bg-blue-50 text-blue-600" />
            <MetricCard title="Total sales" value={loading ? 'Loading...' : String(summary?.totalCompletedSales ?? 0)} detail="Completed sales" icon={ShoppingCart} iconBg="bg-violet-50 text-violet-600" />
            <MetricCard title="Outstanding invoices" value={loading ? 'Loading...' : formatMoney(summary?.outstandingInvoiceTotal ?? 0)} detail={`${summary?.outstandingInvoiceCount ?? 0} unpaid invoices`} icon={CircleDollarSign} iconBg="bg-amber-50 text-amber-600" />
            <MetricCard title="Low stock items" value={loading ? 'Loading...' : String(summary?.lowStockCount ?? 0)} detail="Products needing attention" icon={Package} iconBg="bg-rose-50 text-rose-600" />
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-slate-900">Revenue overview</h4>
                  <p className="mt-1 text-xs text-slate-500">Your business revenue performance</p>
                </div>
                <span className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600">Current month</span>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <div className="rounded-xl bg-blue-50 p-5">
                  <p className="text-sm font-medium text-blue-700 dark:text-blue-200">Revenue this month</p>
                  <p className="mt-3 text-2xl font-bold tracking-tight text-blue-950 dark:text-white">
                    {loading ? 'Loading...' : formatMoney(summary?.monthlyRevenue ?? 0)}
                  </p>
                  <p className="mt-2 text-xs text-blue-700 dark:text-blue-200">From completed sales this month</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-sm font-medium text-slate-500">Sales this month</p>
                  <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                    {loading ? 'Loading...' : (summary?.monthlySalesCount ?? 0).toLocaleString()}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">Completed transactions this month</p>
                </div>
              </div>
              <div className="mt-6 rounded-xl border border-slate-100 p-4">
  <div className="mb-5">
    <h5 className="text-sm font-semibold text-slate-800">
      Revenue trend
    </h5>
    <p className="mt-1 text-xs text-slate-500">
      Completed sales over the last six months
    </p>
  </div>

  <div className="h-64 w-full">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={dashboard?.monthlyRevenueHistory ?? []}
        margin={{ top: 10, right: 10, left: 5, bottom: 0 }}
      >
        <defs>
          <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
          </linearGradient>
        </defs>

        <CartesianGrid strokeDasharray="3 3" vertical={false} />

        <XAxis
          dataKey="month"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11 }}
        />

        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11 }}
          tickFormatter={(value) => value.toLocaleString()}
        />

        <Tooltip
          formatter={(value) => formatMoney(Number(value ?? 0))}
        />

        <Area
          type="monotone"
          dataKey="revenue"
          stroke="#2563eb"
          strokeWidth={3}
          fill="url(#revenueGradient)"
        />
      </AreaChart>
    </ResponsiveContainer>
  </div>
</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900">Quick summary</h4>
                  <p className="mt-1 text-xs text-slate-500">Business snapshot</p>
                </div>
                <MoreHorizontal size={19} className="text-slate-400" />
              </div>
              <div className="mt-6 space-y-5">
                <SummaryRow icon={ShoppingCart} label="Sales this month" value={loading ? '—' : String(summary?.monthlySalesCount ?? 0)} color="bg-blue-50 text-blue-600" />
                <SummaryRow icon={CircleDollarSign} label="Open invoices" value={loading ? '—' : String(summary?.outstandingInvoiceCount ?? 0)} color="bg-violet-50 text-violet-600" />
                <SummaryRow icon={Package} label="Low stock products" value={loading ? '—' : String(summary?.lowStockCount ?? 0)} color="bg-amber-50 text-amber-600" />
                <SummaryRow icon={Activity} label="Recent stock movements" value={loading ? '—' : String(dashboard?.recentStockMovements.length ?? 0)} color="bg-emerald-50 text-emerald-600" />
              </div>
              <div className="mt-7 rounded-xl bg-blue-50 p-4">
                <p className="text-sm font-semibold text-blue-900">Keep your business moving</p>
                <p className="mt-1 text-xs leading-5 text-blue-700">Review low-stock products and outstanding invoices to stay on top of operations.</p>
              </div>
            </div>
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-5">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-3">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
                <div>
                  <h4 className="font-bold text-slate-900">Recent sales</h4>
                  <p className="mt-1 text-xs text-slate-500">Your latest completed sales</p>
                </div>
                <button className="text-xs font-semibold text-blue-600 hover:text-blue-700">View all</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="px-5 py-3 font-semibold sm:px-6">Sale</th>
                      <th className="px-5 py-3 font-semibold">Customer</th>
                      <th className="px-5 py-3 font-semibold">Amount</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboard?.recentSales.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-700 sm:px-6">
                          {item.saleNumber}
                          <p className="mt-1 text-[11px] font-normal text-slate-400">{formatDate(item.completedAt)}</p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">{item.customer?.name ?? 'Walk-in customer'}</td>
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800">{formatMoney(item.total)}</td>
                        <td className="px-5 py-4"><StatusPill status={item.status} /></td>
                      </tr>
                    ))}
                    {!loading && dashboard?.recentSales.length === 0 && (
                      <tr><td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-400">No completed sales yet.</td></tr>
                    )}
                    {loading && (
                      <tr><td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-400">Loading recent sales...</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5">
                <div>
                  <h4 className="font-bold text-slate-900">Stock alerts</h4>
                  <p className="mt-1 text-xs text-slate-500">Products that need attention</p>
                </div>
                <button className="text-xs font-semibold text-blue-600 hover:text-blue-700">View inventory</button>
              </div>
              <div className="divide-y divide-slate-100">
                {dashboard?.lowStockProducts.map((item) => {
                  const quantity = Number(item.totalQuantity)
                  const status = quantity <= 0 ? 'Out of stock' : 'Low stock'

                  return (
                    <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><Package size={17} /></div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-700">{item.name}</p>
                          <p className="text-xs text-slate-400">{item.sku}</p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-slate-800">{formatQuantity(item.totalQuantity)} units</p>
                        <StatusPill status={status} />
                      </div>
                    </div>
                  )
                })}
                {!loading && dashboard?.lowStockProducts.length === 0 && (
                  <p className="px-5 py-10 text-center text-sm text-slate-400">No low-stock products. Your inventory looks good.</p>
                )}
                {loading && <p className="px-5 py-10 text-center text-sm text-slate-400">Loading stock alerts...</p>}
              </div>
            </div>
          </section>

          <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
              <h4 className="font-bold text-slate-900">Recent stock movements</h4>
              <p className="mt-1 text-xs text-slate-500">Latest inventory activity</p>
            </div>
            <div className="divide-y divide-slate-100">
              {dashboard?.recentStockMovements.map((movement) => (
                <div key={movement.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                  <div>
                    <p className="text-sm font-semibold text-slate-700">{movement.product.name}</p>
                    <p className="mt-1 text-xs text-slate-400">{movement.product.sku} · {formatDate(movement.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-800">{movement.type.replace('_', ' ')}</p>
                    <p className="text-xs text-slate-500">{formatQuantity(movement.quantity)} units</p>
                  </div>
                </div>
              ))}
              {!loading && dashboard?.recentStockMovements.length === 0 && (
                <p className="px-5 py-8 text-center text-sm text-slate-400">No stock movements recorded yet.</p>
              )}
              {loading && <p className="px-5 py-8 text-center text-sm text-slate-400">Loading stock movements...</p>}
            </div>
          </section>

          <footer className="py-8 text-center text-xs text-slate-400">
            © 2026 BizManager. Manage your business with confidence.
          </footer>
            </>)}
        </div>
      </main>

      {aiOpen && (
        <div className="fixed bottom-28 right-4 z-[70] w-[min(92vw,28rem)] max-h-[min(760px,calc(100vh-7rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl sm:right-6">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Sparkles size={19} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">BizManager AI</p>
                <p className="text-xs text-slate-500">{business.name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAiOpen(false)}
              aria-label="Close AI assistant"
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <X size={19} />
            </button>
          </div>
          <div className="p-3">
            <AiAssistantPage businessId={business.id} currency={currency} />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setAiOpen((open) => !open)}
        aria-label={aiOpen ? 'Close AI assistant' : 'Open AI assistant'}
        aria-expanded={aiOpen}
        className="fixed bottom-24 right-5 z-[70] flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl shadow-blue-900/30 transition hover:scale-105 hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
      >
        {aiOpen ? <X size={24} /> : <Sparkles size={24} />}
      </button>
    </div>
  )
}

function MetricCard({ title, value, detail, icon: Icon, iconBg }: {
  title: string
  value: string
  detail: string
  icon: typeof Wallet
  iconBg: string
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBg}`}><Icon size={19} /></div>
      </div>
      <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
      <p className="mt-2 text-xs text-slate-400">{detail}</p>
    </div>
  )
}

function SummaryRow({ icon: Icon, label, value, color }: {
  icon: typeof Wallet
  label: string
  value: string
  color: string
}) {
  return (
    <div className="flex items-center gap-3">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}><Icon size={18} /></div>
      <p className="flex-1 text-sm text-slate-600">{label}</p>
      <p className="text-sm font-bold text-slate-900">{value}</p>
    </div>
  )
}

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    COMPLETED: 'bg-emerald-50 text-emerald-700',
    'Out of stock': 'bg-rose-50 text-rose-700',
    'Low stock': 'bg-amber-50 text-amber-700',
    RECEIPT: 'bg-emerald-50 text-emerald-700',
    ISSUE: 'bg-rose-50 text-rose-700',
    ADJUSTMENT: 'bg-blue-50 text-blue-700',
    TRANSFER: 'bg-violet-50 text-violet-700',
  }

  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${styles[status] ?? 'bg-slate-100 text-slate-600'}`}>
      {status.replace('_', ' ')}
    </span>
  )
}

export default Dashboard
