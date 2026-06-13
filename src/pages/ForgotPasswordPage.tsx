import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, ArrowLeft, Car } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await sendPasswordReset(email)
    if (error) setError(error.message)
    else setSent(true)
    setLoading(false)
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-logo">
          <div className="auth-logo__icon"><Car size={26} color="#fff" strokeWidth={2} /></div>
          <span className="auth-logo__text">Vehicle Vault</span>
        </div>

        {sent ? (
          <div className="animate-fadeIn" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '3.5rem', marginBottom: '1.5rem' }}>📧</div>
            <h1 className="auth-heading">Email sent!</h1>
            <p className="auth-subheading" style={{ marginBottom: '2rem' }}>
              Check <strong style={{ color: 'var(--text-primary)' }}>{email}</strong> for a password reset link.
              It may take a minute to arrive.
            </p>
            <Link to="/login" className="btn btn--secondary btn--full">
              <ArrowLeft size={16} /> Back to Sign In
            </Link>
          </div>
        ) : (
          <>
            <h1 className="auth-heading">Forgot password?</h1>
            <p className="auth-subheading">Enter your email and we'll send you a reset link.</p>

            {error && (
              <div className="auth-alert auth-alert--error animate-slideDown" style={{ marginBottom: '1rem' }}>
                {error}
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <div className="form-input-wrapper">
                  <span className="form-input-icon"><Mail size={16} /></span>
                  <input className="form-input" type="email" placeholder="you@example.com"
                    value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
              </div>

              <button className="btn btn--primary btn--full btn--lg" type="submit" disabled={loading}>
                {loading ? <div className="spinner spinner--sm" /> : 'Send Reset Link'}
              </button>
            </form>

            <p className="auth-footer">
              <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ArrowLeft size={14} /> Back to Sign In
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  )
}
