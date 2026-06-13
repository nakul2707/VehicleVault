import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Gauge, Clock, RotateCcw, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useVehicleContext } from '../context/VehicleContext'
import { TopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { Modal, ConfirmDialog } from '../components/ui/Modal'
import { OdometerReading, OdometerFormData } from '../types'
import { formatDate, todayISO } from '../utils/format'

export default function OdometerPage() {
  const { user } = useAuth()
  const { selectedVehicle, currentOdometer, estimatedOdometer, averageKmPerDay, refreshOdometer } = useVehicleContext()
  const navigate = useNavigate()
  const [readings, setReadings] = useState<OdometerReading[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [isCorrection, setIsCorrection] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState<OdometerFormData>({ reading: 0, note: '', is_correction: false })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!selectedVehicle) { navigate('/dashboard'); return }
    fetchReadings()
  }, [selectedVehicle?.id])

  const fetchReadings = async () => {
    if (!selectedVehicle) return
    setLoading(true)
    const { data } = await supabase.from('odometer_readings')
      .select('*').eq('vehicle_id', selectedVehicle.id)
      .order('recorded_at', { ascending: false }).limit(50)
    setReadings(data ?? [])
    setLoading(false)
  }

  const openAdd = (correction = false) => {
    setIsCorrection(correction)
    setForm({ reading: currentOdometer, note: '', is_correction: correction })
    setError('')
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!user || !selectedVehicle) return
    if (form.reading <= 0) { setError('Enter a valid odometer reading'); return }
    if (!isCorrection && form.reading < currentOdometer) {
      setError(`Reading must be ≥ current odometer (${currentOdometer.toLocaleString('en-IN')} km)`)
      return
    }
    setSaving(true)
    const { error } = await supabase.from('odometer_readings').insert({
      vehicle_id: selectedVehicle.id, user_id: user.id,
      reading: form.reading, note: form.note || null, is_correction: isCorrection
    })
    if (error) { setError(error.message) }
    else {
      setShowModal(false)
      await fetchReadings()
      await refreshOdometer(selectedVehicle.id)
    }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    await supabase.from('odometer_readings').delete().eq('id', deleteId)
    setDeleteId(null)
    setDeleting(false)
    await fetchReadings()
    if (selectedVehicle) await refreshOdometer(selectedVehicle.id)
  }

  if (!selectedVehicle) return null

  return (
    <div className="app-shell">
      <TopBar title="Odometer" showBack />
      <main className="page-content">
        {/* Current reading */}
        <div style={{ padding: 'var(--space-4)' }}>
          <div className="odometer-display" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="odometer-display__label">Recorded Odometer</div>
              <div className="odometer-display__label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                Estimated Odometer <span className="badge badge--blue" style={{ fontSize: 9, padding: '1px 6px' }}>Auto</span>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div className="odometer-display__value" style={{ fontSize: 'var(--text-lg)', opacity: 0.75 }}>
                {currentOdometer.toLocaleString('en-IN')} <span style={{ fontSize: 10 }}>km</span>
              </div>
              <div className="odometer-display__value" style={{ color: 'var(--accent-blue)', textShadow: '0 0 10px rgba(61,123,245,0.3)' }}>
                {estimatedOdometer.toLocaleString('en-IN')} <span style={{ fontSize: 12 }}>km</span>
              </div>
            </div>
            {averageKmPerDay > 0 && (
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', borderTop: '1px solid var(--border-subtle)', paddingTop: 6, display: 'flex', justifyContent: 'space-between' }}>
                <span>Avg. Daily Driving:</span>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{averageKmPerDay.toFixed(1)} km/day</span>
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', padding: '0 var(--space-4) var(--space-4)' }}>
          <button className="btn btn--primary" onClick={() => openAdd(false)}>
            <Plus size={16} /> Add Reading
          </button>
          <button className="btn btn--secondary" onClick={() => openAdd(true)}>
            <RotateCcw size={16} /> Correction
          </button>
        </div>

        {/* History */}
        <div className="section-header">
          <h2 className="section-title">History</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>{readings.length} entries</span>
        </div>

        <div className="card" style={{ margin: '0 var(--space-4)', overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: 'var(--space-8)', textAlign: 'center' }}>
              <div className="spinner" style={{ margin: '0 auto' }} />
            </div>
          ) : readings.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state__icon"><Gauge size={28} strokeWidth={1.5} /></div>
              <p className="empty-state__desc">No odometer entries yet</p>
            </div>
          ) : (
            readings.map((r, i) => (
              <div key={r.id} className="list-item">
                <div className="list-item__icon" style={{
                  background: r.is_correction ? 'var(--accent-amber-dim)' : 'var(--accent-blue-dim)'
                }}>
                  {r.is_correction
                    ? <RotateCcw size={16} color="var(--accent-amber)" />
                    : <Gauge size={16} color="var(--accent-blue)" />
                  }
                </div>
                <div className="list-item__content">
                  <div className="list-item__title">
                    {r.reading.toLocaleString('en-IN')} km
                    {r.is_correction && <span className="badge badge--amber" style={{ marginLeft: 8, verticalAlign: 'middle' }}>Correction</span>}
                  </div>
                  <div className="list-item__sub">
                    {formatDate(r.recorded_at)} {r.note ? `· ${r.note}` : ''}
                    {i > 0 && readings[i - 1] && (
                      <span style={{ color: 'var(--accent-green)', marginLeft: 4 }}>
                        +{(r.reading - readings[i].reading).toLocaleString('en-IN')} km
                      </span>
                    )}
                  </div>
                </div>
                <button className="btn btn--ghost btn--icon btn--sm" onClick={() => setDeleteId(r.id)}>
                  <Trash2 size={14} color="var(--accent-red)" />
                </button>
              </div>
            ))
          )}
        </div>
      </main>

      {/* Add Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)}
        title={isCorrection ? 'Odometer Correction' : 'Add Odometer Reading'}
        footer={
          <>
            <button className="btn btn--secondary btn--full" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn--primary btn--full" onClick={handleSave} disabled={saving}>
              {saving ? <div className="spinner spinner--sm" /> : 'Save'}
            </button>
          </>
        }>
        {error && <div className="auth-alert auth-alert--error">{error}</div>}
        <div className="form-group">
          <label className="form-label">Odometer Reading (km) <span>*</span></label>
          <input className="form-input" type="number" min={0}
            value={form.reading || ''} onChange={e => setForm(p => ({ ...p, reading: parseInt(e.target.value) || 0 }))}
            autoFocus />
          {isCorrection && (
            <span className="form-hint">Enter the correct odometer value to override history</span>
          )}
        </div>
        <div className="form-group">
          <label className="form-label">Note (optional)</label>
          <input className="form-input" type="text" placeholder="e.g. After road trip"
            value={form.note} onChange={e => setForm(p => ({ ...p, note: e.target.value }))} />
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteId} onClose={() => setDeleteId(null)}
        onConfirm={handleDelete} loading={deleting} danger
        title="Delete Reading" message="Remove this odometer entry? This cannot be undone."
        confirmLabel="Delete" />

      <BottomNav />
    </div>
  )
}
