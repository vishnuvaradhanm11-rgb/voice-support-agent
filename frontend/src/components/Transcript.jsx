import { useEffect, useRef } from 'react'

export default function Transcript({ messages, status, colors }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const last = messages.slice(-4)

  return (
    <div style={{ width: '100%', maxWidth: '600px' }}>
      <style>{`
        @keyframes slideInUp {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes bounce-dots {
          0%, 80%, 100% { opacity: 0.5; transform: scale(1); }
          40% { opacity: 1; transform: scale(1.2); }
        }
        .message-animate {
          animation: slideInUp 0.3s ease-out forwards;
        }
      `}</style>

      <div
        style={{
          backgroundColor: `${colors.surface}80`,
          backdropFilter: 'blur(12px)',
          border: `1px solid ${colors.border}`,
          borderRadius: '12px',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          maxHeight: '288px',
          overflowY: 'auto',
        }}
      >
        {last.length === 0 && (
          <p style={{
            color: colors.textMuted,
            fontSize: '14px',
            textAlign: 'center',
            paddingTop: '48px',
            paddingBottom: '48px',
            margin: 0,
          }}>
            Hold the button and speak…
          </p>
        )}

        {last.map((m, idx) => (
          <div
            key={m.id || idx}
            className="message-animate"
            style={{
              animationDelay: `${idx * 50}ms`,
              display: 'flex',
              justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start',
            }}
          >
            {m.role === 'user' ? (
              <div style={{
                backgroundColor: colors.blue,
                color: '#fff',
                borderRadius: '16px',
                padding: '10px 16px',
                maxWidth: '280px',
                fontSize: '14px',
                wordWrap: 'break-word',
              }}>
                {m.text}
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', maxWidth: '280px' }}>
                <div style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: `${colors.purple}20`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '12px',
                  flexShrink: 0,
                }}>
                  🤖
                </div>
                <div style={{
                  backgroundColor: colors.surface,
                  border: `1px solid ${colors.border}`,
                  color: colors.textPrimary,
                  borderRadius: '16px',
                  padding: '10px 16px',
                  fontSize: '14px',
                  wordWrap: 'break-word',
                }}>
                  {m.text}
                </div>
              </div>
            )}
          </div>
        ))}

        {status === 'thinking' && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
            <div style={{
              width: '24px',
              height: '24px',
              borderRadius: '50%',
              backgroundColor: `${colors.purple}20`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              flexShrink: 0,
            }}>
              🤖
            </div>
            <div style={{
              backgroundColor: colors.surface,
              border: `1px solid ${colors.border}`,
              borderRadius: '16px',
              padding: '10px 16px',
              display: 'flex',
              gap: '4px',
              alignItems: 'center',
            }}>
              {[0, 1, 2].map(i => (
                <span
                  key={i}
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    backgroundColor: colors.purple,
                    opacity: 0.6,
                    animation: `bounce-dots 1.4s infinite`,
                    animationDelay: `${i * 0.2}s`,
                  }}
                />
              ))}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  )
}