import React from 'react'
import { Car, ChevronRight, Check } from 'lucide-react'
import { Vehicle } from '../../types'
import { FUEL_LABELS, TRANSMISSION_LABELS } from '../../utils/format'

interface VehicleCardProps {
  vehicle: Vehicle
  onClick?: () => void
}

export function VehicleCard({ vehicle, onClick }: VehicleCardProps) {
  return (
    <div 
      className="card card--interactive" 
      onClick={onClick}
      style={{ 
        cursor: onClick ? 'pointer' : 'default',
        position: 'relative'
      }}
    >
      {/* Primary Badge */}
      {vehicle.is_primary && (
        <div style={{
          position: 'absolute',
          top: 12,
          right: 12,
          zIndex: 10,
          background: 'var(--accent-blue)',
          color: '#fff',
          borderRadius: 'var(--radius-full)',
          padding: '2px 8px',
          fontSize: 10,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          boxShadow: 'var(--shadow-sm)'
        }}>
          <Check size={10} strokeWidth={3} /> Primary
        </div>
      )}

      {/* Hero Image / Placeholder */}
      <div style={{ position: 'relative', height: 160, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
        {vehicle.image_url ? (
          <img 
            src={vehicle.image_url} 
            alt={`${vehicle.brand} ${vehicle.model}`} 
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div style={{ 
            width: '100%', 
            height: '100%', 
            display: 'flex', 
            flexDirection: 'column',
            alignItems: 'center', 
            justifyContent: 'center',
            color: 'var(--text-tertiary)',
            gap: 'var(--space-2)'
          }}>
            <Car size={48} strokeWidth={1.5} />
            <span style={{ fontSize: 'var(--text-xs)' }}>No Photo Available</span>
          </div>
        )}
        <div style={{ 
          position: 'absolute', 
          inset: 0, 
          background: 'linear-gradient(to top, rgba(15,15,26,0.95) 0%, rgba(15,15,26,0.3) 50%, rgba(15,15,26,0) 100%)' 
        }} />
        
        {/* Registration Number badge overlay */}
        <div style={{
          position: 'absolute',
          bottom: 12,
          left: 16,
          background: 'rgba(8, 8, 15, 0.75)',
          border: '1px solid var(--border-strong)',
          borderRadius: 'var(--radius-sm)',
          padding: '4px 10px',
          fontFamily: 'monospace',
          fontSize: 12,
          fontWeight: 700,
          color: 'var(--text-primary)',
          letterSpacing: '0.05em'
        }}>
          {vehicle.registration_number}
        </div>
      </div>

      <div style={{ padding: 'var(--space-4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h3 style={{ 
              fontFamily: 'var(--font-display)', 
              fontSize: 'var(--text-base)', 
              fontWeight: 700, 
              color: 'var(--text-primary)' 
            }}>
              {vehicle.brand} {vehicle.model}
            </h3>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginTop: 2 }}>
              Year {vehicle.year} {vehicle.color ? `· ${vehicle.color}` : ''}
            </p>
          </div>
          {onClick && (
            <div style={{ color: 'var(--text-tertiary)', paddingTop: 4 }}>
              <ChevronRight size={18} />
            </div>
          )}
        </div>

        {/* Specs Badges */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
          <span className="badge badge--blue" style={{ textTransform: 'capitalize' }}>
            {FUEL_LABELS[vehicle.fuel_type] || vehicle.fuel_type}
          </span>
          <span className="badge badge--gray" style={{ textTransform: 'uppercase' }}>
            {TRANSMISSION_LABELS[vehicle.transmission] || vehicle.transmission}
          </span>
        </div>
      </div>
    </div>
  )
}
