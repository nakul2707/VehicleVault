import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2, TrendingUp, Fuel } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend
} from 'recharts'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useVehicleContext } from '../context/VehicleContext'
import { TopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { Modal, ConfirmDialog } from '../components/ui/Modal'
import { Expense, ExpenseFormData, ExpenseType } from '../types'
import {
  formatDate, formatCurrencyFull, formatCurrency, todayISO,
  EXPENSE_TYPE_LABELS, EXPENSE_TYPE_COLORS, monthLabel
} from '../utils/format'

const EXPENSE_TYPES: ExpenseType[] = ['fuel', 'service', 'repair', 'insurance', 'tax', 'parking', 'toll', 'accessories', 'other']

const defaultForm = (): ExpenseFormData => ({
  expense_type: 'fuel', amount: 0, expense_date: todayISO(),
  description: '', odometer: null, liters: null, fuel_price_per_liter: null
})

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'var(--bg-overlay)', border: '1px solid var(--border-default)',
      borderRadius: 'var(--radius-lg)', padding: '8px 12px', fontSize: 'var(--text-xs)'
    }}>
      <div style={{ color: 'var(--text-secondary)', marginBottom: 4 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ color: p.fill, fontWeight: 600 }}>
          {EXPENSE_TYPE_LABELS[p.dataKey] ?? p.dataKey}: {formatCurrency(p.value)}
        </div>
      ))}
    </div>
  )
}

