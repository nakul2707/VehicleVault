import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { Trip, TripRoutePoint } from '../types'
import { useAuth } from './AuthContext'
import { useVehicleContext } from './VehicleContext'

interface TripContextType {
  isBluetoothConnected: boolean
  pairedDeviceName: string | null
  activeTrip: Trip | null
  tripDistance: number
  gpsRoute: TripRoutePoint[]
  isSimulatingLocation: boolean
  loading: boolean
  pairBluetoothDevice: (name: string | null) => void
  simulateBluetoothConnect: () => Promise<void>
  simulateBluetoothDisconnect: () => Promise<void>
  toggleLocationSimulation: () => void
  fetchTripsHistory: () => Promise<Trip[]>
}

const TripContext = createContext<TripContextType | undefined>(undefined)

// Haversine distance helper
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371 // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180)
  const dLon = (lon2 - lon1) * (Math.PI / 180)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

export function TripProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const { selectedVehicle, currentOdometer, refreshOdometer } = useVehicleContext()

  const [isBluetoothConnected, setIsBluetoothConnected] = useState(false)
  const [pairedDeviceName, setPairedDeviceName] = useState<string | null>(null)
  
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null)
  const [gpsRoute, setGpsRoute] = useState<TripRoutePoint[]>([])
  const [tripDistance, setTripDistance] = useState(0)
  
  const [isSimulatingLocation, setIsSimulatingLocation] = useState(false)
  const [loading, setLoading] = useState(false)

  const gpsWatchId = useRef<number | null>(null)
  const simulationInterval = useRef<number | null>(null)
  const routePointsRef = useRef<TripRoutePoint[]>([])
  const activeTripRef = useRef<Trip | null>(null)

  // Load paired Bluetooth device from localStorage on vehicle change
  useEffect(() => {
    if (selectedVehicle) {
      const stored = localStorage.getItem(`bt_paired_${selectedVehicle.id}`)
      setPairedDeviceName(stored)
    } else {
      setPairedDeviceName(null)
    }
    // Cleanup active trip simulation and watchers on vehicle change
    cleanupTracking()
  }, [selectedVehicle?.id])

  const pairBluetoothDevice = (name: string | null) => {
    if (!selectedVehicle) return
    if (name) {
      localStorage.setItem(`bt_paired_${selectedVehicle.id}`, name)
      setPairedDeviceName(name)
    } else {
      localStorage.removeItem(`bt_paired_${selectedVehicle.id}`)
      setPairedDeviceName(null)
      // Disconnect if paired device is removed
      if (isBluetoothConnected) {
        simulateBluetoothDisconnect()
      }
    }
  }

  const cleanupTracking = () => {
    if (gpsWatchId.current !== null) {
      navigator.geolocation.clearWatch(gpsWatchId.current)
      gpsWatchId.current = null
    }
    if (simulationInterval.current !== null) {
      window.clearInterval(simulationInterval.current)
      simulationInterval.current = null
    }
    setIsSimulatingLocation(false)
    setActiveTrip(null)
    setGpsRoute([])
    setTripDistance(0)
    setIsBluetoothConnected(false)
    routePointsRef.current = []
    activeTripRef.current = null
  }

  // Fetch past trips for selected vehicle
  const fetchTripsHistory = useCallback(async (): Promise<Trip[]> => {
    if (!selectedVehicle) return []
    const { data, error } = await supabase
      .from('trips')
      .select('*')
      .eq('vehicle_id', selectedVehicle.id)
      .eq('status', 'completed')
      .order('start_time', { ascending: false })

    if (error) {
      console.error('Failed to fetch trips:', error)
      return []
    }
    return data ?? []
  }, [selectedVehicle?.id])

  // Start GPS geolocation tracking
  const startGpsTracking = useCallback(() => {
    if (!navigator.geolocation) {
      console.warn('Geolocation not supported in this browser.')
      return
    }

    gpsWatchId.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        const newPoint: TripRoutePoint = {
          lat: latitude,
          lng: longitude,
          timestamp: new Date().toISOString()
        }

        handleNewLocationPoint(newPoint)
      },
      (error) => {
        console.error('GPS error:', error)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }, [])

  // Location point handler (real and simulated)
  const handleNewLocationPoint = (newPoint: TripRoutePoint) => {
    const route = routePointsRef.current
    let addedDistance = 0

    if (route.length > 0) {
      const prev = route[route.length - 1]
      addedDistance = calculateDistance(prev.lat, prev.lng, newPoint.lat, newPoint.lng)
    }

    const updatedRoute = [...route, newPoint]
    routePointsRef.current = updatedRoute
    setGpsRoute(updatedRoute)

    setTripDistance((prevDist) => {
      const newDist = prevDist + addedDistance
      
      // Update Supabase periodically or on the active trip object
      if (activeTripRef.current) {
        supabase
          .from('trips')
          .update({
            distance_km: parseFloat(newDist.toFixed(2)),
            route: updatedRoute
          })
          .eq('id', activeTripRef.current.id)
          .then()
      }

      return newDist
    })
  }

  // Location simulator
  const startLocationSimulation = () => {
    if (simulationInterval.current !== null) return
    setIsSimulatingLocation(true)

    // Base mock coordinate (starts near Mumbai)
    let mockLat = 19.0760
    let mockLng = 72.8777

    // If browser returns current position, start simulated route from there
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        mockLat = pos.coords.latitude
        mockLng = pos.coords.longitude
      })
    }

    simulationInterval.current = window.setInterval(() => {
      // Move randomly but progressively (approx 50-200 meters per step)
      const latOffset = (Math.random() * 0.0015) - 0.0002
      const lngOffset = (Math.random() * 0.0015) - 0.0002
      mockLat += latOffset
      mockLng += lngOffset

      const newPoint: TripRoutePoint = {
        lat: mockLat,
        lng: mockLng,
        timestamp: new Date().toISOString()
      }

      handleNewLocationPoint(newPoint)
    }, 3000) // update every 3 seconds
  }

  const stopLocationSimulation = () => {
    if (simulationInterval.current !== null) {
      window.clearInterval(simulationInterval.current)
      simulationInterval.current = null
    }
    setIsSimulatingLocation(false)
  }

  const toggleLocationSimulation = () => {
    if (isSimulatingLocation) {
      stopLocationSimulation()
    } else {
      startLocationSimulation()
    }
  }

  // Simulated Bluetooth Connect: Automatically triggers trip start
  const simulateBluetoothConnect = async () => {
    if (!user || !selectedVehicle) return
    if (activeTrip) return // Trip already active

    setIsBluetoothConnected(true)
    setTripDistance(0)
    setGpsRoute([])
    routePointsRef.current = []

    const startOdo = currentOdometer

    // Insert active trip to database
    const { data, error } = await supabase
      .from('trips')
      .insert({
        user_id: user.id,
        vehicle_id: selectedVehicle.id,
        start_time: new Date().toISOString(),
        start_odometer: startOdo,
        status: 'active',
        distance_km: 0.00,
        route: []
      })
      .select()
      .single()

    if (error) {
      console.error('Failed to create active trip:', error)
      return
    }

    if (data) {
      const trip: Trip = data as Trip
      setActiveTrip(trip)
      activeTripRef.current = trip

      // Start GPS Tracking
      startGpsTracking()
      // Start simulated GPS movement by default so user sees mock action
      startLocationSimulation()
    }
  }

  // Simulated Bluetooth Disconnect: Automatically ends current trip and updates vehicle odometer
  const simulateBluetoothDisconnect = async () => {
    const trip = activeTripRef.current
    if (!trip || !selectedVehicle || !user) return

    // Stop watchers
    cleanupTrackingWatchersOnly()

    const finalDistance = routePointsRef.current.length > 0 ? parseFloat(tripDistance.toFixed(2)) : 0.00
    const finalEndOdometer = Math.round(trip.start_odometer + finalDistance)
    const endTime = new Date().toISOString()

    // 1. Update Trip Record in Database
    const { error: tripError } = await supabase
      .from('trips')
      .update({
        end_time: endTime,
        end_odometer: finalEndOdometer,
        distance_km: finalDistance,
        status: 'completed',
        route: routePointsRef.current
      })
      .eq('id', trip.id)

    if (tripError) {
      console.error('Failed to update completed trip:', tripError)
    }

    // 2. Add Odometer Reading Entry to database
    const { error: odoError } = await supabase
      .from('odometer_readings')
      .insert({
        vehicle_id: selectedVehicle.id,
        user_id: user.id,
        reading: finalEndOdometer,
        note: `Auto-recorded trip: ${finalDistance} km`,
        is_correction: false,
        recorded_at: endTime
      })

    if (odoError) {
      console.error('Failed to insert automatic odometer reading:', odoError)
    }

    // 3. Update Vehicle Context odometer values
    await refreshOdometer(selectedVehicle.id)

    // Reset tracking states
    setIsBluetoothConnected(false)
    setActiveTrip(null)
    activeTripRef.current = null
    setGpsRoute([])
    setTripDistance(0)
    routePointsRef.current = []
  }

  const cleanupTrackingWatchersOnly = () => {
    if (gpsWatchId.current !== null) {
      navigator.geolocation.clearWatch(gpsWatchId.current)
      gpsWatchId.current = null
    }
    if (simulationInterval.current !== null) {
      window.clearInterval(simulationInterval.current)
      simulationInterval.current = null
    }
    setIsSimulatingLocation(false)
  }

  // Cleanup watchers on unmount
  useEffect(() => {
    return () => {
      cleanupTrackingWatchersOnly()
    }
  }, [])

  return (
    <TripContext.Provider
      value={{
        isBluetoothConnected,
        pairedDeviceName,
        activeTrip,
        tripDistance,
        gpsRoute,
        isSimulatingLocation,
        loading,
        pairBluetoothDevice,
        simulateBluetoothConnect,
        simulateBluetoothDisconnect,
        toggleLocationSimulation,
        fetchTripsHistory
      }}
    >
      {children}
    </TripContext.Provider>
  )
}

export function useTripContext() {
  const context = useContext(TripContext)
  if (!context) throw new Error('useTripContext must be used within TripProvider')
  return context
}
