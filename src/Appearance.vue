<script setup>
import { ref, nextTick, onUnmounted } from 'vue'
import { Check, Ban, ImagePlus, Upload } from 'lucide-vue-next'
import Sketch from './Sketch.vue'
import { colors, drawings, isHex } from '../server/styles.js'
import { photoUrl, paperStyle, makeThumbnail } from './paper.js'

const draft = defineModel({required:true})
const reading = defineModel('reading', {required:true})
const props = defineProps({busy:Boolean})
const showHelp = ref(false)
const status = ref('')
let helpTimer
onUnmounted(() => clearTimeout(helpTimer))
const picker = ref(null)
const photo = ref(photoUrl(draft.value) ? draft.value.picture : null)
const error = ref('')
const custom = ref(isHex(draft.value.color) ? draft.value.color : '#d7c7ff')

function chooseColor(event) {
  custom.value = event.target.value
  draft.value.color = custom.value
}
function resetFeedback() {
  clearTimeout(helpTimer)
  showHelp.value = false
  error.value = ''
  status.value = ''
}
function select(value) {
  resetFeedback()
  draft.value.picture = value
}

// Some embedded browsers do not send either change or cancel after a tap.
// Show a fallback without blocking the native file picker or changing the note.
async function revealHelp() {
  showHelp.value = true
  await nextTick()
  picker.value?.scrollIntoView({block:'nearest'})
}
function pickerTapped() {
  clearTimeout(helpTimer)
  helpTimer = setTimeout(revealHelp, 900)
}
function pickerCancelled() {
  clearTimeout(helpTimer)
  revealHelp()
  status.value = 'Picture unchanged.'
}
async function preparePhoto(getFile) {
  if (reading.value || props.busy) return
  resetFeedback()
  reading.value = true
  try {
    const file = await getFile()
    photo.value = await makeThumbnail(file)
    select(photo.value)
    status.value = 'Photo ready. Tap ' + (draft.value.id ? 'Save changes' : 'Create note') + ' to keep it.'
  } catch (e) {
    error.value = e.message
    showHelp.value = true
  } finally {
    reading.value = false
    await nextTick()
    picker.value?.scrollIntoView({block:'nearest'})
  }
}
function choosePhoto(event) {
  const file = event.target.files?.[0]
  if (!file) return pickerCancelled()
  event.target.value = ''
  preparePhoto(() => file)
}
function onPaste(event) {
  const file = Array.from(event.clipboardData?.files ?? []).find(f => f.type.startsWith('image/'))
  if (!file || props.busy || reading.value) return
  event.preventDefault()
  preparePhoto(() => file)
}
async function readCopiedPhoto() {
  // Called only by the explicit Paste photo control. Never read clipboard text.
  try {
    const items = await navigator.clipboard.read()
    for (const item of items) {
      const type = item.types.find(t => t.startsWith('image/'))
      if (type) return await item.getType(type)
    }
  } catch {
    throw new Error('Paste is unavailable here. Try pasting into the note text.')
  }
  throw new Error('Copy a photo first. A link to a photo will not work.')
}
defineExpose({
  onPaste,
  focusPicture() {
    picker.value.focus({preventScroll:true})
    picker.value.scrollIntoView({block:'nearest'})
  }
})
</script>

<template>
  <div class="dialog-row picker-title">
    <h3>Paper colour</h3>
    <label class="pick-link custom-link">
      <span class="rainbow" :style="isHex(draft.color)?{background:draft.color}:{}"></span>
      {{isHex(draft.color)?draft.color.toUpperCase():'Custom'}}
      <input type="color" aria-label="Custom paper colour" :value="custom" @input="chooseColor" @change="chooseColor">
    </label>
  </div>
  <div class="colors" role="group" aria-label="Paper colour">
    <button type="button" v-for="c in colors" :key="c" :class="['swatch',c]"
      :title="c" :aria-label="c+' paper'" :aria-pressed="draft.color===c" @click="draft.color=c">
      <Check :size="16" v-if="c===draft.color"/>
    </button>
  </div>
  <section ref="picker" class="picture-picker" tabindex="-1" aria-label="Picture choices">
    <div class="dialog-row picker-title">
      <h3>Picture</h3>
      <label class="pick-link file-target">
        <Upload :size="15"/>{{reading?'Preparing…':photo?'Change photo':'Use my photo'}}
        <input type="file" accept="image/*" :disabled="reading || busy"
          :aria-label="photo?'Change photo':'Use my photo'"
          @click.stop="pickerTapped" @change="choosePhoto" @cancel.stop="pickerCancelled">
      </label>
    </div>
    <div class="pictures" :class="isHex(draft.color)?'custom':draft.color" :style="paperStyle(draft.color)">
      <button v-for="pic in drawings" type="button" :key="pic" :title="pic==='none'?'No picture':pic"
        :aria-label="pic==='none'?'No picture':pic" :aria-pressed="draft.picture===pic"
        :disabled="reading || busy" @click="select(pic)">
        <Ban v-if="pic==='none'" :size="20"/><Sketch v-else :picture="pic"/>
      </button>
      <button v-if="photo && draft.picture!==photo" type="button" class="photo-tile"
        :disabled="reading || busy" aria-label="Use selected photo" @click="select(photo)">
        <img :src="photoUrl({id:draft.id,picture:photo})" alt="">
      </button>
      <label v-else class="photo-tile file-target" :class="{selected:photo}">
        <img v-if="photo" :src="photoUrl(draft)" alt="">
        <ImagePlus v-else :size="21"/>
        <input type="file" accept="image/*" :disabled="reading || busy"
          :aria-label="photo?'Replace selected photo':'Upload a photo'"
          @click.stop="pickerTapped" @change="choosePhoto" @cancel.stop="pickerCancelled">
      </label>
    </div>
    <p v-if="status" class="photo-status" role="status">{{status}}</p>
    <p v-if="error" class="error" role="alert">{{error}}</p>
    <div v-if="showHelp" class="photo-help">
      <p>Gallery didn’t open? Copy an image in your Photos app, then tap <strong>Paste photo</strong>.</p>
      <button type="button" class="control" :disabled="reading || busy" @click="preparePhoto(readCopiedPhoto)">Paste photo</button>
      <p>If both options are blocked, open Foldnote in Chrome or Safari. Each browser has its own notes.</p>
    </div>
  </section>
</template>
