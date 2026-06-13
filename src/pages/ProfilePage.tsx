import React, { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { User, Mail, Phone, Camera, LogOut, ChevronRight, Shield, Car, Bell, Trash2, Navigation } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useVehicleContext } from '../context/VehicleContext'
import { supabase } from '../lib/supabase'
import { LogoTopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { ConfirmDialog } from '../components/ui/Modal'

export default function ProfilePage() {
  const { user, profile, updateProfile, signOut, loading: authLoading } = useAuth()
  const { vehicles } = useVehicleContext()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState(profile?.name ?? '')
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  // Sync when profile loads
  React.useEffect(() => {
    if (profile) { setName(profile.name); setPhone(profile.phone ?? '') }
  }, [profile?.id])

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) { setError('Image must be under 2MB'); return }
    setSaving(true)
    const { error } = await updateProfile({}, file)
    if (error) setError(error.message)
    setSaving(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setSuccess(false)
    if (!name.trim()) { setError('Name is required'); return }
    setSaving(true)
    const { error } = await updateProfile({ name: name.trim(), phone: phone.trim() || null as any })
    if (error) setError(error.message)
    else setSuccess(true)
    setSaving(false)
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    await signOut()
    navigate('/login')
  }

  const initials = (profile?.name || user?.email || 'U').slice(0, 2).toUpperCase()

  return (
    <div className="app-shell">
      <LogoTopBar />
      <main className="page-content">
        {/* Avatar section */}
        <div style={{ padding: 'var(--space-6) var(--space-4) var(--space-4)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-3)' }}>
          <div className="profile-avatar-wrap">
            {profile?.avatar_url
              ? <img src={profile.avatar_url} alt="Avatar" className="profile-avatar" />
              : <div className="profile-avatar-placeholder">{initials}</div>
            }
            <button className="profile-avatar-edit" onClick={() => fileInputRef.current?.click()} title="Change photo">
              <Camera size={14} />
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 'var(--text-xl)' }}>{profile?.name || 'Your Name'}</div>
            <div style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>{user?.email}</div>
          </div>
          {/* Stats */}
          <div style={{ display: 'flex', gap: 'var(--space-6)', marginTop: 'var(--space-2)' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-xl)', color: 'var(--accent-blue)' }}>{vehicles.length}</div>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 500 }}>Vehicles</div>
            </div>
          </div>
        </div>

        {/* Edit Profile Form */}
        <div style={{ padding: '0 var(--space-4)' }}>
          <div className="card">
            <div style={{ padding: 'var(--space-4) var(--space-5)', borderBottom: '1px solid var(--border-subtle)', fontFamily: 'var(--font-display)', fontWeight: 700 }}>
              Edit Profile
            </div>
            <form onSubmit={handleSave} style={{ padding: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {error && <div className="auth-alert auth-alert--error">{error}</div>}
              {success && <div className="auth-alert auth-alert--success">✓ Profile updated successfully</div>}

              <div className="form-group">
                <label className="form-label">Full Name</label>
                <div className="form-input-wrapper">
                  <span className="form-input-icon"><User size={16} /></span>
                  <input className="form-input" type="text" placeholder="Your full name"
                    value={name} onChange={e => setName(e.target.value)} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Email</label>
                <div className="form-input-wrapper">
                  <span className="form-input-icon"><Mail size={16} /></span>
                  <input className="form-input" type="email" value={user?.email ?? ''} disabled
                    style={{ opacity: 0.5, cursor: 'not-allowed' }} />
                </div>
                <span className="form-hint">Email cannot be changed</span>
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <div className="form-input-wrapper">
                  <span className="form-input-icon"><Phone size={16} /></span>
                  <input className="form-input" type="tel" placeholder="+91 98765 43210"
                    value={phone} onChange={e => setPhone(e.target.value)} />
                </div>
              </div>

              <button className="btn btn--primary btn--full" type="submit" disabled={saving}>
                {saving ? <div className="spinner spinner--sm" /> : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>

        {/* Settings Links */}
        <div style={{ padding: 'var(--space-4)', marginTop: 'var(--space-2)' }}>
          <div className="card" style={{ overflow: 'hidden' }}>
            {[
              { icon: <Car size={16} color="var(--accent-blue)" />, label: 'My Vehicles', sub: `${vehicles.length} registered`, bg: 'var(--accent-blue-dim)', action: () => navigate('/vehicles') },
              { icon: <Navigation size={16} color="var(--accent-blue)" />, label: 'Trip Tracker', sub: 'Automatic Bluetooth tracking', bg: 'var(--accent-blue-dim)', action: () => navigate('/trips') },
              { icon: <Bell size={16} color="var(--accent-amber)" />, label: 'Reminders', sub: 'Service, insurance, PUC', bg: 'var(--accent-amber-dim)', action: () => navigate('/reminders') },
              { icon: <Shield size={16} color="var(--accent-green)" />, label: 'Change Password', sub: 'Update your password', bg: 'var(--accent-green-dim)', action: () => navigate('/forgot-password') },
            ].map(({ icon, label, sub, bg, action }) => (
              <div key={label} className="list-item" style={{ cursor: 'pointer' }} onClick={action}>
                <div className="list-item__icon" style={{ background: bg }}>{icon}</div>
                <div className="list-item__content">
                  <div className="list-item__title">{label}</div>
                  <div className="list-item__sub">{sub}</div>
                </div>
                <ChevronRight size={16} color="var(--text-tertiary)" />
              </div>
            ))}
          </div>
        </div>

        {/* Sign Out */}
        <div style={{ padding: '0 var(--space-4) var(--space-8)' }}>
          <button className="btn btn--danger btn--full" onClick={() => setShowSignOutConfirm(true)}>
            <LogOut size={16} /> Sign Out
          </button>
          <div style={{ textAlign: 'center', marginTop: 'var(--space-4)', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
            Vehicle Vault v1.0.0 · Built with ❤️
          </div>
        </div>
      </main>

      <ConfirmDialog
        isOpen={showSignOutConfirm}
        onClose={() => setShowSignOutConfirm(false)}
        onConfirm={handleSignOut}
        loading={signingOut}
        title="Sign Out"
        message="Are you sure you want to sign out of Vehicle Vault?"
        confirmLabel="Sign Out"
        danger
      />

      <BottomNav />
    </div>
  )
}
