import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Package,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Tags,
  RefreshCw,
} from 'lucide-react'
import { api } from '../lib/api'

interface Category {
  id: string
  name: string
  description?: string | null
}

interface Product {
  id: string
  name: string
  description?: string | null
  sku: string
  barcode?: string | null
  costPrice: number | string
  sellingPrice: number | string
  minimumStock: number | string
  isActive: boolean
  categoryId?: string | null
  category?: Category | null
}

interface ProductForm {
  name: string
  description: string
  sku: string
  barcode: string
  costPrice: string
  sellingPrice: string
  minimumStock: string
  categoryId: string
  isActive: boolean
}

interface CategoryForm {
  name: string
  description: string
}

const emptyProduct: ProductForm = {
  name: '',
  description: '',
  sku: '',
  barcode: '',
  costPrice: '0',
  sellingPrice: '',
  minimumStock: '0',
  categoryId: '',
  isActive: true,
}

const emptyCategory: CategoryForm = {
  name: '',
  description: '',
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

function money(value: number | string, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)
}

export default function ProductsPage({
  businessId,
  currency,
}: {
  businessId: string
  currency: string
}) {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<'products' | 'categories'>('products')
  const [showProductForm, setShowProductForm] = useState(false)
  const [showCategoryForm, setShowCategoryForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [productForm, setProductForm] = useState<ProductForm>(emptyProduct)
  const [categoryForm, setCategoryForm] = useState<CategoryForm>(emptyCategory)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadData() {
    setLoading(true)
    setError('')

    try {
      const [productResponse, categoryResponse] = await Promise.all([
        api.get(`/businesses/${businessId}/products`),
        api.get(`/businesses/${businessId}/categories`),
      ])

      setProducts(productResponse.data)
      setCategories(categoryResponse.data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [businessId])

  const filteredProducts = useMemo(() => {
    const term = search.toLowerCase().trim()

    if (!term) return products

    return products.filter((product) =>
      [
        product.name,
        product.sku,
        product.barcode || '',
        product.category?.name || '',
      ].some((value) => value.toLowerCase().includes(term)),
    )
  }, [products, search])

  function openNewProduct() {
    setEditingProduct(null)
    setProductForm(emptyProduct)
    setError('')
    setShowProductForm(true)
  }

  function openEditProduct(product: Product) {
    setEditingProduct(product)
    setProductForm({
      name: product.name,
      description: product.description || '',
      sku: product.sku,
      barcode: product.barcode || '',
      costPrice: String(product.costPrice),
      sellingPrice: String(product.sellingPrice),
      minimumStock: String(product.minimumStock),
      categoryId: product.categoryId || '',
      isActive: product.isActive,
    })
    setError('')
    setShowProductForm(true)
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    const payload = {
      name: productForm.name.trim(),
      description: productForm.description.trim() || undefined,
      sku: productForm.sku.trim(),
      barcode: productForm.barcode.trim() || undefined,
      costPrice: Number(productForm.costPrice),
      sellingPrice: Number(productForm.sellingPrice),
      minimumStock: Number(productForm.minimumStock),
      categoryId: productForm.categoryId || undefined,
      isActive: productForm.isActive,
    }

    try {
      if (editingProduct) {
        await api.patch(
          `/businesses/${businessId}/products/${editingProduct.id}`,
          payload,
        )
        setSuccess('Product updated successfully.')
      } else {
        await api.post(`/businesses/${businessId}/products`, payload)
        setSuccess('Product created successfully.')
      }

      setShowProductForm(false)
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(`Delete ${product.name}?`)) return

    setError('')
    setSuccess('')

    try {
      await api.delete(`/businesses/${businessId}/products/${product.id}`)
      setSuccess('Product deleted successfully.')
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  function openNewCategory() {
    setEditingCategory(null)
    setCategoryForm(emptyCategory)
    setError('')
    setShowCategoryForm(true)
  }

  function openEditCategory(category: Category) {
    setEditingCategory(category)
    setCategoryForm({
      name: category.name,
      description: category.description || '',
    })
    setError('')
    setShowCategoryForm(true)
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      if (editingCategory) {
        await api.patch(
          `/businesses/${businessId}/categories/${editingCategory.id}`,
          categoryForm,
        )
        setSuccess('Category updated successfully.')
      } else {
        await api.post(`/businesses/${businessId}/categories`, categoryForm)
        setSuccess('Category created successfully.')
      }

      setShowCategoryForm(false)
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function deleteCategory(category: Category) {
    if (!window.confirm(`Delete category "${category.name}"?`)) return

    setError('')
    setSuccess('')

    try {
      await api.delete(`/businesses/${businessId}/categories/${category.id}`)
      setSuccess('Category deleted successfully.')
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const activeProducts = products.filter((product) => product.isActive).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Products</h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage your product catalogue, prices and categories.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void loadData()}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={16} /> Refresh
          </button>
          <button
            onClick={activeTab === 'products' ? openNewProduct : openNewCategory}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={17} />
            {activeTab === 'products' ? 'Add Product' : 'Add Category'}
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
        <StatCard label="Total Products" value={products.length} icon={<Package size={20} />} />
        <StatCard label="Active Products" value={activeProducts} icon={<Package size={20} />} />
        <StatCard label="Categories" value={categories.length} icon={<Tags size={20} />} />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => {
            setActiveTab('products')
            setSearch('')
          }}
          className={`border-b-2 px-4 py-3 text-sm font-semibold ${
            activeTab === 'products'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Products
        </button>
        <button
          onClick={() => {
            setActiveTab('categories')
            setSearch('')
          }}
          className={`border-b-2 px-4 py-3 text-sm font-semibold ${
            activeTab === 'categories'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Categories
        </button>
      </div>

      {activeTab === 'products' ? (
        <>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by product, SKU or category..."
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <div className="p-12 text-center text-sm text-slate-500">Loading products...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-12 text-center">
                <Package className="mx-auto mb-3 text-slate-300" size={36} />
                <p className="font-semibold text-slate-700">No products found</p>
                <p className="mt-1 text-sm text-slate-500">Add a product to get started.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4">Product</th>
                      <th className="px-5 py-4">SKU</th>
                      <th className="px-5 py-4">Category</th>
                      <th className="px-5 py-4">Cost Price</th>
                      <th className="px-5 py-4">Selling Price</th>
                      <th className="px-5 py-4">Min. Stock</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((product) => (
                      <tr key={product.id} className="hover:bg-slate-50">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">{product.name}</p>
                          {product.barcode && (
                            <p className="mt-1 text-xs text-slate-400">{product.barcode}</p>
                          )}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-slate-600">{product.sku}</td>
                        <td className="px-5 py-4 text-slate-600">{product.category?.name || 'Uncategorised'}</td>
                        <td className="px-5 py-4 text-slate-600">{money(product.costPrice, currency)}</td>
                        <td className="px-5 py-4 font-semibold text-slate-900">{money(product.sellingPrice, currency)}</td>
                        <td className="px-5 py-4 text-slate-600">{Number(product.minimumStock)}</td>
                        <td className="px-5 py-4">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            product.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}>
                            {product.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => openEditProduct(product)}
                              title="Edit product"
                              className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              onClick={() => void deleteProduct(product)}
                              title="Delete product"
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
        </>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">Loading categories...</div>
          ) : categories.length === 0 ? (
            <div className="p-12 text-center">
              <Tags className="mx-auto mb-3 text-slate-300" size={36} />
              <p className="font-semibold text-slate-700">No categories yet</p>
              <p className="mt-1 text-sm text-slate-500">Create categories to organise your products.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {categories.map((category) => (
                <div key={category.id} className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <p className="font-semibold text-slate-900">{category.name}</p>
                    <p className="mt-1 text-sm text-slate-500">{category.description || 'No description'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => openEditCategory(category)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => void deleteCategory(category)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showProductForm && (
        <Modal title={editingProduct ? 'Edit Product' : 'Add Product'} onClose={() => setShowProductForm(false)}>
          <form onSubmit={saveProduct} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Product Name">
                <input required maxLength={150} value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} className={inputClass} placeholder="e.g. Laptop" />
              </Field>
              <Field label="SKU">
                <input required maxLength={100} value={productForm.sku} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })} className={inputClass} placeholder="e.g. LAP-001" />
              </Field>
              <Field label="Barcode">
                <input maxLength={100} value={productForm.barcode} onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Category">
                <select value={productForm.categoryId} onChange={(e) => setProductForm({ ...productForm, categoryId: e.target.value })} className={inputClass}>
                  <option value="">No category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Cost Price">
                <input required type="number" min="0" step="0.01" value={productForm.costPrice} onChange={(e) => setProductForm({ ...productForm, costPrice: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Selling Price">
                <input required type="number" min="0" step="0.01" value={productForm.sellingPrice} onChange={(e) => setProductForm({ ...productForm, sellingPrice: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Minimum Stock">
                <input required type="number" min="0" step="0.001" value={productForm.minimumStock} onChange={(e) => setProductForm({ ...productForm, minimumStock: e.target.value })} className={inputClass} />
              </Field>
            </div>
            <Field label="Description">
              <textarea rows={3} maxLength={1000} value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} className={inputClass} />
            </Field>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={productForm.isActive} onChange={(e) => setProductForm({ ...productForm, isActive: e.target.checked })} />
              Product is active
            </label>
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setShowProductForm(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button>
              <button disabled={saving} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showCategoryForm && (
        <Modal title={editingCategory ? 'Edit Category' : 'Add Category'} onClose={() => setShowCategoryForm(false)}>
          <form onSubmit={saveCategory} className="space-y-4">
            <Field label="Category Name">
              <input required maxLength={100} value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} className={inputClass} placeholder="e.g. Electronics" />
            </Field>
            <Field label="Description">
              <textarea rows={3} maxLength={500} value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} className={inputClass} />
            </Field>
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setShowCategoryForm(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button>
              <button disabled={saving} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                {saving ? 'Saving...' : editingCategory ? 'Save Changes' : 'Create Category'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500'

function StatCard({
  label,
  value,
  icon,
}: {
  label: string
  value: number
  icon: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="rounded-xl bg-blue-50 p-3 text-blue-600">{icon}</div>
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      </div>
    </div>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  )
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
