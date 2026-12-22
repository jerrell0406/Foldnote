import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync } from 'node:fs'
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'

// Keep the SQL in one place. The hosted database uses the same queries.
export function openSQLite(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;')
  db.exec(readFileSync(new URL('../drizzle/0000_notes.sql', import.meta.url), 'utf8'))

  if (!db.prepare("SELECT 1 FROM pragma_table_info('notes') WHERE name = 'picture'").get()) {
    db.exec(readFileSync(new URL('../drizzle/0001_picture.sql', import.meta.url), 'utf8'))
  }
  const folder = join(dirname(file), 'pictures')
  return {
    photos: {
      async put(key, bytes) {
        await mkdir(folder, {recursive:true})
        await writeFile(join(folder,key), bytes)
      },
      async get(key) {
        try { return await readFile(join(folder,key)) }
        catch (error) { if (error.code !== 'ENOENT') throw error }
      },
      delete: key => rm(join(folder,key), {force:true})
    },
    all: (sql, ...values) => db.prepare(sql).all(...values),
    one: (sql, ...values) => db.prepare(sql).get(...values),
    batch(sql, rows) {
      const statement = db.prepare(sql)
      db.exec('BEGIN')
      try {
        for (const row of rows) statement.run(...row)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
    close: () => db.close()
  }
}
