import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Plus, Search, RefreshCw, X, ShoppingCart,
  CheckCircle, Ban, Trash2, Package,
} from 'lucide-react'
import { api } from '../lib/api'

interface Customer {
  id: string
  name: string
  email?: string | null
}

interface Product {
  id: string
  name: string
  sku: string
  sellingPrice: number | string
  isActive: boolean
}

interface StockLocation {
  id: string
  name: string
  isActive: boolean
}

interface StockLevel {
  productId: string
  locationId: string
  quantity: number | string
}

interface SaleItem {
  id: string
  productId: string
  locationId: string
  description: string
  quantity: number | string
  unitPrice: number | string
  discount: number | string
  total: number | string
  product?: Product
  location?: StockLocation
}

interface Sale {
  id: string
  saleNumber: string
  status: 'DRAFT' | 'COMPLETED' | 'CANCELLED'
  customer: Customer | null
  items: SaleItem[]
  subtotal: number | string
  discount: number | string
  total: number | string
  notes?: string | null
  createdAt: string
  completedAt?: string | null
}

interface SaleFormItem {
  productId: string
  locationId: string
  quantity: string
  unitPrice: string
  discount: string
}

interface SaleForm {
  customerId: string
  notes: string
  items: SaleFormItem[]
}

const emptyItem: SaleFormItem = {
  productId: '',
  locationId: '',
  quantity: '1',
  unitPrice: '',
  discount: '0',
}

const emptyForm: SaleForm = {
  customerId: '',
  notes: '',
  items: [{ ...emptyItem }],
}

function getErrorMessage(error: unknown): string {
  const response = (
    error as {
      response?: { data?: { message?: string | string[] } }
    }
  )?.response?.data?.message

  if (Array.isArray(response)) return response.join(', ')
  return response || 'Something went wrong. Please try again.'
}

