import { useRef, useState, useEffect } from 'react'

// Helper function to resample audio data
function resampleAudio(samples, fromRate, toRate) {
  if (fromRate === toRate) return samples
  
  const ratio = fromRate / toRate
  const newLength = Math.round(samples.length / ratio)
  const resampled = new Float32Array(newLength)
  
  for (let i = 0; i < newLength; i++) {
    const pos = i * ratio
    const idx = Math.floor(pos)
    const frac = pos - idx
    
    if (idx + 1 < samples.length) {
      resampled[i] = samples[idx] * (1 - frac) + samples[idx + 1] * frac
    } else {
      resampled[i] = samples[idx]
    }
  }
  
  return resampled
}

// Helper function to create WAV file from raw audio data
function encodeWAV(samples, sampleRate) {
  // Resample to 16kHz for Whisper compatibility
  const targetRate = 16000
  const resampled = resampleAudio(samples, sampleRate, targetRate)
  
  console.log(`[Waveform] Resampled from ${sampleRate}Hz to ${targetRate}Hz: ${samples.length} -> ${resampled.length} samples`)
  
  const buffer = new ArrayBuffer(44 + resampled.length * 2)
  const view = new DataView(buffer)
  
  const writeString = (offset, string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i))
    }
  }
  
  // WAV header
  writeString(0, 'RIFF')
  view.setUint32(4, 36 + resampled.length * 2, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true) // fmt chunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, targetRate, true) // sample rate
  view.setUint32(28, targetRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  writeString(36, 'data')
  view.setUint32(40, resampled.length * 2, true)
  
  // Write samples
  let index = 44
  for (let i = 0; i < resampled.length; i++) {
    view.setInt16(index, resampled[i] < 0 ? resampled[i] * 0x8000 : resampled[i] * 0x7FFF, true)
    index += 2
  }
  
  return buffer
}

