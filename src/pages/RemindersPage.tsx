import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Bell, Trash2, CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useVehicleContext } from '../context/VehicleContext'
import { TopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { Modal, ConfirmDialog } from '../components/ui/Modal'
import { Reminder, ReminderFormData, ReminderType } from '../types'
import { formatDate, todayISO, getDaysUntil, getUrgencyColor, REMINDER_TYPE_LABELS } from '../utils/format'

const REMINDER_TYPES: ReminderType[] = ['service', 'insurance', 'puc', 'tax', 'custom']

const defaultForm = (): ReminderFormData => ({
  reminder_type: 'service', title: '', description: '',
  due_date: '', due_km: null, is_recurring: false, recurrence_months: null
})

export default function RemindersPage() {
  const { user } = useAuth()
  const { selectedVehicle } = useVehicleContext()
  const navigate = useNavigate()
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)
  const [showActive, setShowActive] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editReminder, setEditReminder] = useState<Reminder | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState<ReminderFormData>(defaultForm())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!selectedVehicle) { navigate('/dashboard'); return }
    fetchReminders()
  }, [selectedVehicle?.id])

  const fetchReminders = async () => {
    if (!selectedVehicle) return
    setLoading(true)
    const { data } = await supabase.from('reminders')
      .select('*').eq('vehicle_id', selectedVehicle.id)
      .order('due_date', { ascending: true, nullsFirst: false })
    setReminders(data ?? [])
    setLoading(false)
  }

  const active = reminders.filter(r => !r.is_dismissed)
  const dismissed = reminders.filter(r => r.is_dismissed)
  const shown = showActive ? active : dismissed

  const openAdd = () => {
    setEditReminder(null); setForm(defaultForm()); setError(''); setShowModal(true)
  }

  const openEdit = (r: Reminder) => {
    setEditReminder(r)
    setForm({
      reminder_type: r.reminder_type, title: r.title, description: r.description ?? '',
      due_date: r.due_date ?? '', due_km: r.due_km, is_recurring: r.is_recurring,
      recurrence_months: r.recurrence_months
    })
    setError(''); setShowModal(true)
  }

  const handleSave = async () => {
    if (!user || !selectedVehicle) return
    if (!form.title) { setError('Enter a title'); return }
    setSaving(true)
    const payload = {
      vehicle_id: selectedVehicle.id, user_id: user.id,
      reminder_type: form.reminder_type, title: form.title,
      description: form.description || null, due_date: form.due_date || null,
      due_km: form.due_km || null, is_recurring: form.is_recurring,
      recurrence_months: form.recurrence_months || null, is_dismissed: false
    }
    const { error } = editReminder
      ? await supabase.from('reminders').update(payload).eq('id', editReminder.id)
      : await supabase.from('reminders').insert(payload)
    if (error) setError(error.message)
    else { setShowModal(false); await fetchReminders() }
    setSaving(false)
  }

  const toggleDismiss = async (r: Reminder) => {
    await supabase.from('reminders').update({ is_dismissed: !r.is_dismissed }).eq('id', r.id)
    await fetchReminders()
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    await supabase.from('reminders').delete().eq('id', deleteId)
    setDeleteId(null); setDeleting(false); await fetchReminders()
  }

  const getIcon = (days: number | null) => {
    if (days === null) return <Bell size={16} color="var(--text-tertiary)" />
    if (days < 0) return <AlertCircle size={16} color="var(--accent-red)" />
    if (days <= 30) return <AlertTriangle size={16} color="var(--accent-amber)" />
    return <CheckCircle2 size={16} color="var(--accent-green)" />
  }

  if (!selectedVehicle) return null

  return (
    <div className="app-shell">
      <TopBar title="Reminders" showBack />
      <main className="page-content">
        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', padding: 'var(--space-4)' }}>
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setShowActive(true)}>
            <div className="stat-card__icon" style={{ background: 'var(--accent-blue-dim)' }}>
              <Bell size={18} color="var(--accent-blue)" />
            </div>
            <div className="stat-card__label">Active</div>
            <div className="stat-card__value" style={{ color: 'var(--accent-blue)' }}>{active.length}</div>
          </div>
          <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setShowActive(false)}>
            <div className="stat-card__icon" style={{ background: 'var(--bg-overlay)' }}>
              <CheckCircle2 size={18} color="var(--text-secondary)" />
            </div>
            <div className="stat-card__label">Dismissed</div>
            <div className="stat-card__value" style={{ color: 'var(--text-secondary)' }}>{dismissed.length}</div>
          </div>
        </div>

        {/* Toggle */}
        <div className="tabs">
          <button className={`tab ${showActive ? 'tab--active' : ''}`} onClick={() => setShowActive(true)}>Active</button>
          <button className={`tab ${!showActive ? 'tab--active' : ''}`} onClick={() => setShowActive(false)}>Dismissed</button>
        </div>

        {/* List */}
        <div style={{ padding: '0 var(--space-4)' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-8)' }}>
              <div className="spinner" style={{ margin: '0 auto' }} />
            </div>
          ) : shown.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state__icon"><Bell size={28} strokeWidth={1.5} /></div>
              <h3 className="empty-state__title">{showActive ? 'No active reminders' : 'No dismissed reminders'}</h3>
              <p className="empty-state__desc">{showActive ? 'Set service, insurance or PUC reminders.' : ''}</p>
            </div>
          ) : (
            shown.map(r => {
              const days = r.due_date ? getDaysUntil(r.due_date) : null
              const urgency = days !== null ? (days < 0 ? 'urgent' : days <= 30 ? 'warning' : 'ok') : 'ok'
              return (
                <div key={r.id} className={`reminder-card reminder-card--${urgency}`}
                  style={{ cursor: 'pointer' }} onClick={() => openEdit(r)}>
                  <div className="reminder-card__accent" style={{
                    background: urgency === 'urgent' ? 'var(--accent-red)' : urgency === 'warning' ? 'var(--accent-amber)' : 'var(--accent-green)'
                  }} />
                  <div style={{ marginLeft: 'var(--space-2)', flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      {getIcon(days)}
                      <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>{r.title}</span>
                      <span className={`badge badge--${urgency === 'urgent' ? 'red' : urgency === 'warning' ? 'amber' : 'green'}`}>
                        {REMINDER_TYPE_LABELS[r.reminder_type]}
                      </span>
                    </div>
                    {r.description && (
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginTop: 4 }}>{r.description}</div>
                    )}
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: 4 }}>
                      {r.due_date && (
                        <span style={{ color: days !== null ? getUrgencyColor(days) : 'var(--text-tertiary)' }}>
                          {days !== null && days < 0 ? `Overdue by ${Math.abs(days)}d` : days !== null ? `${days}d left` : ''} · {formatDate(r.due_date)}
                        </span>
                      )}
                      {r.due_km && <span> · {r.due_km.toLocaleString('en-IN')} km</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                    <button className="btn btn--ghost btn--icon btn--sm"
                      title={r.is_dismissed ? 'Reactivate' : 'Dismiss'}
                      onClick={e => { e.stopPropagation(); toggleDismiss(r) }}>
                      <CheckCircle2 size={16} color={r.is_dismissed ? 'var(--text-tertiary)' : 'var(--accent-green)'} />
                    </button>
                    <button className="btn btn--ghost btn--icon btn--sm"
                      onClick={e => { e.stopPropagation(); setDeleteId(r.id) }}>
                      <Trash2 size={14} color="var(--accent-red)" />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </main>

      <button className="fab" onClick={openAdd} aria-label="Add reminder"><Plus size={24} /></button>

      {/* Form Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)}
        title={editReminder ? 'Edit Reminder' : 'Add Reminder'}
        footer={
          <>
            <button className="btn btn--secondary btn--full" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn--primary btn--full" onClick={handleSave} disabled={saving}>
              {saving ? <div className="spinner spinner--sm" /> : editReminder ? 'Update' : 'Save'}
            </button>
          </>
        }>
        {error && <div className="auth-alert auth-alert--error">{error}</div>}

        <div className="form-group">
          <label className="form-label">Type</label>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            {REMINDER_TYPES.map(t => (
              <button key={t} type="button" onClick={() => setForm(p => ({ ...p, reminder_type: t, title: t !== 'custom' ? REMINDER_TYPE_LABELS[t] : p.title }))}
                className={`badge ${form.reminder_type === t ? 'badge--blue' : 'badge--gray'}`}
                style={{ cursor: 'pointer', padding: '6px 12px', fontSize: 'var(--text-sm)' }}>
                {REMINDER_TYPE_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Title <span>*</span></label>
          <input className="form-input" type="text" placeholder="e.g. Annual Service Due"
            value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
        </div>

        <div className="form-group">
          <label className="form-label">Description</label>
          <textarea className="form-input" placeholder="Optional notes"
            value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <div className="form-group">
            <label className="form-label">Due Date</label>
            <input className="form-input" type="date" value={form.due_date}
              onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Due at (km)</label>
            <input className="form-input" type="number" min={0} placeholder="e.g. 40000"
              value={form.due_km || ''} onChange={e => setForm(p => ({ ...p, due_km: parseInt(e.target.value) || null }))} />
          </div>
        </div>

        <div className="toggle-row">
          <div>
            <div className="toggle-row__label">Recurring Reminder</div>
            <div className="toggle-row__sub">Repeat every few months</div>
          </div>
          <label className="toggle">
            <input type="checkbox" checked={form.is_recurring}
              onChange={e => setForm(p => ({ ...p, is_recurring: e.target.checked }))} />
            <span className="toggle__track" />
          </label>
        </div>

        {form.is_recurring && (
          <div className="form-group">
            <label className="form-label">Repeat Every (months)</label>
            <input className="form-input" type="number" min={1} max={24} placeholder="e.g. 6"
              value={form.recurrence_months || ''} onChange={e => setForm(p => ({ ...p, recurrence_months: parseInt(e.target.value) || null }))} />
          </div>
        )}
      </Modal>

      <ConfirmDialog isOpen={!!deleteId} onClose={() => setDeleteId(null)}
        onConfirm={handleDelete} loading={deleting} danger
        title="Delete Reminder" message="Remove this reminder permanently?"
        confirmLabel="Delete" />

      <BottomNav />
    </div>
  )
}
