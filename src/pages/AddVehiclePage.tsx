import React, { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, X, ChevronDown } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useVehicleContext } from '../context/VehicleContext'
import { TopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { FuelType, TransmissionType, VehicleFormData } from '../types'
import { CAR_BRANDS, todayISO } from '../utils/format'

const FUEL_TYPES: FuelType[] = ['petrol', 'diesel', 'electric', 'hybrid', 'cng', 'lpg']
const TRANSMISSIONS: TransmissionType[] = ['manual', 'automatic', 'cvt', 'amt']

export default function AddVehiclePage() {
  const { user } = useAuth()
  const { refreshVehicles } = useVehicleContext()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState<VehicleFormData>({
    brand: '', model: '', year: new Date().getFullYear(),
    fuel_type: 'petrol', transmission: 'manual',
    registration_number: '', initial_odometer: 0,
    color: '', insurance_expiry: '', puc_expiry: '',
    image: null
  })
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const set = (key: keyof VehicleFormData, value: unknown) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) { setError('Image must be under 5MB'); return }
    set('image', file)
    setImagePreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setError('')
    setLoading(true)

    try {
      let image_url: string | null = null

      if (form.image) {
        const ext = form.image.name.split('.').pop()
        const path = `${user.id}/${Date.now()}.${ext}`
        const { error: uploadErr } = await supabase.storage
          .from('vehicle-images').upload(path, form.image)
        if (uploadErr) throw uploadErr
        const { data: urlData } = supabase.storage.from('vehicle-images').getPublicUrl(path)
        image_url = urlData.publicUrl
      }

      const { error: insertErr } = await supabase.from('vehicles').insert({
        user_id: user.id,
        brand: form.brand,
        model: form.model,
        year: form.year,
        fuel_type: form.fuel_type,
        transmission: form.transmission,
        registration_number: form.registration_number.toUpperCase(),
        initial_odometer: form.initial_odometer,
        color: form.color || null,
        insurance_expiry: form.insurance_expiry || null,
        puc_expiry: form.puc_expiry || null,
        image_url
      })
      if (insertErr) throw insertErr

      // Add initial odometer reading
      const { data: vData } = await supabase.from('vehicles')
        .select('id').eq('user_id', user.id)
        .order('created_at', { ascending: false }).limit(1).single()

      if (vData && form.initial_odometer > 0) {
        await supabase.from('odometer_readings').insert({
          vehicle_id: vData.id, user_id: user.id,
          reading: form.initial_odometer, note: 'Initial reading', is_correction: false
        })
      }

      await refreshVehicles()
      navigate('/dashboard')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add vehicle')
    }
    setLoading(false)
  }

  return (
    <div className="app-shell">
      <TopBar title="Add Vehicle" showBack />
      <main className="page-content page-content--no-nav" style={{ paddingTop: 'calc(var(--top-bar-height) + 8px)', paddingBottom: '100px' }}>
        <form onSubmit={handleSubmit}>
          <div className="page-section" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>

            {error && (
              <div className="auth-alert auth-alert--error">{error}</div>
            )}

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
                    <button type="button" onClick={e => { e.stopPropagation(); setImagePreview(null); set('image', null) }}
                      style={{
                        position: 'absolute', top: 8, right: 8, width: 28, height: 28,
                        borderRadius: 'var(--radius-full)', background: 'rgba(0,0,0,0.6)',
                        color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        border: 'none', cursor: 'pointer'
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
              <select className="form-input" value={form.brand} onChange={e => set('brand', e.target.value)} required>
                <option value="">Select brand</option>
                {CAR_BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>

            {/* Model */}
            <div className="form-group">
              <label className="form-label">Model <span>*</span></label>
              <input className="form-input" type="text" placeholder="e.g. Swift, Creta, Nexon"
                value={form.model} onChange={e => set('model', e.target.value)} required />
            </div>

            {/* Year & Color */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
              <div className="form-group">
                <label className="form-label">Year <span>*</span></label>
                <input className="form-input" type="number" min={1990} max={2030}
                  value={form.year} onChange={e => set('year', parseInt(e.target.value))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Color</label>
                <input className="form-input" type="text" placeholder="e.g. Midnight Blue"
                  value={form.color} onChange={e => set('color', e.target.value)} />
              </div>
            </div>

            {/* Fuel Type */}
            <div className="form-group">
              <label className="form-label">Fuel Type <span>*</span></label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)' }}>
                {FUEL_TYPES.map(f => (
                  <button key={f} type="button"
                    onClick={() => set('fuel_type', f)}
                    style={{
                      padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', border: '1px solid',
                      borderColor: form.fuel_type === f ? 'var(--accent-blue)' : 'var(--border-default)',
                      background: form.fuel_type === f ? 'var(--accent-blue-dim)' : 'var(--bg-input)',
                      color: form.fuel_type === f ? 'var(--accent-blue)' : 'var(--text-secondary)',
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
                    onClick={() => set('transmission', t)}
                    style={{
                      padding: 'var(--space-3)', borderRadius: 'var(--radius-lg)', border: '1px solid',
                      borderColor: form.transmission === t ? 'var(--accent-blue)' : 'var(--border-default)',
                      background: form.transmission === t ? 'var(--accent-blue-dim)' : 'var(--bg-input)',
                      color: form.transmission === t ? 'var(--accent-blue)' : 'var(--text-secondary)',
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
                value={form.registration_number}
                onChange={e => set('registration_number', e.target.value.toUpperCase())}
                style={{ textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}
                required />
            </div>

            {/* Initial Odometer */}
            <div className="form-group">
              <label className="form-label">Initial Odometer (km) <span>*</span></label>
              <input className="form-input" type="number" min={0} placeholder="e.g. 12500"
                value={form.initial_odometer || ''}
                onChange={e => set('initial_odometer', parseInt(e.target.value) || 0)} required />
              <span className="form-hint">Current odometer reading of your vehicle</span>
            </div>

            {/* Insurance & PUC */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
              <div className="form-group">
                <label className="form-label">Insurance Expiry</label>
                <input className="form-input" type="date" value={form.insurance_expiry}
                  onChange={e => set('insurance_expiry', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">PUC Expiry</label>
                <input className="form-input" type="date" value={form.puc_expiry}
                  onChange={e => set('puc_expiry', e.target.value)} />
              </div>
            </div>

            <button className="btn btn--primary btn--full btn--lg" type="submit" disabled={loading}>
              {loading ? <div className="spinner spinner--sm" /> : 'Add Vehicle'}
            </button>
          </div>
        </form>
      </main>
      <BottomNav />
    </div>
  )
}
