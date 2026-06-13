import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Car } from 'lucide-react'
import { useVehicleContext } from '../context/VehicleContext'
import { LogoTopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { VehicleCard } from '../components/vehicle/VehicleCard'

export default function VehiclesPage() {
  const { vehicles, loading, refreshVehicles } = useVehicleContext()
  const navigate = useNavigate()

  useEffect(() => {
    refreshVehicles()
  }, [])

  return (
    <div className="app-shell">
      <LogoTopBar 
        rightAction={
          <button 
            className="top-bar__action" 
            style={{ background: 'none', border: 'none' }}
            onClick={() => navigate('/vehicles/new')} 
            aria-label="Add vehicle"
          >
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--radius-full)',
              background: 'var(--accent-blue-dim)', border: '1px solid rgba(61,123,245,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-blue)'
            }}>
              <Plus size={18} />
            </div>
          </button>
        } 
      />

      <main className="page-content" style={{ paddingBottom: 'calc(var(--bottom-nav-height) + var(--space-6))' }}>
        <div className="section-header">
          <h2 className="section-title">My Garage</h2>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
            {vehicles.length} {vehicles.length === 1 ? 'vehicle' : 'vehicles'}
          </span>
        </div>

        <div style={{ padding: '0 var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {loading && vehicles.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {[1, 2].map(i => (
                <div key={i} className="card" style={{ height: 250, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div className="spinner" />
                </div>
              ))}
            </div>
          ) : vehicles.length === 0 ? (
            <div className="empty-state" style={{ marginTop: '2rem' }}>
              <div className="empty-state__icon">
                <Car size={36} strokeWidth={1.5} />
              </div>
              <h2 className="empty-state__title">Garage is empty</h2>
              <p className="empty-state__desc">Add your vehicles to start managing their maintenance and expenses.</p>
              <button className="btn btn--primary" onClick={() => navigate('/vehicles/new')}>
                <Plus size={18} /> Add Vehicle
              </button>
            </div>
          ) : (
            vehicles.map(vehicle => (
              <VehicleCard 
                key={vehicle.id} 
                vehicle={vehicle} 
                onClick={() => navigate(`/vehicles/${vehicle.id}`)}
              />
            ))
          )}
        </div>
      </main>

      <BottomNav />
    </div>
  )
}
