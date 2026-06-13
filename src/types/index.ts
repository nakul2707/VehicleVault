// ============================================================
// Core Application Types
// ============================================================

export interface Profile {
  id: string
  name: string
  avatar_url: string | null
  phone: string | null
  created_at: string
  updated_at: string
}

export type FuelType = 'petrol' | 'diesel' | 'electric' | 'hybrid' | 'cng' | 'lpg'
export type TransmissionType = 'manual' | 'automatic' | 'cvt' | 'amt'
export type ServiceType = 'general' | 'oil_change' | 'tyre' | 'brake' | 'ac' | 'electrical' | 'body' | 'other'
export type ExpenseType = 'fuel' | 'service' | 'repair' | 'insurance' | 'tax' | 'parking' | 'toll' | 'accessories' | 'other'
export type ReminderType = 'service' | 'insurance' | 'puc' | 'tax' | 'custom'

export interface Vehicle {
  id: string
  user_id: string
  brand: string
  model: string
  year: number
  fuel_type: FuelType
  transmission: TransmissionType
  registration_number: string
  initial_odometer: number
  image_url: string | null
  color: string | null
  insurance_expiry: string | null
  puc_expiry: string | null
  next_service_date: string | null
  next_service_km: number | null
  is_primary: boolean
  created_at: string
  updated_at: string
}

export interface OdometerReading {
  id: string
  vehicle_id: string
  user_id: string
  reading: number
  note: string | null
  is_correction: boolean
  recorded_at: string
  created_at: string
}

export interface ServiceRecord {
  id: string
  vehicle_id: string
  user_id: string
  service_date: string
  odometer_at_service: number
  workshop_name: string
  service_type: ServiceType
  notes: string | null
  cost: number
  next_service_km: number | null
  next_service_date: string | null
  created_at: string
  updated_at: string
}

export interface Expense {
  id: string
  vehicle_id: string
  user_id: string
  expense_type: ExpenseType
  amount: number
  expense_date: string
  description: string | null
  odometer: number | null
  liters: number | null
  fuel_price_per_liter: number | null
  created_at: string
  updated_at: string
}

export interface Reminder {
  id: string
  vehicle_id: string
  user_id: string
  reminder_type: ReminderType
  title: string
  description: string | null
  due_date: string | null
  due_km: number | null
  is_dismissed: boolean
  is_recurring: boolean
  recurrence_months: number | null
  created_at: string
  updated_at: string
}

// ============================================================
// Form types
// ============================================================
export interface VehicleFormData {
  brand: string
  model: string
  year: number
  fuel_type: FuelType
  transmission: TransmissionType
  registration_number: string
  initial_odometer: number
  color: string
  insurance_expiry: string
  puc_expiry: string
  image?: File | null
}

export interface OdometerFormData {
  reading: number
  note: string
  is_correction: boolean
}

export interface ServiceFormData {
  service_date: string
  odometer_at_service: number
  workshop_name: string
  service_type: ServiceType
  notes: string
  cost: number
  next_service_km: number | null
  next_service_date: string
}

export interface ExpenseFormData {
  expense_type: ExpenseType
  amount: number
  expense_date: string
  description: string
  odometer: number | null
  liters: number | null
  fuel_price_per_liter: number | null
}

export interface ReminderFormData {
  reminder_type: ReminderType
  title: string
  description: string
  due_date: string
  due_km: number | null
  is_recurring: boolean
  recurrence_months: number | null
}

// ============================================================
// Utility types
// ============================================================
export interface MonthlySummary {
  month: string
  fuel: number
  service: number
  repair: number
  other: number
  total: number
}

export interface DashboardStats {
  currentOdometer: number
  lastServiceDate: string | null
  lastServiceKm: number | null
  totalExpensesThisMonth: number
  activeReminders: number
}

export interface TripRoutePoint {
  lat: number
  lng: number
  timestamp: string
}

export interface Trip {
  id: string
  user_id: string
  vehicle_id: string
  start_time: string
  end_time: string | null
  start_odometer: number
  end_odometer: number | null
  distance_km: number
  status: 'active' | 'completed'
  route: TripRoutePoint[]
  created_at: string
}

export interface ChatSession {
  id: string
  user_id: string
  vehicle_id: string
  title: string
  created_at: string
}

export interface ChatMessage {
  id: string
  session_id: string
  user_id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}
