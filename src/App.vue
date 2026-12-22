<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { Plus, Search, X, Pin, Ellipsis, Trash2, LayoutGrid, List, Check, ChevronDown,
         ArrowDownWideNarrow, Pencil, NotebookPen, SearchX, CircleAlert, PinOff, Tag } from 'lucide-vue-next'
import { api } from './api.js'
import { draftKey, storeDraft, readDrafts, recoverNote } from './drafts.js'
import Sketch from './Sketch.vue'
import Appearance from './Appearance.vue'
import { isHex } from '../server/styles.js'
import { pictureOf, photoUrl, paperStyle } from './paper.js'

const notes = ref([])
const loading = ref(true)
const loadError = ref('')
const busy = ref(false)
const search = ref(null)
const query = ref('')
const pinnedOnly = ref(false)
const selectedLabel = ref('')
const view = ref('grid')
try { if (localStorage.getItem('fold-view') === 'list') view.value = 'list' } catch { /* Private mode */ }
const sort = ref('Last edited')
const menu = ref(null)
const modal = ref(null)
const mode = ref('')
const draft = ref({})
const original = ref('')
const error = ref('')
const titleInput = ref(null)
const toast = ref('')
let timer
const appearance = ref(null)
const readingPhoto = ref(false)
const recovery = ref([])
const backupStatus = ref('')
const copyNotice = ref(false)
let scope = ''
let editingKey = null

// Back up each change before the OS can unload the tab. This never calls the API.
function backup() {
  if (mode.value !== 'edit') return
  const dirty = JSON.stringify(draft.value) !== original.value
  const ok = storeDraft(editingKey, dirty ? draft.value : null)
  backupStatus.value = !dirty ? '' : ok ? 'Draft on this device' : 'Draft backup unavailable'
}
watch(draft, backup, {deep:true, flush:'sync'})

function finishEdit() {
  if (editingKey) {
    storeDraft(editingKey, null)
    recovery.value = recovery.value.filter(item => item.key !== editingKey)
  }
  editingKey = null
  backupStatus.value = ''
  modal.value.close()
  mode.value = ''
  error.value = ''
}

