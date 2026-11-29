import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Boxes, MapPin, ArrowDownToLine, ArrowUpFromLine, Banknote,
  ArrowLeftRight, SlidersHorizontal, History, AlertTriangle,
  Plus, Pencil, Trash2, RefreshCw,
} from 'lucide-react'
import { api } from '../lib/api'

interface Product {
  id: string
  name: string
  sku: string
  costPrice: number | string
  minimumStock: number | string
}

interface Location {
  id: string
  name: string
  description?: string | null
  isActive: boolean
}

interface Stock {
  id: string
  quantity: number | string
  totalQuantity: number | string
  isLowStock: boolean
  product: Product
  location: Location
}

interface Movement {
  id: string
  type: string
  quantity: number | string
  reference?: string | null
  note?: string | null
  createdAt: string
  product: Product
  fromLocation?: Location | null
  toLocation?: Location | null
}

type Tab = 'levels' | 'locations' | 'operations' | 'movements' | 'low-stock'
type Operation = 'receipt' | 'issue' | 'adjustment' | 'transfer'

const tabs: { id: Tab; label: string; icon: typeof Boxes }[] = [
  { id: 'levels', label: 'Stock levels', icon: Boxes },
  { id: 'locations', label: 'Locations', icon: MapPin },
  { id: 'operations', label: 'Stock operations', icon: ArrowLeftRight },
  { id: 'movements', label: 'Movement history', icon: History },
  { id: 'low-stock', label: 'Low stock', icon: AlertTriangle },
]

function getError(error: unknown) {
  const message = (
    error as { response?: { data?: { message?: string | string[] } } }
  ).response?.data?.message

  return Array.isArray(message)
    ? message.join(', ')
    : message || 'Something went wrong. Please try again.'
}

function quantity(value: number | string) {
  return Number(value).toLocaleString('en-KE', {
    maximumFractionDigits: 3,
  })
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: currency || 'KES',
    maximumFractionDigits: 2,
  }).format(value)
}

const emptyLocation = { name: '', description: '' }

