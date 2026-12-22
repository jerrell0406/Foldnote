// Shared by the Vue picker and the API. Older notes inherit their original drawing.
export const colors = [
  'plain', 'peach', 'yellow', 'mint', 'sky', 'lilac', 'rose',
  'sand', 'coral', 'lime', 'aqua', 'denim', 'iris', 'berry'
]
export const drawings = ['none', 'island', 'books', 'latte', 'plane', 'plant', 'headphones']
export const originalPicture = color => drawings[colors.indexOf(color)] ?? 'none'
export const isHex = color => typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color)
export const isPhoto = value => typeof value === 'string' && /^photo-[a-f0-9-]{36}\.(png|webp)$/.test(value)
