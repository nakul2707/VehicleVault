// Formatting utilities for Vehicle Vault

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateInput(dateStr: string | null | undefined): string {
  if (!dateStr) return ''
  return dateStr.slice(0, 10)
}

export function formatCurrency(amount: number): string {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

export function formatCurrencyFull(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function getDaysUntil(dateStr: string): number {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const target = new Date(dateStr)
  target.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

export function getUrgencyColor(days: number): string {
  if (days < 0) return 'var(--accent-red)'
  if (days <= 30) return 'var(--accent-amber)'
  return 'var(--accent-green)'
}

export function getUrgencyClass(days: number): string {
  if (days < 0) return 'red'
  if (days <= 30) return 'amber'
  return 'green'
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function monthLabel(dateStr: string): string {
  const d = new Date(dateStr + '-01')
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
}

export const FUEL_LABELS: Record<string, string> = {
  petrol: 'Petrol', diesel: 'Diesel', electric: 'Electric',
  hybrid: 'Hybrid', cng: 'CNG', lpg: 'LPG'
}

export const TRANSMISSION_LABELS: Record<string, string> = {
  manual: 'Manual', automatic: 'Automatic', cvt: 'CVT', amt: 'AMT'
}

export const SERVICE_TYPE_LABELS: Record<string, string> = {
  general: 'General Service', oil_change: 'Oil Change', tyre: 'Tyre Service',
  brake: 'Brake Service', ac: 'AC Service', electrical: 'Electrical',
  body: 'Body Work', other: 'Other'
}

export const EXPENSE_TYPE_LABELS: Record<string, string> = {
  fuel: 'Fuel', service: 'Service', repair: 'Repair',
  insurance: 'Insurance', tax: 'Tax/RTO', parking: 'Parking',
  toll: 'Toll', accessories: 'Accessories', other: 'Other'
}

export const EXPENSE_TYPE_COLORS: Record<string, string> = {
  fuel: '#3D7BF5', service: '#10B981', repair: '#F59E0B',
  insurance: '#8B5CF6', tax: '#EF4444', parking: '#06B6D4',
  toll: '#EC4899', accessories: '#84CC16', other: '#6B7280'
}

export const REMINDER_TYPE_LABELS: Record<string, string> = {
  service: 'Service', insurance: 'Insurance', puc: 'PUC',
  tax: 'Road Tax', custom: 'Custom'
}

export const CAR_BRANDS = [
  'Maruti Suzuki', 'Hyundai', 'Tata', 'Mahindra', 'Honda',
  'Toyota', 'Kia', 'Ford', 'Volkswagen', 'Skoda', 'Renault',
  'Nissan', 'MG', 'Jeep', 'Audi', 'BMW', 'Mercedes-Benz',
  'Volvo', 'Lexus', 'Jaguar', 'Land Rover', 'Other'
]
