import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Play, Square, Link2, Unlink, MapPin, Gauge, Clock, Calendar, CheckCircle2, Navigation } from 'lucide-react'
import { useTripContext } from '../context/TripContext'
import { useVehicleContext } from '../context/VehicleContext'
import { TopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { Trip } from '../types'
import { formatDate } from '../utils/format'

export default function TripsPage() {
  const { selectedVehicle } = useVehicleContext()
  const {
    isBluetoothConnected,
    pairedDeviceName,
    activeTrip,
    tripDistance,
    gpsRoute,
    isSimulatingLocation,
    pairBluetoothDevice,
    simulateBluetoothConnect,
    simulateBluetoothDisconnect,
    toggleLocationSimulation,
    fetchTripsHistory
  } = useTripContext()

  const navigate = useNavigate()
  const [history, setHistory] = useState<Trip[]>([])
  const [loading, setLoading] = useState(true)
  const [btInputName, setBtInputName] = useState('')
  const [activeDuration, setActiveDuration] = useState(0)
  const [expandedTripId, setExpandedTripId] = useState<string | null>(null)

  // Redirect if no vehicle is selected
  useEffect(() => {
    if (!selectedVehicle) {
      navigate('/dashboard')
    }
  }, [selectedVehicle?.id, navigate])

  // Fetch past trips on load or when trip status changes
  useEffect(() => {
    if (selectedVehicle) {
      setLoading(true)
      fetchTripsHistory().then((data) => {
        setHistory(data)
        setLoading(false)
      })
    }
  }, [selectedVehicle?.id, activeTrip, fetchTripsHistory])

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

  const handlePairBT = (e: React.FormEvent) => {
    e.preventDefault()
    if (btInputName.trim()) {
      pairBluetoothDevice(btInputName.trim())
      setBtInputName('')
    }
  }

  const formatSeconds = (totalSeconds: number): string => {
    const h = Math.floor(totalSeconds / 3600)
    const m = Math.floor((totalSeconds % 3600) / 60)
    const s = totalSeconds % 60
    return `${h > 0 ? h + 'h ' : ''}${m}m ${s}s`
  }

  const getTripDuration = (start: string, end: string | null): string => {
    if (!end) return '—'
    const diff = Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 1000)
    return formatSeconds(diff)
  }

  if (!selectedVehicle) return null

  return (
    <div className="app-shell">
      <TopBar title="Trip Tracker" showBack />
      <main className="page-content" style={{ paddingBottom: 'calc(var(--bottom-nav-height) + var(--space-6))' }}>
        
        {/* Active Trip Section */}
        {activeTrip && (
          <div style={{ padding: '0 var(--space-4)' }}>
            <div className="card" style={{ 
              borderColor: 'var(--accent-blue)', 
              boxShadow: '0 0 16px rgba(61,123,245,0.15)',
              background: 'linear-gradient(135deg, var(--bg-surface) 0%, rgba(61,123,245,0.04) 100%)',
              marginBottom: 'var(--space-4)'
            }}>
              <div style={{ padding: 'var(--space-4) var(--space-5)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <span className="pulse-indicator" style={{ display: 'inline-block', width: 8, height: 8, background: 'var(--accent-blue)', borderRadius: '50%' }} />
                  <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 'var(--text-sm)' }}>Active Trip in Progress</span>
                </div>
                <span className="badge badge--blue">ACTIVE</span>
              </div>
              <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                  <div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 500 }}>Live Distance</div>
                    <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--accent-blue)', fontFamily: 'var(--font-display)', marginTop: 4 }}>
                      {tripDistance.toFixed(2)} <span style={{ fontSize: 'var(--text-xs)' }}>km</span>
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 500 }}>Duration</div>
                    <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-display)', marginTop: 4 }}>
                      {formatSeconds(activeDuration)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)', borderTop: '1px solid var(--border-subtle)', paddingTop: 'var(--space-3)' }}>
                  <div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 500 }}>Start Odometer</div>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontWeight: 600, marginTop: 2 }}>
                      {activeTrip.start_odometer.toLocaleString('en-IN')} km
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 500 }}>Est. Ending Odometer</div>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontWeight: 600, marginTop: 2 }}>
                      {Math.round(activeTrip.start_odometer + tripDistance).toLocaleString('en-IN')} km
                    </div>
                  </div>
                </div>

                {gpsRoute.length > 0 && (
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', display: 'flex', gap: 6, alignItems: 'center' }}>
                    <MapPin size={12} color="var(--accent-blue)" />
                    <span>GPS Signal Active ({gpsRoute.length} coordinates tracked)</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Bluetooth Controller Card */}
        <div style={{ padding: '0 var(--space-4)' }}>
          <div className="card" style={{ marginBottom: 'var(--space-4)' }}>
            <div style={{ padding: 'var(--space-4) var(--space-5)', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, fontFamily: 'var(--font-display)' }}>
              Automatic Bluetooth Detector
            </div>
            <div className="card__body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              
              {/* Connection Status Banner */}
              <div style={{
                background: isBluetoothConnected ? 'var(--accent-blue-dim)' : 'var(--bg-input)',
                border: isBluetoothConnected ? '1px solid rgba(61,123,245,0.2)' : '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-lg)',
                padding: 'var(--space-4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: '50%',
                    background: isBluetoothConnected ? 'var(--accent-blue)' : 'var(--text-tertiary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
                  }}>
                    {isBluetoothConnected ? <Link2 size={18} /> : <Unlink size={18} />}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: isBluetoothConnected ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                      {isBluetoothConnected ? 'Connected to Vehicle' : 'Disconnected'}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: 2 }}>
                      {pairedDeviceName ? `Paired device: ${pairedDeviceName}` : 'No paired Bluetooth device'}
                    </div>
                  </div>
                </div>
                <span className={`badge ${isBluetoothConnected ? 'badge--blue' : 'badge--gray'}`}>
                  {isBluetoothConnected ? 'ON TRIP' : 'STANDBY'}
                </span>
              </div>

              {/* Pair Bluetooth Form */}
              {!pairedDeviceName ? (
                <form onSubmit={handlePairBT} style={{ display: 'flex', gap: 'var(--space-2)' }}>
                  <input
                    className="form-input"
                    type="text"
                    placeholder="Enter Car Bluetooth Name"
                    value={btInputName}
                    onChange={e => setBtInputName(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn btn--primary">
                    Pair
                  </button>
                </form>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                    Paired to <strong>{pairedDeviceName}</strong>
                  </span>
                  <button 
                    type="button" 
                    className="btn btn--danger btn--sm"
                    onClick={() => pairBluetoothDevice(null)}
                  >
                    Unpair Device
                  </button>
                </div>
              )}

              {/* Simulation Controls */}
              {pairedDeviceName && (
                <div style={{ 
                  borderTop: '1px solid var(--border-subtle)', 
                  paddingTop: 'var(--space-4)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-3)'
                }}>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Bluetooth & GPS Simulation Engine
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                    {isBluetoothConnected ? (
                      <button 
                        className="btn btn--danger"
                        onClick={simulateBluetoothDisconnect}
                      >
                        <Square size={16} /> Disconnect BT
                      </button>
                    ) : (
                      <button 
                        className="btn btn--primary"
                        onClick={simulateBluetoothConnect}
                      >
                        <Play size={16} /> Connect BT
                      </button>
                    )}

                    <button 
                      className={`btn ${isSimulatingLocation ? 'btn--success' : 'btn--secondary'}`}
                      onClick={toggleLocationSimulation}
                      disabled={!activeTrip}
                      style={{ opacity: !activeTrip ? 0.5 : 1 }}
                    >
                      <Navigation size={16} className={isSimulatingLocation ? 'spin' : ''} />
                      {isSimulatingLocation ? 'Pause GPS' : 'Simulate GPS'}
                    </button>
                  </div>
                  <span className="form-hint" style={{ textAlign: 'center' }}>
                    Use simulator buttons to trigger auto-trip creation and coordinate shifts.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Trips History Section */}
        <div className="section-header">
          <h2 className="section-title">Trip Logs</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>{history.length} completed</span>
        </div>

        <div style={{ padding: '0 var(--space-4)' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-8)' }}>
              <div className="spinner" style={{ margin: '0 auto' }} />
            </div>
          ) : history.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state__icon">
                <Navigation size={28} strokeWidth={1.5} />
              </div>
              <h3 className="empty-state__title">No trips logged yet</h3>
              <p className="empty-state__desc">Pair a Bluetooth device and connect to automatically record trips.</p>
            </div>
          ) : (
            <div className="card" style={{ overflow: 'hidden' }}>
              {history.map(trip => {
                const isExpanded = expandedTripId === trip.id
                return (
                  <div 
                    key={trip.id} 
                    style={{ 
                      borderBottom: '1px solid var(--border-subtle)',
                      background: isExpanded ? 'var(--bg-input)' : 'transparent',
                      transition: 'background var(--duration-fast)'
                    }}
                  >
                    {/* Summary row */}
                    <div 
                      style={{ 
                        padding: 'var(--space-4) var(--space-5)', 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        cursor: 'pointer'
                      }}
                      onClick={() => setExpandedTripId(isExpanded ? null : trip.id)}
                    >
                      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                        <div style={{
                          width: 36, height: 36, borderRadius: 'var(--radius-md)',
                          background: 'var(--accent-blue-dim)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-blue)'
                        }}>
                          <CheckCircle2 size={18} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>
                            {trip.distance_km.toFixed(2)} km
                          </div>
                          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: 2 }}>
                            {formatDate(trip.start_time)} · {getTripDuration(trip.start_time, trip.end_time)}
                          </div>
                        </div>
                      </div>
                      
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          +{Math.round(trip.distance_km)} km
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>
                          Odo: {trip.end_odometer}
                        </div>
                      </div>
                    </div>

                    {/* Expanded Route Details */}
                    {isExpanded && (
                      <div style={{ 
                        padding: '0 var(--space-5) var(--space-4)', 
                        borderTop: '1px solid var(--border-subtle)',
                        fontSize: 'var(--text-xs)',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 'var(--space-3)',
                        paddingTop: 'var(--space-3)'
                      }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', background: 'var(--bg-overlay)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)' }}>
                          <div>
                            <strong>Start Time:</strong>
                            <div style={{ color: 'var(--text-primary)', marginTop: 2 }}>{new Date(trip.start_time).toLocaleTimeString()}</div>
                          </div>
                          <div>
                            <strong>End Time:</strong>
                            <div style={{ color: 'var(--text-primary)', marginTop: 2 }}>{trip.end_time ? new Date(trip.end_time).toLocaleTimeString() : '—'}</div>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', background: 'var(--bg-overlay)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)' }}>
                          <div>
                            <strong>Start Odometer:</strong>
                            <div style={{ color: 'var(--text-primary)', marginTop: 2 }}>{trip.start_odometer.toLocaleString('en-IN')} km</div>
                          </div>
                          <div>
                            <strong>End Odometer:</strong>
                            <div style={{ color: 'var(--text-primary)', marginTop: 2 }}>{trip.end_odometer?.toLocaleString('en-IN')} km</div>
                          </div>
                        </div>

                        {trip.route.length > 0 && (
                          <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 'var(--space-2)' }}>
                              GPS Log Summary ({trip.route.length} points)
                            </div>
                            <div style={{ 
                              maxHeight: 110, 
                              overflowY: 'auto', 
                              border: '1px solid var(--border-subtle)', 
                              borderRadius: 'var(--radius-md)',
                              background: 'var(--bg-overlay)',
                              fontFamily: 'monospace',
                              padding: 'var(--space-2)'
                            }}>
                              {trip.route.slice(0, 5).map((pt, index) => (
                                <div key={index} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderBottom: '1px dashed var(--border-subtle)' }}>
                                  <span>Pt {index + 1}: {pt.lat.toFixed(4)}, {pt.lng.toFixed(4)}</span>
                                  <span style={{ opacity: 0.5 }}>{new Date(pt.timestamp).toLocaleTimeString()}</span>
                                </div>
                              ))}
                              {trip.route.length > 5 && (
                                <div style={{ textAlign: 'center', opacity: 0.5, padding: '4px 0 0' }}>
                                  ... and {trip.route.length - 5} more points
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>
      <BottomNav />
    </div>
  )
}
