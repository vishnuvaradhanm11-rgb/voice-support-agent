import { useRef, useState } from 'react'

export default function FileUploader({ colors }) {
  const inputRef = useRef(null)
  const [files, setFiles] = useState([])
  const [isDragging, setIsDragging] = useState(false)

  const uploadFile = async (file) => {
    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('http://localhost:8000/upload', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) throw new Error('Upload failed')
      const data = await response.json()
      setFiles(prev => [...prev, { name: file.name, chunks: data.chunks }])
    } catch (err) {
      console.error('Upload error:', err)
      alert(`Failed to upload ${file.name}`)
    }
  }

  const handleClick = () => {
    inputRef.current?.click()
  }

  const handleInputChange = (e) => {
    const fileList = e.target.files
    if (fileList) {
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i]
        if (file.name.endsWith('.pdf') || file.name.endsWith('.txt')) {
          uploadFile(file)
        }
      }
    }
    e.target.value = ''
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const fileList = e.dataTransfer.files
    if (fileList) {
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i]
        if (file.name.endsWith('.pdf') || file.name.endsWith('.txt')) {
          uploadFile(file)
        }
      }
    }
  }

  return (
    <div>
      <div
        onClick={handleClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{
          border: `2px dashed ${isDragging ? colors.blue : colors.border}`,
          borderRadius: '12px',
          padding: '24px',
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'all 0.3s',
          backgroundColor: isDragging ? `${colors.blue}10` : 'transparent',
          boxShadow: isDragging ? `0 0 30px ${colors.blue}40` : 'none',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.txt"
          onChange={handleInputChange}
          style={{ display: 'none' }}
        />

        <div style={{ fontSize: '32px', marginBottom: '8px' }}>📎</div>
        <p style={{ fontSize: '14px', color: colors.textPrimary, fontWeight: '500', margin: '0' }}>
          {isDragging ? 'Drop files here' : 'Drag files or click'}
        </p>
        <p style={{ fontSize: '12px', color: colors.textMuted, marginTop: '4px', margin: '4px 0 0 0' }}>
          PDF or TXT files only
        </p>
      </div>

      {files.length > 0 && (
        <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {files.map((f, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                borderRadius: '8px',
                backgroundColor: colors.surface,
                border: `1px solid ${colors.border}`,
              }}
            >
              <span style={{ fontSize: '14px' }}>✓</span>
              <span style={{
                fontSize: '12px',
                color: colors.textPrimary,
                flex: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}>
                {f.name}
              </span>
              <span style={{
                fontSize: '11px',
                backgroundColor: `${colors.purple}20`,
                color: colors.purple,
                padding: '4px 8px',
                borderRadius: '4px',
                whiteSpace: 'nowrap',
              }}>
                {f.chunks} chunks
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


