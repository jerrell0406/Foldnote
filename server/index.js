import express from 'express'
import { fileURLToPath } from 'node:url'
import { openSQLite } from './sqlite.js'
import { createApp } from './app.js'

const file = process.env.DATABASE_PATH || './data/notes.sqlite'
const db = openSQLite(file)
const app = createApp(db)
app.use(express.static(fileURLToPath(new URL('../build', import.meta.url))))
const port = Number(process.env.PORT) || 3000
const server = app.listen(port, process.env.HOST || '127.0.0.1', () => {
  console.log(`Foldnote is ready: http://localhost:${port}`)
})
function stop() {
  server.close(() => db.close())
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
