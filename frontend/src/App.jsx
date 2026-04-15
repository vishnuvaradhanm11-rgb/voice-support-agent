import { useState, useRef, useCallback } from 'react'
import Waveform from './components/Waveform'
import Transcript from './components/Transcript'
import AgentStatus from './components/AgentStatus'
import FileUploader from './components/FileUploader'
import TestPanel from './components/TestPanel'

const WS_URL = 'ws://localhost:8000/chat?session_id=user_1'
const COLORS = { bg: '#0a0a0f', surface: '#111118', border: 'rgba(255,255,255,0.08)', blue: '#3b82f6', purple: '#8b5cf6', textPrimary: '#f1f1f3', textMuted: 'rgba(255,255,255,0.4)' }

export default function App() {
  const [status, setStatus] = useState('idle')
  const [messages, setMessages] = useState([])
  const [tab, setTab] = useState('chat')
  const wsRef = useRef(null)

  const addMessage = useCallback((msg) => { setMessages(prev => [...prev, { ...msg, id: Date.now() }]) }, [])

  const connectWS = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return
    
    console.log('Connecting to WebSocket:', WS_URL)
    setStatus('connecting')
    
    wsRef.current = new WebSocket(WS_URL)
    
    wsRef.current.onopen = () => {
      console.log('WebSocket connected')
      setStatus('listening')
    }
    
    wsRef.current.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data)
        console.log('WebSocket message:', msg)
        if (msg.type === 'status') setStatus(msg.status)
        else if (msg.type === 'transcript') addMessage({ role: msg.role, text: msg.text })
        else if (msg.type === 'audio') {
          const bytes = Uint8Array.from(atob(msg.data), c => c.charCodeAt(0))
          const blob = new Blob([bytes], { type: 'audio/mp3' })
          const url = URL.createObjectURL(blob)
          const audio = new Audio(url)
          audio.onended = () => { URL.revokeObjectURL(url); setStatus('listening') }
          audio.play()
        }
      } catch (e) { console.error('WebSocket parse error:', e) }
    }
    
    wsRef.current.onclose = () => {
      console.log('WebSocket disconnected')
      setStatus('idle')
    }
    
    wsRef.current.onerror = (err) => {
      console.error('WebSocket error:', err)
      setStatus('idle')
    }
  }, [addMessage])

  const sendAudio = useCallback((audioBlob) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return
    const reader = new FileReader()
    reader.onload = () => {
      const base64 = reader.result.split(',')[1]
      wsRef.current.send(JSON.stringify({ type: 'audio', data: base64, language: 'en' }))
    }
    reader.readAsDataURL(audioBlob)
  }, [])

  return (
    <div style={{ minHeight: '100vh', backgroundColor: COLORS.bg, color: COLORS.textPrimary }}>
      <nav style={{ borderBottom: `1px solid ${COLORS.border}`, backgroundColor: `${COLORS.surface}80`, backdropFilter: 'blur(10px)', padding: '16px 24px', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ maxWidth: '1400px', margin: '0 auto', display: 'flex', gap: '12px' }}>
          <button onClick={() => setTab('chat')} style={{ padding: '10px 24px', borderRadius: '24px', border: 'none', fontSize: '14px', fontWeight: 500, cursor: 'pointer', backgroundColor: tab === 'chat' ? COLORS.blue : 'transparent', color: tab === 'chat' ? '#fff' : COLORS.textMuted, transition: 'all 0.2s' }}>Chat</button>
          {import.meta.env.DEV && <button onClick={() => setTab('tests')} style={{ padding: '10px 24px', borderRadius: '24px', border: 'none', fontSize: '14px', fontWeight: 500, cursor: 'pointer', backgroundColor: tab === 'tests' ? COLORS.purple : 'transparent', color: tab === 'tests' ? '#fff' : COLORS.textMuted, transition: 'all 0.2s' }}>Tests</button>}
        </div>
      </nav>
      {tab === 'chat' && (
        <div style={{ display: 'flex', height: 'calc(100vh - 65px)' }}>
          <aside style={{ width: '260px', backgroundColor: `${COLORS.surface}80`, backdropFilter: 'blur(10px)', borderRight: `1px solid ${COLORS.border}`, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
            <div style={{ padding: '24px', borderBottom: `1px solid ${COLORS.border}` }}><div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}><div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: `${COLORS.blue}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>⚡</div><div><h1 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>Voice Agent</h1><p style={{ fontSize: '11px', color: COLORS.textMuted, margin: '2px 0 0 0' }}>AI Support</p></div></div></div>
            <div style={{ padding: '24px', borderBottom: `1px solid ${COLORS.border}` }}><FileUploader colors={COLORS} /></div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}><p style={{ fontSize: '11px', color: COLORS.textMuted, textTransform: 'uppercase', margin: '0 0 12px 0' }}>Conversation</p>{!messages.length && <p style={{ fontSize: '12px', color: COLORS.textMuted, margin: 0 }}>Start talking...</p>}{messages.map(m => <div key={m.id} style={{ display: 'flex', gap: '8px', padding: '8px', borderRadius: '6px', cursor: 'pointer' }} onMouseEnter={e => e.currentTarget.style.backgroundColor = `${COLORS.surface}80`} onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}><div style={{ width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0, marginTop: '6px', backgroundColor: m.role === 'user' ? COLORS.blue : COLORS.purple }} /><div style={{ minWidth: 0, flex: 1 }}><p style={{ fontSize: '12px', color: COLORS.textPrimary, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.text}</p></div></div>)}</div>
          </aside>
          <main style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '48px', padding: '48px' }}>
            <AgentStatus status={status} colors={COLORS} />
            <Waveform status={status} onConnect={connectWS} onAudioReady={sendAudio} colors={COLORS} />
            <Transcript messages={messages} status={status} colors={COLORS} />
          </main>
        </div>
      )}
    </div>
  )
}
