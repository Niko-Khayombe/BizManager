import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Plus,
  Search,
  RefreshCw,
  ShoppingBag,
  Truck,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  Ban,
  ArrowDownToLine,
} from 'lucide-react'
import { api } from '../lib/api'

interface Supplier {
  id: string
  name: string
  isActive: boolean
}

interface Product {
  id: string
  name: string
  sku?: string | null
  costPrice: number | string
  isActive: boolean
}

interface StockLocation {
  id: string
  name: string
  isActive: boolean
}

interface PurchaseOrderItem {
  id: string
  productId: string
  description?: string | null
  quantity: number | string
  receivedQuantity: number | string
  unitCost: number | string
  total: number | string
  product?: Product
}

interface PurchaseOrder {
  id: string
  orderNumber: string
  status: string
  orderDate: string
  expectedDate?: string | null
  subtotal: number | string
  tax: number | string
  discount: number | string
  total: number | string
  notes?: string | null
  supplier: Supplier
  items: PurchaseOrderItem[]
}

interface OrderItemForm {
  productId: string
  quantity: string
  unitCost: string
}

interface PurchasesPageProps {
  businessId: string
  currency: string
  restockRequest: { productId: string; quantity: number } | null
  onRestockRequestHandled: () => void
}

const emptyItem = (): OrderItemForm => ({
  productId: '',
  quantity: '1',
  unitCost: '',
})

function getErrorMessage(error: unknown): string {
  const responseData = (
    error as {
      response?: {
        data?: { message?: string | string[] }
      }
    }
  ).response?.data

  if (Array.isArray(responseData?.message)) {
    return responseData.message.join(', ')
  }

  return responseData?.message || 'Something went wrong. Please try again.'
}