export default function InventoryPage({
  businessId,
  currency,
  onRestock,
}: {
  businessId: string
  currency: string
  onRestock: (productId: string, quantity: number) => void
}) {
  const [tab, setTab] = useState<Tab>('levels')
  const [products, setProducts] = useState<Product[]>([])
  const [locations, setLocations] = useState<Location[]>([])
  const [stocks, setStocks] = useState<Stock[]>([])
  const [allStockLevels, setAllStockLevels] = useState<Stock[]>([])
  const [lowStock, setLowStock] = useState<Stock[]>([])
  const [movements, setMovements] = useState<Movement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [locationForm, setLocationForm] = useState(emptyLocation)
  const [editingLocation, setEditingLocation] = useState<Location | null>(null)
  const [showLocationForm, setShowLocationForm] = useState(false)
  const [saving, setSaving] = useState(false)

  const [operation, setOperation] = useState<Operation>('receipt')
  const [operationForm, setOperationForm] = useState({
    productId: '',
    locationId: '',
    fromLocationId: '',
    toLocationId: '',
    quantity: '',
    newQuantity: '',
    reference: '',
    note: '',
  })

  const [productFilter, setProductFilter] = useState('')
  const [locationFilter, setLocationFilter] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [movementType, setMovementType] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  async function loadData() {
    setLoading(true)
    setError('')

    try {
      const [productRes, locationRes, stockRes, lowRes] = await Promise.all([
        api.get(`/businesses/${businessId}/products`),
        api.get(`/businesses/${businessId}/stock-locations`),
        api.get(`/businesses/${businessId}/stock-levels`),
        api.get(`/businesses/${businessId}/low-stock`),
      ])

      setProducts(productRes.data)
      setLocations(locationRes.data)
      setStocks(stockRes.data.stocks)
      setAllStockLevels(stockRes.data.stocks)
      setLowStock(
        lowRes.data.products.map((product: Product & {
          totalQuantity: number | string
          stocks: Array<{ location: Location }>
        }) => ({
          id: product.id,
          quantity: product.totalQuantity,
          isLowStock: true,
          product,
          location: { id: '', name: 'All locations', isActive: true },
        })),
      )

      if (!operationForm.productId && productRes.data.length) {
        setOperationForm((current) => ({
          ...current,
          productId: productRes.data[0].id,
        }))
      }

      if (!operationForm.locationId && locationRes.data.length) {
        setOperationForm((current) => ({
          ...current,
          locationId: locationRes.data.find((item: Location) => item.isActive)?.id || '',
          fromLocationId: locationRes.data.find((item: Location) => item.isActive)?.id || '',
          toLocationId: locationRes.data.find((item: Location) => item.isActive)?.id || '',
        }))
      }
    } catch (err) {
      setError(getError(err))
    } finally {
      setLoading(false)
    }
  }

  async function loadMovements(nextPage = page) {
    try {
      const params: Record<string, string | number> = {
        page: nextPage,
        limit: 20,
      }
      if (productFilter) params.productId = productFilter
      if (locationFilter) params.locationId = locationFilter
      if (movementType) params.type = movementType
      if (fromDate) params.fromDate = fromDate
      if (toDate) params.toDate = toDate

      const response = await api.get(
        `/businesses/${businessId}/stock-movements`,
        { params },
      )
      setMovements(response.data.movements)
      setTotalPages(Math.max(1, response.data.pagination.totalPages))
    } catch (err) {
      setError(getError(err))
    }
  }

  async function loadStockFilters() {
    try {
      const params: Record<string, string> = {}
      if (productFilter) params.productId = productFilter
      if (locationFilter) params.locationId = locationFilter
      if (lowOnly) params.lowStockOnly = 'true'

      const response = await api.get(
        `/businesses/${businessId}/stock-levels`,
        { params },
      )
      setStocks(response.data.stocks)
    } catch (err) {
      setError(getError(err))
    }
  }

  useEffect(() => {
    void loadData()
  }, [businessId])

  useEffect(() => {
  if (tab === 'movements') void loadMovements(page)
}, [tab, page, productFilter, locationFilter, movementType, fromDate, toDate])

  useEffect(() => {
    if (tab === 'levels') void loadStockFilters()
  }, [tab, productFilter, locationFilter, lowOnly])

  function notify(message: string) {
    setSuccess(message)
    setError('')
    window.setTimeout(() => setSuccess(''), 3500)
  }

  function openNewLocation() {
    setEditingLocation(null)
    setLocationForm(emptyLocation)
    setShowLocationForm(true)
  }

  function openEditLocation(location: Location) {
    setEditingLocation(location)
    setLocationForm({
      name: location.name,
      description: location.description || '',
    })
    setShowLocationForm(true)
  }

  async function saveLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')

    try {
      const url = `/businesses/${businessId}/stock-locations`
      if (editingLocation) {
        await api.patch(`${url}/${editingLocation.id}`, locationForm)
        notify('Stock location updated successfully.')
      } else {
        await api.post(url, locationForm)
        notify('Stock location created successfully.')
      }
      setShowLocationForm(false)
      await loadData()
    } catch (err) {
      setError(getError(err))
    } finally {
      setSaving(false)
    }
  }

  async function deactivateLocation(location: Location) {
    if (!window.confirm(`Deactivate "${location.name}"?`)) return

    try {
      await api.patch(
        `/businesses/${businessId}/stock-locations/${location.id}`,
        { isActive: false },
      )
      notify('Location deactivated.')
      await loadData()
    } catch (err) {
      setError(getError(err))
    }
  }

  async function deleteLocation(location: Location) {
    if (!window.confirm(`Delete "${location.name}" permanently?`)) return

    try {
      await api.delete(
        `/businesses/${businessId}/stock-locations/${location.id}`,
      )
      notify('Location deleted.')
      await loadData()
    } catch (err) {
      setError(getError(err))
    }
  }

  async function submitOperation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')

    const base = `/businesses/${businessId}/stock`
    const common = {
      productId: operationForm.productId,
      reference: operationForm.reference || undefined,
      note: operationForm.note || undefined,
    }

    let endpoint = ''
    let payload: Record<string, string | number | undefined> = common

    if (operation === 'receipt' || operation === 'issue') {
      endpoint = operation === 'receipt' ? `${base}/receipts` : `${base}/issues`
      payload = {
        ...common,
        locationId: operationForm.locationId,
        quantity: Number(operationForm.quantity),
      }
    } else if (operation === 'adjustment') {
      endpoint = `${base}/adjustments`
      payload = {
        ...common,
        locationId: operationForm.locationId,
        newQuantity: Number(operationForm.newQuantity),
      }
    } else {
      endpoint = `${base}/transfers`
      payload = {
        ...common,
        fromLocationId: operationForm.fromLocationId,
        toLocationId: operationForm.toLocationId,
        quantity: Number(operationForm.quantity),
      }
    }

    try {
      const response = await api.post(endpoint, payload)
      notify(response.data.message || 'Stock operation completed.')
      setOperationForm((current) => ({
        ...current,
        quantity: '',
        newQuantity: '',
        reference: '',
        note: '',
      }))
      await loadData()
      if (tab === 'movements') await loadMovements(1)
    } catch (err) {
      setError(getError(err))
    } finally {
      setSaving(false)
    }
  }

  const activeLocations = locations.filter((location) => location.isActive)

  const totalStockUnits = allStockLevels.reduce(
    (total, stock) => total + Number(stock.quantity),
    0,
  )

  const totalInventoryValue = allStockLevels.reduce(
    (total, stock) =>
      total + Number(stock.quantity) * Number(stock.product.costPrice),
    0,
  )

  const summaryCards = [
    {
      label: 'Inventory value (at cost)',
      value: money(totalInventoryValue, currency),
      icon: Banknote,
      color: 'text-amber-600',
      background: 'bg-amber-50',
    },
    {
      label: 'Total products',
      value: quantity(products.length),
      icon: Boxes,
      color: 'text-blue-600',
      background: 'bg-blue-50',
    },
    {
      label: 'Total stock units',
      value: quantity(totalStockUnits),
      icon: ArrowDownToLine,
      color: 'text-indigo-600',
      background: 'bg-indigo-50',
    },
    {
      label: 'Low-stock products',
      value: quantity(lowStock.length),
      icon: AlertTriangle,
      color: 'text-rose-600',
      background: 'bg-rose-50',
    },
    {
      label: 'Active locations',
      value: quantity(activeLocations.length),
      icon: MapPin,
      color: 'text-emerald-600',
      background: 'bg-emerald-50',
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Inventory management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Monitor stock, manage locations and record inventory transactions.
          </p>
        </div>
        <button
          onClick={() => { void loadData(); if (tab === 'movements') void loadMovements(1) }}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {!loading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {summaryCards.map(({ label, value, icon: Icon, color, background }) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <div className={`rounded-lg p-2 ${background}`}>
                  <Icon size={20} className={color} />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => { setTab(id); setError('') }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
              tab === id
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-500">
          Loading inventory...
        </div>
      ) : (
        <>
          {tab === 'levels' && (
            <section className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <select value={productFilter} onChange={(e) => setProductFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="">All products</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                </select>
                <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="">All locations</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
                  Low stock only
                </label>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr><th className="p-4">Product</th><th className="p-4">SKU</th><th className="p-4">Location</th><th className="p-4">Location Qty</th><th className="p-4">Total Stock</th><th className="p-4">Minimum</th><th className="p-4">Status</th></tr>
                  </thead>
                  <tbody>
                    {stocks.map((stock) => (
                      <tr key={stock.id} className="border-t border-slate-100">
                        <td className="p-4 font-semibold text-slate-800">{stock.product.name}</td>
                        <td className="p-4 text-slate-500">{stock.product.sku}</td>
                        <td className="p-4 text-slate-600">{stock.location.name}</td>
                        <td className="p-4 font-semibold text-slate-800">{quantity(stock.quantity)}</td>
                        <td className="p-4 font-semibold text-blue-700">{quantity(stock.totalQuantity)}</td>
                        <td className="p-4 text-slate-500">{quantity(stock.product.minimumStock)}</td>
                        <td className="p-4">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${stock.isLowStock ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            {stock.isLowStock ? 'Low stock' : 'In stock'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {!stocks.length && <tr><td colSpan={7} className="p-10 text-center text-slate-500">No stock records found. Receive stock to get started.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'locations' && (
            <section className="space-y-4">
              <div className="flex justify-end">
                <button onClick={openNewLocation} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                  <Plus size={16} /> Add location
                </button>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {locations.map((location) => (
                  <div key={location.id} className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-blue-50 p-3 text-blue-600"><MapPin size={20} /></div>
                        <div>
                          <h3 className="font-bold text-slate-900">{location.name}</h3>
                          <span className={`text-xs font-semibold ${location.isActive ? 'text-emerald-600' : 'text-slate-400'}`}>{location.isActive ? 'Active' : 'Inactive'}</span>
                        </div>
                      </div>
                    </div>
                    <p className="mt-3 min-h-5 text-sm text-slate-500">{location.description || 'No description'}</p>
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                      <button onClick={() => openEditLocation(location)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600"><Pencil size={13} /> Edit</button>
                      {location.isActive && <button onClick={() => void deactivateLocation(location)} className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-700">Deactivate</button>}
                      <button onClick={() => void deleteLocation(location)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600"><Trash2 size={13} /> Delete</button>
                    </div>
                  </div>
                ))}
                {!locations.length && <p className="text-sm text-slate-500">No stock locations created yet.</p>}
              </div>
            </section>
          )}

          {tab === 'operations' && (
            <section className="max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-lg font-bold text-slate-900">Record stock transaction</h3>
              <p className="mb-5 mt-1 text-sm text-slate-500">Choose the operation and enter the stock details.</p>
              <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {([
                  ['receipt', 'Receive', ArrowDownToLine],
                  ['issue', 'Issue', ArrowUpFromLine],
                  ['adjustment', 'Adjust', SlidersHorizontal],
                  ['transfer', 'Transfer', ArrowLeftRight],
                ] as const).map(([value, label, Icon]) => (
                  <button key={value} onClick={() => setOperation(value)} className={`flex flex-col items-center gap-2 rounded-lg border p-3 text-sm font-semibold ${operation === value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}>
                    <Icon size={20} />{label}
                  </button>
                ))}
              </div>
              <form onSubmit={submitOperation} className="space-y-4">
                <label className="block text-sm font-medium text-slate-700">
                  Product
                  <select required value={operationForm.productId} onChange={(e) => setOperationForm({ ...operationForm, productId: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3">
                    <option value="">Select product</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                  </select>
                </label>

                {operation === 'transfer' ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">From location
                      <select required value={operationForm.fromLocationId} onChange={(e) => setOperationForm({ ...operationForm, fromLocationId: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3">
                        <option value="">Select source</option>
                        {activeLocations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </label>
                    <label className="text-sm font-medium text-slate-700">To location
                      <select required value={operationForm.toLocationId} onChange={(e) => setOperationForm({ ...operationForm, toLocationId: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3">
                        <option value="">Select destination</option>
                        {activeLocations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </label>
                  </div>
                ) : (
                  <label className="block text-sm font-medium text-slate-700">Location
                    <select required value={operationForm.locationId} onChange={(e) => setOperationForm({ ...operationForm, locationId: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3">
                      <option value="">Select location</option>
                      {activeLocations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                    </select>
                  </label>
                )}

                <label className="block text-sm font-medium text-slate-700">
                  {operation === 'adjustment' ? 'New quantity' : 'Quantity'}
                  <input required type="number" min="0" step="0.001" value={operation === 'adjustment' ? operationForm.newQuantity : operationForm.quantity} onChange={(e) => setOperationForm({ ...operationForm, [operation === 'adjustment' ? 'newQuantity' : 'quantity']: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3" />
                </label>

                <label className="block text-sm font-medium text-slate-700">Reference (optional)
                  <input value={operationForm.reference} onChange={(e) => setOperationForm({ ...operationForm, reference: e.target.value })} maxLength={100} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3" placeholder="e.g. delivery note number" />
                </label>
                <label className="block text-sm font-medium text-slate-700">Note (optional)
                  <textarea value={operationForm.note} onChange={(e) => setOperationForm({ ...operationForm, note: e.target.value })} maxLength={500} rows={3} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3" />
                </label>
                <button disabled={saving || !products.length || !activeLocations.length} className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                  {saving ? 'Processing...' : 'Submit stock transaction'}
                </button>
                {!activeLocations.length && <p className="text-sm text-amber-700">Create an active stock location before recording stock transactions.</p>}
              </form>
            </section>
          )}

          {tab === 'movements' && (
            <section className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <select value={productFilter} onChange={(e) => { setProductFilter(e.target.value); setPage(1) }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="">All products</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <select value={locationFilter} onChange={(e) => { setLocationFilter(e.target.value); setPage(1) }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="">All locations</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
                <select value={movementType} onChange={(e) => { setMovementType(e.target.value); setPage(1) }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="">All transaction types</option>
                  {['RECEIPT', 'ISSUE', 'ADJUSTMENT', 'TRANSFER'].map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                <label className="text-sm text-slate-600">
                  From
                  <input
                    type="date"
                    value={fromDate}
                    max={toDate || undefined}
                    onChange={(e) => {
                      setFromDate(e.target.value)
                      setPage(1)
                    }}
                    className="ml-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
                  />
                </label>

                <label className="text-sm text-slate-600">
                  To
                  <input
                    type="date"
                    value={toDate}
                    min={fromDate || undefined}
                    onChange={(e) => {
                      setToDate(e.target.value)
                      setPage(1)
                    }}
                    className="ml-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
                  />
                </label>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="p-4">Date</th>
                      <th className="p-4">Product</th>
                      <th className="p-4">Type</th>
                      <th className="p-4">Quantity</th>
                      <th className="p-4">Location / Transfer</th>
                      <th className="p-4">Reference</th>
                      <th className="p-4">Note</th>
                    </tr>
                  </thead>

                  <tbody>
                    {movements.map((movement) => {
                      const typeLabels: Record<string, string> = {
                        RECEIPT: 'Receive',
                        ISSUE: 'Issue',
                        ADJUSTMENT: 'Adjustment',
                        TRANSFER: 'Transfer',
                      }

                      const locationDetails =
                        movement.type === 'TRANSFER'
                          ? `${movement.fromLocation?.name || 'Unknown'} → ${movement.toLocation?.name || 'Unknown'}`
                          : movement.toLocation?.name ||
                            movement.fromLocation?.name ||
                            '—'

                      return (
                        <tr key={movement.id} className="border-t border-slate-100">
                          <td className="whitespace-nowrap p-4 text-slate-500">
                            {new Date(movement.createdAt).toLocaleString()}
                          </td>

                          <td className="p-4 font-semibold text-slate-800">
                            {movement.product.name}
                            <span className="mt-1 block text-xs font-normal text-slate-500">
                              {movement.product.sku}
                            </span>
                          </td>

                          <td className="p-4">
                            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                              {typeLabels[movement.type] || movement.type}
                            </span>
                          </td>

                          <td className="p-4 font-semibold tabular-nums">
                            {quantity(movement.quantity)}
                          </td>

                          <td className="p-4 text-slate-600">
                            {locationDetails}
                          </td>

                          <td className="p-4 text-slate-500">
                            {movement.reference || '—'}
                          </td>

                          <td className="max-w-xs p-4 text-slate-500">
                            {movement.note || '—'}
                          </td>
                        </tr>
                      )
                    })}

                    {!movements.length && (
                      <tr>
                        <td colSpan={7} className="p-10 text-center text-slate-500">
                          No stock movements found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
                <div className="flex gap-2">
                  <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-40">Previous</button>
                  <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-40">Next</button>
                </div>
              </div>
            </section>
          )}

          
          {tab === 'low-stock' && (
            <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 p-5">
                <h3 className="font-bold text-slate-900">Products requiring restocking</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Based on total quantities across all stock locations.
                </p>
              </div>

              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-4">Product</th>
                    <th className="p-4">SKU</th>
                    <th className="p-4">Current stock</th>
                    <th className="p-4">Minimum stock</th>
                    <th className="p-4">Units needed</th>
                    <th className="p-4">Restock progress</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {lowStock.map((item) => {
                    const currentQuantity = Number(item.quantity)
                    const minimumStock = Number(item.product.minimumStock)
                    const unitsNeeded = Math.max(0, minimumStock - currentQuantity)
                    const progress = minimumStock > 0
                      ? Math.min(100, (currentQuantity / minimumStock) * 100)
                      : 100

                    return (
                      <tr key={item.product.id} className="border-t border-slate-100">
                        <td className="p-4 font-semibold text-slate-800">
                          {item.product.name}
                        </td>

                        <td className="p-4 text-slate-500">
                          {item.product.sku}
                        </td>

                        <td className="p-4 font-semibold tabular-nums">
                          {quantity(item.quantity)}
                        </td>

                        <td className="p-4 tabular-nums">
                          {quantity(item.product.minimumStock)}
                        </td>

                        <td className="p-4 font-bold tabular-nums text-rose-600">
                          {quantity(unitsNeeded)}
                        </td>

                        <td className="min-w-40 p-4">
                          <div className="mb-1 flex justify-between text-xs text-slate-500">
                            <span>{Math.round(progress)}%</span>
                            <span>{quantity(item.quantity)} / {quantity(item.product.minimumStock)}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-rose-500"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </td>

                        <td className="p-4">
                          <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                            Restock needed
                          </span>
                        </td>

                        <td className="p-4">
                          <button
                            type="button"
                            onClick={() => onRestock(item.product.id, unitsNeeded)}
                            disabled={unitsNeeded <= 0}
                            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Plus size={14} />
                            Create purchase order
                          </button>
                        </td>
                      </tr>
                    )
                  })}

                  {!lowStock.length && (
                    <tr>
                      <td colSpan={8} className="p-10 text-center text-slate-500">
                        No low-stock products. Your stock levels look good.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          )}

        </>
      )}

      {showLocationForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={saveLocation} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">{editingLocation ? 'Edit location' : 'Add stock location'}</h3>
              <button type="button" onClick={() => setShowLocationForm(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">✕</button>
            </div>
            <label className="block text-sm font-medium text-slate-700">Location name
              <input required maxLength={100} value={locationForm.name} onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3" />
            </label>
            <label className="block text-sm font-medium text-slate-700">Description
              <textarea maxLength={500} rows={3} value={locationForm.description} onChange={(e) => setLocationForm({ ...locationForm, description: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3" />
            </label>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setShowLocationForm(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button>
              <button disabled={saving} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving...' : 'Save location'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
