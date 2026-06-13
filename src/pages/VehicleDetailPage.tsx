import React, { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Camera, Car, X, Trash2, Edit, Check, Star, Shield, Wind, Calendar, Gauge } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useVehicleContext } from '../context/VehicleContext'
import { TopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { Modal, ConfirmDialog } from '../components/ui/Modal'
import { Vehicle, FuelType, TransmissionType, VehicleFormData } from '../types'
import { formatDate, formatCurrency, CAR_BRANDS, FUEL_LABELS, TRANSMISSION_LABELS } from '../utils/format'

const FUEL_TYPES: FuelType[] = ['petrol', 'diesel', 'electric', 'hybrid', 'cng', 'lpg']
const TRANSMISSIONS: TransmissionType[] = ['manual', 'automatic', 'cvt', 'amt']

export default function VehicleDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { refreshVehicles, selectVehicle } = useVehicleContext()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [vehicle, setVehicle] = useState<Vehicle | null>(null)
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    currentOdo: 0,
    estimatedOdo: 0,
    serviceCost: 0,
    expenseCost: 0,
    serviceCount: 0
  })

  // Edit State
  const [showEditModal, setShowEditModal] = useState(false)
  const [editForm, setEditForm] = useState<VehicleFormData>({
    brand: '', model: '', year: 2024,
    fuel_type: 'petrol', transmission: 'manual',
    registration_number: '', initial_odometer: 0,
    color: '', insurance_expiry: '', puc_expiry: '',
    image: null
  })
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [editingError, setEditingError] = useState('')

  // Delete State
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // General error/info state
  const [error, setError] = useState('')

  useEffect(() => {
    if (id) {
      fetchVehicleDetails()
    }
  }, [id])

  const fetchVehicleDetails = async () => {
    if (!id) return
    setLoading(true)
    setError('')

    try {
      // 1. Fetch vehicle data
      const { data: vData, error: vErr } = await supabase
        .from('vehicles')
        .select('*')
        .eq('id', id)
        .single()

      if (vErr) throw vErr
      if (!vData) throw new Error('Vehicle not found')

      setVehicle(vData)

      // 2. Fetch Odometer readings (all to calculate estimation)
      const { data: odoReadings } = await supabase
        .from('odometer_readings')
        .select('reading, recorded_at')
        .eq('vehicle_id', id)
        .order('recorded_at', { ascending: true })

      const currentOdo = odoReadings && odoReadings.length > 0 
        ? odoReadings[odoReadings.length - 1].reading 
        : vData.initial_odometer

      let estimatedOdo = currentOdo
      if (odoReadings && odoReadings.length >= 2) {
        const first = odoReadings[0]
        const last = odoReadings[odoReadings.length - 1]
        const days = (new Date(last.recorded_at).getTime() - new Date(first.recorded_at).getTime()) / (1000 * 60 * 60 * 24)
        if (days > 0) {
          const avgKm = (last.reading - first.reading) / days
          const daysSinceLast = (new Date().getTime() - new Date(last.recorded_at).getTime()) / (1000 * 60 * 60 * 24)
          estimatedOdo = last.reading + Math.round(avgKm * Math.max(0, daysSinceLast))
        }
      } else if (odoReadings && odoReadings.length === 1) {
        const firstDate = new Date(vData.created_at)
        const last = odoReadings[0]
        const days = (new Date(last.recorded_at).getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24)
        if (days > 0 && last.reading > vData.initial_odometer) {
          const avgKm = (last.reading - vData.initial_odometer) / days
          const daysSinceLast = (new Date().getTime() - new Date(last.recorded_at).getTime()) / (1000 * 60 * 60 * 24)
          estimatedOdo = last.reading + Math.round(avgKm * Math.max(0, daysSinceLast))
        }
      }

      // 3. Fetch Service stats
      const { data: sData } = await supabase
        .from('service_records')
        .select('cost')
        .eq('vehicle_id', id)

      const serviceCount = sData?.length ?? 0
      const serviceCost = sData?.reduce((sum, item) => sum + Number(item.cost), 0) ?? 0

      // 4. Fetch Expense stats
      const { data: eData } = await supabase
        .from('expenses')
        .select('amount')
        .eq('vehicle_id', id)

      const expenseCost = eData?.reduce((sum, item) => sum + Number(item.amount), 0) ?? 0

      setStats({
        currentOdo,
        estimatedOdo,
        serviceCost,
        expenseCost,
        serviceCount
      })
    } catch (err: any) {
      setError(err.message || 'Failed to fetch details')
    } finally {
      setLoading(false)
    }
  }

  const handleSetPrimary = async () => {
    if (!user || !vehicle) return
    setSaving(true)
    setError('')

    try {
      // Set all other vehicles to is_primary = false
      const { error: err1 } = await supabase
        .from('vehicles')
        .update({ is_primary: false })
        .eq('user_id', user.id)

      if (err1) throw err1

      // Set this vehicle to is_primary = true
      const { error: err2 } = await supabase
        .from('vehicles')
        .update({ is_primary: true })
        .eq('id', vehicle.id)

      if (err2) throw err2

      setVehicle(prev => prev ? { ...prev, is_primary: true } : null)
      await refreshVehicles()
    } catch (err: any) {
      setError(err.message || 'Failed to set as primary')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!vehicle) return
    setDeleting(true)
    setError('')

    try {
      const { error: delErr } = await supabase
        .from('vehicles')
        .delete()
        .eq('id', vehicle.id)

      if (delErr) throw delErr

      await refreshVehicles()
      navigate('/vehicles')
    } catch (err: any) {
      setError(err.message || 'Failed to delete vehicle')
      setDeleting(false)
      setShowDeleteConfirm(false)
    }
  }

  const openEditModal = () => {
    if (!vehicle) return
    setEditForm({
      brand: vehicle.brand,
      model: vehicle.model,
      year: vehicle.year,
      fuel_type: vehicle.fuel_type,
      transmission: vehicle.transmission,
      registration_number: vehicle.registration_number,
      initial_odometer: vehicle.initial_odometer,
      color: vehicle.color || '',
      insurance_expiry: vehicle.insurance_expiry || '',
      puc_expiry: vehicle.puc_expiry || '',
      image: null
    })
    setImagePreview(vehicle.image_url)
    setEditingError('')
    setShowEditModal(true)
  }

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) { setEditingError('Image must be under 5MB'); return }
    setEditForm(prev => ({ ...prev, image: file }))
    setImagePreview(URL.createObjectURL(file))
  }

  const handleUpdate = async () => {
    if (!user || !vehicle) return
    setEditingError('')
    setSaving(true)

    try {
      let image_url = vehicle.image_url

      if (editForm.image) {
        const ext = editForm.image.name.split('.').pop()
        const path = `${user.id}/${Date.now()}.${ext}`
        const { error: uploadErr } = await supabase.storage
          .from('vehicle-images').upload(path, editForm.image)
        if (uploadErr) throw uploadErr
        const { data: urlData } = supabase.storage.from('vehicle-images').getPublicUrl(path)
        image_url = urlData.publicUrl
      }

      const { error: updateErr } = await supabase
        .from('vehicles')
        .update({
          brand: editForm.brand,
          model: editForm.model,
          year: editForm.year,
          fuel_type: editForm.fuel_type,
          transmission: editForm.transmission,
          registration_number: editForm.registration_number.toUpperCase(),
          color: editForm.color || null,
          insurance_expiry: editForm.insurance_expiry || null,
          puc_expiry: editForm.puc_expiry || null,
          image_url
        })
        .eq('id', vehicle.id)

      if (updateErr) throw updateErr

      setShowEditModal(false)
      await fetchVehicleDetails()
      await refreshVehicles()
    } catch (err: any) {
      setEditingError(err.message || 'Failed to update vehicle')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="app-shell">
        <TopBar title="Vehicle Details" showBack />
        <main className="page-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </main>
        <BottomNav />
      </div>
    )
  }

  if (error || !vehicle) {
    return (
      <div className="app-shell">
        <TopBar title="Vehicle Details" showBack />
        <main className="page-content" style={{ padding: 'var(--space-6) var(--space-4)' }}>
          <div className="auth-alert auth-alert--error">{error || 'Vehicle not found.'}</div>
          <button className="btn btn--secondary btn--full" style={{ marginTop: 'var(--space-4)' }} onClick={() => navigate('/vehicles')}>
            Back to Garage
          </button>
        </main>
        <BottomNav />
      </div>
    )
  }

  return (
    <div className="app-shell">
      <TopBar 
        title={`${vehicle.brand} ${vehicle.model}`} 
        showBack 
        rightAction={
          <button 
            className="btn btn--ghost btn--icon"
            onClick={openEditModal}
            aria-label="Edit vehicle"
          >
            <Edit size={18} />
          </button>
        }
      />

      <main className="page-content" style={{ paddingBottom: 'calc(var(--bottom-nav-height) + var(--space-6))' }}>
        
        {/* Vehicle Image / Placeholder */}
        <div className="dashboard-hero" style={{ margin: '0 var(--space-4)', borderRadius: 'var(--radius-xl)' }}>
          {vehicle.image_url ? (
            <img src={vehicle.image_url} alt={`${vehicle.brand} ${vehicle.model}`} className="dashboard-hero__image" />
          ) : (
            <div className="dashboard-hero__placeholder">
              <Car size={80} color="rgba(255,255,255,0.15)" strokeWidth={1.5} />
            </div>
          )}
          <div className="dashboard-hero__overlay" />
          <div className="dashboard-hero__content">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <div className="vehicle-name">{vehicle.brand} {vehicle.model}</div>
              {vehicle.is_primary && (
                <span className="badge badge--blue" style={{ fontSize: 10 }}>Primary</span>
              )}
            </div>
            <div className="vehicle-reg">{vehicle.registration_number} · {vehicle.year}</div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="stats-grid" style={{ marginTop: 'var(--space-4)' }}>
          <div className="stat-card" onClick={() => { selectVehicle(vehicle); navigate('/odometer'); }}>
            <div className="stat-card__icon" style={{ background: 'var(--accent-blue-dim)' }}>
              <Gauge size={18} color="var(--accent-blue)" />
            </div>
            <div className="stat-card__label">Odometer (Est.)</div>
            <div className="stat-card__value">{stats.estimatedOdo.toLocaleString('en-IN')}</div>
            <div className="stat-card__sub">Recorded: {stats.currentOdo.toLocaleString('en-IN')} km</div>
          </div>

          <div className="stat-card" onClick={() => { selectVehicle(vehicle); navigate('/service'); }}>
            <div className="stat-card__icon" style={{ background: 'var(--accent-green-dim)' }}>
              <Calendar size={18} color="var(--accent-green)" />
            </div>
            <div className="stat-card__label">Services</div>
            <div className="stat-card__value">{stats.serviceCount}</div>
            <div className="stat-card__sub">{formatCurrency(stats.serviceCost)} total</div>
          </div>

          <div className="stat-card" onClick={() => { selectVehicle(vehicle); navigate('/expenses'); }}>
            <div className="stat-card__icon" style={{ background: 'var(--accent-purple-dim)' }}>
              <span style={{ fontSize: '1rem', color: 'var(--accent-purple)', fontWeight: 700 }}>₹</span>
            </div>
            <div className="stat-card__label">Expenses</div>
            <div className="stat-card__value">{formatCurrency(stats.expenseCost)}</div>
            <div className="stat-card__sub">Total spent</div>
          </div>
        </div>

        {/* Detailed Specs Card */}
        <div style={{ padding: 'var(--space-4) var(--space-4) 0' }}>
          <div className="card">
            <div style={{ 
              padding: 'var(--space-4) var(--space-5)', 
              borderBottom: '1px solid var(--border-subtle)', 
              fontFamily: 'var(--font-display)', 
              fontWeight: 700 
            }}>
              Specifications
            </div>
            <div style={{ padding: 'var(--space-2) var(--space-5) var(--space-4)' }}>
              {[
                { label: 'Brand', value: vehicle.brand },
                { label: 'Model', value: vehicle.model },
                { label: 'Year', value: vehicle.year },
                { label: 'Registration Number', value: vehicle.registration_number, style: { textTransform: 'uppercase', fontFamily: 'monospace', fontWeight: 600 } },
                { label: 'Fuel Type', value: FUEL_LABELS[vehicle.fuel_type] || vehicle.fuel_type, style: { textTransform: 'capitalize' } },
                { label: 'Transmission', value: TRANSMISSION_LABELS[vehicle.transmission] || vehicle.transmission, style: { textTransform: 'uppercase' } },
                { label: 'Color', value: vehicle.color || 'Not specified' },
                { label: 'Initial Odometer', value: `${vehicle.initial_odometer.toLocaleString('en-IN')} km` },
              ].map((item, index) => (
                <div key={index} style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  padding: '10px 0', 
                  borderBottom: index < 7 ? '1px solid var(--border-subtle)' : 'none',
                  fontSize: 'var(--text-sm)'
                }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{item.label}</span>
                  <span style={{ color: 'var(--text-primary)', fontWeight: 500, ...item.style }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Reminders Dates */}
        <div style={{ padding: 'var(--space-4) var(--space-4) 0' }}>
          <div className="card">
            <div style={{ 
              padding: 'var(--space-4) var(--space-5)', 
              borderBottom: '1px solid var(--border-subtle)', 
              fontFamily: 'var(--font-display)', 
              fontWeight: 700 
            }}>
              Due Dates & Reminders
            </div>
            <div style={{ padding: 'var(--space-2) var(--space-5) var(--space-4)' }}>
              {[
                { label: 'Insurance Expiry', value: formatDate(vehicle.insurance_expiry), icon: <Shield size={16} color="var(--accent-blue)" /> },
                { label: 'PUC Expiry', value: formatDate(vehicle.puc_expiry), icon: <Wind size={16} color="var(--accent-purple)" /> },
                { label: 'Next Service Date', value: formatDate(vehicle.next_service_date), icon: <Calendar size={16} color="var(--accent-amber)" /> },
                { label: 'Next Service Odo', value: vehicle.next_service_km ? `${vehicle.next_service_km.toLocaleString('en-IN')} km` : '—', icon: <Gauge size={16} color="var(--accent-green)" /> }
              ].map((item, index) => (
                <div key={index} style={{ 
                  display: 'flex', 
                  alignItems: 'center',
                  justifyContent: 'space-between', 
                  padding: '12px 0', 
                  borderBottom: index < 3 ? '1px solid var(--border-subtle)' : 'none',
                  fontSize: 'var(--text-sm)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--text-secondary)' }}>
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ padding: 'var(--space-5) var(--space-4) 0', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {!vehicle.is_primary && (
            <button 
              className="btn btn--secondary btn--full" 
              onClick={handleSetPrimary}
              disabled={saving}
            >
              {saving ? <div className="spinner spinner--sm" /> : <><Star size={16} style={{ fill: 'var(--accent-amber)', color: 'var(--accent-amber)' }} /> Set as Primary Vehicle</>}
            </button>
          )}

          <button 
            className="btn btn--danger btn--full" 
            onClick={() => setShowDeleteConfirm(true)}
            disabled={deleting}
          >
            <Trash2 size={16} /> Delete Vehicle
          </button>
        </div>

      </main>

      {/* Edit Form Modal */}
      <Modal 
        isOpen={showEditModal} 
        onClose={() => setShowEditModal(false)}
        title="Edit Vehicle"
        footer={
          <>
            <button className="btn btn--secondary btn--full" onClick={() => setShowEditModal(false)}>Cancel</button>
            <button className="btn btn--primary btn--full" onClick={handleUpdate} disabled={saving}>
              {saving ? <div className="spinner spinner--sm" /> : 'Save Changes'}
            </button>
          </>
        }
      >
        {editingError && <div className="auth-alert auth-alert--error">{editingError}</div>}

        {/* Image Upload */}
        <div className="form-group">
          <label className="form-label">Vehicle Photo</label>
          <div
            className={`image-upload-area ${imagePreview ? 'image-upload-area--has-image' : ''}`}
            onClick={() => fileInputRef.current?.click()}
          >
            {imagePreview ? (
              <>
                <img src={imagePreview} alt="Vehicle preview" />
                <button type="button" onClick={e => { e.stopPropagation(); setImagePreview(null); setEditForm(prev => ({ ...prev, image: null })) }}
                  style={{
                    position: 'absolute', top: 8, right: 8, width: 28, height: 28,
                    borderRadius: 'var(--radius-full)', background: 'rgba(0,0,0,0.6)',
                    color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: 'none', cursor: 'pointer', zIndex: 10
                  }}>
                  <X size={14} />
                </button>
              </>
            ) : (
              <>
                <div style={{ width: 48, height: 48, borderRadius: 'var(--radius-xl)', background: 'var(--bg-overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Camera size={24} color="var(--text-tertiary)" />
                </div>
                <span className="image-upload-area__label">Tap to add vehicle photo</span>
                <span className="image-upload-area__hint">JPG, PNG up to 5MB</span>
              </>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImagePick} />
        </div>

        {/* Brand */}
        <div className="form-group">
          <label className="form-label">Brand <span>*</span></label>
          <select className="form-input" value={editForm.brand} onChange={e => setEditForm(prev => ({ ...prev, brand: e.target.value }))} required>
            <option value="">Select brand</option>
            {CAR_BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>

        {/* Model */}
        <div className="form-group">
          <label className="form-label">Model <span>*</span></label>
          <input className="form-input" type="text" placeholder="e.g. Swift, Creta, Nexon"
            value={editForm.model} onChange={e => setEditForm(prev => ({ ...prev, model: e.target.value }))} required />
        </div>

        {/* Year & Color */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <div className="form-group">
            <label className="form-label">Year <span>*</span></label>
            <input className="form-input" type="number" min={1990} max={2030}
              value={editForm.year} onChange={e => setEditForm(prev => ({ ...prev, year: parseInt(e.target.value) || 2024 }))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Color</label>
            <input className="form-input" type="text" placeholder="e.g. Midnight Blue"
              value={editForm.color} onChange={e => setEditForm(prev => ({ ...prev, color: e.target.value }))} />
          </div>
        </div>

        {/* Fuel Type */}
        <div className="form-group">
          <label className="form-label">Fuel Type <span>*</span></label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)' }}>
            {FUEL_TYPES.map(f => (
              <button key={f} type="button"
                onClick={() => setEditForm(prev => ({ ...prev, fuel_type: f }))}
                style={{
                  padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', border: '1px solid',
                  borderColor: editForm.fuel_type === f ? 'var(--accent-blue)' : 'var(--border-default)',
                  background: editForm.fuel_type === f ? 'var(--accent-blue-dim)' : 'var(--bg-input)',
                  color: editForm.fuel_type === f ? 'var(--accent-blue)' : 'var(--text-secondary)',
                  fontWeight: 600, fontSize: 'var(--text-sm)', cursor: 'pointer',
                  textTransform: 'capitalize', transition: 'all 150ms'
                }}>
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Transmission */}
        <div className="form-group">
          <label className="form-label">Transmission <span>*</span></label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-2)' }}>
            {TRANSMISSIONS.map(t => (
              <button key={t} type="button"
                onClick={() => setEditForm(prev => ({ ...prev, transmission: t }))}
                style={{
                  padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', border: '1px solid',
                  borderColor: editForm.transmission === t ? 'var(--accent-blue)' : 'var(--border-default)',
                  background: editForm.transmission === t ? 'var(--accent-blue-dim)' : 'var(--bg-input)',
                  color: editForm.transmission === t ? 'var(--accent-blue)' : 'var(--text-secondary)',
                  fontWeight: 600, fontSize: 'var(--text-sm)', cursor: 'pointer',
                  textTransform: 'uppercase', transition: 'all 150ms'
                }}>
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Registration */}
        <div className="form-group">
          <label className="form-label">Registration Number <span>*</span></label>
          <input className="form-input" type="text" placeholder="e.g. MH12AB1234"
            value={editForm.registration_number}
            onChange={e => setEditForm(prev => ({ ...prev, registration_number: e.target.value.toUpperCase() }))}
            style={{ textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}
            required />
        </div>

        {/* Insurance & PUC */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
          <div className="form-group">
            <label className="form-label">Insurance Expiry</label>
            <input className="form-input" type="date" value={editForm.insurance_expiry}
              onChange={e => setEditForm(prev => ({ ...prev, insurance_expiry: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">PUC Expiry</label>
            <input className="form-input" type="date" value={editForm.puc_expiry}
              onChange={e => setEditForm(prev => ({ ...prev, puc_expiry: e.target.value }))} />
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog 
        isOpen={showDeleteConfirm} 
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete} 
        loading={deleting} 
        danger
        title="Delete Vehicle" 
        message={`Are you sure you want to delete ${vehicle.brand} ${vehicle.model} (${vehicle.registration_number})? This will permanently delete all service records, expenses, reminders, and odometer readings associated with it.`}
        confirmLabel="Delete Vehicle" 
      />

      <BottomNav />
    </div>
  )
}