function finishLabel(event) {
  if (event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  event.currentTarget.blur()
}

const filtered = computed(() => {
  const term = query.value.toLowerCase().trim()
  return notes.value.filter(n => {
    const includesTerm = [n.title, n.content, n.label].some(s => s.toLowerCase().includes(term))
    return includesTerm && (!pinnedOnly.value || n.pinned) &&
      (!selectedLabel.value || n.label === selectedLabel.value)
  }).sort((a,b) => {
    if (a.pinned !== b.pinned) return b.pinned - a.pinned
    if (sort.value === 'Title A–Z') return a.title.localeCompare(b.title)
    const key = sort.value === 'Date created' ? 'created_at' : 'updated_at'
    return b[key] - a[key] || b.id - a.id
  })
})
const valid = computed(() => draft.value.title?.trim() && draft.value.content?.trim())
const hasFilters = computed(() => query.value.trim() || selectedLabel.value || pinnedOnly.value)
const labels = computed(() => [...new Set(notes.value.map(n => n.label).filter(Boolean))])

function formatDate(ms) {
  const then = new Date(ms)
  const now = new Date()
  const time = then.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
  if (now.toDateString() === then.toDateString()) return 'Today, ' + time
  now.setDate(now.getDate() - 1)
  if (now.toDateString() === then.toDateString()) return 'Yesterday, ' + time
  return then.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
}
function clearFilters() {
  query.value = ''
  selectedLabel.value = ''
  pinnedOnly.value = false
}
function setView(name) {
  view.value = name
  try { localStorage.setItem('fold-view',name) } catch { /* Optional preference */ }
}
function toggleMenu(name) { menu.value = menu.value === name ? null : name }
function closeMenu() { menu.value = null }
function message(text) {
  clearTimeout(timer)
  toast.value = text
  timer = setTimeout(() => { toast.value = '' }, 2800)
}
async function load() {
  loadError.value = ''
  try {
    const result = await api.list()
    notes.value = result.notes.map(note => ({...note, picture:pictureOf(note)}))
    scope = result.scope
    recovery.value = readDrafts(scope).filter(item => item.key !== editingKey)
  } catch {
    loadError.value = 'Could not load your notes. Check your connection and try again.'
  } finally {
    loading.value = false
  }
}

async function openNote(note, action = 'edit', saved = null) {
  if (modal.value.open || busy.value) return
  closeMenu()
  error.value = ''
  const empty = {title:'',content:'',label:'',color:'lilac',picture:'books',pinned:false}
  const resumed = saved && recoverNote(saved.note, notes.value)
  const base = resumed?.current || note || empty
  draft.value = {...(resumed?.note || base)}
  original.value = JSON.stringify(base)
  copyNotice.value = !!resumed?.asCopy
  editingKey = saved?.key || (action !== 'delete' ? draftKey(scope) : null)
  mode.value = action === 'picture' ? 'edit' : action
  if (saved) backup()
  await nextTick()
  modal.value.showModal()
  modal.value.scrollTop = 0
  if (action === 'picture') appearance.value.focusPicture()
  if (action === 'edit' && !window.matchMedia('(pointer: coarse)').matches) titleInput.value?.focus()
}
function close() {
  if (busy.value || readingPhoto.value) return
  if (mode.value === 'edit' && JSON.stringify(draft.value) !== original.value) {
    mode.value = 'discard'
    return
  }
  finishEdit()
}
function showDelete() {
  if (readingPhoto.value) return
  mode.value = 'deleteFromEditor'
  error.value = ''
}
function cancelPrompt() {
  if (mode.value === 'delete') close()
  else {
    mode.value = 'edit'
    error.value = ''
  }
}
function requestClose() {
  if (busy.value || readingPhoto.value) return
  if (mode.value === 'edit') close()
  else cancelPrompt()
}

// Use server results for IDs, timestamps and versions. Keep the draft on failure.
async function change(action, success, showResult = false) {
  if (busy.value || readingPhoto.value) return
  busy.value = true
  error.value = ''
  closeMenu()
  try {
    const result = await action()
    if (result) notes.value = [result, ...notes.value.filter(n => n.id !== result.id)]
    else notes.value = notes.value.filter(n => n.id !== draft.value.id)
    if (showResult && !filtered.value.some(n => n.id === result.id)) clearFilters()
    if (modal.value.open) finishEdit()
    message(success)
  } catch (e) {
    const reason = e.status ? e.message : 'Could not save your changes. Check your connection and retry.'
    if (modal.value.open) error.value = reason
    else message(reason)
    if ([404,409].includes(e.status)) await load()
  } finally {
    busy.value = false
  }
}
function save() {
  if (!valid.value || readingPhoto.value) return
  const note = draft.value
  if (note.id) change(() => api.update(note), 'Changes saved', true)
  else change(() => api.create(note), 'Note created', true)
}
function togglePin(note) {
  change(() => api.update({...note, pinned: !note.pinned}), note.pinned ? 'Note unpinned' : 'Note pinned')
}
function remove() { change(() => api.remove(draft.value), 'Note deleted') }
function shortcuts(e) {
  if (modal.value?.open) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && mode.value === 'edit' && !e.isComposing && e.target.type !== 'file') {
      e.preventDefault()
      save()
    }
  } else if (e.key === 'Escape') {
    closeMenu()
    if (document.activeElement === search.value) query.value = ''
  } else if ((e.key === '/' && document.activeElement !== search.value) ||
      ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
    e.preventDefault()
    search.value?.focus()
  }
}
onMounted(() => {
  load()
  window.addEventListener('pagehide', backup)
  window.addEventListener('keydown',shortcuts)
  window.addEventListener('click',closeMenu)
})
onUnmounted(() => {
  clearTimeout(timer)
  window.removeEventListener('pagehide', backup)
  window.removeEventListener('keydown',shortcuts)
  window.removeEventListener('click',closeMenu)
})
</script>

