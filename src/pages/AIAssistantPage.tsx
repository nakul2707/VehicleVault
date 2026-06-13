import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Sparkles, Send, Plus, Trash2, MessageSquare, ChevronDown,
  User, Bot, LayoutDashboard, RefreshCw, AlertTriangle,
  CheckCircle2, Clock, TrendingUp, Route, Wrench
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useVehicleContext } from '../context/VehicleContext'
import { TopBar } from '../components/ui/TopBar'
import { BottomNav } from '../components/ui/BottomNav'
import { ChatSession, ChatMessage, ServiceRecord, Expense, Reminder, Trip } from '../types'
import { generateAIResponse, generateInsightsReport, InsightReport, ConversationTurn } from '../lib/gemini'

const SUGGESTED_PROMPTS = [
  "When should I service my vehicle?",
  "My AC is not cooling properly.",
  "My engine is vibrating.",
  "Analyze my fuel expense."
]

// ── Expense category colours ──────────────────────────────────
const EXPENSE_COLORS: Record<string, string> = {
  fuel:        'var(--accent-blue)',
  service:     'var(--accent-green)',
  repair:      'var(--accent-amber)',
  insurance:   'var(--accent-purple)',
  tax:         'var(--accent-red)',
  parking:     '#64748b',
  toll:        '#0ea5e9',
  accessories: '#f472b6',
  other:       'var(--text-tertiary)',
}

type ActiveTab = 'chat' | 'insights'

