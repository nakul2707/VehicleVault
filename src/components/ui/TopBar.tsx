import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

interface TopBarProps {
  title: string
  showBack?: boolean
  rightAction?: React.ReactNode
  transparent?: boolean
}

export function TopBar({ title, showBack = false, rightAction, transparent = false }: TopBarProps) {
  const navigate = useNavigate()
  return (
    <div className="top-bar" style={transparent ? { background: 'transparent', borderBottom: 'none' } : {}}>
      <div className="top-bar__action">
        {showBack && (
          <button onClick={() => navigate(-1)} aria-label="Go back">
            <ArrowLeft size={18} />
          </button>
        )}
      </div>
      <h1 className="top-bar__title">{title}</h1>
      <div className="top-bar__action">
        {rightAction ?? <div style={{ width: 36 }} />}
      </div>
    </div>
  )
}

export function LogoTopBar({ rightAction }: { rightAction?: React.ReactNode }) {
  return (
    <div className="top-bar">
      <div className="top-bar__logo">Vehicle Vault</div>
      <div className="top-bar__action">{rightAction}</div>
    </div>
  )
}
