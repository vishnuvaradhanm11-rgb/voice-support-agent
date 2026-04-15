export default function AgentStatus({ status, colors }) {
  const statusConfig = {
    idle: { label: 'Disconnected', color: '#6b7280', icon: '⚪' },
    listening: { label: 'Listening', color: colors.blue, icon: '🎤' },
    transcribing: { label: 'Transcribing', color: '#fbbf24', icon: '📝' },
    thinking: { label: 'Thinking', color: colors.purple, icon: '🧠' },
    speaking: { label: 'Speaking', color: '#4ade80', icon: '🔊' },
  }
  const cfg = statusConfig[status] || statusConfig.idle

  let animationName = 'none'
  if (status === 'listening') animationName = 'pulse-ring'
  if (status === 'transcribing') animationName = 'fast-pulse-ring'
  if (status === 'thinking') animationName = 'spin-ring'
  if (status === 'speaking') animationName = 'wave-ring'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
      <style>{`
        @keyframes pulse-ring {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.15); opacity: 0.7; }
        }
        @keyframes fast-pulse-ring {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.1); opacity: 0.6; }
        }
        @keyframes spin-ring {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes wave-ring {
          0%, 100% { box-shadow: 0 0 10px ${cfg.color}60; }
          50% { box-shadow: 0 0 30px ${cfg.color}cc; }
        }
      `}</style>

      <div style={{
        width: '80px',
        height: '80px',
        borderRadius: '50%',
        border: `3px solid ${cfg.color}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: `${colors.surface}cc`,
        fontSize: '36px',
        boxShadow: `0 0 20px ${cfg.color}60`,
        backdropFilter: 'blur(10px)',
        animation: animationName === 'none' ? 'none' : `${animationName} ${
          status === 'listening' ? '2s' :
          status === 'transcribing' ? '0.8s' :
          status === 'thinking' ? '2s' :
          status === 'speaking' ? '1.5s' : '2s'
        } ${
          status === 'thinking' ? 'linear' : 'cubic-bezier(0.4, 0, 0.6, 1)'
        } infinite`,
      }}>
        {cfg.icon}
      </div>

      <div style={{ textAlign: 'center' }}>
        <p style={{ fontSize: '14px', fontWeight: 500, color: cfg.color, margin: '0' }}>{cfg.label}</p>
        <p style={{ fontSize: '11px', color: colors.textMuted, margin: '4px 0 0 0' }}>{status}</p>
      </div>
    </div>
  )
}