function money(value: number | string, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

function quantity(value: number | string) {
  return Number(value || 0).toLocaleString('en-KE', {
    maximumFractionDigits: 3,
  })
}

function statusStyle(status: Sale['status']) {
  if (status === 'COMPLETED') return 'bg-emerald-50 text-emerald-700'
  if (status === 'CANCELLED') return 'bg-rose-50 text-rose-700'
  return 'bg-amber-50 text-amber-700'
}

export default function SalesPage({
  businessId,
  currency,
  initialCreate = false,
  onCreateHandled,
}: {
  businessId: string
  currency: string
  initialCreate?: boolean
  onCreateHandled?: () => void
}) {
  const [sales, setSales] = useState<Sale[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [locations, setLocations] = useState<StockLocation[]>([])
  const [stocks, setStocks] = useState<StockLevel[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<SaleForm>(emptyForm)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadData() {
    setLoading(true)
    setError('')

    try {
      const [
        salesResponse,
        customerResponse,
        productResponse,
        locationResponse,
        stockResponse,
      ] = await Promise.all([
        api.get(`/businesses/${businessId}/sales`, {
          params: { limit: 100 },
        }),
        api.get<Customer[]>(`/businesses/${businessId}/customers`),
        api.get<Product[]>(`/businesses/${businessId}/products`),
        api.get<StockLocation[]>(`/businesses/${businessId}/stock-locations`),
        api.get<{ stocks: StockLevel[] }>(
          `/businesses/${businessId}/stock-levels`,
        ),
      ])

      setSales(salesResponse.data.sales)
      setCustomers(customerResponse.data)
      setProducts(productResponse.data)
      setLocations(locationResponse.data)
      setStocks(stockResponse.data.stocks)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [businessId])

  useEffect(() => {
    if (!initialCreate || loading) return
    setForm(emptyForm)
    setError('')
    setSuccess('')
    setModalOpen(true)
    onCreateHandled?.()
  }, [initialCreate, loading, onCreateHandled])

  const filteredSales = useMemo(() => {
    const term = search.trim().toLowerCase()

    return sales.filter((sale) => {
      const matchesSearch =
        !term ||
        sale.saleNumber.toLowerCase().includes(term) ||
        (sale.customer?.name || 'walk-in customer')
          .toLowerCase()
          .includes(term)

      const matchesStatus = !statusFilter || sale.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [sales, search, statusFilter])

  const activeProducts = products.filter((product) => product.isActive)
  const activeLocations = locations.filter((location) => location.isActive)

  function availableStock(productId: string, locationId: string) {
    const stock = stocks.find(
      (item) =>
        item.productId === productId && item.locationId === locationId,
    )
    return Number(stock?.quantity || 0)
  }

  function openNewSale() {
    setForm(emptyForm)
    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return
    setModalOpen(false)
    setForm(emptyForm)
    setError('')
  }

  function updateItem(
    index: number,
    changes: Partial<SaleFormItem>,
  ) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...changes } : item,
      ),
    }))
  }

  function selectProduct(index: number, productId: string) {
    const product = products.find((item) => item.id === productId)

    updateItem(index, {
      productId,
      unitPrice: product ? String(product.sellingPrice) : '',
      locationId: '',
    })
  }

  function addItem() {
    setForm((current) => ({
      ...current,
      items: [...current.items, { ...emptyItem }],
    }))
  }

  function removeItem(index: number) {
    setForm((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  const subtotal = form.items.reduce(
    (sum, item) =>
      sum + Math.max(0, Number(item.quantity) || 0) *
        Math.max(0, Number(item.unitPrice) || 0),
    0,
  )

  const discountTotal = form.items.reduce(
    (sum, item) => sum + Math.max(0, Number(item.discount) || 0),
    0,
  )

  const total = Math.max(0, subtotal - discountTotal)

  async function createSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const items = form.items.map((item) => ({
        productId: item.productId,
        locationId: item.locationId,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        discount: Number(item.discount || 0),
      }))

      for (const item of items) {
        if (!item.productId || !item.locationId) {
          throw new Error('Select a product and stock location for every item.')
        }
        if (item.quantity <= 0 || item.unitPrice < 0 || item.discount < 0) {
          throw new Error('Enter valid quantities, prices and discounts.')
        }
        if (item.discount > item.quantity * item.unitPrice) {
          throw new Error('An item discount cannot exceed its total value.')
        }
        if (item.quantity > availableStock(item.productId, item.locationId)) {
          const product = products.find((p) => p.id === item.productId)
          throw new Error(
            `Insufficient stock for ${product?.name || 'a selected product'} at the selected location.`,
          )
        }
      }

      await api.post(`/businesses/${businessId}/sales`, {
        customerId: form.customerId || undefined,
        notes: form.notes.trim() || undefined,
        items,
      })

      setSuccess('Sale created successfully as a draft.')
      setModalOpen(false)
      setForm(emptyForm)
      await loadData()
    } catch (err) {
      setError(
        err instanceof Error && !('response' in err)
          ? err.message
          : getErrorMessage(err),
      )
    } finally {
      setSaving(false)
    }
  }

  async function runSaleAction(saleId: string, action: 'complete' | 'cancel') {
    const confirmation =
      action === 'complete'
        ? 'Complete this sale? Stock will be deducted immediately.'
        : 'Cancel this draft sale?'

    if (!window.confirm(confirmation)) return

    setError('')
    setSuccess('')

    try {
      const response = await api.post(
        `/businesses/${businessId}/sales/${saleId}/${action}`,
      )
      setSuccess(
        response.data?.message ||
          (action === 'complete' ? 'Sale completed.' : 'Sale cancelled.'),
      )
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const completedCount = sales.filter(
    (sale) => sale.status === 'COMPLETED',
  ).length
  const draftCount = sales.filter((sale) => sale.status === 'DRAFT').length
  const totalRevenue = sales
    .filter((sale) => sale.status === 'COMPLETED')
    .reduce((sum, sale) => sum + Number(sale.total), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-2xl font-bold text-slate-900">Sales</h3>
          <p className="mt-1 text-sm text-slate-500">
            Create sales, track transactions and manage stock deductions.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={openNewSale}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus size={17} /> New sale
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <span>{error}</span>
          <button onClick={() => setError('')} aria-label="Dismiss error">
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <span>{success}</span>
          <button onClick={() => setSuccess('')} aria-label="Dismiss message">
            <X size={17} />
          </button>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total sales</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{sales.length}</p>
          <p className="mt-1 text-xs text-slate-400">Latest 100 transactions</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Completed sales</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">{completedCount}</p>
          <p className="mt-1 text-xs text-slate-400">Successfully completed</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Completed revenue</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {money(totalRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-400">{draftCount} draft sales awaiting completion</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3">
            <Search size={17} className="text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search sale number or customer..."
              className="w-full py-2.5 text-sm outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none"
          >
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Sale</th>
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Items</th>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Total</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSales.map((sale) => (
                <tr key={sale.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800">
                    {sale.saleNumber}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                    {sale.customer?.name || 'Walk-in customer'}
                  </td>
                  <td className="px-5 py-4 text-slate-600">
                    {sale.items?.length || 0}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                    {new Date(sale.createdAt).toLocaleDateString('en-KE')}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800">
                    {money(sale.total, currency)}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(sale.status)}`}>
                      {sale.status}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      {sale.status === 'DRAFT' && (
                        <>
                          <button
                            onClick={() => void runSaleAction(sale.id, 'complete')}
                            title="Complete sale and deduct stock"
                            className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                          >
                            <CheckCircle size={17} />
                          </button>
                          <button
                            onClick={() => void runSaleAction(sale.id, 'cancel')}
                            title="Cancel draft sale"
                            className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                          >
                            <Ban size={17} />
                          </button>
                        </>
                      )}
                      {sale.status !== 'DRAFT' && (
                        <span className="text-xs text-slate-400">No actions</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filteredSales.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center">
                    <ShoppingCart size={30} className="mx-auto text-slate-300" />
                    <p className="mt-3 font-semibold text-slate-700">No sales found</p>
                    <p className="mt-1 text-sm text-slate-400">
                      Create your first sale or change your search filters.
                    </p>
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    Loading sales...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 sm:p-6">
          <div className="my-auto w-full max-w-4xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Create new sale</h3>
                <p className="mt-1 text-xs text-slate-500">
                  This creates a draft. Stock is deducted only when completed.
                </p>
              </div>
              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={createSale} className="space-y-6 p-5 sm:p-6">
              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Customer
                  </span>
                  <select
                    value={form.customerId}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        customerId: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="">Walk-in customer</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Notes (optional)
                  </span>
                  <input
                    value={form.notes}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        notes: event.target.value,
                      }))
                    }
                    maxLength={1000}
                    placeholder="Sale notes..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </label>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900">Sale items</h4>
                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    <Plus size={15} /> Add item
                  </button>
                </div>

                {form.items.map((item, index) => {
                  const selectedProduct = products.find(
                    (product) => product.id === item.productId,
                  )
                  const stockAvailable = availableStock(
                    item.productId,
                    item.locationId,
                  )

                  return (
                    <div
                      key={index}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-sm font-semibold text-slate-700">
                          Item {index + 1}
                        </p>
                        {form.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                            aria-label={`Remove item ${index + 1}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block sm:col-span-2">
                          <span className="mb-1 block text-xs font-semibold text-slate-600">
                            Product
                          </span>
                          <select
                            required
                            value={item.productId}
                            onChange={(event) =>
                              selectProduct(index, event.target.value)
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          >
                            <option value="">Select a product</option>
                            {activeProducts.map((product) => (
                              <option key={product.id} value={product.id}>
                                {product.name} ({product.sku})
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="block sm:col-span-2">
                          <span className="mb-1 block text-xs font-semibold text-slate-600">
                            Stock location
                          </span>
                          <select
                            required
                            value={item.locationId}
                            onChange={(event) =>
                              updateItem(index, {
                                locationId: event.target.value,
                              })
                            }
                            disabled={!item.productId}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50"
                          >
                            <option value="">Select a location</option>
                            {activeLocations.map((location) => (
                              <option key={location.id} value={location.id}>
                                {location.name} — {quantity(
                                  availableStock(item.productId, location.id),
                                )} available
                              </option>
                            ))}
                          </select>
                          {item.productId && item.locationId && (
                            <span className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                              <Package size={13} />
                              {quantity(stockAvailable)} units available
                              {Number(item.quantity) > stockAvailable && (
                                <span className="font-semibold text-rose-600">
                                  — insufficient stock
                                </span>
                              )}
                            </span>
                          )}
                        </label>

                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-slate-600">
                            Quantity
                          </span>
                          <input
                            required
                            type="number"
                            min="0.001"
                            step="0.001"
                            value={item.quantity}
                            onChange={(event) =>
                              updateItem(index, { quantity: event.target.value })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </label>

                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-slate-600">
                            Unit price ({currency})
                          </span>
                          <input
                            required
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(event) =>
                              updateItem(index, { unitPrice: event.target.value })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </label>

                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-slate-600">
                            Item discount ({currency})
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.discount}
                            onChange={(event) =>
                              updateItem(index, { discount: event.target.value })
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </label>

                        <div className="flex items-end justify-between rounded-lg bg-slate-50 px-3 py-2.5">
                          <span className="text-xs font-medium text-slate-500">
                            Line total
                          </span>
                          <span className="font-bold text-slate-900">
                            {money(
                              Math.max(
                                0,
                                Number(item.quantity || 0) *
                                  Number(item.unitPrice || 0) -
                                  Number(item.discount || 0),
                              ),
                              currency,
                            )}
                          </span>
                        </div>
                      </div>

                      {!selectedProduct && item.productId && (
                        <p className="mt-2 text-xs text-rose-600">
                          This product is no longer available.
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <div className="ml-auto max-w-sm space-y-2">
                  <div className="flex justify-between text-sm text-slate-600">
                    <span>Subtotal</span>
                    <span>{money(subtotal, currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-slate-600">
                    <span>Discount</span>
                    <span>{money(discountTotal, currency)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
                    <span>Total</span>
                    <span>{money(total, currency)}</span>
                  </div>
                </div>
              </div>

              {(activeProducts.length === 0 || activeLocations.length === 0) && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  You need at least one active product and one active stock location to create a sale.
                </p>
              )}

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    activeProducts.length === 0 ||
                    activeLocations.length === 0 ||
                    form.items.some((item) => !item.productId || !item.locationId)
                  }
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? 'Creating sale...' : 'Create draft sale'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
