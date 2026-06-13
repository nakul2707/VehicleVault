import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Wrench, Trash2, ChevronRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useVehicleContext } from '../context/VehicleContext'
import { TopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { Modal, ConfirmDialog } from '../components/ui/Modal'
import { ServiceRecord, ServiceFormData, ServiceType } from '../types'
import { formatDate, formatCurrencyFull, todayISO, SERVICE_TYPE_LABELS } from '../utils/format'

const SERVICE_TYPES: ServiceType[] = ['general', 'oil_change', 'tyre', 'brake', 'ac', 'electrical', 'body', 'other']

const defaultForm = (): ServiceFormData => ({
  service_date: todayISO(), odometer_at_service: 0,
  workshop_name: '', service_type: 'general',
  notes: '', cost: 0, next_service_km: null, next_service_date: ''
})

export default function ServicePage() {
  const { user } = useAuth()
  const { selectedVehicle, currentOdometer } = useVehicleContext()
  const navigate = useNavigate()
  const [records, setRecords] = useState<ServiceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editRecord, setEditRecord] = useState<ServiceRecord | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState<ServiceFormData>(defaultForm())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!selectedVehicle) { navigate('/dashboard'); return }
    fetchRecords()
  }, [selectedVehicle?.id])

  const fetchRecords = async () => {
    if (!selectedVehicle) return
    setLoading(true)
    const { data } = await supabase.from('service_records')
      .select('*').eq('vehicle_id', selectedVehicle.id)
      .order('service_date', { ascending: false })
    setRecords(data ?? [])
    setLoading(false)
  }

  const openAdd = () => {
    setEditRecord(null)
    setForm({ ...defaultForm(), odometer_at_service: currentOdometer })
    setError('')
    setShowModal(true)
  }

  const openEdit = (r: ServiceRecord) => {
    setEditRecord(r)
    setForm({
      service_date: r.service_date, odometer_at_service: r.odometer_at_service,
      workshop_name: r.workshop_name, service_type: r.service_type,
      notes: r.notes ?? '', cost: r.cost,
      next_service_km: r.next_service_km, next_service_date: r.next_service_date ?? ''
    })
    setError('')
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!user || !selectedVehicle) return
    if (!form.workshop_name) { setError('Enter workshop name'); return }
    setSaving(true)
    const payload = {
      vehicle_id: selectedVehicle.id, user_id: user.id,
      service_date: form.service_date,
      odometer_at_service: form.odometer_at_service,
      workshop_name: form.workshop_name,
      service_type: form.service_type,
      notes: form.notes || null,
      cost: form.cost,
      next_service_km: form.next_service_km || null,
      next_service_date: form.next_service_date || null
    }
    const { error } = editRecord
      ? await supabase.from('service_records').update(payload).eq('id', editRecord.id)
      : await supabase.from('service_records').insert(payload)

    if (error) setError(error.message)
    else { setShowModal(false); await fetchRecords() }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    await supabase.from('service_records').delete().eq('id', deleteId)
    setDeleteId(null); setDeleting(false)
    await fetchRecords()
  }

  const totalCost = records.reduce((s, r) => s + r.cost, 0)

  if (!selectedVehicle) return null

  return (
    <div className="app-shell">
      <TopBar title="Service History" showBack />
      <main className="page-content">
        {/* Summary */}
        <div style={{ padding: 'var(--space-4)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <div className="stat-card">
            <div className="stat-card__icon" style={{ background: 'var(--accent-blue-dim)' }}>
              <Wrench size={18} color="var(--accent-blue)" />
            </div>
            <div className="stat-card__label">Total Services</div>
            <div className="stat-card__value">{records.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-card__icon" style={{ background: 'var(--accent-green-dim)' }}>
              <span style={{ fontSize: '1rem', color: 'var(--accent-green)', fontWeight: 700 }}>₹</span>
            </div>
            <div className="stat-card__label">Total Spent</div>
            <div className="stat-card__value" style={{ fontSize: 'var(--text-lg)' }}>
              {totalCost >= 1000 ? `₹${(totalCost / 1000).toFixed(1)}K` : `₹${totalCost}`}
            </div>
          </div>
        </div>

        {/* Records */}
        <div style={{ padding: '0 var(--space-4)' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-8)' }}>
              <div className="spinner" style={{ margin: '0 auto' }} />
            </div>
          ) : records.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state__icon"><Wrench size={28} strokeWidth={1.5} /></div>
              <h3 className="empty-state__title">No service records</h3>
              <p className="empty-state__desc">Add your first service record to track maintenance history.</p>
            </div>
          ) : (
            <div className="card" style={{ overflow: 'hidden' }}>
              {records.map(r => (
                <div key={r.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => openEdit(r)}>
                  <div className="list-item__icon" style={{ background: 'var(--accent-blue-dim)' }}>
                    <Wrench size={16} color="var(--accent-blue)" />
                  </div>
                  <div className="list-item__content">
                    <div className="list-item__title">{SERVICE_TYPE_LABELS[r.service_type]}</div>
                    <div className="list-item__sub">
                      {r.workshop_name} · {formatDate(r.service_date)}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      {r.odometer_at_service.toLocaleString('en-IN')} km
                      {r.next_service_date && ` · Next: ${formatDate(r.next_service_date)}`}
                    </div>
                  </div>
                  <div className="list-item__right">
                    <div className="list-item__amount">{formatCurrencyFull(r.cost)}</div>
                    <button className="btn btn--ghost btn--icon btn--sm" style={{ marginTop: 4 }}
                      onClick={e => { e.stopPropagation(); setDeleteId(r.id) }}>
                      <Trash2 size={13} color="var(--accent-red)" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* FAB */}
      <button className="fab" onClick={openAdd} aria-label="Add service record">
        <Plus size={24} />
      </button>

      {/* Form Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)}
        title={editRecord ? 'Edit Service Record' : 'Add Service Record'}
        footer={
          <>
            <button className="btn btn--secondary btn--full" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn--primary btn--full" onClick={handleSave} disabled={saving}>
              {saving ? <div className="spinner spinner--sm" /> : editRecord ? 'Update' : 'Save'}
            </button>
          </>
        }>
        {error && <div className="auth-alert auth-alert--error">{error}</div>}

        <div className="form-group">
          <label className="form-label">Service Type</label>
          <select className="form-input" value={form.service_type}
            onChange={e => setForm(p => ({ ...p, service_type: e.target.value as ServiceType }))}>
            {SERVICE_TYPES.map(t => <option key={t} value={t}>{SERVICE_TYPE_LABELS[t]}</option>)}
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <div className="form-group">
            <label className="form-label">Service Date <span>*</span></label>
            <input className="form-input" type="date" value={form.service_date}
              onChange={e => setForm(p => ({ ...p, service_date: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Odometer (km)</label>
            <input className="form-input" type="number" min={0} value={form.odometer_at_service || ''}
              onChange={e => setForm(p => ({ ...p, odometer_at_service: parseInt(e.target.value) || 0 }))} />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Workshop Name <span>*</span></label>
          <input className="form-input" type="text" placeholder="e.g. Maruti Service Center"
            value={form.workshop_name} onChange={e => setForm(p => ({ ...p, workshop_name: e.target.value }))} />
        </div>

        <div className="form-group">
          <label className="form-label">Cost (₹)</label>
          <input className="form-input" type="number" min={0} step="0.01" placeholder="0"
            value={form.cost || ''} onChange={e => setForm(p => ({ ...p, cost: parseFloat(e.target.value) || 0 }))} />
        </div>

        <div className="form-group">
          <label className="form-label">Notes</label>
          <textarea className="form-input" placeholder="What was done, parts replaced, etc."
            value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <div className="form-group">
            <label className="form-label">Next Service Date</label>
            <input className="form-input" type="date" value={form.next_service_date}
              onChange={e => setForm(p => ({ ...p, next_service_date: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Next Service (km)</label>
            <input className="form-input" type="number" min={0} placeholder="e.g. 35000"
              value={form.next_service_km || ''}
              onChange={e => setForm(p => ({ ...p, next_service_km: parseInt(e.target.value) || null }))} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteId} onClose={() => setDeleteId(null)}
        onConfirm={handleDelete} loading={deleting} danger
        title="Delete Record" message="Remove this service record permanently?"
        confirmLabel="Delete" />

      <BottomNav />
    </div>
  )
}
