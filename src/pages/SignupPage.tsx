import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, User, Car } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function SignupPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password !== confirmPw) { setError('Passwords do not match.'); return }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return }
    setLoading(true)
    const { error } = await signUp(email, password, name)
    if (error) {
      setError(error.message)
    } else {
      setSuccess(true)
    }
    setLoading(false)
  }

  if (success) {
    return (
      <div className="auth-page">
        <div className="auth-container" style={{ textAlign: 'center' }}>
          <div className="auth-logo" style={{ justifyContent: 'center' }}>
            <div className="auth-logo__icon"><Car size={26} color="#fff" /></div>
          </div>
          <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🎉</div>
          <h1 className="auth-heading">Check your email</h1>
          <p className="auth-subheading" style={{ marginBottom: '2rem' }}>
            We've sent a confirmation link to <strong style={{ color: 'var(--text-primary)' }}>{email}</strong>.
            Click it to activate your account.
          </p>
          <Link to="/login" className="btn btn--primary btn--full">Back to Sign In</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-logo">
          <div className="auth-logo__icon"><Car size={26} color="#fff" strokeWidth={2} /></div>
          <span className="auth-logo__text">Vehicle Vault</span>
        </div>

        <h1 className="auth-heading">Create account</h1>
        <p className="auth-subheading">Start managing your vehicles today</p>

        {error && (
          <div className="auth-alert auth-alert--error animate-slideDown" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <div className="form-input-wrapper">
              <span className="form-input-icon"><User size={16} /></span>
              <input className="form-input" type="text" placeholder="John Doe"
                value={name} onChange={e => setName(e.target.value)} required />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Email</label>
            <div className="form-input-wrapper">
              <span className="form-input-icon"><Mail size={16} /></span>
              <input className="form-input" type="email" placeholder="you@example.com"
                value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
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
            <label className="form-label">Confirm Password</label>
            <div className="form-input-wrapper">
              <span className="form-input-icon"><Lock size={16} /></span>
              <input className="form-input" type={showPw ? 'text' : 'password'}
                placeholder="Repeat password" value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)} required />
            </div>
          </div>

          <button className="btn btn--primary btn--full btn--lg" type="submit" disabled={loading}>
            {loading ? <div className="spinner spinner--sm" /> : 'Create Account'}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
