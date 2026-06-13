import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock, Eye, EyeOff, Car } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function ResetPasswordPage() {
  const { updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password !== confirmPw) { setError('Passwords do not match.'); return }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return }
    setLoading(true)
    const { error } = await updatePassword(password)
    if (error) setError(error.message)
    else navigate('/dashboard')
    setLoading(false)
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-logo">
          <div className="auth-logo__icon"><Car size={26} color="#fff" strokeWidth={2} /></div>
          <span className="auth-logo__text">Vehicle Vault</span>
        </div>

        <h1 className="auth-heading">Set new password</h1>
        <p className="auth-subheading">Choose a strong password for your account.</p>

        {error && (
          <div className="auth-alert auth-alert--error animate-slideDown" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">New Password</label>
            <div className="form-input-wrapper" style={{ position: 'relative' }}>
              <span className="form-input-icon"><Lock size={16} /></span>
              <input className="form-input" type={showPw ? 'text' : 'password'}
                placeholder="Min. 6 characters" value={password}
                onChange={e => setPassword(e.target.value)} required
                style={{ paddingRight: '3rem' }} />
              <button type="button" onClick={() => setShowPw(!showPw)} style={{
                position: 'absolute', right: '0.875rem', top: '50%',
                transform: 'translateY(-50%)', color: 'var(--text-tertiary)',
                display: 'flex', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer'
              }}>
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Confirm New Password</label>
            <div className="form-input-wrapper">
              <span className="form-input-icon"><Lock size={16} /></span>
              <input className="form-input" type={showPw ? 'text' : 'password'}
                placeholder="Repeat password" value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)} required />
            </div>
          </div>

          <button className="btn btn--primary btn--full btn--lg" type="submit" disabled={loading}>
            {loading ? <div className="spinner spinner--sm" /> : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  )
}
