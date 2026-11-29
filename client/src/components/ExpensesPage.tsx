import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Plus, Search, Pencil, Trash2, X, RefreshCw,
  Wallet, Receipt, Tags, CalendarDays,
} from 'lucide-react'
import { api } from '../lib/api'

interface ExpenseCategory {
  id: string
  name: string
  description?: string | null
  _count?: { expenses: number }
}

interface Expense {
  id: string
  categoryId: string
  description: string
  amount: string | number
  method: string
  reference?: string | null
  payee?: string | null
  expenseDate: string
  notes?: string | null
  category: ExpenseCategory
}

interface Summary {
  totalAmount: string | number
  expenseCount: number
  byCategory: {
    category: ExpenseCategory
    totalAmount: string | number
    expenseCount: number
  }[]
}

interface ExpenseForm {
  categoryId: string
  description: string
  amount: string
  method: string
  reference: string
  payee: string
  expenseDate: string
  notes: string
}

interface CategoryForm {
  name: string
  description: string
}

const methods = [
  'CASH',
  'MPESA',
  'BANK_TRANSFER',
  'CARD',
  'CHEQUE',
  'OTHER',
]

const emptyExpense: ExpenseForm = {
  categoryId: '',
  description: '',
  amount: '',
  method: 'CASH',
  reference: '',
  payee: '',
  expenseDate: new Date().toISOString().slice(0, 10),
  notes: '',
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

function formatMethod(method: string) {
  return method.replaceAll('_', ' ')
}

export default function ExpensesPage({
  businessId,
  currency,
}: {
  businessId: string
  currency: string
}) {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [form, setForm] = useState<ExpenseForm>(emptyExpense)

  const [showCategories, setShowCategories] = useState(false)
  const [showCategoryForm, setShowCategoryForm] = useState(false)
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null)
  const [categoryForm, setCategoryForm] = useState<CategoryForm>(emptyCategory)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const formatMoney = (value: string | number) =>
    new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: currency || 'KES',
      maximumFractionDigits: 2,
    }).format(Number(value ?? 0))

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat('en-KE', {
      dateStyle: 'medium',
    }).format(new Date(value))

  async function loadData() {
    setLoading(true)
    setError('')

    const params = {
      ...(categoryFilter && { categoryId: categoryFilter }),
      ...(methodFilter && { method: methodFilter }),
      ...(fromDate && { fromDate }),
      ...(toDate && { toDate }),
    }

    try {
      const [expenseResponse, categoryResponse, summaryResponse] =
        await Promise.all([
          api.get(`/businesses/${businessId}/expenses`, { params }),
          api.get(`/businesses/${businessId}/expense-categories`),
          api.get(`/businesses/${businessId}/expenses/summary`, {
            params: { ...(fromDate && { fromDate }), ...(toDate && { toDate }) },
          }),
        ])

      setExpenses(expenseResponse.data)
      setCategories(categoryResponse.data)
      setSummary(summaryResponse.data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [businessId, categoryFilter, methodFilter, fromDate, toDate])

  const filteredExpenses = useMemo(() => {
    const term = search.toLowerCase().trim()
    if (!term) return expenses

    return expenses.filter((expense) =>
      [
        expense.description,
        expense.category?.name,
        expense.payee,
        expense.reference,
        expense.method,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    )
  }, [expenses, search])

  function openCreateForm() {
    setEditingExpense(null)
    setForm({
      ...emptyExpense,
      categoryId: categories[0]?.id || '',
    })
    setError('')
    setShowForm(true)
  }

  function openEditForm(expense: Expense) {
    setEditingExpense(expense)
    setForm({
      categoryId: expense.categoryId,
      description: expense.description,
      amount: String(expense.amount),
      method: expense.method,
      reference: expense.reference || '',
      payee: expense.payee || '',
      expenseDate: expense.expenseDate.slice(0, 10),
      notes: expense.notes || '',
    })
    setError('')
    setShowForm(true)
  }

  async function handleExpenseSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    const payload = {
      categoryId: form.categoryId,
      description: form.description.trim(),
      amount: Number(form.amount),
      method: form.method,
      reference: form.reference.trim() || undefined,
      payee: form.payee.trim() || undefined,
      expenseDate: form.expenseDate,
      notes: form.notes.trim() || undefined,
    }

    try {
      if (editingExpense) {
        await api.patch(
          `/businesses/${businessId}/expenses/${editingExpense.id}`,
          payload,
        )
        setSuccess('Expense updated successfully.')
      } else {
        await api.post(`/businesses/${businessId}/expenses`, payload)
        setSuccess('Expense recorded successfully.')
      }

      setShowForm(false)
      setEditingExpense(null)
      setForm(emptyExpense)
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function deleteExpense(expense: Expense) {
    if (!window.confirm(`Delete expense "${expense.description}"?`)) return

    setError('')
    setSuccess('')

    try {
      await api.delete(`/businesses/${businessId}/expenses/${expense.id}`)
      setSuccess('Expense deleted successfully.')
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  function openCreateCategory() {
    setEditingCategory(null)
    setCategoryForm(emptyCategory)
    setError('')
    setShowCategoryForm(true)
  }

  function openEditCategory(category: ExpenseCategory) {
    setEditingCategory(category)
    setCategoryForm({
      name: category.name,
      description: category.description || '',
    })
    setError('')
    setShowCategoryForm(true)
  }

  async function handleCategorySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    const payload = {
      name: categoryForm.name.trim(),
      description: categoryForm.description.trim() || undefined,
    }

    try {
      if (editingCategory) {
        await api.patch(
          `/businesses/${businessId}/expense-categories/${editingCategory.id}`,
          payload,
        )
        setSuccess('Category updated successfully.')
      } else {
        await api.post(
          `/businesses/${businessId}/expense-categories`,
          payload,
        )
        setSuccess('Category created successfully.')
      }

      setShowCategoryForm(false)
      setCategoryForm(emptyCategory)
      setEditingCategory(null)
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function deleteCategory(category: ExpenseCategory) {
    if (!window.confirm(
      `Delete category "${category.name}"? Categories with expenses cannot be deleted.`,
    )) return

    setError('')
    setSuccess('')

    try {
      await api.delete(
        `/businesses/${businessId}/expense-categories/${category.id}`,
      )
      setSuccess('Category deleted successfully.')
      await loadData()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const inputClass =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white'

  const labelClass =
    'mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300'

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Expenses
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Record and track your business spending.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            <RefreshCw size={16} /> Refresh
          </button>
          <button
            onClick={() => setShowCategories(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            <Tags size={16} /> Categories
          </button>
          <button
            onClick={openCreateForm}
            disabled={categories.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={17} /> Record expense
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
          <span>{error}</span>
          <button onClick={() => setError('')}><X size={17} /></button>
        </div>
      )}

      {success && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
          <span>{success}</span>
          <button onClick={() => setSuccess('')}><X size={17} /></button>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Total expenses</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {loading ? 'Loading...' : formatMoney(summary?.totalAmount ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-rose-50 p-3 text-rose-600 dark:bg-rose-950/40">
              <Wallet size={23} />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500">For the selected date range</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Number of expenses</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {loading ? 'Loading...' : summary?.expenseCount ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600 dark:bg-blue-950/40">
              <Receipt size={23} />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500">Recorded expense transactions</p>
        </div>
      </section>

      {summary && summary.byCategory.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 font-semibold text-slate-900 dark:text-white">
            Spending by category
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {summary.byCategory.map((item) => (
              <div key={item.category.id} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                <p className="text-sm text-slate-500">{item.category.name}</p>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {formatMoney(item.totalAmount)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {item.expenseCount} {item.expenseCount === 1 ? 'expense' : 'expenses'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2">
          <Search size={18} className="text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search description, category, payee or reference..."
            className={inputClass}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelClass}>Category</label>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={inputClass}>
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Payment method</label>
            <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className={inputClass}>
              <option value="">All methods</option>
              {methods.map((method) => (
                <option key={method} value={method}>{formatMethod(method)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>From date</label>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>To date</label>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className={inputClass} />
          </div>
        </div>
        {(categoryFilter || methodFilter || fromDate || toDate || search) && (
          <button
            onClick={() => {
              setSearch('')
              setCategoryFilter('')
              setMethodFilter('')
              setFromDate('')
              setToDate('')
            }}
            className="mt-3 text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            Clear filters
          </button>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white">Expense records</h3>
            <p className="mt-1 text-xs text-slate-500">{filteredExpenses.length} records found</p>
          </div>
          <CalendarDays size={20} className="text-slate-400" />
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading expenses...</div>
        ) : filteredExpenses.length === 0 ? (
          <div className="p-12 text-center">
            <Receipt size={32} className="mx-auto text-slate-300" />
            <p className="mt-3 font-medium text-slate-700 dark:text-slate-300">No expenses found</p>
            <p className="mt-1 text-sm text-slate-500">Record an expense or change your filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/70">
                <tr>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Payee</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredExpenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900 dark:text-white">{expense.description}</p>
                      {expense.reference && <p className="mt-1 text-xs text-slate-400">Ref: {expense.reference}</p>}
                    </td>
                    <td className="px-5 py-4 text-slate-600 dark:text-slate-300">{expense.category?.name || '—'}</td>
                    <td className="px-5 py-4 text-slate-600 dark:text-slate-300">{expense.payee || '—'}</td>
                    <td className="px-5 py-4 text-slate-600 dark:text-slate-300">{formatMethod(expense.method)}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-slate-500">{formatDate(expense.expenseDate)}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-right font-semibold text-slate-900 dark:text-white">{formatMoney(expense.amount)}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => openEditForm(expense)} title="Edit expense" className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/40">
                          <Pencil size={16} />
                        </button>
                        <button onClick={() => void deleteExpense(expense)} title="Delete expense" className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40">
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
      </section>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editingExpense ? 'Edit expense' : 'Record expense'}
                </h3>
                <p className="mt-1 text-sm text-slate-500">Enter the business expense details.</p>
              </div>
              <button onClick={() => setShowForm(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={20} /></button>
            </div>

            <form onSubmit={handleExpenseSubmit} className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Description *</label>
                  <input required maxLength={255} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. November shop rent" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Category *</label>
                  <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className={inputClass}>
                    <option value="">Select category</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Amount ({currency}) *</label>
                  <input required type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0.00" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Payment method *</label>
                  <select required value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className={inputClass}>
                    {methods.map((method) => <option key={method} value={method}>{formatMethod(method)}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Expense date *</label>
                  <input required type="date" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Payee / Recipient</label>
                  <input maxLength={150} value={form.payee} onChange={(e) => setForm({ ...form, payee: e.target.value })} placeholder="Who was paid?" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Reference</label>
                  <input maxLength={100} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="e.g. M-Pesa transaction code" className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Notes</label>
                  <textarea rows={3} maxLength={1000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Additional information..." className={inputClass} />
                </div>
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300">Cancel</button>
                <button disabled={saving} type="submit" className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                  {saving ? 'Saving...' : editingExpense ? 'Save changes' : 'Record expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCategories && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Expense categories</h3>
                <p className="mt-1 text-sm text-slate-500">Organize your business spending.</p>
              </div>
              <button onClick={() => setShowCategories(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={20} /></button>
            </div>

            <div className="space-y-3 p-5">
              <button onClick={openCreateCategory} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                <Plus size={16} /> Add category
              </button>

              {categories.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No categories yet. Add your first category.</p>
              ) : categories.map((category) => (
                <div key={category.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white">{category.name}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {category._count?.expenses ?? 0} expenses
                      {category.description ? ` · ${category.description}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button onClick={() => openEditCategory(category)} title="Edit category" className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/40"><Pencil size={16} /></button>
                    <button onClick={() => void deleteCategory(category)} title="Delete category" className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showCategoryForm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl dark:bg-slate-900">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingCategory ? 'Edit category' : 'Add category'}
              </h3>
              <button onClick={() => setShowCategoryForm(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={19} /></button>
            </div>
            <form onSubmit={handleCategorySubmit} className="space-y-4">
              <div>
                <label className={labelClass}>Category name *</label>
                <input required maxLength={100} value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} placeholder="e.g. Rent" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Description</label>
                <textarea rows={3} maxLength={500} value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} placeholder="Optional description" className={inputClass} />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowCategoryForm(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-slate-700 dark:text-slate-300">Cancel</button>
                <button disabled={saving} type="submit" className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{saving ? 'Saving...' : 'Save category'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
