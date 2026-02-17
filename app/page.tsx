'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, extractText } from '@/lib/aiAgent'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { formatDistanceToNow } from 'date-fns'
import {
  RiSendPlaneFill,
  RiRobot2Line,
  RiAddLine,
  RiDeleteBinLine,
  RiMenuLine,
  RiCloseLine,
  RiChat1Line,
  RiSparklingLine,
  RiErrorWarningLine,
  RiRefreshLine,
} from 'react-icons/ri'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

// ---------- Constants ----------
const AGENT_ID = '6994ba265fb97931995d62e5'
const STORAGE_KEY = 'chat_sessions'

// ---------- Types ----------
interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  error?: boolean
}

interface ChatSession {
  id: string
  title: string
  messages: Message[]
  createdAt: string
  updatedAt: string
}

// ---------- Sample Data ----------
const SAMPLE_SESSIONS: ChatSession[] = [
  {
    id: 'sample_session_1',
    title: 'Quantum Computing Explained',
    messages: [
      {
        id: 'sm1',
        role: 'user',
        content: 'Explain quantum computing in simple terms',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        id: 'sm2',
        role: 'assistant',
        content:
          '## Quantum Computing in Simple Terms\n\nImagine a regular computer is like a light switch -- it can be either **ON** or **OFF** (1 or 0). A quantum computer uses something called **qubits**, which can be ON, OFF, or *both at the same time* thanks to a property called **superposition**.\n\n### Key Concepts\n\n- **Superposition**: A qubit can represent 0 and 1 simultaneously, allowing quantum computers to explore many solutions at once.\n- **Entanglement**: Two qubits can be linked so that the state of one instantly affects the other, no matter the distance.\n- **Quantum speedup**: For certain problems (like factoring large numbers or simulating molecules), quantum computers can be *exponentially* faster.\n\n### Real-World Applications\n\n1. **Drug discovery** -- simulating molecular interactions\n2. **Cryptography** -- breaking and creating new encryption\n3. **Optimization** -- solving complex logistics problems\n4. **Climate modeling** -- more accurate weather predictions\n\n> Think of it this way: a classical computer tries every path in a maze one at a time. A quantum computer explores all paths simultaneously.',
        timestamp: new Date(Date.now() - 3500000).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    updatedAt: new Date(Date.now() - 3500000).toISOString(),
  },
  {
    id: 'sample_session_2',
    title: 'Poem about the ocean',
    messages: [
      {
        id: 'sm3',
        role: 'user',
        content: 'Write a short poem about the ocean',
        timestamp: new Date(Date.now() - 7200000).toISOString(),
      },
      {
        id: 'sm4',
        role: 'assistant',
        content:
          '## Tides of Time\n\nBeneath the endless sky so wide,\nThe ocean breathes with every tide.\nIts whispers carry ancient tales,\nOf sunken ships and singing whales.\n\nThe waves that crash upon the shore,\nAre echoes of a timeless roar.\nIn depths where light dare not descend,\nThe sea holds secrets without end.\n\n*Salt and spray upon the breeze,*\n*A symphony of restless seas.*',
        timestamp: new Date(Date.now() - 7100000).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    updatedAt: new Date(Date.now() - 7100000).toISOString(),
  },
  {
    id: 'sample_session_3',
    title: 'Weekend trip planning',
    messages: [
      {
        id: 'sm5',
        role: 'user',
        content: 'Help me plan a weekend trip',
        timestamp: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        id: 'sm6',
        role: 'assistant',
        content:
          "## Weekend Trip Planning Guide\n\nI'd love to help you plan a great weekend getaway! Here's a framework to get started:\n\n### Step 1: Choose Your Destination\n- **Nature escape**: National parks, lakeside cabins, mountain trails\n- **City break**: Museums, restaurants, nightlife\n- **Beach retreat**: Coastal towns, surfing, relaxation\n\n### Step 2: Budget Planning\n- **Transportation**: Gas, flights, or train tickets\n- **Accommodation**: Hotels ($100-250/night), Airbnb ($80-200/night), or camping ($20-50/night)\n- **Food**: Budget $30-60/day per person\n- **Activities**: Set aside $50-100 for experiences\n\n### Step 3: Packing Essentials\n1. Weather-appropriate clothing\n2. Toiletries and medications\n3. Phone charger and portable battery\n4. Snacks for the road\n5. Camera\n\nWould you like me to help with a specific destination or budget range?",
        timestamp: new Date(Date.now() - 86300000).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86300000).toISOString(),
  },
]

const STARTER_PROMPTS = [
  {
    title: 'Explain quantum computing',
    subtitle: 'in simple terms',
    prompt: 'Explain quantum computing in simple terms',
  },
  {
    title: 'Write a short poem',
    subtitle: 'about the ocean',
    prompt: 'Write a short poem about the ocean',
  },
  {
    title: 'Help me plan',
    subtitle: 'a weekend trip',
    prompt: 'Help me plan a weekend trip',
  },
  {
    title: 'Healthy breakfast',
    subtitle: 'ideas for busy mornings',
    prompt: 'What are some healthy breakfast ideas?',
  },
]

// ---------- Markdown Renderer ----------
function formatInline(text: string): React.ReactNode {
  // Handle **bold**, *italic*, `code`, and [links](url)
  const elements: React.ReactNode[] = []
  let remaining = text
  let keyIdx = 0

  while (remaining.length > 0) {
    // Code inline
    const codeMatch = remaining.match(/^`([^`]+)`/)
    if (codeMatch) {
      elements.push(
        <code
          key={keyIdx++}
          className="rounded bg-black/[0.06] px-1.5 py-0.5 font-mono text-[0.85em]"
        >
          {codeMatch[1]}
        </code>
      )
      remaining = remaining.slice(codeMatch[0].length)
      continue
    }

    // Bold
    const boldMatch = remaining.match(/^\*\*(.+?)\*\*/)
    if (boldMatch) {
      elements.push(
        <strong key={keyIdx++} className="font-semibold">
          {boldMatch[1]}
        </strong>
      )
      remaining = remaining.slice(boldMatch[0].length)
      continue
    }

    // Italic
    const italicMatch = remaining.match(/^\*(.+?)\*/)
    if (italicMatch) {
      elements.push(
        <em key={keyIdx++} className="italic">
          {italicMatch[1]}
        </em>
      )
      remaining = remaining.slice(italicMatch[0].length)
      continue
    }

    // Link [text](url)
    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/)
    if (linkMatch) {
      elements.push(
        <a
          key={keyIdx++}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 text-foreground/80 hover:text-foreground"
        >
          {linkMatch[1]}
        </a>
      )
      remaining = remaining.slice(linkMatch[0].length)
      continue
    }

    // Plain text char
    elements.push(remaining[0])
    remaining = remaining.slice(1)
  }

  return elements.length === 1 && typeof elements[0] === 'string'
    ? elements[0]
    : elements
}

function renderMarkdown(text: string) {
  if (!text) return null

  const lines = text.split('\n')
  const result: React.ReactNode[] = []
  let inCodeBlock = false
  let codeLines: string[] = []
  let codeLang = ''

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Code block toggle
    if (line.startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true
        codeLang = line.slice(3).trim()
        codeLines = []
      } else {
        inCodeBlock = false
        result.push(
          <div key={i} className="my-2 rounded-lg bg-black/[0.04] border border-border/60 overflow-hidden">
            {codeLang && (
              <div className="px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground border-b border-border/60 bg-black/[0.02]">
                {codeLang}
              </div>
            )}
            <pre className="overflow-x-auto p-3">
              <code className="font-mono text-[0.85em] leading-relaxed">
                {codeLines.join('\n')}
              </code>
            </pre>
          </div>
        )
      }
      continue
    }

    if (inCodeBlock) {
      codeLines.push(line)
      continue
    }

    // Headings
    if (line.startsWith('### '))
      result.push(
        <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-foreground">
          {formatInline(line.slice(4))}
        </h4>
      )
    else if (line.startsWith('## '))
      result.push(
        <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-foreground">
          {formatInline(line.slice(3))}
        </h3>
      )
    else if (line.startsWith('# '))
      result.push(
        <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-foreground">
          {formatInline(line.slice(2))}
        </h2>
      )
    // Blockquote
    else if (line.startsWith('> '))
      result.push(
        <blockquote
          key={i}
          className="border-l-2 border-foreground/20 pl-3 my-2 text-sm italic text-muted-foreground"
        >
          {formatInline(line.slice(2))}
        </blockquote>
      )
    // Unordered list
    else if (line.startsWith('- ') || line.startsWith('* '))
      result.push(
        <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
          {formatInline(line.slice(2))}
        </li>
      )
    // Ordered list
    else if (/^\d+\.\s/.test(line))
      result.push(
        <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
          {formatInline(line.replace(/^\d+\.\s/, ''))}
        </li>
      )
    // Horizontal rule
    else if (/^---+$/.test(line.trim()))
      result.push(<hr key={i} className="my-3 border-border/60" />)
    // Empty line
    else if (!line.trim()) result.push(<div key={i} className="h-1" />)
    // Paragraph
    else
      result.push(
        <p key={i} className="text-sm leading-relaxed">
          {formatInline(line)}
        </p>
      )
  }

  return <div className="space-y-1">{result}</div>
}

// ---------- Typing Indicator ----------
function TypingIndicator() {
  return (
    <div className="flex items-end gap-2.5 px-4 md:px-6">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground/[0.08]">
        <RiRobot2Line className="h-3.5 w-3.5 text-foreground/60" />
      </div>
      <div className="rounded-[0.875rem] rounded-bl-sm bg-secondary/80 backdrop-blur-[16px] border border-border/40 px-4 py-3">
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-foreground/30 animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="h-1.5 w-1.5 rounded-full bg-foreground/30 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="h-1.5 w-1.5 rounded-full bg-foreground/30 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

// ---------- Empty State ----------
function EmptyState({ onPromptClick }: { onPromptClick: (prompt: string) => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-foreground/[0.06] border border-border/50">
        <RiSparklingLine className="h-7 w-7 text-foreground/50" />
      </div>
      <h2 className="mb-2 text-xl font-semibold tracking-tight text-foreground">
        How can I help you today?
      </h2>
      <p className="mb-8 max-w-sm text-center text-sm text-muted-foreground leading-relaxed">
        Start a conversation by typing a message below, or try one of these suggestions.
      </p>
      <div className="grid w-full max-w-lg grid-cols-1 gap-2.5 sm:grid-cols-2">
        {STARTER_PROMPTS.map((item) => (
          <button
            key={item.prompt}
            onClick={() => onPromptClick(item.prompt)}
            className="group flex flex-col items-start rounded-[0.875rem] border border-border/50 bg-white/75 backdrop-blur-[16px] p-4 text-left transition-all duration-200 hover:border-foreground/20 hover:shadow-md hover:bg-white/90"
          >
            <span className="text-sm font-medium text-foreground">{item.title}</span>
            <span className="text-xs text-muted-foreground">{item.subtitle}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ---------- Message Bubble ----------
function MessageBubble({
  message,
  onRetry,
}: {
  message: Message
  onRetry?: () => void
}) {
  const isUser = message.role === 'user'
  const timeLabel = (() => {
    try {
      return formatDistanceToNow(new Date(message.timestamp), { addSuffix: true })
    } catch {
      return ''
    }
  })()

  if (isUser) {
    return (
      <div className="flex justify-end px-4 md:px-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="max-w-[75%]">
          <div className="rounded-[0.875rem] rounded-br-sm bg-foreground text-primary-foreground px-4 py-2.5 shadow-sm">
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          </div>
          <p className="mt-1 text-right text-[10px] text-muted-foreground pr-1">{timeLabel}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-end gap-2.5 px-4 md:px-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground/[0.08]">
        <RiRobot2Line className="h-3.5 w-3.5 text-foreground/60" />
      </div>
      <div className="max-w-[75%]">
        <div className="rounded-[0.875rem] rounded-bl-sm bg-white/75 backdrop-blur-[16px] border border-border/40 px-4 py-2.5 shadow-sm">
          {message.error ? (
            <div className="flex items-center gap-2">
              <RiErrorWarningLine className="h-4 w-4 shrink-0 text-destructive" />
              <p className="text-sm text-destructive">{message.content}</p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="ml-2 flex shrink-0 items-center gap-1 rounded-md bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/20 transition-colors"
                >
                  <RiRefreshLine className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          ) : (
            <div className="text-foreground">{renderMarkdown(message.content)}</div>
          )}
        </div>
        <p className="mt-1 text-[10px] text-muted-foreground pl-1">{timeLabel}</p>
      </div>
    </div>
  )
}

// ---------- Sidebar Session Item ----------
function SessionItem({
  session,
  isActive,
  onClick,
  onDelete,
}: {
  session: ChatSession
  isActive: boolean
  onClick: () => void
  onDelete: () => void
}) {
  const timeLabel = (() => {
    try {
      return formatDistanceToNow(new Date(session.updatedAt), { addSuffix: true })
    } catch {
      return ''
    }
  })()

  return (
    <div
      onClick={onClick}
      className={`group relative flex cursor-pointer flex-col rounded-lg px-3 py-2.5 transition-colors duration-150 ${isActive ? 'bg-foreground/[0.08]' : 'hover:bg-foreground/[0.04]'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-medium text-foreground">{session.title || 'New Chat'}</span>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="shrink-0 rounded-md p-1 text-muted-foreground opacity-0 transition-all hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
          aria-label="Delete conversation"
        >
          <RiDeleteBinLine className="h-3.5 w-3.5" />
        </button>
      </div>
      <span className="mt-0.5 truncate text-[11px] text-muted-foreground">{timeLabel}</span>
    </div>
  )
}

// ---------- Main Page ----------
export default function Page() {
  // Session management
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string>('')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [loading, setLoading] = useState(false)
  const [input, setInput] = useState('')
  const [sampleMode, setSampleMode] = useState(false)
  const [showAgentPanel, setShowAgentPanel] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)

  // For retries we track the last failed message
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null)

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Agent activity monitoring
  const agentActivity = useLyzrAgentEvents(activeSessionId || undefined)

  // ---------- Hydration & localStorage ----------
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as ChatSession[]
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed)
          setActiveSessionId(parsed[0].id)
        }
      }
    } catch {
      // ignore parse errors
    }
    setHydrated(true)
  }, [])

  // Persist sessions
  useEffect(() => {
    if (!hydrated) return
    if (sampleMode) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions))
    } catch {
      // ignore
    }
  }, [sessions, hydrated, sampleMode])

  // Active session derived
  const activeSession = sampleMode
    ? SAMPLE_SESSIONS.find((s) => s.id === activeSessionId) ?? null
    : sessions.find((s) => s.id === activeSessionId) ?? null
  const messages: Message[] = activeSession?.messages ?? []

  // Visible sessions list
  const visibleSessions = sampleMode ? SAMPLE_SESSIONS : sessions

  // ---------- Auto-scroll ----------
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, loading])

  // ---------- Auto-resize textarea ----------
  const adjustTextarea = useCallback(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`
  }, [])

  useEffect(() => {
    adjustTextarea()
  }, [input, adjustTextarea])

  // ---------- Responsive sidebar ----------
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 768px)')
    const handler = (e: MediaQueryListEvent) => {
      if (e.matches) setSidebarOpen(false)
    }
    if (mql.matches) setSidebarOpen(false)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [])

  // ---------- Helpers ----------
  function generateId() {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  function createNewSession(): ChatSession {
    return {
      id: `session_${generateId()}`,
      title: 'New Chat',
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
  }

  // ---------- Actions ----------
  function handleNewChat() {
    if (sampleMode) return
    const newSession = createNewSession()
    setSessions((prev) => [newSession, ...prev])
    setActiveSessionId(newSession.id)
    setInput('')
    setLastFailedMessage(null)
  }

  function handleSelectSession(id: string) {
    setActiveSessionId(id)
    setLastFailedMessage(null)
    // collapse sidebar on mobile
    if (window.innerWidth < 768) setSidebarOpen(false)
  }

  function handleDeleteSession(id: string) {
    if (sampleMode) return
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== id)
      if (id === activeSessionId) {
        setActiveSessionId(filtered[0]?.id ?? '')
      }
      return filtered
    })
  }

  function updateSession(sessionId: string, updater: (s: ChatSession) => ChatSession) {
    setSessions((prev) => prev.map((s) => (s.id === sessionId ? updater(s) : s)))
  }

  async function sendMessage(text: string) {
    if (!text.trim() || loading || sampleMode) return

    let currentSessionId = activeSessionId

    // Create session if none
    if (!currentSessionId || !sessions.find((s) => s.id === currentSessionId)) {
      const newSession = createNewSession()
      currentSessionId = newSession.id
      setSessions((prev) => [newSession, ...prev])
      setActiveSessionId(currentSessionId)
    }

    const userMessage: Message = {
      id: `msg_${generateId()}`,
      role: 'user',
      content: text.trim(),
      timestamp: new Date().toISOString(),
    }

    // Add user message & update title if first message
    updateSession(currentSessionId, (s) => {
      const isFirst = s.messages.length === 0
      return {
        ...s,
        title: isFirst ? text.trim().slice(0, 50) : s.title,
        messages: [...s.messages, userMessage],
        updatedAt: new Date().toISOString(),
      }
    })

    setInput('')
    setLastFailedMessage(null)
    setLoading(true)
    setActiveAgentId(AGENT_ID)

    try {
      const result = await callAIAgent(text.trim(), AGENT_ID, {
        user_id: 'default-user',
        session_id: currentSessionId,
      })

      let responseText = ''
      if (result.success) {
        responseText = result?.response?.result?.response ?? ''
        if (!responseText) {
          responseText = extractText(result.response)
        }
        if (!responseText) {
          responseText = result?.response?.message ?? 'No response received.'
        }
      } else {
        throw new Error(result?.error ?? result?.response?.message ?? 'Agent call failed')
      }

      const assistantMessage: Message = {
        id: `msg_${generateId()}`,
        role: 'assistant',
        content: responseText,
        timestamp: new Date().toISOString(),
      }

      updateSession(currentSessionId, (s) => ({
        ...s,
        messages: [...s.messages, assistantMessage],
        updatedAt: new Date().toISOString(),
      }))
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      const errorMessage: Message = {
        id: `msg_${generateId()}`,
        role: 'assistant',
        content: errorMsg,
        timestamp: new Date().toISOString(),
        error: true,
      }
      updateSession(currentSessionId, (s) => ({
        ...s,
        messages: [...s.messages, errorMessage],
        updatedAt: new Date().toISOString(),
      }))
      setLastFailedMessage(text.trim())
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  function handleRetry() {
    if (lastFailedMessage) {
      // Remove the last error message first
      if (activeSessionId) {
        updateSession(activeSessionId, (s) => ({
          ...s,
          messages: s.messages.slice(0, -1),
        }))
      }
      sendMessage(lastFailedMessage)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  function handleSampleToggle(checked: boolean) {
    setSampleMode(checked)
    if (checked) {
      setActiveSessionId(SAMPLE_SESSIONS[0]?.id ?? '')
    } else {
      setActiveSessionId(sessions[0]?.id ?? '')
    }
  }

  // Chat header title
  const chatTitle = activeSession?.title || 'New Chat'

  return (
    <div
      className="flex h-screen w-full overflow-hidden font-sans"
      style={{
        background:
          'linear-gradient(135deg, hsl(0 0% 99%) 0%, hsl(210 10% 98%) 35%, hsl(0 0% 98%) 70%, hsl(220 8% 99%) 100%)',
        letterSpacing: '-0.01em',
        lineHeight: '1.55',
      }}
    >
      {/* ===== SIDEBAR ===== */}
      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/20 backdrop-blur-sm md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed md:relative z-40 flex h-full flex-col border-r border-border/60 bg-white/80 backdrop-blur-[20px] transition-all duration-300 ease-in-out ${sidebarOpen ? 'w-[260px] translate-x-0' : 'w-0 -translate-x-full md:translate-x-0 md:w-0'}`}
        style={{ willChange: 'width, transform' }}
      >
        {sidebarOpen && (
          <div className="flex h-full w-[260px] flex-col">
            {/* Branding */}
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-primary-foreground">
                  <RiChat1Line className="h-4 w-4" />
                </div>
                <span className="text-sm font-semibold tracking-tight text-foreground">
                  Chat Assistant
                </span>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-foreground/[0.06] transition-colors md:hidden"
                aria-label="Close sidebar"
              >
                <RiCloseLine className="h-4 w-4" />
              </button>
            </div>

            {/* New Chat Button */}
            <div className="px-3 py-2">
              <Button
                onClick={handleNewChat}
                disabled={sampleMode}
                className="w-full justify-start gap-2 rounded-lg bg-foreground text-primary-foreground hover:bg-foreground/90 font-medium text-sm h-9"
              >
                <RiAddLine className="h-4 w-4" />
                New Chat
              </Button>
            </div>

            {/* Sample Data Toggle */}
            <div className="mx-3 mb-2 flex items-center justify-between rounded-lg border border-border/50 bg-white/60 px-3 py-2">
              <span className="text-xs font-medium text-muted-foreground">Sample Data</span>
              <Switch
                checked={sampleMode}
                onCheckedChange={handleSampleToggle}
              />
            </div>

            {/* Chat History */}
            <div className="px-3 pb-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
                Conversations
              </span>
            </div>
            <ScrollArea className="flex-1 px-2">
              <div className="space-y-0.5 pb-4">
                {visibleSessions.length === 0 && (
                  <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                    No conversations yet.
                  </p>
                )}
                {visibleSessions.map((session) => (
                  <SessionItem
                    key={session.id}
                    session={session}
                    isActive={session.id === activeSessionId}
                    onClick={() => handleSelectSession(session.id)}
                    onDelete={() => handleDeleteSession(session.id)}
                  />
                ))}
              </div>
            </ScrollArea>

            {/* Agent Info */}
            <div className="border-t border-border/50 px-3 py-3">
              <button
                onClick={() => setShowAgentPanel((v) => !v)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-foreground/[0.04] transition-colors"
              >
                <div className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
                </div>
                <span className="text-xs text-muted-foreground truncate">
                  Chat Assistant Agent
                </span>
                {activeAgentId && (
                  <Badge variant="secondary" className="ml-auto text-[9px] px-1.5 py-0 h-4 font-normal">
                    Active
                  </Badge>
                )}
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* ===== MAIN CHAT AREA ===== */}
      <main className="relative flex flex-1 flex-col overflow-hidden">
        {/* Chat Header */}
        <header className="flex items-center gap-3 border-b border-border/50 bg-white/60 backdrop-blur-[16px] px-4 py-3 shrink-0">
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-foreground/[0.06] transition-colors"
              aria-label="Open sidebar"
            >
              <RiMenuLine className="h-4 w-4" />
            </button>
          )}
          <h1 className="truncate text-sm font-semibold text-foreground">{chatTitle}</h1>
          <div className="ml-auto flex items-center gap-2">
            {loading && (
              <Badge variant="outline" className="text-[10px] font-normal px-2 py-0 h-5 border-border/60 text-muted-foreground">
                Generating...
              </Badge>
            )}
          </div>
        </header>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto">
          {messages.length === 0 && !loading ? (
            <EmptyState
              onPromptClick={(prompt) => {
                if (sampleMode) return
                setInput(prompt)
                sendMessage(prompt)
              }}
            />
          ) : (
            <div className="mx-auto max-w-3xl space-y-4 py-6">
              {messages.map((msg, idx) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  onRetry={
                    msg.error && idx === messages.length - 1 ? handleRetry : undefined
                  }
                />
              ))}
              {loading && <TypingIndicator />}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="shrink-0 border-t border-border/40 bg-white/60 backdrop-blur-[16px] px-4 py-3">
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <div className="relative flex-1">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={sampleMode ? 'Disable sample data to chat...' : 'Type your message...'}
                disabled={sampleMode}
                rows={1}
                className="w-full resize-none rounded-[0.875rem] border border-border/60 bg-white/80 px-4 py-2.5 pr-12 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-foreground/30 focus:outline-none focus:ring-1 focus:ring-foreground/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ maxHeight: '160px' }}
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading || sampleMode}
                className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-primary-foreground transition-all hover:bg-foreground/90 disabled:opacity-30 disabled:cursor-not-allowed"
                aria-label="Send message"
              >
                <RiSendPlaneFill className="h-4 w-4" />
              </button>
            </div>
          </div>
          <p className="mx-auto mt-1.5 max-w-3xl text-center text-[10px] text-muted-foreground/50">
            Press Enter to send, Shift + Enter for new line
          </p>
        </div>
      </main>

      {/* ===== AGENT ACTIVITY PANEL ===== */}
      {showAgentPanel && (
        <aside className="hidden lg:flex w-[320px] flex-col border-l border-border/50 bg-white/60 backdrop-blur-[16px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
            <span className="text-xs font-semibold text-foreground">Agent Activity</span>
            <button
              onClick={() => setShowAgentPanel(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-foreground/[0.06] transition-colors"
              aria-label="Close agent panel"
            >
              <RiCloseLine className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            <AgentActivityPanel
              isConnected={agentActivity.isConnected}
              events={agentActivity.events}
              thinkingEvents={agentActivity.thinkingEvents}
              lastThinkingMessage={agentActivity.lastThinkingMessage}
              activeAgentId={agentActivity.activeAgentId}
              activeAgentName={agentActivity.activeAgentName}
              isProcessing={agentActivity.isProcessing}
            />
          </div>
        </aside>
      )}
    </div>
  )
}
