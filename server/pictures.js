import { Buffer } from 'node:buffer'
import { drawings, isPhoto, originalPicture } from './styles.js'

// Only a thumbnail from the editor travels in the request. Never accept paths or remote URLs.
function thumbnail(value) {
  if (typeof value !== 'string' || value.length > 275000) return
  const match = /^data:image\/(webp|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
  if (!match) return
  const [,type,encoded] = match
  const data = Buffer.from(encoded, 'base64')
  if (data.length < 24 || data.length > 200 * 1024 || data.toString('base64') !== encoded) return
  const magic = data.toString('hex',0,8)
  if (type === 'png' && magic !== '89504e470d0a1a0a') return
  if (type === 'webp' && (!magic.startsWith('52494646') || data.toString('ascii',8,12) !== 'WEBP')) return
  return { key: 'photo-' + crypto.randomUUID() + '.' + type, data }
}

export async function discardPhoto(photos, key) {
  if (!isPhoto(key)) return
  try { await photos.delete(key) }
  catch { console.warn('Unable to remove an unused thumbnail.') }
}

// A saved photo key can only be kept by the same note. Stage new thumbnails
// before the SQL write and clean them up if a concurrent edit wins.
export async function savePicture(photos, req, res, current, write) {
  const previous = current?.picture
  const value = req.body.picture == null
    ? previous ?? originalPicture(current?.color ?? req.body.color)
    : req.body.picture
  const upload = thumbnail(value)
  if (!upload && !drawings.includes(value) && !(isPhoto(value) && value === previous)) {
    return res.status(400).json({error:'Choose a drawing or a supported picture.'})
  }
  if (upload) await photos.put(upload.key, upload.data)
  let saved
  try {
    saved = await write(upload?.key ?? value)
  } finally {
    if (!saved && upload) await discardPhoto(photos, upload.key)
  }
  if (saved && previous !== saved.picture) await discardPhoto(photos, previous)
  return saved
}
