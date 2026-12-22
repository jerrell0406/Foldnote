import {isHex, originalPicture, isPhoto} from '../server/styles.js'

export const pictureOf = note => note.picture ?? originalPicture(note.color)
export function photoUrl(note) {
  if (isPhoto(note.picture)) return '/api/notes/' + note.id + '/picture?key=' + note.picture
  if (note.picture?.startsWith('data:image/')) return note.picture
}

// Pick black or white type by relative luminance, including on saturated custom colours.
export function paperStyle(hex) {
  if (!isHex(hex)) return
  const [r,g,b] = hex.slice(1).match(/../g).map(pair => {
    const c = parseInt(pair,16)/255
    return c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4
  })
  const ink = .2126*r + .7152*g + .0722*b > .179 ? '#000000' : '#ffffff'
  return {
    '--bg':hex, '--text':ink, '--art':ink, '--ink':'#222032',
    '--dot':hex, '--wash':'color-mix(in srgb, '+ink+' 28%, '+hex+')'
  }
}

// The original stays on the device. Fit the whole picture without cropping it.
export async function makeThumbnail(file) {
  const type = file.type.toLowerCase()
  const phoneImage = (!type || type === 'application/octet-stream') && /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)
  if (!phoneImage && !['image/jpeg','image/jpg','image/png','image/webp','image/heic','image/heif'].includes(type)) {
    throw new Error('Choose a JPG, PNG or WebP image.')
  }
  if (file.size > 12 * 1024 * 1024) throw new Error('Choose an image smaller than 12 MB.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, 232 / image.naturalWidth, 168 / image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    const uri = canvas.toDataURL('image/webp',0.87)
    if (!/^data:image\/(png|webp);base64,/.test(uri)) throw new Error()
    return uri
  } catch {
    throw new Error('Could not open this picture. Try another JPG, PNG or WebP.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
