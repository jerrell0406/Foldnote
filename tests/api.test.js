import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../server/app.js'
import { openSQLite } from '../server/sqlite.js'
import { draftKey, storeDraft, readDrafts, recoverNote } from '../src/drafts.js'

const dir = mkdtempSync(join(tmpdir(), 'foldnote-'))
let db, server, base

async function start(seed = false) {
  db = openSQLite(join(dir, 'test.sqlite'))
  server = createApp(db, { seed }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  base = `http://127.0.0.1:${server.address().port}/api/notes`
}
async function stop() {
  await new Promise(resolve => server.close(resolve))
  db.close()
}
before(() => start())
after(async () => { await stop(); rmSync(dir, { recursive: true }) })

// Each client retains the cookie, just like an independent browser.
function browser() {
  let cookie = ''
  return async function request(method, path = '', data, expected = 200) {
    const r = await fetch(base + path, {
      method, headers: { cookie, 'Content-Type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data)
    })
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
    const result = r.status === 204 ? null : await r.json()
    assert.equal(r.status, expected, JSON.stringify(result))
    return result
  }
}

const client = browser()
const draft = {title: 'Plan', content: "你好! Mira's notes\nSecond line 😄", color:'mint', label:'Test'}
test('Create, list, read, edit, delete and check the empty state', async () => {
  assert.deepEqual(await client('GET'), [])
  const n = await client('POST', '', draft, 201)
  const path = '/' + n.id
  assert.deepEqual(await client('GET'), [n])
  assert.equal((await client('GET', path)).content, draft.content)
  const edit = await client('PUT', path, {...n, title:' Updated ',content:'Revised'})
  assert.equal(edit.title, 'Updated')
  assert.equal(edit.content, 'Revised')
  assert.equal(edit.version, 2)
  await client('DELETE', path, undefined, 204)
  await client('GET',path,undefined,404)
  await client('DELETE',path,undefined,404)
  assert.deepEqual(await client('GET'), [])
})
test('Reject blank, missing, malformed and oversized input', async () => {
  for (const fields of [{title:'   '},{content:'\n'},{content:42},{title:'x'.repeat(101)},
    {content:'x'.repeat(10001)},{color:'greenish'},{label:'x'.repeat(29)},{pinned:'1'}]) {
    await client('POST', '', {...draft,...fields}, 400)
  }
  await client('POST','',{},400)
  await client('GET','/abc',undefined,400)
  await client('PUT','/9999',draft,404)
  assert.deepEqual(await client('GET'), [])
})
test('Independent browsers cannot see, update or delete each other’s notes', async () => {
  const guest = browser()
  const n = await client('POST', '', draft, 201)
  assert.deepEqual(await guest('GET'), [])
  for (const method of ['GET','PUT','DELETE']) {
    await guest(method, '/'+n.id, method === 'PUT' ? draft : undefined, 404)
  }
  assert.deepEqual(await client('GET','/'+n.id),n)
})
test('Pinned first, and stale updates/deletes return conflict', async () => {
  const pin = await client('POST','',{...draft,pinned:true},201)
  await client('POST','',draft,201)
  assert.equal((await client('GET'))[0].id,pin.id)
  await client('PUT','/'+pin.id,{...pin,content:'Newer'})
  await client('PUT','/'+pin.id,pin,409)
  await client('DELETE','/'+pin.id+'?version=1',undefined,409)
  assert.equal((await client('GET','/'+pin.id)).content,'Newer')
})
test('A database and server restart preserve edits', async () => {
  const notes = await client('GET')
  assert.ok(notes.length)
  await stop()
  await start(true)
  assert.deepEqual(await client('GET'),notes)
})
test('First visit seeds examples once, and deleting all notes keeps the notebook empty', async () => {
  const fresh = browser()
  const notes = await fresh('GET')
  assert.equal(notes.length, 6)
  for (const n of notes) await fresh('DELETE','/'+n.id,undefined,204)
  assert.deepEqual(await fresh('GET'),[])
})

test('Existing notes keep their picture, even after a colour change', async () => {
  const user = browser()
  const music = (await user('GET')).find(note => note.color === 'rose')
  assert.equal(music.picture, null)
  const path = '/' + music.id
  const updated = await user('PUT',path,{...draft,color:'berry',version:1})
  assert.equal(updated.picture,'headphones')
  const custom = await user('PUT',path,{...updated,color:'#143a8B',picture:'plant'})
  assert.equal(custom.picture,'plant')
  assert.equal(custom.color,'#143a8B')
  await stop()
  await start(true)
  assert.deepEqual(await user('GET',path),custom)
  const plain = await user('PUT',path,{...custom,picture:'none'})
  assert.equal(plain.picture,'none')
})

test('Invalid picture and colour values are rejected', async () => {
  for (const extra of [{picture:'https://example.com/a.jpg'}, {picture:'not a drawing'},
    {picture:'data:image/png;base64,YWJj'}, {picture:23},{color:'#abcdef00'}, {color:'bad()'}]) {
    await client('POST','',{...draft,...extra},400)
  }
})

test('Photos survive pinning, stay private and are removed on replacement or deletion', async () => {
  const user = browser()
  const other = browser()
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const n = await user('POST','',{...draft,picture:png},201)
  const path = '/' + n.id
  const url = path + '/picture?key=' + n.picture
  assert.match(n.picture,/^photo-.+\.png$/)
  await other('GET',url,undefined,404)
  await other('POST','',{...draft,picture:n.picture},400)
  const pinned = await user('PUT',path,{...n,pinned:true})
  assert.equal(pinned.picture,n.picture)
  await user('PUT',path,{...n,picture:'none'},409)
  assert.ok(await db.photos.get(n.picture))
  const newer = await user('PUT',path,{...pinned,picture:png})
  assert.notEqual(newer.picture,n.picture)
  assert.equal(await db.photos.get(n.picture),undefined)
  await user('GET',url,undefined,404)
  await user('DELETE',path,undefined,204)
  assert.equal(await db.photos.get(newer.picture),undefined)
})


test('Two visits to one notebook have the same draft scope, different notebooks do not', async () => {
  const first = await fetch(base)
  const cookie = first.headers.get('set-cookie').split(';')[0]
  const scope = first.headers.get('x-draft-scope')
  const repeated = await fetch(base, { headers: {cookie} })
  const guest = await fetch(base)
  assert.ok(scope)
  assert.notEqual(scope, cookie.split('=')[1])
  assert.equal(repeated.headers.get('x-draft-scope'), scope)
  assert.notEqual(guest.headers.get('x-draft-scope'), scope)
  await Promise.all([first.json(), repeated.json(), guest.json()])
})

test('Recover labelled drafts independently and clear only the saved or discarded edit', t => {
  const existing = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (existing) Object.defineProperty(globalThis, 'localStorage', existing)
    else delete globalThis.localStorage
  })
  const storage = Object.create({
    getItem(key) { return this[key] },
    setItem(key, value) { this[key] = value },
    removeItem(key) { delete this[key] }
  })
  Object.defineProperty(globalThis, 'localStorage', {value:storage, configurable:true})
  const first = draftKey('here'), other = draftKey('here')
  const note = {...draft, label:'复习', picture:'books', pinned:true}
  assert.ok(storeDraft(first, note))
  assert.ok(storeDraft(other, {...note, title:'Another tab'}))
  assert.equal(readDrafts('here').length, 2)
  assert.deepEqual(readDrafts('elsewhere'), [])
  assert.ok(storeDraft(other, null))
  const [saved] = readDrafts('here')
  assert.deepEqual(recoverNote(saved.note, []).note, note)
  assert.ok(storeDraft(first, null))
  assert.deepEqual(readDrafts('here'), [])
  storage[first] = JSON.stringify({note, time:0})
  assert.deepEqual(readDrafts('here'), [])
  assert.equal(storage[first], undefined)
  Object.defineProperty(globalThis, 'localStorage', {get() { throw Error('blocked') }, configurable:true})
  assert.equal(storeDraft(first, note), false)
  assert.deepEqual(readDrafts('here'), [])
})

test('An interrupted edit can be saved, but an out-of-date draft is a copy', async () => {
  const user = browser()
  const saved = await user('POST','',{...draft, picture:'books'},201)
  const edit = {...saved, label:'Study', content:'Revision notes'}
  const resumed = recoverNote(edit, [saved])
  assert.equal(resumed.note.id, saved.id)
  assert.equal(resumed.current.label, 'Test')
  const changed = await user('PUT','/'+saved.id,resumed.note)
  assert.equal((await user('GET','/'+saved.id)).label,'Study')
  for (const notes of [[changed], []]) {
    const recovered = recoverNote({...edit, picture:'photo-old.png'}, notes)
    assert.equal(recovered.asCopy, true)
    assert.equal(recovered.note.id, undefined)
    assert.equal(recovered.note.picture, 'none')
    assert.equal(recovered.note.content, 'Revision notes')
  }
})