export default function ExpensesPage() {
  const { user } = useAuth()
  const { selectedVehicle } = useVehicleContext()
  const navigate = useNavigate()
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editExpense, setEditExpense] = useState<Expense | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState<ExpenseFormData>(defaultForm())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<'list' | 'chart'>('list')
  const [filterMonth, setFilterMonth] = useState('')

  useEffect(() => {
    if (!selectedVehicle) { navigate('/dashboard'); return }
    fetchExpenses()
  }, [selectedVehicle?.id])

  const fetchExpenses = async () => {
    if (!selectedVehicle) return
    setLoading(true)
    const { data } = await supabase.from('expenses')
      .select('*').eq('vehicle_id', selectedVehicle.id)
      .order('expense_date', { ascending: false })
    setExpenses(data ?? [])
    setLoading(false)
  }

  const filtered = useMemo(() => {
    if (!filterMonth) return expenses
    return expenses.filter(e => e.expense_date.startsWith(filterMonth))
  }, [expenses, filterMonth])

  const totalAmount = filtered.reduce((s, e) => s + e.amount, 0)

  // Monthly chart data
  const monthlyData = useMemo(() => {
    const map: Record<string, Record<string, number>> = {}
    expenses.forEach(e => {
      const month = e.expense_date.slice(0, 7)
      if (!map[month]) map[month] = {}
      map[month][e.expense_type] = (map[month][e.expense_type] ?? 0) + e.amount
    })
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, data]) => ({ name: monthLabel(month), ...data }))
  }, [expenses])

  // Pie chart data
  const pieData = useMemo(() => {
    const map: Record<string, number> = {}
    filtered.forEach(e => { map[e.expense_type] = (map[e.expense_type] ?? 0) + e.amount })
    return Object.entries(map)
      .map(([type, value]) => ({ name: EXPENSE_TYPE_LABELS[type], value, type }))
      .sort((a, b) => b.value - a.value)
  }, [filtered])

  const openAdd = () => {
    setEditExpense(null); setForm(defaultForm()); setError(''); setShowModal(true)
  }

  const openEdit = (e: Expense) => {
    setEditExpense(e)
    setForm({
      expense_type: e.expense_type, amount: e.amount, expense_date: e.expense_date,
      description: e.description ?? '', odometer: e.odometer, liters: e.liters,
      fuel_price_per_liter: e.fuel_price_per_liter
    })
    setError(''); setShowModal(true)
  }

  const handleSave = async () => {
    if (!user || !selectedVehicle) return
    if (form.amount <= 0) { setError('Enter a valid amount'); return }
    setSaving(true)
    const payload = {
      vehicle_id: selectedVehicle.id, user_id: user.id,
      expense_type: form.expense_type, amount: form.amount,
      expense_date: form.expense_date, description: form.description || null,
      odometer: form.odometer || null, liters: form.liters || null,
      fuel_price_per_liter: form.fuel_price_per_liter || null
    }
    const { error } = editExpense
      ? await supabase.from('expenses').update(payload).eq('id', editExpense.id)
      : await supabase.from('expenses').insert(payload)
    if (error) setError(error.message)
    else { setShowModal(false); await fetchExpenses() }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    await supabase.from('expenses').delete().eq('id', deleteId)
    setDeleteId(null); setDeleting(false); await fetchExpenses()
  }

  const months = useMemo(() => {
    const set = new Set(expenses.map(e => e.expense_date.slice(0, 7)))
    return Array.from(set).sort().reverse()
  }, [expenses])

  if (!selectedVehicle) return null

  return (
    <div className="app-shell">
      <TopBar title="Expenses" showBack />
      <main className="page-content">
        {/* Summary bar */}
        <div style={{ padding: 'var(--space-4)', display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <div style={{ flex: 1, background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xl)', padding: 'var(--space-4)' }}>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {filterMonth ? monthLabel(filterMonth) : 'All Time'}
            </div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
              {formatCurrencyFull(totalAmount)}
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginTop: 2 }}>
              {filtered.length} transactions
            </div>
          </div>
          <div>
            <select className="form-input" style={{ width: 'auto', fontSize: 'var(--text-xs)', padding: '8px 28px 8px 10px' }}
              value={filterMonth} onChange={e => setFilterMonth(e.target.value)}>
              <option value="">All time</option>
              {months.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
          </div>
        </div>

        {/* Tabs */}
        <div className="tabs">
          <button className={`tab ${activeTab === 'list' ? 'tab--active' : ''}`} onClick={() => setActiveTab('list')}>List</button>
          <button className={`tab ${activeTab === 'chart' ? 'tab--active' : ''}`} onClick={() => setActiveTab('chart')}>
            <TrendingUp size={14} /> Charts
          </button>
        </div>

        {activeTab === 'chart' ? (
          <div style={{ padding: '0 var(--space-4)' }}>
            {/* Bar chart */}
            {monthlyData.length > 0 && (
              <div className="card" style={{ marginBottom: 'var(--space-4)' }}>
                <div style={{ padding: 'var(--space-4) var(--space-4) 0', fontWeight: 700, fontSize: 'var(--text-sm)' }}>Monthly Expenses</div>
                <div style={{ height: 200, padding: 'var(--space-3) var(--space-2)' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData} barSize={8} barGap={2}>
                      <XAxis dataKey="name" tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${v >= 1000 ? (v/1000).toFixed(0)+'K' : v}`} />
                      <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                      {['fuel', 'service', 'repair', 'other'].map(type => (
                        <Bar key={type} dataKey={type} stackId="a" fill={EXPENSE_TYPE_COLORS[type]} radius={type === 'other' ? [4, 4, 0, 0] : [0, 0, 0, 0]} />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Pie chart */}
            {pieData.length > 0 && (
              <div className="card">
                <div style={{ padding: 'var(--space-4) var(--space-4) 0', fontWeight: 700, fontSize: 'var(--text-sm)' }}>By Category</div>
                <div style={{ height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} innerRadius={40}>
                        {pieData.map((entry, i) => (
                          <Cell key={i} fill={EXPENSE_TYPE_COLORS[entry.type]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => formatCurrencyFull(v)} contentStyle={{ background: 'var(--bg-overlay)', border: '1px solid var(--border-default)', borderRadius: 8, fontSize: 12 }} />
                      <Legend formatter={(v) => <span style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{v}</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ padding: '0 var(--space-4)' }}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: 'var(--space-8)' }}>
                <div className="spinner" style={{ margin: '0 auto' }} />
              </div>
            ) : filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__icon"><Fuel size={28} strokeWidth={1.5} /></div>
                <h3 className="empty-state__title">No expenses yet</h3>
                <p className="empty-state__desc">Track fuel, service, and repair costs.</p>
              </div>
            ) : (
              <div className="card" style={{ overflow: 'hidden' }}>
                {filtered.map(e => (
                  <div key={e.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => openEdit(e)}>
                    <div className="list-item__icon" style={{ background: EXPENSE_TYPE_COLORS[e.expense_type] + '22' }}>
                      <span style={{ fontSize: '1.1rem', color: EXPENSE_TYPE_COLORS[e.expense_type], fontWeight: 700 }}>
                        {e.expense_type === 'fuel' ? '⛽' : e.expense_type === 'service' ? '🔧' : e.expense_type === 'repair' ? '🛠' : '💳'}
                      </span>
                    </div>
                    <div className="list-item__content">
                      <div className="list-item__title">{EXPENSE_TYPE_LABELS[e.expense_type]}</div>
                      <div className="list-item__sub">
                        {formatDate(e.expense_date)}
                        {e.description && ` · ${e.description}`}
                        {e.liters && ` · ${e.liters}L`}
                      </div>
                    </div>
                    <div className="list-item__right">
                      <div className="list-item__amount" style={{ color: 'var(--accent-red)' }}>
                        -{formatCurrencyFull(e.amount)}
                      </div>
                      <button className="btn btn--ghost btn--icon btn--sm" style={{ marginTop: 4 }}
                        onClick={ev => { ev.stopPropagation(); setDeleteId(e.id) }}>
                        <Trash2 size={13} color="var(--accent-red)" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <button className="fab" onClick={openAdd} aria-label="Add expense"><Plus size={24} /></button>

      {/* Form Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)}
        title={editExpense ? 'Edit Expense' : 'Add Expense'}
        footer={
          <>
            <button className="btn btn--secondary btn--full" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn--primary btn--full" onClick={handleSave} disabled={saving}>
              {saving ? <div className="spinner spinner--sm" /> : editExpense ? 'Update' : 'Save'}
            </button>
          </>
        }>
        {error && <div className="auth-alert auth-alert--error">{error}</div>}

        <div className="form-group">
          <label className="form-label">Category</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)' }}>
            {EXPENSE_TYPES.slice(0, 6).map(t => (
              <button key={t} type="button" onClick={() => setForm(p => ({ ...p, expense_type: t }))}
                style={{
                  padding: 'var(--space-2)', borderRadius: 'var(--radius-md)', border: '1px solid',
                  borderColor: form.expense_type === t ? EXPENSE_TYPE_COLORS[t] : 'var(--border-default)',
                  background: form.expense_type === t ? EXPENSE_TYPE_COLORS[t] + '22' : 'var(--bg-input)',
                  color: form.expense_type === t ? EXPENSE_TYPE_COLORS[t] : 'var(--text-secondary)',
                  fontWeight: 600, fontSize: 11, cursor: 'pointer', transition: 'all 150ms'
                }}>
                {EXPENSE_TYPE_LABELS[t]}
              </button>
            ))}
          </div>
          <select className="form-input" style={{ marginTop: 'var(--space-2)' }}
            value={form.expense_type} onChange={e => setForm(p => ({ ...p, expense_type: e.target.value as ExpenseType }))}>
            {EXPENSE_TYPES.map(t => <option key={t} value={t}>{EXPENSE_TYPE_LABELS[t]}</option>)}
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <div className="form-group">
            <label className="form-label">Amount (₹) <span>*</span></label>
            <input className="form-input" type="number" min={0} step="0.01" placeholder="0.00"
              value={form.amount || ''} onChange={e => setForm(p => ({ ...p, amount: parseFloat(e.target.value) || 0 }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Date</label>
            <input className="form-input" type="date" value={form.expense_date}
              onChange={e => setForm(p => ({ ...p, expense_date: e.target.value }))} />
          </div>
        </div>

        {form.expense_type === 'fuel' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <div className="form-group">
              <label className="form-label">Litres</label>
              <input className="form-input" type="number" min={0} step="0.01" placeholder="e.g. 30.5"
                value={form.liters || ''} onChange={e => setForm(p => ({ ...p, liters: parseFloat(e.target.value) || null }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Price/Litre (₹)</label>
              <input className="form-input" type="number" min={0} step="0.01" placeholder="e.g. 105"
                value={form.fuel_price_per_liter || ''} onChange={e => setForm(p => ({ ...p, fuel_price_per_liter: parseFloat(e.target.value) || null }))} />
            </div>
          </div>
        )}

        <div className="form-group">
          <label className="form-label">Odometer (km)</label>
          <input className="form-input" type="number" min={0} placeholder="Reading at expense"
            value={form.odometer || ''} onChange={e => setForm(p => ({ ...p, odometer: parseInt(e.target.value) || null }))} />
        </div>

        <div className="form-group">
          <label className="form-label">Description</label>
          <input className="form-input" type="text" placeholder="Optional note"
            value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteId} onClose={() => setDeleteId(null)}
        onConfirm={handleDelete} loading={deleting} danger
        title="Delete Expense" message="Remove this expense record permanently?"
        confirmLabel="Delete" />

      <BottomNav />
    </div>
  )
}
