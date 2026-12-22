// Each edit gets its own key, so simultaneous tabs don't overwrite one another.
// A scope comes from the notebook API, never from the HttpOnly cookie itself.
const prefix = 'foldnote:draft:'
const lifetime = 7 * 24 * 60 * 60 * 1000

export function draftKey(scope) {
  if (!scope || !globalThis.crypto?.getRandomValues) return null
  // getRandomValues also works in browsers without randomUUID.
  const id = crypto.getRandomValues(new Uint32Array(4)).join('-')
  return prefix + scope + ':' + id
}

export function storeDraft(key, note) {
  if (!key) return false
  try {
    if (note) localStorage.setItem(key, JSON.stringify({ time: Date.now(), note }))
    else localStorage.removeItem(key)
    return true
  } catch {
    // Storage can be blocked or full. Keep the editor and manual save working.
    return false
  }
}

export function readDrafts(scope) {
  const entries = []
  if (!scope) return entries
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix + scope + ':')) continue
      try {
        const { time, note } = JSON.parse(localStorage.getItem(key))
        if (!Number.isFinite(time) || Date.now() - time > lifetime) {
          storeDraft(key, null)
          continue
        }
        if (typeof note?.title === 'string' && typeof note.content === 'string' &&
            typeof note.label === 'string' && typeof note.picture === 'string') {
          entries.push({ key, time, note })
        }
      } catch { /* Skip an unreadable entry without losing the others. */ }
    }
  } catch { /* Storage may be disabled. */ }
  return entries.sort((a,b) => b.time - a.time)
}

// Don't overwrite a newer revision. The old text is still useful as a copy.
export function recoverNote(draft, notes) {
  if (!draft.id) return { note: draft }
  const current = notes.find(note => note.id === draft.id)
  if (current && current.version === draft.version) return { note: draft, current }
  const { title, content, label, color, pinned, picture } = draft
  const copy = { title, content, label, color, pinned,
    picture: picture.startsWith('photo-') ? 'none' : picture }
  return { note: copy, asCopy: true }
}