<template>
  <header>
    <div class="wrap top">
      <div class="brand"><img src="/fold.svg" width="39" height="39" alt=""/>Foldnote</div>
      <div class="search">
        <Search :size="19"/>
        <input ref="search" type="search" v-model="query" aria-label="Search notes" placeholder="Search notes…" />
        <button v-if="query" class="icon" aria-label="Clear search" @click="query = ''"><X :size="17"/></button>
        <kbd v-else>/</kbd>
      </div>
      <button class="primary new" :disabled="busy || loading || !!loadError" @click="openNote()"><Plus :size="20"/>New note</button>
    </div>
  </header>
  <main class="wrap">
    <section class="toolbar" aria-label="Notebook controls">
      <div class="heading">
        <h1>{{ query.trim() ? 'Search results' : pinnedOnly ? 'Pinned notes' : 'My notes' }}</h1>
        <span class="count" aria-live="polite">{{ filtered.length }}</span>
      </div>
      <div class="tools">
        <button class="control" :aria-pressed="pinnedOnly" @click="pinnedOnly = !pinnedOnly">
          <Pin :size="16" :fill="pinnedOnly?'currentColor':'none'"/>Pinned
        </button>
        <div class="relative">
          <button class="control" :aria-expanded="menu==='sort'" @click.stop="toggleMenu('sort')">
            <ArrowDownWideNarrow :size="18"/>{{ sort }}<ChevronDown :size="15"/>
          </button>
          <div v-if="menu==='sort'" class="popup">
            <button v-for="s in ['Last edited','Date created','Title A–Z']" :key="s" @click="sort=s">
              {{ s }} <Check v-if="sort===s" :size="16"/>
            </button>
          </div>
        </div>
        <div class="switch">
          <button v-for="v in ['grid','list']" :key="v" class="icon" :aria-label="v==='grid'?'Grid view':'List view'" :aria-pressed="view===v" @click="setView(v)">
            <component :is="v==='grid'?LayoutGrid:List" :size="18"/>
          </button>
        </div>
      </div>
    </section>
    <aside v-for="item in recovery" :key="item.key" class="recovery">
      <div><strong>Unsaved draft</strong><span>{{ item.note.title || item.note.content || 'Untitled' }}</span></div>
      <button type="button" class="control" @click="openNote(null, 'edit', item)">Resume draft</button>
    </aside>
    <button v-if="selectedLabel" class="chip" @click="selectedLabel=''"><Tag :size="15"/>{{ selectedLabel }} <X :size="15"/></button>
    <div v-if="loading" class="empty" role="status">Opening your notebook…</div>
    <div v-else-if="loadError" class="empty" role="alert">
      <CircleAlert :size="30"/><p>{{loadError}}</p><button class="control" @click="load">Try again</button>
    </div>
    <div v-else-if="!filtered.length" class="empty">
      <component :is="hasFilters?SearchX:NotebookPen" :size="36"/>
      <h2>{{ hasFilters ? 'No notes found' : 'A fresh page' }}</h2>
      <p>{{ hasFilters ? 'Try another search or clear your filters.' : 'Create your first note to get started.' }}</p>
      <button class="primary" @click="hasFilters ? clearFilters() : openNote()">{{ hasFilters?'Clear filters':'Create a note' }}</button>
    </div>
    <section v-else :class="['notes',view]" aria-label="Notes">
      <article v-for="n in filtered" :key="n.id" :class="['paper',isHex(n.color)?'custom':n.color,{raised:menu===n.id}]" :style="paperStyle(n.color)">
        <div class="card-top">
          <button v-if="n.label" class="label" :title="'Filter by '+n.label" @click="selectedLabel=n.label">
            <span class="dot"></span><span>{{n.label}}</span>
          </button>
          <div v-else class="blank"></div>
          <div class="actions">
            <button class="icon pin" :class="{active:n.pinned}" :aria-label="(n.pinned?'Unpin ':'Pin ')+n.title"
              :title="n.pinned?'Unpin note':'Pin note'" :disabled="busy" @click="togglePin(n)">
              <Pin :size="17" :fill="n.pinned?'currentColor':'none'"/>
            </button>
            <button class="icon" :aria-expanded="menu===n.id" :aria-label="'Options for '+n.title" @click.stop="toggleMenu(n.id)">
              <Ellipsis :size="20"/>
            </button>
            <div v-if="menu===n.id" class="popup">
              <button @click="openNote(n)"><Pencil :size="16"/>Edit note</button>
              <button @click="togglePin(n)"><component :is="n.pinned?PinOff:Pin" :size="16"/>{{n.pinned?'Unpin':'Pin'}} note</button>
              <button class="danger-link" @click="openNote(n,'delete')"><Trash2 :size="16"/>Delete note</button>
            </div>
          </div>
        </div>
        <div class="copy">
          <h2><button class="open" @click="openNote(n)">{{ n.title }}</button></h2>
          <p>{{n.content}}</p>
        </div>
        <time :datetime="new Date(n.updated_at).toISOString()">{{formatDate(n.updated_at)}}</time>
        <button v-if="n.picture !== 'none'" class="corner" :aria-label="'Change picture for '+n.title"
          title="Change picture" @click="openNote(n,'picture')">
          <img v-if="photoUrl(n)" :src="photoUrl(n)" alt="" loading="lazy">
          <Sketch v-else :picture="n.picture"/>
        </button>
      </article>
    </section>
  </main>

  <dialog ref="modal" :class="{small:mode!=='edit'}" aria-labelledby="dialog-title"
    @cancel.self.prevent="requestClose" @click.self="requestClose">
    <section v-if="mode==='edit'" class="editor" @paste="appearance?.onPaste($event)">
      <div class="dialog-row editor-head">
        <div>
          <h2 id="dialog-title">{{draft.id?'Edit note':'New note'}}</h2>
          <span v-if="backupStatus" class="backup-status">{{ backupStatus }}</span>
        </div>
        <div class="edit-actions">
          <button type="button" class="icon select-pin" :aria-pressed="!!draft.pinned" aria-label="Pin note" @click="draft.pinned=!draft.pinned">
            <Pin :size="19" :fill="draft.pinned?'currentColor':'none'"/>
          </button>
          <button type="button" class="icon" aria-label="Close editor" @click="close"><X :size="21"/></button>
        </div>
      </div>
      <div class="edit-panel" :inert="busy">
        <p class="copy-info" v-if="copyNotice">The original changed or was deleted. Save this draft as a new note.</p>
        <div :class="['draft',isHex(draft.color)?'custom':draft.color]" :style="paperStyle(draft.color)">
          <input class="title" ref="titleInput" v-model="draft.title" required maxlength="100" aria-label="Title" placeholder="Note title" />
          <textarea v-model="draft.content" aria-label="Content" maxlength="10000" required placeholder="Start writing…"></textarea>
          <div class="dialog-row">
            <label class="tag-field">
              <Tag :size="17"/>
              <input type="text" v-model="draft.label" aria-label="Label" autocomplete="off" autocorrect="off"
                enterkeyhint="done" maxlength="28" placeholder="Add label" @keydown.enter="finishLabel" />
            </label>
            <span class="length">{{draft.content.length}} / 10,000</span>
          </div>
          <!-- In-page buttons avoid invoking a native datalist in mobile browsers. -->
          <div v-if="labels.length" class="label-options" role="group" aria-label="Existing labels">
            <button v-for="label in labels" :key="label" type="button"
              :aria-pressed="draft.label===label" @click="draft.label = draft.label===label ? '' : label">
              {{label}}
            </button>
          </div>
        </div>
        <Appearance :busy="busy" v-model="draft" v-model:reading="readingPhoto" ref="appearance"/>
      </div>
      <p class="error" role="alert" v-if="error">{{error}}</p>
      <div class="footer">
        <button type="button" v-if="draft.id" class="icon danger-link" :disabled="busy" aria-label="Delete note" @click="showDelete"><Trash2 :size="19"/></button>
        <button type="button" class="cancel" :disabled="busy" @click="close">Cancel</button>
        <button type="button" class="primary" @click="save" :disabled="busy || readingPhoto || !valid">{{busy?'Saving…':draft.id?'Save changes':'Create note'}}</button>
      </div>
    </section>
    <div v-else-if="mode" class="confirm">
      <div class="warning"><Trash2 :size="22"/></div>
      <h2 id="dialog-title">{{mode==='discard'?'Discard changes?':'Delete note?'}}</h2>
      <p v-if="mode==='discard'">Your unsaved changes will be lost.</p>
      <p v-else>“{{draft.title}}” will be permanently deleted. This can’t be undone.</p>
      <p class="error" role="alert" v-if="error">{{ error }}</p>
      <div class="footer">
        <button class="cancel" autofocus :disabled="busy" @click="cancelPrompt">{{mode==='discard'?'Keep editing':'Cancel'}}</button>
        <button class="primary red" :disabled="busy" @click="mode==='discard' ? close() : remove()">
          {{busy?'Deleting…':mode==='discard'?'Discard':'Delete'}}
        </button>
      </div>
    </div>
  </dialog>
  <Transition><div v-if="toast" role="status" class="toast">{{toast}}</div></Transition>
</template>
