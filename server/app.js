import express from 'express'
import { createHash } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { colors, isHex, isPhoto } from './styles.js'
import { discardPhoto, savePicture } from './pictures.js'
import { examples } from './samples.js'

const columns = 'id, title, content, color, label, pinned, created_at, updated_at, version, picture'
const insert = `INSERT INTO notes
    (notebook, title, content, color, label, pinned, created_at, updated_at, picture)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`

// An optional version lets the UI detect conflicting edits from two tabs.
function checkFields(req, res, next) {
  const { title, content, label = '', color = 'plain', pinned = false, version } = req.body ?? {}
  if (typeof title !== 'string' || !title.trim() || title.length > 100) {
    return res.status(400).json({error: 'Enter a title of 1 to 100 characters.'})
  }
  if (typeof content !== 'string' || !content.trim() || content.length > 10000) {
    return res.status(400).json({error: 'Enter a note of 1 to 10,000 characters.'})
  }
  if (typeof label !== 'string' || label.length > 28 || (!colors.includes(color) && !isHex(color)) ||
      ![true, false, 1, 0].includes(pinned) ||
      (version !== undefined && !Number.isSafeInteger(version))) {
    return res.status(400).json({error: 'Check the label, paper color and pin settings.'})
  }
  req.fields = [title.trim(), content.trim(), color, label.trim(), Number(pinned)]
  next()
}

export function createApp(db, { seed = true, secure = false } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.disable('etag')
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Referrer-Policy', 'same-origin')
    if (req.path.startsWith('/api/')) res.set('Cache-Control', 'private, no-store')
    if (!['GET', 'HEAD'].includes(req.method) && req.get('Sec-Fetch-Site') === 'cross-site') {
      return res.status(403).json({error: 'Please use the app to change notes.'})
    }
    next()
  })
  app.get('/api/health', (req, res) => res.json({ok: true}))
  app.use('/api/notes', express.json({ limit: '340kb' }))
  app.use('/api/notes', async (req, res, next) => {
    // A random, browser-specific cookie keeps different visitors' notes apart.
    const match = req.get('cookie')?.match(/(?:^|;\s*)foldnote=([a-f0-9-]{36})(?:;|$)/)
    req.book = match?.[1] ?? crypto.randomUUID()
    if (!match) {
      if (seed && req.method === 'GET' && req.path === '/') {
        const now = Date.now()
        const ages = [3, 95, 210, 1470, 1740, 3000]
        const rows = examples.map((fields, i) => {
          const date = now - ages[i] * 60000
          return [req.book, ...fields, date, date, null]
        })
        await db.batch(insert, rows)
      }
      res.cookie('foldnote', req.book, {
        httpOnly: true, sameSite: 'lax', secure, maxAge: 365 * 86400000, path: '/'
      })
    }
    next()
  })

  app.param('id', (req, res, next, id) => {
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      return res.status(400).json({error: 'Invalid note ID.'})
    }
    req.noteId = Number(id)
    next()
  })

  app.get('/api/notes', async (req, res) => {
    const notes = await db.all(`SELECT ${columns} FROM notes WHERE notebook = ?
      ORDER BY pinned DESC, updated_at DESC, id DESC`, req.book)
    // Isolate recovery data after a cookie reset without exposing the notebook cookie.
    res.set('X-Draft-Scope', createHash('sha256').update(req.book).digest('hex'))
    res.json(notes)
  })

  app.get('/api/notes/:id', async (req, res) => {
    const note = await db.one(`SELECT ${columns} FROM notes WHERE notebook = ? AND id = ?`,
      req.book, req.noteId)
    if (!note) return res.status(404).json({error: 'Note not found.'})
    res.json(note)
  })

  app.get('/api/notes/:id/picture', async (req, res) => {
    const row = await db.one('SELECT picture FROM notes WHERE notebook = ? AND id = ?', req.book, req.noteId)
    if (!isPhoto(row?.picture) || req.query.key !== row.picture) {
      return res.status(404).json({error:'Picture not found.'})
    }
    const data = await db.photos.get(row.picture)
    if (!data) return res.status(404).json({error:'Picture not found.'})
    res.type(row.picture.endsWith('.png') ? 'image/png' : 'image/webp').send(Buffer.from(data))
  })

  app.post('/api/notes', checkFields, async (req, res) => {
    const now = Date.now()
    const note = await savePicture(db.photos, req, res, null, picture =>
      db.one(`${insert} RETURNING ${columns}`, req.book, ...req.fields, now, now, picture))
    if (!res.headersSent) res.status(201).json(note)
  })

  app.put('/api/notes/:id', checkFields, async (req, res) => {
    const current = await db.one('SELECT color, picture, version FROM notes WHERE notebook = ? AND id = ?',
      req.book, req.noteId)
    if (!current || (req.body.version !== undefined && current.version !== req.body.version)) {
      return explainMiss(db, req, res)
    }
    const note = await savePicture(db.photos, req, res, current, picture => db.one(
      `UPDATE notes SET title = ?, content = ?, color = ?, label = ?, pinned = ?, picture = ?,
       updated_at = ?, version = version + 1
       WHERE notebook = ? AND id = ? AND version = ? RETURNING ${columns}`,
      ...req.fields, picture, Date.now(), req.book, req.noteId, current.version))
    if (res.headersSent) return
    if (!note) return explainMiss(db, req, res)
    res.json(note)
  })

  app.delete('/api/notes/:id', async (req, res) => {
    const version = req.query.version
    if (version !== undefined && (typeof version !== 'string' || !/^[1-9]\d*$/.test(version))) {
      return res.status(400).json({error: 'Invalid note version.'})
    }
    const deleted = await db.one(`DELETE FROM notes
      WHERE notebook = ? AND id = ? AND version = COALESCE(?, version) RETURNING id, picture`,
      req.book, req.noteId, version === undefined ? null : Number(version))
    if (!deleted) return explainMiss(db, req, res)
    await discardPhoto(db.photos, deleted.picture)
    res.status(204).end()
  })

  app.use('/api', (req, res) => res.status(404).json({error: 'Unknown endpoint.'}))
  app.use((err, req, res, next) => {
    if (err.status === 400) return res.status(400).json({error: 'Invalid JSON.'})
    if (err.status === 413) return res.status(413).json({error: 'The request is too large.'})
    console.error(err.message)
    res.status(500).json({error: 'Could not access the notebook. Please try again.'})
  })
  return app
}

async function explainMiss(db, req, res) {
  const existing = await db.one('SELECT id FROM notes WHERE notebook = ? AND id = ?', req.book, req.noteId)
  if (!existing) return res.status(404).json({error: 'This note no longer exists.'})
  return res.status(409).json({error: 'This note changed in another tab. Copy your edits and reopen the latest version.'})
}