// ─────────────────────────────────────────────────────────────
export default function AIAssistantPage() {
  const { user } = useAuth()
  const { selectedVehicle, currentOdometer, estimatedOdometer } = useVehicleContext()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState<ActiveTab>('chat')

  // ── Chat state ────────────────────────────────────────────
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputText, setInputText] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionLoading, setSessionLoading] = useState(true)
  const [showSessionDropdown, setShowSessionDropdown] = useState(false)

  // ── Vehicle data ─────────────────────────────────────────
  const [services, setServices] = useState<ServiceRecord[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [trips, setTrips] = useState<Trip[]>([])

  // ── Insights state ────────────────────────────────────────
  const [insightReport, setInsightReport] = useState<InsightReport | null>(null)
  const [insightLoading, setInsightLoading] = useState(false)

  const chatEndRef = useRef<HTMLDivElement>(null)

  // ── Redirect if no vehicle ────────────────────────────────
  useEffect(() => {
    if (!selectedVehicle) navigate('/dashboard')
  }, [selectedVehicle?.id, navigate])

  // ── Fetch all vehicle data ────────────────────────────────
  useEffect(() => {
    if (!selectedVehicle) return
    const vid = selectedVehicle.id

    supabase.from('service_records').select('*').eq('vehicle_id', vid)
      .then(({ data }) => setServices(data ?? []))
    supabase.from('expenses').select('*').eq('vehicle_id', vid)
      .then(({ data }) => setExpenses(data ?? []))
    supabase.from('reminders').select('*').eq('vehicle_id', vid).eq('is_dismissed', false)
      .then(({ data }) => setReminders(data ?? []))
    supabase.from('trips').select('*').eq('vehicle_id', vid)
      .then(({ data }) => setTrips(data ?? []))

    fetchSessions()
  }, [selectedVehicle?.id])

  // ── Auto-generate insights when tab switches ──────────────
  useEffect(() => {
    if (activeTab === 'insights' && !insightReport && selectedVehicle) {
      handleGenerateInsights()
    }
  }, [activeTab])

  // ── Scroll to bottom on new message ──────────────────────
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  // ─── Session helpers ──────────────────────────────────────
  const fetchSessions = async () => {
    if (!selectedVehicle || !user) return
    setSessionLoading(true)
    const { data, error } = await supabase
      .from('chat_sessions')
      .select('*')
      .eq('vehicle_id', selectedVehicle.id)
      .order('created_at', { ascending: false })

    if (!error && data) {
      setSessions(data)
      if (data.length > 0) {
        setActiveSession(data[0])
        fetchMessages(data[0].id)
      } else {
        setActiveSession(null)
        setMessages([])
      }
    }
    setSessionLoading(false)
  }

  const fetchMessages = async (sessionId: string) => {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })
    if (!error && data) setMessages(data)
  }

  const handleStartNewSession = async (initialPrompt?: string) => {
    if (!selectedVehicle || !user) return
    setLoading(true)
    const title = initialPrompt
      ? (initialPrompt.length > 25 ? initialPrompt.slice(0, 25) + '…' : initialPrompt)
      : `Chat: ${selectedVehicle.brand} ${selectedVehicle.model}`

    const { data, error } = await supabase
      .from('chat_sessions')
      .insert({ user_id: user.id, vehicle_id: selectedVehicle.id, title })
      .select()
      .single()

    if (!error && data) {
      const newSession = data as ChatSession
      setSessions(prev => [newSession, ...prev])
      setActiveSession(newSession)
      setMessages([])
      setShowSessionDropdown(false)
      if (initialPrompt) await sendMessage(initialPrompt, newSession)
    }
    setLoading(false)
  }

  const handleDeleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const { error } = await supabase.from('chat_sessions').delete().eq('id', sessionId)
    if (!error) {
      setSessions(prev => prev.filter(s => s.id !== sessionId))
      if (activeSession?.id === sessionId) {
        const remaining = sessions.filter(s => s.id !== sessionId)
        if (remaining.length > 0) {
          setActiveSession(remaining[0])
          fetchMessages(remaining[0].id)
        } else {
          setActiveSession(null)
          setMessages([])
        }
      }
    }
  }

  const handleSelectSession = (session: ChatSession) => {
    setActiveSession(session)
    fetchMessages(session.id)
    setShowSessionDropdown(false)
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim()) return
    const text = inputText.trim()
    setInputText('')
    if (!activeSession) {
      await handleStartNewSession(text)
    } else {
      await sendMessage(text, activeSession)
    }
  }

  const sendMessage = async (text: string, session: ChatSession) => {
    if (!user || !selectedVehicle) return
    setLoading(true)

    const userMsgTemp: ChatMessage = {
      id: Math.random().toString(),
      session_id: session.id,
      user_id: user.id,
      role: 'user',
      content: text,
      created_at: new Date().toISOString()
    }

    // Snapshot conversation history BEFORE adding the new temp message.
    // This is what we'll pass to Gemini so it can reference prior turns.
    const conversationHistory: ConversationTurn[] = messages
      .filter(m => m.id !== userMsgTemp.id) // exclude any pre-existing temp
      .map(m => ({ role: m.role, content: m.content }))

    setMessages(prev => [...prev, userMsgTemp])

    // 1. Save user message to Supabase
    const { data: userMsgSaved } = await supabase
      .from('chat_messages')
      .insert({ session_id: session.id, user_id: user.id, role: 'user', content: text })
      .select()
      .single()

    // 2. Call Gemini with full conversation history for true memory
    const contextData = { vehicle: selectedVehicle, currentOdometer, estimatedOdometer, services, expenses, reminders, trips }
    const aiResponseText = await generateAIResponse(text, contextData, conversationHistory)

    // 3. Save assistant response to Supabase
    const { data: assistantMsgSaved } = await supabase
      .from('chat_messages')
      .insert({ session_id: session.id, user_id: user.id, role: 'assistant', content: aiResponseText })
      .select()
      .single()

    if (assistantMsgSaved) {
      setMessages(prev => {
        const filtered = prev.filter(m => m.id !== userMsgTemp.id)
        return [...filtered, userMsgSaved as ChatMessage, assistantMsgSaved as ChatMessage]
      })
    } else {
      setMessages(prev => [
        ...prev,
        { id: Math.random().toString(), session_id: session.id, user_id: user.id, role: 'assistant', content: aiResponseText, created_at: new Date().toISOString() }
      ])
    }
    setLoading(false)
  }

  // ─── Insights helpers ─────────────────────────────────────
  const handleGenerateInsights = async () => {
    if (!selectedVehicle) return
    setInsightLoading(true)
    const contextData = { vehicle: selectedVehicle, currentOdometer, estimatedOdometer, services, expenses, reminders, trips }
    const report = await generateInsightsReport(contextData)
    setInsightReport(report)
    setInsightLoading(false)
  }

  // ─── Computed insight stats ──────────────────────────────
  const today = new Date()
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const thisMonthExpenses = expenses.filter(e => new Date(e.expense_date) >= monthStart)
  const monthTotal = thisMonthExpenses.reduce((s, e) => s + Number(e.amount), 0)

  const expenseByCategory = thisMonthExpenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.expense_type] = (acc[e.expense_type] || 0) + Number(e.amount)
    return acc
  }, {})

  const overdueReminders = reminders.filter(r => {
    if (r.due_date && new Date(r.due_date) < today) return true
    if (r.due_km && estimatedOdometer > r.due_km) return true
    return false
  })

  const upcomingReminders = reminders.filter(r => {
    if (r.due_date) {
      const d = new Date(r.due_date)
      const diffDays = (d.getTime() - today.getTime()) / 86400000
      return diffDays >= 0 && diffDays <= 30
    }
    if (r.due_km) {
      const diff = r.due_km - estimatedOdometer
      return diff >= 0 && diff <= 1000
    }
    return false
  })

  const totalTripsDistance = trips.reduce((s, t) => s + Number(t.distance_km), 0)
  const completedTrips = trips.filter(t => t.status === 'completed')

  // ─── Markdown-like message renderer ──────────────────────
  const renderMessageContent = (content: string) => {
    const lines = content.split('\n')
    return lines.map((line, index) => {
      if (line.startsWith('### '))
        return <h4 key={index} style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-sm)', fontWeight: 700, margin: '8px 0 4px', color: 'var(--accent-blue)' }}>{line.slice(4)}</h4>
      if (line.startsWith('**') && line.endsWith('**'))
        return <p key={index} style={{ fontSize: 'var(--text-xs)', fontWeight: 700, margin: '4px 0' }}>{line.slice(2, -2)}</p>
      if (line.startsWith('* ') || line.startsWith('- '))
        return <li key={index} style={{ marginLeft: 12, fontSize: 'var(--text-xs)', listStyleType: 'disc', margin: '3px 0 3px 12px' }}>{line.slice(2)}</li>
      if (/^\d+\. /.test(line))
        return <li key={index} style={{ marginLeft: 12, fontSize: 'var(--text-xs)', listStyleType: 'decimal', margin: '3px 0 3px 12px' }}>{line.slice(line.indexOf('. ') + 2)}</li>
      return <p key={index} style={{ fontSize: 'var(--text-xs)', margin: '4px 0', lineHeight: 1.5 }}>{line}</p>
    })
  }

  if (!selectedVehicle) return null

  // ─────────────────────────────────────────────────────────
  //  RENDER
  // ─────────────────────────────────────────────────────────
  return (
    <div className="app-shell" style={{ height: '100dvh' }}>
      <TopBar
        title="AI Assistant"
        rightAction={
          activeTab === 'chat' ? (
            <button className="btn btn--ghost btn--icon" onClick={() => handleStartNewSession()} title="New Conversation">
              <Plus size={18} />
            </button>
          ) : (
            <button className="btn btn--ghost btn--icon" onClick={handleGenerateInsights} title="Refresh Insights" disabled={insightLoading}>
              <RefreshCw size={18} style={{ animation: insightLoading ? 'spin 1s linear infinite' : 'none' }} />
            </button>
          )
        }
      />

      {/* ── Tab Switcher ─────────────────────────────────── */}
      <div style={{
        position: 'fixed', top: 'var(--top-bar-height)', left: '50%', transform: 'translateX(-50%)',
        width: '100%', maxWidth: 'var(--max-width)', height: 48,
        background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center', padding: '6px var(--space-4)',
        gap: 'var(--space-2)', zIndex: 50
      }}>
        {(['chat', 'insights'] as ActiveTab[]).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              flex: 1, height: 36, borderRadius: 'var(--radius-md)',
              background: activeTab === tab ? 'var(--accent-blue-dim)' : 'transparent',
              border: activeTab === tab ? '1px solid var(--accent-blue-glow)' : '1px solid transparent',
              color: activeTab === tab ? 'var(--accent-blue)' : 'var(--text-tertiary)',
              fontWeight: 600, fontSize: 'var(--text-xs)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              transition: 'all 200ms var(--ease-out)', cursor: 'pointer'
            }}
          >
            {tab === 'chat' ? <><MessageSquare size={13} />Chat</> : <><LayoutDashboard size={13} />AI Insights</>}
          </button>
        ))}
      </div>

      {/* ── CHAT VIEW ─────────────────────────────────────── */}
      {activeTab === 'chat' && (
        <>
          {/* Session picker sub-bar */}
          <div style={{
            position: 'fixed', top: 'calc(var(--top-bar-height) + 48px)', left: '50%', transform: 'translateX(-50%)',
            width: '100%', maxWidth: 'var(--max-width)', height: 40,
            background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 var(--space-4)',
            zIndex: 49
          }}>
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setShowSessionDropdown(!showSessionDropdown)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontWeight: 600 }}
              >
                <MessageSquare size={12} color="var(--accent-blue)" />
                <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeSession ? activeSession.title : 'No active chats'}
                </span>
                <ChevronDown size={13} />
              </button>

              {showSessionDropdown && (
                <div style={{
                  position: 'absolute', top: 34, left: 0, width: 230,
                  background: 'var(--bg-overlay)', border: '1px solid var(--border-default)',
                  borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)', zIndex: 100, overflow: 'hidden'
                }}>
                  <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                    {sessions.length === 0 ? (
                      <div style={{ padding: 'var(--space-3)', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', textAlign: 'center' }}>
                        No past sessions
                      </div>
                    ) : (
                      sessions.map(s => (
                        <div
                          key={s.id}
                          onClick={() => handleSelectSession(s)}
                          style={{
                            padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            fontSize: 'var(--text-xs)', cursor: 'pointer', borderBottom: '1px solid var(--border-subtle)',
                            color: activeSession?.id === s.id ? 'var(--accent-blue)' : 'var(--text-secondary)',
                            background: activeSession?.id === s.id ? 'var(--bg-elevated)' : 'transparent'
                          }}
                        >
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 158 }}>{s.title}</span>
                          <button onClick={(e) => handleDeleteSession(s.id, e)} style={{ color: 'var(--accent-red)', opacity: 0.7, flexShrink: 0 }}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <button
                    onClick={() => handleStartNewSession()}
                    style={{
                      width: '100%', padding: '10px', background: 'var(--accent-blue-dim)', color: 'var(--accent-blue)',
                      fontWeight: 600, fontSize: 'var(--text-xs)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4
                    }}
                  >
                    <Plus size={12} /> New Conversation
                  </button>
                </div>
              )}
            </div>

            <div style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 600 }}>
              {selectedVehicle.brand} {selectedVehicle.model}
            </div>
          </div>

          {/* Messages area */}
          <main className="page-content" style={{
            paddingTop: 'calc(var(--top-bar-height) + 96px)',
            paddingBottom: 'calc(var(--bottom-nav-height) + 68px)',
            display: 'flex', flexDirection: 'column'
          }}>
            <div style={{ flex: 1, padding: '0 var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {sessionLoading ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                  <div className="spinner" />
                </div>
              ) : messages.length === 0 ? (
                /* Empty state */
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', textAlign: 'center', padding: 'var(--space-8) 0' }}>
                  <div style={{
                    width: 60, height: 60, borderRadius: 'var(--radius-xl)',
                    background: 'var(--accent-blue-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--accent-blue)', marginBottom: 'var(--space-4)', boxShadow: 'var(--shadow-glow)'
                  }}>
                    <Sparkles size={28} />
                  </div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', fontWeight: 700 }}>AI Vehicle Assistant</h3>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', maxWidth: 280, margin: '8px auto var(--space-6)', lineHeight: 1.5 }}>
                    I know your vehicle specs, service history, odometer data, expenses, and trips.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', width: '100%', maxWidth: 320 }}>
                    <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 700, textTransform: 'uppercase', alignSelf: 'flex-start', marginLeft: 4 }}>Suggested Queries:</span>
                    {SUGGESTED_PROMPTS.map(p => (
                      <button
                        key={p}
                        onClick={() => activeSession ? sendMessage(p, activeSession) : handleStartNewSession(p)}
                        className="card--interactive"
                        style={{
                          background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-lg)', padding: '10px 14px', fontSize: 'var(--text-xs)',
                          color: 'var(--text-secondary)', textAlign: 'left', cursor: 'pointer', transition: 'all 150ms'
                        }}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map(m => {
                  const isUser = m.role === 'user'
                  return (
                    <div key={m.id} style={{ display: 'flex', justifyContent: isUser ? 'flex-end' : 'flex-start', gap: 'var(--space-2)', alignItems: 'flex-start' }}>
                      {!isUser && (
                        <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--accent-blue-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-blue)', flexShrink: 0, marginTop: 4 }}>
                          <Bot size={14} />
                        </div>
                      )}
                      <div style={{
                        background: isUser ? 'var(--accent-blue)' : 'var(--bg-surface)',
                        color: isUser ? '#fff' : 'var(--text-primary)',
                        border: isUser ? 'none' : '1px solid var(--border-subtle)',
                        borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                        padding: '10px 14px', maxWidth: '82%',
                        boxShadow: isUser ? '0 2px 8px rgba(61,123,245,0.2)' : 'none'
                      }}>
                        {isUser
                          ? <p style={{ fontSize: 'var(--text-xs)', margin: 0, lineHeight: 1.5 }}>{m.content}</p>
                          : renderMessageContent(m.content)
                        }
                      </div>
                      {isUser && (
                        <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--bg-overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', flexShrink: 0, marginTop: 4 }}>
                          <User size={14} />
                        </div>
                      )}
                    </div>
                  )
                })
              )}

              {/* Typing indicator */}
              {loading && (
                <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-start' }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--accent-blue-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-blue)', flexShrink: 0, marginTop: 4 }}>
                    <Bot size={14} />
                  </div>
                  <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: '16px 16px 16px 4px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span className="dot-blink" style={{ width: 6, height: 6, background: 'var(--text-tertiary)', borderRadius: '50%' }} />
                    <span className="dot-blink" style={{ width: 6, height: 6, background: 'var(--text-tertiary)', borderRadius: '50%', animationDelay: '0.2s' }} />
                    <span className="dot-blink" style={{ width: 6, height: 6, background: 'var(--text-tertiary)', borderRadius: '50%', animationDelay: '0.4s' }} />
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>
          </main>

          {/* Input tray */}
          <div style={{
            position: 'fixed', bottom: 'var(--bottom-nav-height)', left: '50%', transform: 'translateX(-50%)',
            width: '100%', maxWidth: 'var(--max-width)', background: 'rgba(8,8,15,0.92)',
            backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
            borderTop: '1px solid var(--border-subtle)', padding: 'var(--space-3) var(--space-4)', zIndex: 50
          }}>
            <form onSubmit={handleSend} style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <input
                className="form-input"
                type="text"
                placeholder={activeSession ? "Ask anything about your vehicle…" : "Type to start a new conversation…"}
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                disabled={loading}
                style={{ borderRadius: 'var(--radius-full)', paddingLeft: 'var(--space-4)' }}
              />
              <button
                type="submit"
                className="btn btn--primary btn--icon"
                disabled={!inputText.trim() || loading}
                style={{ borderRadius: '50%', width: 42, height: 42, flexShrink: 0 }}
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        </>
      )}

      {/* ── INSIGHTS VIEW ─────────────────────────────────── */}
      {activeTab === 'insights' && (
        <main className="page-content" style={{ paddingTop: 'calc(var(--top-bar-height) + 56px)', paddingBottom: 'calc(var(--bottom-nav-height) + 16px)' }}>
          <div style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>

            {/* ── Vehicle Health Score Card ──────────────── */}
            <div style={{
              background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-xl)', padding: 'var(--space-5)', position: 'relative', overflow: 'hidden'
            }}>
              {/* Background glow accent */}
              <div style={{
                position: 'absolute', top: -40, right: -40, width: 140, height: 140,
                borderRadius: '50%', background: insightReport ? `${insightReport.healthColor}22` : 'var(--accent-blue-dim)',
                filter: 'blur(30px)', pointerEvents: 'none'
              }} />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)' }}>
                <div>
                  <p style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>AI Vehicle Health</p>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 800, marginTop: 2 }}>
                    {insightReport ? insightReport.healthLabel : '—'}
                  </h2>
                </div>
                {insightLoading ? (
                  <div className="spinner" />
                ) : (
                  <div style={{
                    width: 72, height: 72, borderRadius: '50%',
                    background: `conic-gradient(${insightReport?.healthColor ?? 'var(--accent-blue)'} ${(insightReport?.healthScore ?? 0) * 3.6}deg, var(--bg-overlay) 0deg)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: `0 0 20px ${insightReport?.healthColor ?? 'var(--accent-blue)'}44`
                  }}>
                    <div style={{
                      width: 56, height: 56, borderRadius: '50%', background: 'var(--bg-surface)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column'
                    }}>
                      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-lg)', color: insightReport?.healthColor ?? 'var(--text-primary)', lineHeight: 1 }}>
                        {insightReport?.healthScore ?? '—'}
                      </span>
                      <span style={{ fontSize: 8, color: 'var(--text-tertiary)', fontWeight: 600 }}>/100</span>
                    </div>
                  </div>
                )}
              </div>

              {/* AI Bullets */}
              {insightLoading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[1, 2, 3, 4, 5].map(i => (
                    <div key={i} style={{ height: 14, borderRadius: 8, background: 'var(--bg-overlay)', width: `${60 + i * 7}%`, animation: 'pulse 1.5s ease-in-out infinite' }} />
                  ))}
                </div>
              ) : insightReport ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {insightReport.bullets.map((b, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                      <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--bg-overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                        <span style={{ fontSize: 9, color: insightReport.healthColor, fontWeight: 700 }}>{i + 1}</span>
                      </div>
                      <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>{b}</p>
                    </div>
                  ))}
                  <p style={{ fontSize: 9, color: 'var(--text-tertiary)', marginTop: 4, textAlign: 'right' }}>
                    Generated {new Date(insightReport.generatedAt).toLocaleTimeString()}
                  </p>
                </div>
              ) : (
                <button
                  onClick={handleGenerateInsights}
                  className="btn btn--primary"
                  style={{ width: '100%', marginTop: 8 }}
                >
                  <Sparkles size={14} /> Generate Health Report
                </button>
              )}
            </div>

            {/* ── Quick Stats Row ────────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
              {/* Monthly Spend */}
              <div style={{
                background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
                display: 'flex', flexDirection: 'column', gap: 6
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <TrendingUp size={14} color="var(--accent-amber)" />
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 700, textTransform: 'uppercase' }}>This Month</span>
                </div>
                <p style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-xl)', color: 'var(--accent-amber)' }}>
                  ₹{monthTotal.toLocaleString('en-IN')}
                </p>
                <p style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{thisMonthExpenses.length} transactions</p>
              </div>

              {/* Trips */}
              <div style={{
                background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
                display: 'flex', flexDirection: 'column', gap: 6
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Route size={14} color="var(--accent-blue)" />
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 700, textTransform: 'uppercase' }}>Total Trips</span>
                </div>
                <p style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-xl)', color: 'var(--accent-blue)' }}>
                  {completedTrips.length}
                </p>
                <p style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{totalTripsDistance.toFixed(1)} km tracked</p>
              </div>

              {/* Services */}
              <div style={{
                background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
                display: 'flex', flexDirection: 'column', gap: 6
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Wrench size={14} color="var(--accent-green)" />
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 700, textTransform: 'uppercase' }}>Services</span>
                </div>
                <p style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-xl)', color: 'var(--accent-green)' }}>
                  {services.length}
                </p>
                <p style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>records logged</p>
              </div>

              {/* Reminders */}
              <div style={{
                background: 'var(--bg-surface)', border: `1px solid ${overdueReminders.length > 0 ? 'var(--accent-red)' : 'var(--border-subtle)'}`,
                borderRadius: 'var(--radius-lg)', padding: 'var(--space-4)',
                display: 'flex', flexDirection: 'column', gap: 6
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={14} color={overdueReminders.length > 0 ? 'var(--accent-red)' : 'var(--accent-purple)'} />
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 700, textTransform: 'uppercase' }}>Reminders</span>
                </div>
                <p style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-xl)', color: overdueReminders.length > 0 ? 'var(--accent-red)' : 'var(--accent-purple)' }}>
                  {overdueReminders.length > 0 ? overdueReminders.length : reminders.length}
                </p>
                <p style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
                  {overdueReminders.length > 0 ? 'overdue!' : 'active'}
                </p>
              </div>
            </div>

            {/* ── Monthly Expense Breakdown ──────────────── */}
            {thisMonthExpenses.length > 0 && (
              <div style={{
                background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-xl)', padding: 'var(--space-5)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)' }}>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-sm)', fontWeight: 700 }}>Monthly Expense Breakdown</h3>
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 600 }}>
                    {today.toLocaleString('default', { month: 'long', year: 'numeric' })}
                  </span>
                </div>

                {/* Bar chart */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  {Object.entries(expenseByCategory)
                    .sort((a, b) => b[1] - a[1])
                    .map(([cat, amt]) => {
                      const pct = monthTotal > 0 ? (amt / monthTotal) * 100 : 0
                      const color = EXPENSE_COLORS[cat] ?? 'var(--text-tertiary)'
                      return (
                        <div key={cat}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'capitalize' }}>{cat}</span>
                            <span style={{ fontSize: 'var(--text-xs)', color, fontWeight: 700 }}>₹{amt.toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ height: 6, borderRadius: 'var(--radius-full)', background: 'var(--bg-overlay)', overflow: 'hidden' }}>
                            <div style={{
                              height: '100%', width: `${pct}%`, borderRadius: 'var(--radius-full)',
                              background: color, transition: 'width 600ms var(--ease-out)'
                            }} />
                          </div>
                        </div>
                      )
                    })}
                </div>
              </div>
            )}

            {/* ── Reminders Status ───────────────────────── */}
            <div style={{
              background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-xl)', padding: 'var(--space-5)'
            }}>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-sm)', fontWeight: 700, marginBottom: 'var(--space-4)' }}>
                Reminder Status
              </h3>

              {reminders.length === 0 ? (
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', textAlign: 'center', padding: 'var(--space-4) 0' }}>
                  No active reminders. Add some to stay on track.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  {/* Overdue */}
                  {overdueReminders.length > 0 && (
                    <>
                      <div style={{ fontSize: 10, color: 'var(--accent-red)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                        Overdue ({overdueReminders.length})
                      </div>
                      {overdueReminders.map(r => (
                        <div key={r.id} style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 12px', background: 'var(--accent-red-dim)',
                          border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--radius-md)'
                        }}>
                          <AlertTriangle size={14} color="var(--accent-red)" style={{ flexShrink: 0 }} />
                          <div style={{ flex: 1 }}>
                            <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{r.title}</p>
                            {r.due_date && <p style={{ fontSize: 10, color: 'var(--accent-red)', margin: '2px 0 0' }}>Due: {r.due_date}</p>}
                            {r.due_km && <p style={{ fontSize: 10, color: 'var(--accent-red)', margin: '2px 0 0' }}>Due at: {r.due_km.toLocaleString()} km</p>}
                          </div>
                        </div>
                      ))}
                    </>
                  )}

                  {/* Upcoming (within 30 days / 1000 km) */}
                  {upcomingReminders.length > 0 && (
                    <>
                      <div style={{ fontSize: 10, color: 'var(--accent-amber)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 4 }}>
                        Upcoming ({upcomingReminders.length})
                      </div>
                      {upcomingReminders.map(r => (
                        <div key={r.id} style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 12px', background: 'var(--accent-amber-dim)',
                          border: '1px solid rgba(245,158,11,0.2)', borderRadius: 'var(--radius-md)'
                        }}>
                          <Clock size={14} color="var(--accent-amber)" style={{ flexShrink: 0 }} />
                          <div style={{ flex: 1 }}>
                            <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{r.title}</p>
                            {r.due_date && <p style={{ fontSize: 10, color: 'var(--accent-amber)', margin: '2px 0 0' }}>Due: {r.due_date}</p>}
                            {r.due_km && <p style={{ fontSize: 10, color: 'var(--accent-amber)', margin: '2px 0 0' }}>At: {r.due_km.toLocaleString()} km</p>}
                          </div>
                        </div>
                      ))}
                    </>
                  )}

                  {/* OK reminders (not overdue, not upcoming) */}
                  {reminders.filter(r => !overdueReminders.includes(r) && !upcomingReminders.includes(r)).length > 0 && (
                    <>
                      <div style={{ fontSize: 10, color: 'var(--accent-green)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 4 }}>
                        On Track
                      </div>
                      {reminders.filter(r => !overdueReminders.includes(r) && !upcomingReminders.includes(r)).map(r => (
                        <div key={r.id} style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 12px', background: 'var(--accent-green-dim)',
                          border: '1px solid rgba(16,185,129,0.15)', borderRadius: 'var(--radius-md)'
                        }}>
                          <CheckCircle2 size={14} color="var(--accent-green)" style={{ flexShrink: 0 }} />
                          <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{r.title}</p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* ── CTA: Switch to Chat ────────────────────── */}
            <button
              onClick={() => setActiveTab('chat')}
              style={{
                width: '100%', padding: 'var(--space-4)', borderRadius: 'var(--radius-xl)',
                background: 'var(--accent-blue-dim)', border: '1px solid var(--accent-blue-glow)',
                color: 'var(--accent-blue)', fontWeight: 700, fontSize: 'var(--text-sm)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                cursor: 'pointer', transition: 'all 200ms var(--ease-out)'
              }}
              className="card--interactive"
            >
              <MessageSquare size={16} />
              Ask the AI Assistant about your vehicle
            </button>

          </div>
        </main>
      )}

      <BottomNav />
    </div>
  )
}
