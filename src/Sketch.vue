<script setup>
defineProps({ picture: String })
</script>

<template>
  <!-- Each drawing inherits its ink and fill from the chosen paper. -->
  <svg v-if="picture !== 'none'" class="sketch" aria-hidden="true" viewBox="0 0 120 90"
    fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <g v-if="picture==='island'">
      <path fill="var(--wash)" stroke="none" d="M34 59a22 22 0 0 1 44-2z"/>
      <path d="M30 57a22 22 0 0 1 43-4M42 31l-3-7m13 6 1-9m10 11 4-7m-33 13-7-5m1 14-8-2M9 58q26-2 65-1M17 63l27-1m-13 6h26m-13 6h13m-36 0h7m-18-6h10m46-7h8M20 41q3 0 5 3 1-4 4-5M12 29q4 0 7 3 0-4 4-6"/>
      <path fill="var(--wash)" d="M51 81q19-8 28-15 13-8 30-8l4 14q-20-1-31 5z" stroke="none"/>
      <path d="M54 79q5-5 22-11t33-6M65 81l11-3m7-4 8-2M78 67q11-21 7-39 9 15 0 37"/>
      <path fill="var(--wash)" d="M86 30Q73 16 61 29l10-2-1 3 8-1zm0 0q-17-6-24 15l7-7v3l8-8 0 3zm0 0q10-2 14 17l-6-7-1 3-4-8-2 2zm0-1q13-16 28 1l-9-3 2 4-12-3 1 3zm0-1Q84 11 67 10l9 6-4 1 9 5-3 1zm1-2q0-14 15-17l-7 7 4-1-9 10"/>
    </g>
    <g v-else-if="picture==='books'" transform="rotate(-8 65 46)">
      <path d="M29 62q-8 6-3 13l54 6 29-15-2-12-54-6z" fill="var(--wash)"/>
      <path fill="var(--bg)" d="M81 69q-4 7 0 10l26-14q-3-6 0-11z"/>
      <path d="M28 62l53 7m-49-1 15 2m17 1 3 5m21-3 15-8"/>
      <path fill="var(--bg)" d="M17 45q-5 8 1 15l57 3 26-15-1-13-56-3z"/>
      <path fill="var(--wash)" d="M17 45q-6 7 0 14l58 4q-4-5-1-14z"/>
      <path d="M74 49l26-14M23 49l1 7m6-6 1 6m7-3 23 2m6-3 1 7m11-3 16-10"/>
      <path fill="var(--bg)" d="M29 27q-6 7-1 14l51 4 30-16-1-12-51-4z"/>
      <path fill="var(--wash)" d="M29 27l50 5 29-15-51-4z"/>
      <path d="M79 32q-4 8 0 13m5-9 19-10m-18 14 11-6M35 33l15 1m0-13 26 2 9-4-23-2zM23 6l-2 8-8 2 8 2 2 8 2-8 8-2-8-2zM99 5v7m-3-4h6"/>
      <path fill="var(--wash)" d="M55 32l9 1-1 18-5-4-4 4z"/>
    </g>
    <g v-else-if="picture==='latte'" transform="rotate(7 64 44)">
      <path d="M17 78q37-3 83-1m-23 6h13M93 22l7-6m-3 13h10M29 35l-6-5m6 13-10 1"/>
      <path d="M63 23 53 6l-13 1 1 5 9-1 7 14" fill="var(--wash)"/>
      <path d="M37 28l6 45c1 7 34 8 37 1l8-46" fill="var(--bg)"/>
      <path d="M40 43q16 6 45-1l-5 32q-19 9-37-1z" fill="var(--wash)"/>
      <path d="M44 54q8-5 14 0t12 0q8-5 13-2M43 37l5-5 8 3-5 8zM61 43l2-7 9 1-1 7m5-8 5 2 4-5M48 57l2 11m24-8-2 10"/>
      <path d="M34 24q22 6 57 0v6q-28 7-57-1z" fill="var(--bg)"/>
      <path d="M36 24l5-5q21-5 45 0l4 5m-48 0q18-3 36 0m-17 38c-5-5-10 4 1 8 10-8 2-12-1-8"/>
      <path d="M90 49q5-1 6-9 1 7 6 8-5 1-6 9-1-7-6-8z"/>
    </g>
    <g v-else-if="picture==='plane'">
      <path d="M29 50c-23 6-16 33-2 19 12-11-6-16-5-3s14 18 31 7" stroke-dasharray="3 5"/>
      <path d="M16 34l12-4m-4-8 8 3m-2-14 8 8m33 51 8-6M91 8h8m-4-4v8"/>
      <path d="M25 37 108 12 81 71 63 51 48 65l-1-20z" fill="var(--wash)"/>
      <path d="M25 37 108 12 47 45zM48 65l10-20 50-33-61 33z" fill="var(--bg)"/>
      <path d="M58 45l5 6m41-35-19 42m13 8 7-4m-5 12 10 1M48 11q5 0 6-7 1 7 7 7-6 2-7 9-1-7-6-9z"/>
    </g>
    <g v-else-if="picture==='plant'">
      <path d="M18 81h68m5 0h16M62 57q1-24 9-37M59 58Q55 39 36 25M66 57q6-13 21-21M54 56q-4-7-22-12"/>
      <path d="M55 39q-1-23-30-25-3 27 30 25zm9-6q-6-25 16-29 6 16-16 29zm11 13q3-22 30-20-4 23-30 20zm-32 5Q35 33 12 40q8 19 31 11zM79 48q22-5 25 12-18 7-25-12z" fill="var(--wash)"/>
      <path d="M37 24l18 15m18-24-9 18m27 1-16 12m-49-2 17 7m48 4-12-7M77 47l-8 4"/>
      <path d="M38 56l5 21q16 8 36 0l5-21" fill="var(--wash)"/>
      <path d="M36 51q22 4 49 0v8q-20 4-49 0z" fill="var(--bg)"/>
      <path d="M46 64l2 8m4-7 1 10m15-9-1 10m7-11-1 9M98 9v11m-5-5h10"/>
    </g>
    <g v-else-if="picture==='headphones'" transform="rotate(-15 64 43)">
      <path d="M28 52C24 0 101-6 95 53l-5 0c3-49-60-43-56 0z" fill="var(--wash)"/>
      <path d="M31 41c2-25 15-29 28-30m27 17 6 12"/>
      <path d="M38 42q-18 3-12 23 2 8 18 7l4-6-3-22zM87 43q18-2 13 20-4 13-16 9l-5-5 2-23z" fill="var(--wash)"/>
      <rect x="37" y="40" width="11" height="35" rx="5" transform="rotate(-8 42 56)" fill="var(--bg)"/>
      <rect x="77" y="40" width="11" height="35" rx="5" transform="rotate(10 82 56)" fill="var(--bg)"/>
      <path d="M30 52q-2 8 3 12m61-12q3 7-3 11M10 41v-18l12-3v12m-12 9c-1-8-10-1-6 2q5 3 6-2zm12-9c0-7-10-1-7 3q6 2 7-3zM105 23V9q9 4 8 9m-8 5c0-7-10 1-6 3q6 2 6-3z"/>
      <path d="M58 47q5 0 6-8 1 8 6 8-5 1-6 8-1-7-6-8z"/>
    </g>
  </svg>
</template>
