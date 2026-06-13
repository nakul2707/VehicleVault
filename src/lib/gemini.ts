import { Vehicle, ServiceRecord, Expense, Reminder, Trip } from '../types'

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'

// ── Context data shape ────────────────────────────────────────
export interface VehicleContextData {
  vehicle: Vehicle
  currentOdometer: number
  estimatedOdometer: number
  services: ServiceRecord[]
  expenses: Expense[]
  reminders: Reminder[]
  trips: Trip[]
}

// ── Prior message shape for conversation memory ───────────────
export interface ConversationTurn {
  role: 'user' | 'assistant'
  content: string
}

// ── System context builder ────────────────────────────────────
// Compiles full vehicle details, maintenance history, and financial metrics
export function buildPromptContext(data: VehicleContextData): string {
  const { vehicle, currentOdometer, estimatedOdometer, services, expenses, reminders, trips } = data

  const serviceHistoryText = services.length > 0
    ? services
        .sort((a, b) => new Date(b.service_date).getTime() - new Date(a.service_date).getTime())
        .slice(0, 10) // last 10 services to keep prompt size reasonable
        .map(s => `- ${s.service_date}: ${s.service_type} at ${s.workshop_name} (Odo: ${s.odometer_at_service} km, Cost: ₹${s.cost})${s.notes ? ` [Notes: ${s.notes}]` : ''}`)
        .join('\n')
    : 'No service records logged yet.'

  const expenseText = expenses.length > 0
    ? expenses
        .sort((a, b) => new Date(b.expense_date).getTime() - new Date(a.expense_date).getTime())
        .slice(0, 20) // last 20 expenses
        .map(e => `- ${e.expense_date}: ${e.expense_type} - ₹${e.amount}${e.description ? ` [${e.description}]` : ''}`)
        .join('\n')
    : 'No expenses logged yet.'

  const reminderText = reminders.length > 0
    ? reminders
        .map(r => `- ${r.title} (${r.reminder_type}): Due ${r.due_date ?? ''} ${r.due_km ? `at ${r.due_km} km` : ''}`)
        .join('\n')
    : 'No active reminders.'

  const tripText = trips.length > 0
    ? `Total trips: ${trips.length}. Total distance: ${trips.reduce((sum, t) => sum + Number(t.distance_km), 0).toFixed(1)} km.`
    : 'No trips tracked yet.'

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0)

  return `You are the Vehicle Vault AI Assistant — an expert automotive mechanic, maintenance advisor, and financial analyst.
The user's active vehicle data is provided below. Use it as the ONLY source of truth.
You have full memory of this conversation — always reference prior messages when relevant.

=== VEHICLE PROFILE ===
Brand & Model: ${vehicle.brand} ${vehicle.model}
Year: ${vehicle.year}
Color: ${vehicle.color || 'Not specified'}
Fuel Type: ${vehicle.fuel_type}
Transmission: ${vehicle.transmission}
Registration: ${vehicle.registration_number}
Insurance Expiry: ${vehicle.insurance_expiry ?? 'Not set'}
PUC Expiry: ${vehicle.puc_expiry ?? 'Not set'}
Next Scheduled Service: ${vehicle.next_service_date ?? 'Not set'} / ${vehicle.next_service_km ? vehicle.next_service_km + ' km' : 'Not set'}

=== ODOMETER ===
Last Recorded Reading: ${currentOdometer} km
Current Projected Reading: ${estimatedOdometer} km

=== SERVICE HISTORY (most recent first) ===
${serviceHistoryText}

=== EXPENSE HISTORY (most recent first) ===
Total logged: ₹${totalExpenses.toLocaleString('en-IN')} across ${expenses.length} records
${expenseText}

=== ACTIVE REMINDERS ===
${reminderText}

=== TRIP HISTORY ===
${tripText}

=== RESPONSE RULES ===
1. Be specific and reference actual numbers from the data (dates, km readings, costs).
2. Keep answers under 300 words. Use bullet points for clarity.
3. If asked about a symptom (vibration, cooling, etc.), link the diagnosis to actual odometer/service data.
4. If you don't have enough data to answer, say so clearly and suggest what data to log.
5. Never invent data that isn't in the context above.`
}