function formatDate(value?: string | null): string {
  if (!value) return '—'

  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function statusStyle(status: string): string {
  switch (status) {
    case 'RECEIVED':
      return 'bg-emerald-100 text-emerald-700'
    case 'PARTIALLY_RECEIVED':
      return 'bg-blue-100 text-blue-700'
    case 'ORDERED':
      return 'bg-amber-100 text-amber-700'
    case 'CANCELLED':
      return 'bg-rose-100 text-rose-700'
    default:
      return 'bg-slate-100 text-slate-600'
  }
}

export default function PurchasesPage({
  businessId,
  currency,
  restockRequest,
  onRestockRequestHandled,
}: PurchasesPageProps) {
  const [orders, setOrders] = useState<PurchaseOrder[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [locations, setLocations] = useState<StockLocation[]>([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showReceiveModal, setShowReceiveModal] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null)

  const [supplierId, setSupplierId] = useState('')
  const [orderDate, setOrderDate] = useState('')
  const [expectedDate, setExpectedDate] = useState('')
  const [tax, setTax] = useState('0')
  const [discount, setDiscount] = useState('0')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<OrderItemForm[]>([emptyItem()])
  const [saving, setSaving] = useState(false)

  const [receiveLocationId, setReceiveLocationId] = useState('')
  const [receiveQuantities, setReceiveQuantities] = useState<
    Record<string, string>
  >({})

  const money = useMemo(
    () =>
      new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency,
        maximumFractionDigits: 2,
      }),
    [currency],
  )

  async function loadData(showRefresh = false) {
    if (showRefresh) setRefreshing(true)
    else setLoading(true)

    setError('')

    try {
      const [ordersResponse, suppliersResponse, productsResponse, locationsResponse] =
        await Promise.all([
          api.get(`/businesses/${businessId}/purchase-orders`),
          api.get(`/businesses/${businessId}/suppliers`),
          api.get(`/businesses/${businessId}/products`),
          api.get(`/businesses/${businessId}/stock-locations`),
        ])

      setOrders(ordersResponse.data)
      setSuppliers(suppliersResponse.data)
      setProducts(productsResponse.data)
      setLocations(locationsResponse.data)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [businessId])

  useEffect(() => {
    if (!restockRequest || loading) return

    const product = products.find(
      (item) => item.id === restockRequest.productId,
    )

    if (!product) {
      setError('The selected product could not be found. Please refresh and try again.')
      onRestockRequestHandled()
      return
    }

    resetCreateForm()
    setItems([{
      productId: product.id,
      quantity: String(restockRequest.quantity),
      unitCost: String(product.costPrice),
    }])
    setNotes('Restock from low-stock alert')
    setError('')
    setShowCreateModal(true)
    onRestockRequestHandled()
  }, [restockRequest, loading, products, onRestockRequestHandled])

  const activeSuppliers = suppliers.filter((supplier) => supplier.isActive)
  const activeProducts = products.filter((product) => product.isActive)
  const activeLocations = locations.filter((location) => location.isActive)

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      order.supplier?.name.toLowerCase().includes(search.toLowerCase())

    const matchesStatus =
      statusFilter === 'ALL' || order.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const orderStats = {
    total: orders.length,
    pending: orders.filter((order) => order.status === 'ORDERED').length,
    partial: orders.filter(
      (order) => order.status === 'PARTIALLY_RECEIVED',
    ).length,
    received: orders.filter((order) => order.status === 'RECEIVED').length,
  }

  const subtotal = items.reduce((sum, item) => {
    return sum + Number(item.quantity || 0) * Number(item.unitCost || 0)
  }, 0)

  const estimatedTotal =
    subtotal + Number(tax || 0) - Number(discount || 0)

  function resetCreateForm() {
    setSupplierId('')
    setOrderDate('')
    setExpectedDate('')
    setTax('0')
    setDiscount('0')
    setNotes('')
    setItems([emptyItem()])
  }

  function updateItem(
    index: number,
    field: keyof OrderItemForm,
    value: string,
  ) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item,
      ),
    )
  }

  function selectProduct(index: number, productId: string) {
    const product = activeProducts.find((item) => item.id === productId)

    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              productId,
              unitCost: product ? String(product.costPrice) : '',
            }
          : item,
      ),
    )
  }

  function addItemRow() {
    setItems((current) => [...current, emptyItem()])
  }

  function removeItemRow(index: number) {
    setItems((current) =>
      current.length > 1
        ? current.filter((_, itemIndex) => itemIndex !== index)
        : current,
    )
  }

  async function handleCreateOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!supplierId) {
      setError('Please select a supplier.')
      return
    }

    if (
      items.some(
        (item) =>
          !item.productId ||
          Number(item.quantity) <= 0 ||
          Number(item.unitCost) < 0 ||
          item.quantity.trim() === '' ||
          item.unitCost.trim() === '',
      )
    ) {
      setError('Please complete every purchase item with valid quantities and costs.')
      return
    }

    const productIds = items.map((item) => item.productId)

    if (new Set(productIds).size !== productIds.length) {
      setError('A product can only appear once in a purchase order.')
      return
    }

    if (Number(discount) > subtotal + Number(tax)) {
      setError('Discount cannot be greater than the subtotal plus tax.')
      return
    }

    setSaving(true)

    try {
      await api.post(`/businesses/${businessId}/purchase-orders`, {
        supplierId,
        ...(orderDate ? { orderDate } : {}),
        ...(expectedDate ? { expectedDate } : {}),
        tax: Number(tax || 0),
        discount: Number(discount || 0),
        notes: notes.trim() || undefined,
        items: items.map((item) => ({
          productId: item.productId,
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost),
        })),
      })

      setShowCreateModal(false)
      resetCreateForm()
      setSuccess('Purchase order created successfully.')
      await loadData(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleOrder(order: PurchaseOrder) {
    if (!window.confirm(`Mark ${order.orderNumber} as ordered?`)) return

    setError('')
    setSuccess('')

    try {
      await api.post(
        `/businesses/${businessId}/purchase-orders/${order.id}/order`,
      )
      setSuccess(`${order.orderNumber} marked as ordered.`)
      await loadData(true)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  async function handleCancel(order: PurchaseOrder) {
    if (!window.confirm(`Cancel purchase order ${order.orderNumber}?`)) return

    setError('')
    setSuccess('')

    try {
      await api.post(
        `/businesses/${businessId}/purchase-orders/${order.id}/cancel`,
      )
      setSuccess(`${order.orderNumber} cancelled.`)
      await loadData(true)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  function openReceiveModal(order: PurchaseOrder) {
    setSelectedOrder(order)
    setReceiveLocationId(activeLocations[0]?.id || '')

    const quantities: Record<string, string> = {}

    order.items.forEach((item) => {
      const remaining =
        Number(item.quantity) - Number(item.receivedQuantity)

      quantities[item.id] = remaining > 0 ? String(remaining) : ''
    })

    setReceiveQuantities(quantities)
    setShowReceiveModal(true)
    setError('')
  }

  async function handleReceiveStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!selectedOrder) return

    if (!receiveLocationId) {
      setError('Please select a stock location.')
      return
    }

    const receiveItems = selectedOrder.items
      .map((item) => ({
        purchaseOrderItemId: item.id,
        quantity: Number(receiveQuantities[item.id] || 0),
      }))
      .filter((item) => item.quantity > 0)

    if (receiveItems.length === 0) {
      setError('Enter a quantity to receive for at least one item.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await api.post(
        `/businesses/${businessId}/purchase-orders/${selectedOrder.id}/receive`,
        {
          locationId: receiveLocationId,
          items: receiveItems,
        },
      )

      setShowReceiveModal(false)
      setSelectedOrder(null)
      setSuccess('Stock received successfully and inventory updated.')
      await loadData(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Purchases</h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage supplier orders and receive stock into your inventory.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadData(true)}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              resetCreateForm()
              setError('')
              setShowCreateModal(true)
            }}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={18} />
            New purchase order
          </button>
        </div>
      </div>

      {error && !showCreateModal && !showReceiveModal && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
          <button type="button" onClick={() => setError('')} className="ml-auto">
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 size={18} />
          {success}
          <button type="button" onClick={() => setSuccess('')} className="ml-auto">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Total purchase orders',
            value: orderStats.total,
            icon: ShoppingBag,
            color: 'bg-blue-50 text-blue-600',
          },
          {
            label: 'Awaiting delivery',
            value: orderStats.pending,
            icon: Clock,
            color: 'bg-amber-50 text-amber-600',
          },
          {
            label: 'Partially received',
            value: orderStats.partial,
            icon: Truck,
            color: 'bg-violet-50 text-violet-600',
          },
          {
            label: 'Fully received',
            value: orderStats.received,
            icon: CheckCircle2,
            color: 'bg-emerald-50 text-emerald-600',
          },
        ].map((stat) => {
          const Icon = stat.icon

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">{stat.label}</p>
                <div className={`rounded-xl p-2.5 ${stat.color}`}>
                  <Icon size={20} />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {stat.value}
              </p>
            </div>
          )
        })}
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search order number or supplier..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ORDERED">Ordered</option>
            <option value="PARTIALLY_RECEIVED">Partially received</option>
            <option value="RECEIVED">Received</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <RefreshCw size={26} className="animate-spin text-blue-600" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-16 text-center">
            <ShoppingBag size={42} className="mx-auto text-slate-300" />
            <h3 className="mt-4 font-semibold text-slate-800">
              No purchase orders found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Create a purchase order to start tracking supplier purchases.
            </p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-3 py-3 font-semibold">Order</th>
                  <th className="px-3 py-3 font-semibold">Supplier</th>
                  <th className="px-3 py-3 font-semibold">Order date</th>
                  <th className="px-3 py-3 font-semibold">Expected date</th>
                  <th className="px-3 py-3 font-semibold">Total</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50/70"
                  >
                    <td className="px-3 py-4 font-semibold text-slate-900">
                      {order.orderNumber}
                      <p className="mt-1 text-xs font-normal text-slate-400">
                        {order.items.length} item(s)
                      </p>
                    </td>
                    <td className="px-3 py-4 text-slate-700">
                      {order.supplier?.name || 'Unknown supplier'}
                    </td>
                    <td className="px-3 py-4 text-slate-600">
                      {formatDate(order.orderDate)}
                    </td>
                    <td className="px-3 py-4 text-slate-600">
                      {formatDate(order.expectedDate)}
                    </td>
                    <td className="px-3 py-4 font-semibold text-slate-900">
                      {money.format(Number(order.total))}
                    </td>
                    <td className="px-3 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(order.status)}`}
                      >
                        {order.status.replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex justify-end gap-2">
                        {order.status === 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => void handleOrder(order)}
                            title="Mark as ordered"
                            className="rounded-lg bg-blue-50 p-2 text-blue-700 hover:bg-blue-100"
                          >
                            <ShoppingBag size={16} />
                          </button>
                        )}

                        {['ORDERED', 'PARTIALLY_RECEIVED'].includes(
                          order.status,
                        ) && (
                          <button
                            type="button"
                            onClick={() => openReceiveModal(order)}
                            title="Receive stock"
                            className="rounded-lg bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100"
                          >
                            <ArrowDownToLine size={16} />
                          </button>
                        )}

                        {['DRAFT', 'ORDERED'].includes(order.status) && (
                          <button
                            type="button"
                            onClick={() => void handleCancel(order)}
                            title="Cancel purchase order"
                            className="rounded-lg bg-rose-50 p-2 text-rose-700 hover:bg-rose-100"
                          >
                            <Ban size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-6">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Create purchase order
                </h3>
                <p className="text-sm text-slate-500">
                  Add supplier and products to purchase.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-5 p-5">
              {error && (
                <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="sm:col-span-3">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Supplier *
                  </span>
                  <select
                    required
                    value={supplierId}
                    onChange={(event) => setSupplierId(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="">Select supplier</option>
                    {activeSuppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                  {activeSuppliers.length === 0 && (
                    <span className="mt-1 block text-xs text-rose-600">
                      Add an active supplier before creating a purchase order.
                    </span>
                  )}
                </label>

                <label>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Order date
                  </span>
                  <input
                    type="date"
                    value={orderDate}
                    onChange={(event) => setOrderDate(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </label>

                <label>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Expected delivery
                  </span>
                  <input
                    type="date"
                    value={expectedDate}
                    onChange={(event) => setExpectedDate(event.target.value)}
                    min={orderDate || undefined}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </label>

                <label>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Tax ({currency})
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={tax}
                    onChange={(event) => setTax(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </label>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="font-semibold text-slate-900">
                    Purchase items
                  </h4>
                  <button
                    type="button"
                    onClick={addItemRow}
                    className="flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700"
                  >
                    <Plus size={16} />
                    Add item
                  </button>
                </div>

                <div className="space-y-3">
                  {items.map((item, index) => (
                    <div
                      key={index}
                      className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-12"
                    >
                      <label className="sm:col-span-6">
                        <span className="mb-1 block text-xs font-medium text-slate-500">
                          Product *
                        </span>
                        <select
                          required
                          value={item.productId}
                          onChange={(event) =>
                            selectProduct(index, event.target.value)
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                        >
                          <option value="">Select product</option>
                          {activeProducts
                            .filter(
                              (product) =>
                                product.id === item.productId ||
                                !items.some(
                                  (other, otherIndex) =>
                                    otherIndex !== index &&
                                    other.productId === product.id,
                                ),
                            )
                            .map((product) => (
                              <option key={product.id} value={product.id}>
                                {product.name}
                                {product.sku ? ` (${product.sku})` : ''}
                              </option>
                            ))}
                        </select>
                      </label>

                      <label className="sm:col-span-2">
                        <span className="mb-1 block text-xs font-medium text-slate-500">
                          Quantity *
                        </span>
                        <input
                          required
                          type="number"
                          min="0.001"
                          step="0.001"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(index, 'quantity', event.target.value)
                          }
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="sm:col-span-3">
                        <span className="mb-1 block text-xs font-medium text-slate-500">
                          Unit cost ({currency}) *
                        </span>
                        <input
                          required
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitCost}
                          onChange={(event) =>
                            updateItem(index, 'unitCost', event.target.value)
                          }
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        />
                      </label>

                      <div className="flex items-end justify-between sm:col-span-1 sm:justify-center">
                        <span className="pb-2 text-xs font-semibold text-slate-700 sm:hidden">
                          {money.format(
                            Number(item.quantity || 0) *
                              Number(item.unitCost || 0),
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItemRow(index)}
                          disabled={items.length === 1}
                          className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                          title="Remove item"
                        >
                          <X size={17} />
                        </button>
                      </div>

                      <div className="hidden text-right text-xs text-slate-500 sm:col-span-12 sm:block">
                        Line total:{' '}
                        <strong className="text-slate-800">
                          {money.format(
                            Number(item.quantity || 0) *
                              Number(item.unitCost || 0),
                          )}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>

                {activeProducts.length === 0 && (
                  <p className="mt-2 text-sm text-rose-600">
                    Add active products before creating a purchase order.
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Discount ({currency})
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount}
                    onChange={(event) => setDiscount(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </label>

                <label>
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Notes
                  </span>
                  <input
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Optional notes"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                </label>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Subtotal</span>
                  <span>{money.format(subtotal)}</span>
                </div>
                <div className="mt-2 flex justify-between text-sm text-slate-600">
                  <span>Tax</span>
                  <span>{money.format(Number(tax || 0))}</span>
                </div>
                <div className="mt-2 flex justify-between text-sm text-slate-600">
                  <span>Discount</span>
                  <span>-{money.format(Number(discount || 0))}</span>
                </div>
                <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 font-bold text-slate-900">
                  <span>Estimated total</span>
                  <span>{money.format(estimatedTotal)}</span>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    activeSuppliers.length === 0 ||
                    activeProducts.length === 0
                  }
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Creating...' : 'Create purchase order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showReceiveModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-6">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Receive stock
                </h3>
                <p className="text-sm text-slate-500">
                  {selectedOrder.orderNumber} · {selectedOrder.supplier.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReceiveModal(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleReceiveStock} className="space-y-5 p-5">
              {error && (
                <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Receive into stock location *
                </span>
                <select
                  required
                  value={receiveLocationId}
                  onChange={(event) =>
                    setReceiveLocationId(event.target.value)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="">Select stock location</option>
                  {activeLocations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
                {activeLocations.length === 0 && (
                  <span className="mt-1 block text-xs text-rose-600">
                    Create an active stock location before receiving stock.
                  </span>
                )}
              </label>

              <div className="space-y-3">
                {selectedOrder.items.map((item) => {
                  const remaining =
                    Number(item.quantity) - Number(item.receivedQuantity)

                  return (
                    <div
                      key={item.id}
                      className="grid grid-cols-1 items-center gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-7">
                        <p className="font-semibold text-slate-800">
                          {item.product?.name || item.description || 'Product'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Ordered: {Number(item.quantity)} · Already received:{' '}
                          {Number(item.receivedQuantity)} · Remaining:{' '}
                          {remaining}
                        </p>
                      </div>
                      <label className="sm:col-span-5">
                        <span className="mb-1 block text-xs font-medium text-slate-500">
                          Quantity to receive
                        </span>
                        <input
                          type="number"
                          min="0"
                          max={remaining}
                          step="0.001"
                          value={receiveQuantities[item.id] ?? ''}
                          disabled={remaining <= 0}
                          onChange={(event) =>
                            setReceiveQuantities((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100"
                        />
                      </label>
                    </div>
                  )
                })}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowReceiveModal(false)}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || activeLocations.length === 0}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? 'Receiving...' : 'Receive stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
