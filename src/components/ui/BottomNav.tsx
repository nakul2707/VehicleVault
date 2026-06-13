import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Car, DollarSign, Bell, User, Sparkles } from 'lucide-react'

const NAV_ITEMS = [
  { label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { label: 'Vehicles',  icon: Car,             path: '/vehicles' },
  { label: 'Assistant', icon: Sparkles,        path: '/assistant' },
  { label: 'Expenses',  icon: DollarSign,       path: '/expenses' },
  { label: 'Reminders', icon: Bell,             path: '/reminders' },
  { label: 'Profile',   icon: User,             path: '/profile' },
]

export function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <nav className="bottom-nav">
      {NAV_ITEMS.map(({ label, icon: Icon, path }) => {
        const active = location.pathname === path || location.pathname.startsWith(path + '/')
        return (
          <button
            key={path}
            className={`bottom-nav__item ${active ? 'bottom-nav__item--active' : ''}`}
            onClick={() => navigate(path)}
            aria-label={label}
          >
            <Icon className="bottom-nav__item__icon" size={22} strokeWidth={active ? 2.2 : 1.8} />
            <div className="bottom-nav__item__dot" />
          </button>
        )
      })}
    </nav>
  )
}
