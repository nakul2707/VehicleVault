import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Car, ChevronRight, Gauge, Calendar, Shield, Wind, Bell, Bluetooth, Navigation } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useVehicleContext } from '../context/VehicleContext'
import { useTripContext } from '../context/TripContext'
import { supabase } from '../lib/supabase'
import { LogoTopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { ServiceRecord, Expense, Reminder } from '../types'
import { formatDate, formatCurrency, getDaysUntil, getUrgencyColor } from '../utils/format'

export default function DashboardPage() {
  const { profile } = useAuth()
  const { vehicles, selectedVehicle, currentOdometer, estimatedOdometer, averageKmPerDay, selectVehicle } = useVehicleContext()
  const { isBluetoothConnected, pairedDeviceName, activeTrip, tripDistance } = useTripContext()
  const navigate = useNavigate()
  const [lastService, setLastService] = useState<ServiceRecord | null>(null)
  const [monthlyExpense, setMonthlyExpense] = useState(0)
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [tripStats, setTripStats] = useState({ totalTrips: 0, totalDistance: 0 })
  const [activeDuration, setActiveDuration] = useState(0)

  // Timer for active trip duration
  useEffect(() => {
    if (!activeTrip) {
      setActiveDuration(0)
      return
    }
    const interval = setInterval(() => {
      const start = new Date(activeTrip.start_time).getTime()
      const now = new Date().getTime()
      setActiveDuration(Math.floor((now - start) / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [activeTrip])

  const formatSeconds = (totalSeconds: number): string => {
    const h = Math.floor(totalSeconds / 3600)
    const m = Math.floor((totalSeconds % 3600) / 60)
    const s = totalSeconds % 60
    return `${h > 0 ? h + 'h ' : ''}${m}m ${s}s`
  }

  useEffect(() => {
    if (!selectedVehicle) return
    const vid = selectedVehicle.id

    // Fetch last service
    supabase.from('service_records').select('*').eq('vehicle_id', vid)
      .order('service_date', { ascending: false }).limit(1).single()
      .then(({ data }) => setLastService(data))

    // Fetch this month expenses
    const now = new Date()
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
    supabase.from('expenses').select('amount').eq('vehicle_id', vid)
      .gte('expense_date', monthStart)
      .then(({ data }) => {
        setMonthlyExpense(data?.reduce((sum, e) => sum + e.amount, 0) ?? 0)
      })

    // Fetch active reminders
    supabase.from('reminders').select('*').eq('vehicle_id', vid)
      .eq('is_dismissed', false).order('due_date', { ascending: true })
      .then(({ data }) => setReminders(data ?? []))

    // Fetch trip statistics
    supabase.from('trips').select('distance_km').eq('vehicle_id', vid).eq('status', 'completed')
      .then(({ data }) => {
        const totalTrips = data?.length ?? 0
        const totalDistance = data?.reduce((sum, t) => sum + Number(t.distance_km), 0) ?? 0
        setTripStats({ totalTrips, totalDistance })
      })
  }, [selectedVehicle?.id, activeTrip])

  const urgentReminders = reminders.filter(r => {
    if (!r.due_date) return false
    const days = getDaysUntil(r.due_date)
    return days <= 30
  })

  return (
    <div className="app-shell">
      <LogoTopBar rightAction={
        <button className="top-bar__action" style={{ background: 'none', border: 'none' }}
          onClick={() => navigate('/vehicles/new')} aria-label="Add vehicle">
          <div style={{
            width: 36, height: 36, borderRadius: 'var(--radius-full)',
            background: 'var(--accent-blue-dim)', border: '1px solid rgba(61,123,245,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-blue)'
          }}>
            <Plus size={18} />
          </div>
        </button>
      } />

      <main className="page-content">
        {/* Vehicle Switcher */}
        {vehicles.length > 0 ? (
          <>
            <div className="vehicle-switcher">
              {vehicles.map(v => (
                <div
                  key={v.id}
                  className={`vehicle-switcher__item ${selectedVehicle?.id === v.id ? 'vehicle-switcher__item--active' : ''}`}
                  onClick={() => selectVehicle(v)}
                >
                  {v.image_url
                    ? <img src={v.image_url} alt={v.brand} className="vehicle-switcher__item__img" />
                    : <div className="vehicle-switcher__item__img" style={{ background: 'var(--bg-overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Car size={14} color="var(--text-tertiary)" />
                      </div>
                  }
                  <span className="vehicle-switcher__item__name">{v.brand} {v.model}</span>
                </div>
              ))}
              <div className="vehicle-switcher__item" onClick={() => navigate('/vehicles/new')}
                style={{ borderStyle: 'dashed', color: 'var(--text-tertiary)' }}>
                <Plus size={16} />
                <span className="vehicle-switcher__item__name">Add</span>
              </div>
            </div>

            {selectedVehicle && (
              <>
                {/* Hero */}
                <div className="dashboard-hero" style={{ margin: '0 var(--space-4)', borderRadius: 'var(--radius-2xl)' }}>
                  {selectedVehicle.image_url
                    ? <img src={selectedVehicle.image_url} alt={selectedVehicle.brand} className="dashboard-hero__image" />
                    : <div className="dashboard-hero__placeholder">
                        <Car size={80} color="rgba(255,255,255,0.15)" strokeWidth={1.5} />
                      </div>
                  }
                  <div className="dashboard-hero__overlay" />
                  <div className="dashboard-hero__content">
                    <div className="vehicle-name">{selectedVehicle.brand} {selectedVehicle.model}</div>
                    <div className="vehicle-reg">{selectedVehicle.registration_number} · {selectedVehicle.year}</div>
                    <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
                      <span className="badge badge--blue">{selectedVehicle.fuel_type}</span>
                      <span className="badge badge--gray">{selectedVehicle.transmission}</span>
                    </div>
                  </div>
                </div>

                {/* Odometer */}
                <div style={{ padding: '0 var(--space-4)', marginTop: 'var(--space-4)' }}>
                  <div className="odometer-display" onClick={() => navigate('/odometer')} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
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

                {/* Bluetooth and Trip Status Card */}
                <div style={{ padding: '0 var(--space-4)', marginTop: 'var(--space-4)' }}>
                  <div className="card" onClick={() => navigate('/trips')} style={{ 
                    cursor: 'pointer',
                    borderColor: activeTrip ? 'var(--accent-blue)' : 'var(--border-subtle)',
                    background: activeTrip 
                      ? 'linear-gradient(135deg, var(--bg-surface) 0%, rgba(61,123,245,0.06) 100%)' 
                      : 'var(--bg-surface)'
                  }}>
                    <div style={{ padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        <Bluetooth size={16} color={isBluetoothConnected ? 'var(--accent-blue)' : 'var(--text-tertiary)'} />
                        <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--text-secondary)' }}>
                          {pairedDeviceName ? `BT: ${pairedDeviceName}` : 'No Bluetooth Paired'}
                        </span>
                      </div>
                      <span className={`badge ${isBluetoothConnected ? 'badge--blue' : 'badge--gray'}`} style={{ fontSize: 9, padding: '1px 6px' }}>
                        {isBluetoothConnected ? 'CONNECTED' : 'DISCONNECTED'}
                      </span>
                    </div>
                    <div className="card__body" style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {activeTrip ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span className="pulse-indicator" style={{ width: 6, height: 6, background: 'var(--accent-blue)', borderRadius: '50%' }} />
                              <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>Trip in Progress</span>
                            </div>
                            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: 2 }}>
                              Duration: {formatSeconds(activeDuration)}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: 'var(--text-lg)', fontWeight: 800, color: 'var(--accent-blue)' }}>
                              {tripDistance.toFixed(2)} <span style={{ fontSize: 10 }}>km</span>
                            </div>
                            <span style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>Live GPS tracking</span>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--text-secondary)', fontSize: 'var(--text-xs)' }}>
                            <Navigation size={14} />
                            <span>Total: {tripStats.totalTrips} trips logged</span>
                          </div>
                          <div style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--text-secondary)' }}>
                            {tripStats.totalDistance.toFixed(1)} km
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Stats */}
                <div className="stats-grid" style={{ marginTop: 'var(--space-4)' }}>
                  <div className="stat-card" onClick={() => navigate('/service')}>
                    <div className="stat-card__icon" style={{ background: 'var(--accent-blue-dim)' }}>
                      <Calendar size={18} color="var(--accent-blue)" />
                    </div>
                    <div className="stat-card__label">Last Service</div>
                    <div className="stat-card__value">
                      {lastService ? formatDate(lastService.service_date) : '—'}
                    </div>
                    <div className="stat-card__sub">
                      {lastService ? `${lastService.odometer_at_service.toLocaleString('en-IN')} km` : 'No records'}
                    </div>
                  </div>

                  <div className="stat-card" onClick={() => navigate('/expenses')}>
                    <div className="stat-card__icon" style={{ background: 'var(--accent-green-dim)' }}>
                      <span style={{ fontSize: '1.1rem' }}>₹</span>
                    </div>
                    <div className="stat-card__label">This Month</div>
                    <div className="stat-card__value">{formatCurrency(monthlyExpense)}</div>
                    <div className="stat-card__sub">Total expenses</div>
                  </div>

                  <div className="stat-card" onClick={() => navigate('/reminders')}>
                    <div className="stat-card__icon" style={{ background: 'var(--accent-amber-dim)' }}>
                      <Shield size={18} color="var(--accent-amber)" />
                    </div>
                    <div className="stat-card__label">Insurance</div>
                    <div className="stat-card__value" style={{
                      color: selectedVehicle.insurance_expiry
                        ? getUrgencyColor(getDaysUntil(selectedVehicle.insurance_expiry))
                        : 'var(--text-secondary)',
                      fontSize: 'var(--text-base)'
                    }}>
                      {selectedVehicle.insurance_expiry ? formatDate(selectedVehicle.insurance_expiry) : 'Not set'}
                    </div>
                    <div className="stat-card__sub">
                      {selectedVehicle.insurance_expiry
                        ? (() => { const d = getDaysUntil(selectedVehicle.insurance_expiry); return d < 0 ? 'Expired' : `${d}d left` })()
                        : ''}
                    </div>
                  </div>

                  <div className="stat-card" onClick={() => navigate('/reminders')}>
                    <div className="stat-card__icon" style={{ background: 'var(--accent-purple-dim)' }}>
                      <Wind size={18} color="var(--accent-purple)" />
                    </div>
                    <div className="stat-card__label">PUC Expiry</div>
                    <div className="stat-card__value" style={{
                      color: selectedVehicle.puc_expiry
                        ? getUrgencyColor(getDaysUntil(selectedVehicle.puc_expiry))
                        : 'var(--text-secondary)',
                      fontSize: 'var(--text-base)'
                    }}>
                      {selectedVehicle.puc_expiry ? formatDate(selectedVehicle.puc_expiry) : 'Not set'}
                    </div>
                    <div className="stat-card__sub">
                      {selectedVehicle.puc_expiry
                        ? (() => { const d = getDaysUntil(selectedVehicle.puc_expiry); return d < 0 ? 'Expired' : `${d}d left` })()
                        : ''}
                    </div>
                  </div>
                </div>

                {/* Upcoming Reminders */}
                {urgentReminders.length > 0 && (
                  <div>
                    <div className="section-header">
                      <h2 className="section-title">Upcoming</h2>
                      <span className="section-action" onClick={() => navigate('/reminders')}>See all</span>
                    </div>
                    <div style={{ padding: '0 var(--space-4)' }}>
                      {urgentReminders.slice(0, 3).map(r => {
                        const days = r.due_date ? getDaysUntil(r.due_date) : null
                        const urgency = days !== null ? (days <= 7 ? 'urgent' : days <= 30 ? 'warning' : 'ok') : 'ok'
                        return (
                          <div key={r.id} className={`reminder-card reminder-card--${urgency}`}>
                            <div className="reminder-card__accent" style={{
                              background: urgency === 'urgent' ? 'var(--accent-red)' : urgency === 'warning' ? 'var(--accent-amber)' : 'var(--accent-green)'
                            }} />
                            <div style={{ marginLeft: 'var(--space-2)', flex: 1 }}>
                              <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>{r.title}</div>
                              {r.due_date && (
                                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: 2 }}>
                                  Due: {formatDate(r.due_date)} {days !== null && `· ${days < 0 ? 'Overdue' : `${days}d left`}`}
                                </div>
                              )}
                            </div>
                            <Bell size={16} color={urgency === 'urgent' ? 'var(--accent-red)' : urgency === 'warning' ? 'var(--accent-amber)' : 'var(--accent-green)'} />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Quick Actions */}
                <div className="section-header" style={{ marginTop: 'var(--space-2)' }}>
                  <h2 className="section-title">Quick Actions</h2>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', padding: '0 var(--space-4) var(--space-4)' }}>
                  {[
                    { label: 'Add Service', icon: <Calendar size={20} />, color: 'var(--accent-blue)', path: '/service', bg: 'var(--accent-blue-dim)' },
                    { label: 'Log Expense', icon: <span style={{ fontSize: '1.2rem' }}>₹</span>, color: 'var(--accent-green)', path: '/expenses', bg: 'var(--accent-green-dim)' },
                    { label: 'Odometer', icon: <Gauge size={20} />, color: 'var(--accent-amber)', path: '/odometer', bg: 'var(--accent-amber-dim)' },
                    { label: 'Reminders', icon: <Bell size={20} />, color: 'var(--accent-purple)', path: '/reminders', bg: 'var(--accent-purple-dim)' },
                  ].map(({ label, icon, color, path, bg }) => (
                    <div key={path}
                      onClick={() => navigate(path)}
                      style={{
                        background: bg, border: `1px solid ${color}33`,
                        borderRadius: 'var(--radius-xl)', padding: 'var(--space-4)',
                        display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
                        cursor: 'pointer', transition: 'all 200ms', color
                      }}
                    >
                      {icon}
                      <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>{label}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          /* Empty State */
          <div className="empty-state" style={{ marginTop: '2rem' }}>
            <div className="empty-state__icon">
              <Car size={36} strokeWidth={1.5} />
            </div>
            <h2 className="empty-state__title">No vehicles yet</h2>
            <p className="empty-state__desc">Add your first vehicle to start tracking service, expenses and reminders.</p>
            <button className="btn btn--primary" onClick={() => navigate('/vehicles/new')}>
              <Plus size={18} /> Add Vehicle
            </button>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  )
}
