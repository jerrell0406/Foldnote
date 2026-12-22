// JSON is sent over the same origin. The browser manages the notebook cookie.
async function request(path = '', method = 'GET', note) {
  const response = await fetch('/api/notes' + path, {
    method,
    headers: note ? { 'Content-Type': 'application/json' } : {},
    body: note && JSON.stringify(note)
  })
  if (response.status === 204) return null
  const data = await response.json()
  if (!response.ok) {
    const error = new Error(data.error || 'The note could not be saved.')
    error.status = response.status
    throw error
  }
  if (method === 'GET' && path === '') {
    return { notes: data, scope: response.headers.get('X-Draft-Scope') }
  }
  return data
}

export const api = {
  list: () => request(),
  create: note => request('', 'POST', note),
  update: note => request('/' + note.id, 'PUT', note),
  remove: note => request('/' + note.id + '?version=' + note.version, 'DELETE')
}
