// Hosted entry only. The local Node entry uses the same Express routes.
import { httpServerHandler } from 'cloudflare:node'
import { env } from 'cloudflare:workers'
import { createApp } from '../server/app.js'
import files from './web-assets.generated.js'

const database = {
  photos: {
    put: (key, bytes) => env.BUCKET.put(key, bytes),
    async get(key) {
      const file = await env.BUCKET.get(key)
      return file && new Uint8Array(await file.arrayBuffer())
    },
    delete: key => env.BUCKET.delete(key)
  },
  async all(sql, ...values) {
    const result = await env.DB.prepare(sql).bind(...values).all()
    return result.results
  },
  one: (sql, ...values) => env.DB.prepare(sql).bind(...values).first(),
  batch: (sql, rows) => env.DB.batch(rows.map(row => env.DB.prepare(sql).bind(...row)))
}
const app = createApp(database, { secure: true })
app.listen(3000)
const backend = httpServerHandler({port:3000})
export default {
  fetch(request, env, ctx) {
    const path = new URL(request.url).pathname
    if (path.startsWith('/api/')) return backend.fetch(request, env, ctx)
    const asset = Object.hasOwn(files, path) && files[path]
    if (!asset) return new Response('Not found', { status:404 })
    return new Response(request.method === 'HEAD' ? null : asset.text, {
      headers: { 'Content-Type': asset.type, 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=86400, immutable' : 'no-cache' }
    })
  }
}
