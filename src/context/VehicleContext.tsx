import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { Vehicle } from '../types'
import { useAuth } from './AuthContext'

interface VehicleContextType {
  vehicles: Vehicle[]
  selectedVehicle: Vehicle | null
  currentOdometer: number
  estimatedOdometer: number
  averageKmPerDay: number
  loading: boolean
  selectVehicle: (v: Vehicle) => void
  refreshVehicles: () => Promise<void>
  refreshOdometer: (vehicleId: string) => Promise<void>
}

const VehicleContext = createContext<VehicleContextType | undefined>(undefined)

export function VehicleProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null)
  const [currentOdometer, setCurrentOdometer] = useState(0)
  const [estimatedOdometer, setEstimatedOdometer] = useState(0)
  const [averageKmPerDay, setAverageKmPerDay] = useState(0)
  const [loading, setLoading] = useState(false)

  const fetchCurrentOdometer = useCallback(async (vehicle: Vehicle) => {
    const { data: readings } = await supabase
      .from('odometer_readings')
      .select('reading, recorded_at')
      .eq('vehicle_id', vehicle.id)
      .order('recorded_at', { ascending: true })

    const lastReading = readings && readings.length > 0 
      ? readings[readings.length - 1].reading 
      : vehicle.initial_odometer

    setCurrentOdometer(lastReading)

    let estOdo = lastReading
    let avgKm = 0

    // Calculate daily average and project estimated odometer today
    if (readings && readings.length >= 2) {
      const first = readings[0]
      const last = readings[readings.length - 1]
      const days = (new Date(last.recorded_at).getTime() - new Date(first.recorded_at).getTime()) / (1000 * 60 * 60 * 24)
      if (days > 0) {
        avgKm = (last.reading - first.reading) / days
        const daysSinceLast = (new Date().getTime() - new Date(last.recorded_at).getTime()) / (1000 * 60 * 60 * 24)
        estOdo = last.reading + Math.round(avgKm * Math.max(0, daysSinceLast))
      }
    } else if (readings && readings.length === 1) {
      const firstDate = new Date(vehicle.created_at)
      const last = readings[0]
      const days = (new Date(last.recorded_at).getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24)
      if (days > 0 && last.reading > vehicle.initial_odometer) {
        avgKm = (last.reading - vehicle.initial_odometer) / days
        const daysSinceLast = (new Date().getTime() - new Date(last.recorded_at).getTime()) / (1000 * 60 * 60 * 24)
        estOdo = last.reading + Math.round(avgKm * Math.max(0, daysSinceLast))
      }
    }

    setEstimatedOdometer(estOdo)
    setAverageKmPerDay(avgKm)
  }, [])

  const refreshVehicles = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data, error } = await supabase
      .from('vehicles')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    if (!error && data) {
      setVehicles(data)
      if (data.length > 0) {
        const primary = data.find(v => v.is_primary) ?? data[0]
        setSelectedVehicle(prev => {
          const kept = prev ? data.find(v => v.id === prev.id) ?? primary : primary
          return kept
        })
        await fetchCurrentOdometer(data.find(v => v.is_primary) ?? data[0])
      }
    }
    setLoading(false)
  }, [user, fetchCurrentOdometer])

  const refreshOdometer = useCallback(async (vehicleId: string) => {
    const vehicle = vehicles.find(v => v.id === vehicleId)
    if (vehicle) await fetchCurrentOdometer(vehicle)
  }, [vehicles, fetchCurrentOdometer])

  const selectVehicle = useCallback((v: Vehicle) => {
    setSelectedVehicle(v)
    fetchCurrentOdometer(v)
  }, [fetchCurrentOdometer])

  useEffect(() => {
    if (user) refreshVehicles()
    else { 
      setVehicles([])
      setSelectedVehicle(null) 
      setCurrentOdometer(0)
      setEstimatedOdometer(0)
      setAverageKmPerDay(0)
    }
  }, [user, refreshVehicles])

  // Update currentOdometer when selectedVehicle changes
  useEffect(() => {
    if (selectedVehicle) fetchCurrentOdometer(selectedVehicle)
  }, [selectedVehicle?.id, fetchCurrentOdometer])

  return (
    <VehicleContext.Provider value={{
      vehicles, selectedVehicle, currentOdometer, estimatedOdometer, averageKmPerDay, loading,
      selectVehicle, refreshVehicles, refreshOdometer
    }}>
      {children}
    </VehicleContext.Provider>
  )
}

export function useVehicleContext() {
  const ctx = useContext(VehicleContext)
  if (!ctx) throw new Error('useVehicleContext must be used within VehicleProvider')
  return ctx
}