export default function Waveform({ status, onConnect, onAudioReady, colors }) {
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const analyserRef = useRef(null)
  const audioContextRef = useRef(null)
  const animFrameRef = useRef(null)
  const processorRef = useRef(null)
  const audioSamplesRef = useRef([])
  const [isRecording, setIsRecording] = useState(false)

  const drawWaveform = (analyser, canvas) => {
    if (!analyser || !canvas) return
    const ctx = canvas.getContext('2d')
    const bufferLength = analyser.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)

    const draw = () => {
      animFrameRef.current = requestAnimationFrame(draw)
      analyser.getByteTimeDomainData(dataArray)

      ctx.fillStyle = '#0d0d14'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      ctx.lineWidth = 2
      ctx.strokeStyle = isRecording ? '#3b82f6' : '#464650'
      ctx.beginPath()

      const sliceWidth = canvas.width / bufferLength
      let x = 0
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0
        const y = (v * canvas.height) / 2
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
        x += sliceWidth
      }
      ctx.stroke()
    }
    draw()
  }

  const startRecording = async (e) => {
    e.preventDefault()
    try {
      onConnect()

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)()
      const sampleRate = audioContextRef.current.sampleRate
      const source = audioContextRef.current.createMediaStreamSource(stream)
      analyserRef.current = audioContextRef.current.createAnalyser()
      analyserRef.current.fftSize = 2048
      source.connect(analyserRef.current)

      if (canvasRef.current) {
        drawWaveform(analyserRef.current, canvasRef.current)
      }

      // Use ScriptProcessorNode to capture raw PCM audio
      const processor = audioContextRef.current.createScriptProcessor(4096, 1, 1)
      audioSamplesRef.current = []

      processor.onaudioprocess = (event) => {
        const inputData = event.inputBuffer.getChannelData(0)
        audioSamplesRef.current.push(...Array.from(inputData))
      }

      source.connect(processor)
      processor.connect(audioContextRef.current.destination)
      processorRef.current = processor

      setIsRecording(true)
      console.log('[Waveform] Recording started, sample rate:', sampleRate)
    } catch (err) {
      console.error('Recording error:', err)
      alert('Microphone access denied')
    }
  }

  const stopRecording = () => {
    // Don't check isRecording state - it's stale in event handlers
    // Instead check if actual recording objects exist
    
    if (processorRef.current) {
      try {
        processorRef.current.disconnect()
      } catch (e) {
        console.error('[Waveform] Error disconnecting processor:', e)
      }
    }
    
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach(track => track.stop())
      } catch (e) {
        console.error('[Waveform] Error stopping tracks:', e)
      }
    }
    
    if (analyserRef.current) {
      try {
        cancelAnimationFrame(animFrameRef.current)
      } catch (e) {
        console.error('[Waveform] Error canceling animation frame:', e)
      }
    }
    
    if (canvasRef.current) {
      try {
        const ctx = canvasRef.current.getContext('2d')
        ctx.fillStyle = '#0d0d14'
        ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height)
      } catch (e) {
        console.error('[Waveform] Error clearing canvas:', e)
      }
    }

    // Convert PCM samples to WAV
    if (audioSamplesRef.current && audioSamplesRef.current.length > 0) {
      const sampleRate = audioContextRef.current?.sampleRate || 44100
      console.log('[Waveform] Stopping recording, samples:', audioSamplesRef.current.length)
      
      try {
        const wavBuffer = encodeWAV(audioSamplesRef.current, sampleRate)
        const blob = new Blob([wavBuffer], { type: 'audio/wav' })
        console.log('[Waveform] WAV blob created:', blob.size, 'bytes')
        onAudioReady(blob)
      } catch (e) {
        console.error('[Waveform] Error encoding WAV:', e)
      }
    }

    audioSamplesRef.current = []
    setIsRecording(false)
    console.log('[Waveform] Recording stopped')
  }

  useEffect(() => {
    window.addEventListener('mouseup', stopRecording)
    window.addEventListener('touchend', stopRecording)
    return () => {
      window.removeEventListener('mouseup', stopRecording)
      window.removeEventListener('touchend', stopRecording)
    }
    // Empty deps: stopRecording uses refs which are always current
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px' }}>
      <div style={{
        position: 'relative',
        borderRadius: '12px',
        overflow: 'hidden',
        border: `1px solid ${colors.border}`,
        boxShadow: isRecording ? `0 0 30px ${colors.blue}80` : 'none',
        transition: 'box-shadow 0.3s'
      }}>
        <canvas
          ref={canvasRef}
          width={400}
          height={80}
          style={{
            display: 'block',
            backgroundColor: '#0d0d14',
          }}
        />
      </div>

      <div style={{ position: 'relative' }}>
        {isRecording && (
          <style>{`
            @keyframes ripple {
              0% { transform: scale(0); opacity: 1; }
              100% { transform: scale(4); opacity: 0; }
            }
            .ripple-effect {
              animation: ripple 0.6s ease-out;
            }
          `}</style>
        )}
        <button
          onMouseDown={startRecording}
          onTouchStart={startRecording}
          style={{
            width: '76px',
            height: '76px',
            borderRadius: '50%',
            border: 'none',
            fontSize: '32px',
            fontWeight: 'bold',
            cursor: 'pointer',
            transition: 'all 0.2s',
            backgroundColor: isRecording ? '#ef4444' : colors.blue,
            color: '#fff',
            boxShadow: isRecording ? `0 0 40px #ef444480` : `0 0 20px ${colors.blue}60`,
            transform: isRecording ? 'scale(1.15)' : 'scale(1)',
          }}
        >
          {isRecording ? '◼' : '🎤'}
        </button>
      </div>

      <p style={{ fontSize: '12px', color: colors.textMuted, textAlign: 'center' }}>
        {isRecording ? 'Release to send' : 'Hold to speak'}
      </p>
    </div>
  )
}