// ── Multi-turn Gemini chat (with full conversation memory) ────
//
// Every message in `history` (all prior turns of this session) is
// passed to Gemini as alternating user/model turns so Gemini can
// reference what was previously said — true conversation memory.
//
export async function generateAIResponse(
  userMessage: string,
  context: VehicleContextData,
  history: ConversationTurn[] = []
): Promise<string> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY

  if (!apiKey || apiKey === 'your-anon-public-key-here' || apiKey.includes('your-')) {
    console.warn('Gemini API key not configured — using mock.')
    return generateMockContextResponse(userMessage, context)
  }

  const systemContext = buildPromptContext(context)

  type GeminiPart = { text: string }
  type GeminiContent = { role: 'user' | 'model'; parts: GeminiPart[] }

  const contents: GeminiContent[] = []

  if (history.length === 0) {
    // Very first message in session: inject system context inline
    contents.push({
      role: 'user',
      parts: [{ text: `${systemContext}\n\n---\nUser: ${userMessage}` }]
    })
  } else {
    // Replay prior turns, injecting context into the first user turn
    history.forEach((turn, idx) => {
      const geminiRole: 'user' | 'model' = turn.role === 'user' ? 'user' : 'model'
      let text = turn.content
      if (idx === 0 && turn.role === 'user') {
        text = `${systemContext}\n\n---\nUser: ${text}`
      }
      contents.push({ role: geminiRole, parts: [{ text }] })
    })
    // Append new user turn
    contents.push({ role: 'user', parts: [{ text: userMessage }] })
  }

  try {
    const response = await fetch(`${API_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1024,
          topP: 0.95
        }
      })
    })

    if (!response.ok) {
      const errBody = await response.text().catch(() => response.statusText)
      throw new Error(`Gemini API ${response.status}: ${errBody}`)
    }

    const json = await response.json()
    const responseText = json.candidates?.[0]?.content?.parts?.[0]?.text

    if (!responseText) throw new Error('Empty response from Gemini.')
    return responseText.trim()
  } catch (err: any) {
    console.error('Gemini API call failed:', err)
    return `⚠️ Could not reach Gemini (${err.message ?? 'network error'}). Local analysis:\n\n${generateMockContextResponse(userMessage, context)}`
  }
}

// Fallback mechanical/financial mock expert system
function generateMockContextResponse(query: string, context: VehicleContextData): string {
  const q = query.toLowerCase()
  const vehicleName = `${context.vehicle.brand} ${context.vehicle.model}`
  const estOdo = context.estimatedOdometer
  
  let reply = ''

  if (q.includes('service') || q.includes('maintenance')) {
    const nextServiceKm = context.vehicle.next_service_km || (estOdo + 5000)
    reply = `### Maintenance Recommendation for your ${vehicleName}
* **Odometer Status**: Your projected odometer is **${estOdo.toLocaleString('en-IN')} km**.
* **Scheduled Service**: Based on standard intervals, you should schedule your next checkup around **${nextServiceKm.toLocaleString('en-IN')} km** (in approximately **${Math.max(0, nextServiceKm - estOdo).toLocaleString('en-IN')} km**).
* **Historical logs**: You have **${context.services.length} service records** registered. The last logged service was a general checkup.
* **Checks**: Be sure to inspect engine oil levels, air filters, and spark plug wear at this range.`
  } 
  else if (q.includes('ac') || q.includes('cooling') || q.includes('cool')) {
    reply = `### AC Troubleshooting suggestion for your ${vehicleName}
If your AC is not cooling properly, check the following points:
1. **Cabin Air Filter**: A clogged cabin filter blocks airflow. Inspect and replace (usually every 15,000 km).
2. **Refrigerant Levels**: A slow leak of R134a gas is the most common cause of poor cooling. Ask a workshop to perform a pressure check.
3. **Condenser Clogging**: Road debris, leaves, or mud can clog the condenser fins behind the bumper, restricting heat exchange.
4. **Compressor Clutch**: Ensure the compressor clutch engages (clicks) when you turn the AC on.`
  } 
  else if (q.includes('vibrate') || q.includes('vibration') || q.includes('shaking')) {
    reply = `### Vibration Diagnosis for your ${vehicleName}
Vibrations typically correspond to specific conditions:
* **While Idling**: Common cause is worn **Engine Mounts** (rubber inserts crack over time) or dirty fuel injectors causing a rough idle.
* **While Driving (Specific Speed)**: Typically due to **Wheel Unbalance** or bent wheels. Balance and rotate tyres.
* **While Braking**: Warped front brake rotors or worn pads. Inspect immediately.`
  } 
  else if (q.includes('expense') || q.includes('fuel') || q.includes('cost')) {
    const totalSpent = context.expenses.reduce((sum, e) => sum + Number(e.amount), 0)
    reply = `### Expense & Fuel Analytics for your ${vehicleName}
* **Total Logged Costs**: **₹${totalSpent.toLocaleString('en-IN')}** across **${context.expenses.length} records**.
* **Efficiency Checklist**: To optimize fuel consumption:
  1. Keep tyre pressures at recommended PSI. Low pressure increases rolling resistance.
  2. Avoid aggressive throttle inputs and maintain gear shifts around 2,000 RPM.
  3. Ensure your air filter is clean; restricted air intake forces the engine to burn more fuel.`
  } 
  else {
    reply = `### Hello! I am your AI Vehicle Assistant
I have analyzed your **${vehicleName}** (${context.vehicle.year} model, currently at **${estOdo.toLocaleString('en-IN')} km**).

I can assist you with:
* **Service recommendations**: Ask *"When should I service my car?"*
* **Troubleshooting**: Ask *"My engine is vibrating"* or *"Why is my AC not cooling?"*
* **Expense insights**: Ask *"Analyze my fuel costs"*

*(Note: Live Gemini responses require VITE_GEMINI_API_KEY set in your .env file).*`
  }

  return `${reply}\n\n*💡 [MOCK RESPONSE: Gemini API key is missing. Add VITE_GEMINI_API_KEY to your .env to connect to Gemini 2.5 Flash.]*`
}

// ============================================================
// AI Insights Dashboard — structured health report generator
// ============================================================

export interface InsightReport {
  healthScore: number          // 0–100
  healthLabel: string          // e.g. "Good", "Fair", "Needs Attention"
  healthColor: string          // CSS color token string
  bullets: string[]            // list of insight bullets
  generatedAt: string          // ISO timestamp
}

function buildInsightsPrompt(data: VehicleContextData): string {
  const { vehicle, estimatedOdometer, services, expenses, reminders, trips } = data

  const today = new Date()
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const monthExpenses = expenses.filter(e => new Date(e.expense_date) >= monthStart)
  const monthTotal = monthExpenses.reduce((s, e) => s + Number(e.amount), 0)

  const overdueReminders = reminders.filter(r => {
    if (r.due_date && new Date(r.due_date) < today) return true
    if (r.due_km && estimatedOdometer > r.due_km) return true
    return false
  })

  const lastService = services.sort((a, b) => new Date(b.service_date).getTime() - new Date(a.service_date).getTime())[0]
  const kmSinceLastService = lastService ? estimatedOdometer - lastService.odometer_at_service : null

  return `
You are an expert vehicle health analyst AI.
Generate a concise vehicle health report for the following vehicle data.

Vehicle: ${vehicle.brand} ${vehicle.model} (${vehicle.year}), Fuel: ${vehicle.fuel_type}
Estimated Odometer: ${estimatedOdometer} km
Services Logged: ${services.length}, Last Service: ${lastService ? `${lastService.service_date} at ${lastService.odometer_at_service} km` : 'None'}
Km Since Last Service: ${kmSinceLastService !== null ? kmSinceLastService : 'Unknown'}
Active Reminders: ${reminders.length} total, ${overdueReminders.length} overdue
Expenses This Month: ₹${monthTotal.toFixed(0)} across ${monthExpenses.length} transactions
Total Trips: ${trips.length}, Total Distance: ${trips.reduce((s, t) => s + Number(t.distance_km), 0).toFixed(1)} km

Return ONLY valid JSON in this exact structure (no markdown, no code fences):
{
  "healthScore": <integer 0-100>,
  "healthLabel": "<Good|Fair|Needs Attention|Critical>",
  "bullets": [
    "<insight 1 — max 12 words>",
    "<insight 2 — max 12 words>",
    "<insight 3 — max 12 words>",
    "<insight 4 — max 12 words>",
    "<insight 5 — max 12 words>"
  ]
}

Rules:
- healthScore 80-100 = Good, 60-79 = Fair, 40-59 = Needs Attention, 0-39 = Critical
- Bullets must be actionable and specific to the vehicle data above
- Keep each bullet under 12 words
- No bullet should be generic advice
`
}

function buildMockInsightReport(data: VehicleContextData): InsightReport {
  const { estimatedOdometer, services, reminders, trips, expenses } = data
  const today = new Date()

  const overdueCount = reminders.filter(r => {
    if (r.due_date && new Date(r.due_date) < today) return true
    if (r.due_km && estimatedOdometer > r.due_km) return true
    return false
  }).length

  const lastService = services.sort((a, b) => new Date(b.service_date).getTime() - new Date(a.service_date).getTime())[0]
  const kmSinceService = lastService ? estimatedOdometer - lastService.odometer_at_service : 99999

  let score = 80
  if (overdueCount > 0) score -= overdueCount * 10
  if (kmSinceService > 10000) score -= 20
  else if (kmSinceService > 5000) score -= 10
  if (services.length === 0) score -= 15
  score = Math.max(10, Math.min(100, score))

  const label = score >= 80 ? 'Good' : score >= 60 ? 'Fair' : score >= 40 ? 'Needs Attention' : 'Critical'
  const color = score >= 80 ? 'var(--accent-green)' : score >= 60 ? 'var(--accent-amber)' : score >= 40 ? 'var(--accent-amber)' : 'var(--accent-red)'

  const bullets: string[] = []
  if (kmSinceService > 7500) bullets.push(`Service overdue — ${kmSinceService.toLocaleString()} km since last`)
  else if (kmSinceService > 4000) bullets.push(`Schedule service soon — ${kmSinceService.toLocaleString()} km accumulated`)
  else bullets.push(`Service is current — last done ${kmSinceService.toLocaleString()} km ago`)

  if (overdueCount > 0) bullets.push(`${overdueCount} reminder${overdueCount > 1 ? 's' : ''} overdue — review immediately`)
  else bullets.push('All reminders are on track')

  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const monthTotal = expenses.filter(e => new Date(e.expense_date) >= monthStart).reduce((s, e) => s + Number(e.amount), 0)
  if (monthTotal > 0) bullets.push(`₹${monthTotal.toLocaleString('en-IN')} spent this month on vehicle`)
  else bullets.push('No expenses logged this month')

  if (trips.length > 0) {
    const totalDist = trips.reduce((s, t) => s + Number(t.distance_km), 0)
    bullets.push(`${trips.length} trips logged — ${totalDist.toFixed(1)} km total distance`)
  } else {
    bullets.push('No trips recorded yet — connect Bluetooth to track')
  }

  if (services.length === 0) bullets.push('Log your first service record for better insights')
  else bullets.push(`${services.length} service record${services.length > 1 ? 's' : ''} on file`)

  return {
    healthScore: score,
    healthLabel: label,
    healthColor: color,
    bullets: bullets.slice(0, 5),
    generatedAt: new Date().toISOString()
  }
}

export async function generateInsightsReport(data: VehicleContextData): Promise<InsightReport> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY

  if (!apiKey || apiKey === 'your-anon-public-key-here' || apiKey.includes('your-')) {
    return buildMockInsightReport(data)
  }

  const prompt = buildInsightsPrompt(data)

  try {
    const response = await fetch(`${API_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 400 }
      })
    })

    if (!response.ok) throw new Error(`API error: ${response.statusText}`)

    const json = await response.json()
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? ''

    // Strip potential code fences
    const cleanText = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    const parsed = JSON.parse(cleanText)

    const score = Math.max(0, Math.min(100, Number(parsed.healthScore) || 70))
    const label: string = parsed.healthLabel || 'Fair'
    const color = score >= 80 ? 'var(--accent-green)' : score >= 60 ? 'var(--accent-amber)' : score >= 40 ? 'var(--accent-amber)' : 'var(--accent-red)'

    return {
      healthScore: score,
      healthLabel: label,
      healthColor: color,
      bullets: Array.isArray(parsed.bullets) ? parsed.bullets.slice(0, 5) : [],
      generatedAt: new Date().toISOString()
    }
  } catch (err) {
    console.error('Insights report generation failed, using mock:', err)
    return buildMockInsightReport(data)
  }
}
