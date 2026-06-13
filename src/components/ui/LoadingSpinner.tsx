import React from 'react'

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function LoadingSpinner({ size = 'md', className = '' }: SpinnerProps) {
  return <div className={`spinner spinner--${size} ${className}`} />
}

export function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="loading-screen__logo">Vehicle Vault</div>
      <LoadingSpinner size="lg" />
    </div>
  )
}

export function PageLoader() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}>
      <LoadingSpinner size="lg" />
    </div>
  )
}
