

import { useEffect, useState } from 'react'

function normalizeImageSrc(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return ''
  const cleaned = rawUrl.trim().replace(/\\/g, '/')
  if (/^https?:\/\//i.test(cleaned) || cleaned.startsWith('/')) return cleaned
  if (cleaned.startsWith('public/')) return `/${cleaned.slice('public/'.length)}`
  return `/images/${cleaned}`
}

/** Shows the medicine photo when imageUrl is set (and loads), otherwise its emoji. */
export default function MedicineImage({ medicine, size = 490, className = '' }) {
  const [failed, setFailed] = useState(false)
  const src = normalizeImageSrc(medicine?.imageUrl)

  useEffect(() => {
    setFailed(false)
  }, [src])

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={medicine?.name || 'Medicine'}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`medicine-photo rounded-xl object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    )
  }

  return (
    <span
      className={className}
      style={{ fontSize: size * 1.6, lineHeight: 1 }}
    >
      {medicine?.image || '💊'}
    </span>
  )
}