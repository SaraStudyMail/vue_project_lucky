<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'

const props = defineProps({
  /** สามารถส่ง path เองได้ เช่นจาก vue-router หรือปล่อยว่างให้อ่านจาก window.location */
  missingPath: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['go-home', 'go-back'])

// Refs
const stageRef = ref(null)
const canvasRef = ref(null)
const heroMeasureRef = ref(null)
const heroVisualRef = ref(null)
const primaryBtnRef = ref(null)
const secondaryBtnRef = ref(null)
const cursorRef = ref(null)

// UI State
const currentPath = computed(() => {
  if (props.missingPath) return props.missingPath
  if (typeof window !== 'undefined') return window.location.pathname || '/unknown'
  return '/unknown'
})

const hasFinePointer = ref(false)
const cursorMode = ref('default') // 'default' | 'link' | 'hero'
const coordsText = ref('X 0000 / Y 0000')
const liveTime = ref('00:00:00')
const copied = ref(false)
const pulseCount = ref(0)
const isGlitching = ref(false)

// Scramble Decode Text
const finalStatus = 'SIGNAL LOST — ERR_404'
const finalHeading = 'หลงทางในมิติข้อมูล'
const finalSub = 'หน้าที่คุณกำลังค้นหาอาจถูกย้าย ลบออก หรือไม่เคยมีอยู่จริงบนเซิร์ฟเวอร์นี้'

const decodedStatus = ref(finalStatus)
const decodedHeading = ref(finalHeading)

const GLYPHS = '█▓▒░/\\#01X+*<>_'
let timers = []

function scrambleText(targetRef, finalText, duration = 900) {
  const start = performance.now()
  const length = finalText.length

  function step(now) {
    const progress = Math.min((now - start) / duration, 1)
    let out = ''
    for (let i = 0; i < length; i++) {
      const char = finalText[i]
      if (char === ' ' || char === '—') {
        out += char
      } else if (i / length < progress * 1.08) {
        out += char
      } else {
        out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
      }
    }
    targetRef.value = out
    if (progress < 1) {
      const id = requestAnimationFrame(step)
      timers.push(id)
    } else {
      targetRef.value = finalText
    }
  }
  const id = requestAnimationFrame(step)
  timers.push(id)
}

function triggerGlitchBurst() {
  pulseCount.value++
  isGlitching.value = true
  scrambleText(decodedStatus, finalStatus, 520)
  setTimeout(() => {
    isGlitching.value = false
  }, 360)
}

async function copyPath() {
  try {
    await navigator.clipboard.writeText(window.location.origin + currentPath.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1600)
  } catch {
    copied.value = false
  }
}

function handleGoHome() {
  emit('go-home')
  // Fallback กรณีไม่ได้ส่ง listener @go-home จาก vue-router
  if (typeof window !== 'undefined' && !hasListener('onGoHome')) {
    window.location.href = '/'
  }
}

function handleGoBack() {
  emit('go-back')
  if (typeof window !== 'undefined' && !hasListener('onGoBack')) {
    if (window.history.length > 1) window.history.back()
    else window.location.href = '/'
  }
}

import { getCurrentInstance } from 'vue'
const instance = getCurrentInstance()
function hasListener(propName) {
  return Boolean(instance?.vnode?.props?.[propName])
}

// Magnetic Button Helper
function moveMagnetic(e, elRef, strength = 0.28) {
  const el = elRef.value
  if (!el || !hasFinePointer.value) return
  const rect = el.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const dx = (e.clientX - cx) * strength
  const dy = (e.clientY - cy) * strength
  el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`
}

function resetMagnetic(elRef) {
  const el = elRef.value
  if (!el) return
  el.style.transform = 'translate3d(0px, 0px, 0px)'
}

// Live Clock
let clockInterval = null
function updateClock() {
  const now = new Date()
  liveTime.value = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

// Canvas Physics & Spotlight Engine
let rafId = null
let ctx = null
let width = 0
let height = 0
let dpr = 1
let dots = []
let ripples = []

const pointer = {
  x: 0,
  y: 0,
  tx: 0, // target
  ty: 0,
  vx: 0,
  vy: 0,
  active: false
}

const spot = {
  x: 0,
  y: 0,
  r: 0,
  targetR: 150
}

function initCanvas() {
  const canvas = canvasRef.value
  if (!canvas) return
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  width = window.innerWidth
  height = window.innerHeight
  canvas.width = Math.floor(width * dpr)
  canvas.height = Math.floor(height * dpr)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`

  ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  // สร้างเมทริกซ์จุด
  const spacing = width < 640 ? 40 : 48
  const cols = Math.ceil(width / spacing) + 1
  const rows = Math.ceil(height / spacing) + 1
  const offsetX = (width - (cols - 1) * spacing) / 2
  const offsetY = (height - (rows - 1) * spacing) / 2

  dots = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bx = offsetX + c * spacing
      const by = offsetY + r * spacing
      dots.push({ bx, by, x: bx, y: by, vx: 0, vy: 0, energy: 0 })
    }
  }

  if (!pointer.active) {
    pointer.x = pointer.tx = width / 2
    pointer.y = pointer.ty = height / 2
    spot.x = width / 2
    spot.y = height / 2
  }
}

function spawnRipple(x, y, power = 1) {
  ripples.push({
    x,
    y,
    radius: 0,
    speed: 13.5,
    strength: power
  })
}

function onPointerMove(e) {
  pointer.active = true
  pointer.tx = e.clientX
  pointer.ty = e.clientY
  const px = String(Math.round(e.clientX)).padStart(4, '0')
  const py = String(Math.round(e.clientY)).padStart(4, '0')
  coordsText.value = `X ${px} / Y ${py}`
}

function onPointerDown(e) {
  spawnRipple(e.clientX, e.clientY, 1.15)
}

function onHeroClick(e) {
  spawnRipple(e.clientX, e.clientY, 1.8)
  triggerGlitchBurst()
}

function onPointerLeave() {
  pointer.active = false
}

let prefersReducedMotion = false

function animate(time) {
  if (!ctx) return

  // กรณีมือถือ / ยังไม่ได้ขยับเมาส์ -> ให้แสงลอยวนเบาๆ อัตโนมัติ
  if (!pointer.active && !prefersReducedMotion) {
    const t = time * 0.0007
    pointer.tx = width * 0.5 + Math.cos(t) * Math.min(width * 0.24, 240)
    pointer.ty = height * 0.44 + Math.sin(t * 1.35) * Math.min(height * 0.14, 110)
    spot.targetR = width < 640 ? 110 : 155
  } else if (cursorMode.value === 'hero') {
    spot.targetR = width < 640 ? 130 : 210
  } else {
    spot.targetR = width < 640 ? 110 : 160
  }

  // Smooth interpolation + velocity tracking
  const prevX = pointer.x
  const prevY = pointer.y
  pointer.x += (pointer.tx - pointer.x) * 0.12
  pointer.y += (pointer.ty - pointer.y) * 0.12
  pointer.vx = pointer.x - prevX
  pointer.vy = pointer.y - prevY

  const speed = Math.hypot(pointer.vx, pointer.vy)

  // เคลื่อน Custom Cursor แบบ 120fps ไม่ผ่าน Vue Reactivity
  if (cursorRef.value && hasFinePointer.value) {
    cursorRef.value.style.transform = `translate3d(${pointer.tx}px, ${pointer.ty}px, 0) translate(-50%, -50%)`
  }

  // อัปเดต Spotlight บนตัวเลข 404
  spot.x += (pointer.x - spot.x) * 0.2
  spot.y += (pointer.y - spot.y) * 0.2
  spot.r += (spot.targetR - spot.r) * 0.12

  if (heroMeasureRef.value && heroVisualRef.value) {
    const rect = heroMeasureRef.value.getBoundingClientRect()
    const localX = spot.x - rect.left
    const localY = spot.y - rect.top
    const nx = (pointer.x / width - 0.5) * 2
    const ny = (pointer.y / height - 0.5) * 2
    const chroma = Math.min(speed * 0.45, 16) + (isGlitching.value ? 14 : 0)

    heroVisualRef.value.style.setProperty('--spot-x', `${localX.toFixed(1)}px`)
    heroVisualRef.value.style.setProperty('--spot-y', `${localY.toFixed(1)}px`)
    heroVisualRef.value.style.setProperty('--spot-r', `${spot.r.toFixed(1)}px`)
    heroVisualRef.value.style.setProperty('--chroma', `${chroma.toFixed(1)}px`)
    heroVisualRef.value.style.setProperty('--shift-x', `${(nx * -8).toFixed(1)}px`)
    heroVisualRef.value.style.setProperty('--shift-y', `${(ny * -5).toFixed(1)}px`)
    heroVisualRef.value.style.setProperty('--tilt-x', `${(ny * -4).toFixed(2)}deg`)
    heroVisualRef.value.style.setProperty('--tilt-y', `${(nx * 5).toFixed(2)}deg`)
  }

  // Clear Canvas
  ctx.clearRect(0, 0, width, height)

  // Soft Ambient Spotlight Glow บนพื้นหลัง
  const glow = ctx.createRadialGradient(
    pointer.x,
    pointer.y,
    0,
    pointer.x,
    pointer.y,
    width < 640 ? 220 : 380
  )
  glow.addColorStop(0, 'rgba(212, 255, 0, 0.085)')
  glow.addColorStop(0.45, 'rgba(212, 255, 0, 0.025)')
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)

  // Update Ripples
  const maxDiag = Math.hypot(width, height)
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i]
    r.radius += r.speed
    r.strength *= 0.962

    // วาดวงคลื่นบาง ๆ
    ctx.beginPath()
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(212, 255, 0, ${(r.strength * 0.22).toFixed(3)})`
    ctx.lineWidth = 1
    ctx.stroke()

    if (r.strength < 0.02 || r.radius > maxDiag) {
      ripples.splice(i, 1)
    }
  }

  // Physics Update + Draw Dots
  const influenceRadius = width < 640 ? 130 : 210
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i]

    if (!prefersReducedMotion) {
      // Cursor Repulsion
      const dx = d.x - pointer.x
      const dy = d.y - pointer.y
      const dist = Math.hypot(dx, dy)
      if (dist < influenceRadius && dist > 0.01) {
        const force = (1 - dist / influenceRadius) ** 2
        const push = force * 3.8
        d.vx += (dx / dist) * push
        d.vy += (dy / dist) * push
        d.energy = Math.max(d.energy, force)
      }

      // Ripple Wave Push
      for (let j = 0; j < ripples.length; j++) {
        const r = ripples[j]
        const rdx = d.x - r.x
        const rdy = d.y - r.y
        const rDist = Math.hypot(rdx, rdy)
        const band = 44
        if (Math.abs(rDist - r.radius) < band && rDist > 0.01) {
          const wave = (1 - Math.abs(rDist - r.radius) / band) * r.strength
          d.vx += (rdx / rDist) * wave * 4.5
          d.vy += (rdy / rDist) * wave * 4.5
          d.energy = Math.max(d.energy, Math.min(wave * 1.1, 1))
        }
      }

      // Spring back home
      d.vx += (d.bx - d.x) * 0.065
      d.vy += (d.by - d.y) * 0.065
      d.vx *= 0.78
      d.vy *= 0.78
      d.x += d.vx
      d.y += d.vy
      d.energy *= 0.92
    }

    const e = d.energy
    const size = 1.2 + e * 2.1
    if (e > 0.08) {
      // เปลี่ยนสีเป็น Acid Lime เมื่อโดนแรงกระทำ
      ctx.fillStyle = `rgba(212, 255, 0, ${(0.22 + e * 0.72).toFixed(3)})`
    } else {
      ctx.fillStyle = 'rgba(244, 243, 239, 0.16)'
    }

    ctx.beginPath()
    ctx.arc(d.x, d.y, size, 0, Math.PI * 2)
    ctx.fill()
  }

  // เส้น Crosshair บาง ๆ ตรงจุดศูนย์กลางแสง
  if (pointer.active) {
    ctx.strokeStyle = 'rgba(212, 255, 0, 0.11)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(pointer.x - 16, pointer.y)
    ctx.lineTo(pointer.x + 16, pointer.y)
    ctx.moveTo(pointer.x, pointer.y - 16)
    ctx.lineTo(pointer.x, pointer.y + 16)
    ctx.stroke()
  }

  rafId = requestAnimationFrame(animate)
}

onMounted(() => {
  prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  hasFinePointer.value = window.matchMedia('(pointer: fine)').matches

  updateClock()
  clockInterval = setInterval(updateClock, 1000)

  initCanvas()
  scrambleText(decodedStatus, finalStatus, 950)
  scrambleText(decodedHeading, finalHeading, 1150)

  // ปล่อยคลื่นทักทายตอนเข้าหน้าเว็บ 1 ครั้ง
  setTimeout(() => {
    spawnRipple(window.innerWidth / 2, window.innerHeight * 0.44, 1.35)
  }, 260)

  window.addEventListener('resize', initCanvas)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerleave', onPointerLeave)

  rafId = requestAnimationFrame(animate)
})

onUnmounted(() => {
  cancelAnimationFrame(rafId)
  timers.forEach((id) => cancelAnimationFrame(id))
  clearInterval(clockInterval)
  window.removeEventListener('resize', initCanvas)
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerleave', onPointerLeave)
})
</script>

<template>
  <main
    ref="stageRef"
    class="not-found-stage"
    :class="{ 'has-custom-cursor': hasFinePointer }"
    @pointerdown="onPointerDown"
  >
    <!-- Interactive Dot-Grid Canvas -->
    <canvas ref="canvasRef" class="bg-canvas" aria-hidden="true"></canvas>

    <!-- Film Grain Overlay -->
    <div class="grain-overlay" aria-hidden="true"></div>

    <!-- Subtle Vignette -->
    <div class="vignette" aria-hidden="true"></div>

    <!-- Custom Magnetic Cursor (Desktop) -->
    <div
      v-if="hasFinePointer"
      ref="cursorRef"
      class="custom-cursor"
      :class="`mode-${cursorMode}`"
      aria-hidden="true"
    >
      <span v-if="cursorMode === 'hero'" class="cursor-label">PULSE</span>
      <span v-else-if="cursorMode === 'link'" class="cursor-label">↗</span>
    </div>

    <!-- Top Editorial HUD -->
    <header class="hud-top">
      <button
        type="button"
        class="brand-mark"
        @click.stop="handleGoHome"
        @mouseenter="cursorMode = 'link'"
        @mouseleave="cursorMode = 'default'"
      >
        <span class="beacon"></span>
        <span class="brand-text">SYSTEM // INDEX</span>
      </button>

      <div class="hud-meta">
        <span class="mono-dim hide-mobile">{{ coordsText }}</span>
        <span class="divider hide-mobile">/</span>
        <span class="mono-dim">{{ liveTime }}</span>
      </div>
    </header>

    <!-- Center Hero Stage -->
    <section class="hero-center">
      <!-- Status Badge -->
      <div class="status-pill">
        <span class="status-dot"></span>
        <span class="mono-text">{{ decodedStatus }}</span>
      </div>

      <!-- Giant Interactive Dual-Layer 404 -->
      <div
        ref="heroMeasureRef"
        class="hero-measure"
        @mouseenter="cursorMode = 'hero'"
        @mouseleave="cursorMode = 'default'"
        @click.stop="onHeroClick"
      >
        <div
          ref="heroVisualRef"
          class="hero-visual"
          :class="{ 'is-glitching': isGlitching }"
          role="img"
          aria-label="404 Not Found"
        >
          <!-- Base Hollow Wireframe Layer -->
          <span class="digits digits-outline" aria-hidden="true">
            4<span class="zero-italic">0</span>4
          </span>

          <!-- Chromatic Aberration Ghosts (Visible on velocity / glitch) -->
          <span class="digits digits-chroma chroma-red" aria-hidden="true">
            4<span class="zero-italic">0</span>4
          </span>
          <span class="digits digits-chroma chroma-cyan" aria-hidden="true">
            4<span class="zero-italic">0</span>4
          </span>

          <!-- Spotlight Solid Reveal Layer -->
          <span class="digits digits-fill" aria-hidden="true">
            4<span class="zero-italic accent-zero">0</span>4
          </span>
        </div>
      </div>

      <!-- Copy Block -->
      <div class="copy-block">
        <h1 class="heading-th">
          {{ decodedHeading }}
          <span class="heading-en">— page not found</span>
        </h1>
        <p class="sub-copy">{{ finalSub }}</p>

        <!-- Click-to-Copy Missing Path -->
        <button
          type="button"
          class="path-pill"
          title="คลิกเพื่อคัดลอกลิงก์"
          @click.stop="copyPath"
          @mouseenter="cursorMode = 'link'"
          @mouseleave="cursorMode = 'default'"
        >
          <span class="path-prefix">GET</span>
          <span class="path-value">{{ currentPath }}</span>
          <span class="path-status" :class="{ copied }">
            {{ copied ? 'COPIED ✓' : '404' }}
          </span>
        </button>

        <!-- Magnetic Action Buttons -->
        <div class="actions">
          <button
            ref="primaryBtnRef"
            type="button"
            class="btn btn-primary"
            @click.stop="handleGoHome"
            @pointermove="moveMagnetic($event, primaryBtnRef, 0.28)"
            @pointerleave="resetMagnetic(primaryBtnRef); cursorMode = 'default'"
            @mouseenter="cursorMode = 'link'"
          >
            <span class="btn-bg"></span>
            <span class="btn-content">
              <span>กลับสู่หน้าหลัก</span>
              <span class="btn-arrow">↗</span>
            </span>
          </button>

          <button
            ref="secondaryBtnRef"
            type="button"
            class="btn btn-secondary"
            @click.stop="handleGoBack"
            @pointermove="moveMagnetic($event, secondaryBtnRef, 0.22)"
            @pointerleave="resetMagnetic(secondaryBtnRef); cursorMode = 'default'"
            @mouseenter="cursorMode = 'link'"
          >
            <span class="btn-content">← ย้อนกลับ</span>
          </button>
        </div>
      </div>
    </section>

    <!-- Bottom HUD Strip -->
    <footer class="hud-bottom">
      <div class="hud-hint mono-dim">
        CLICK ANYWHERE TO EMIT WAVE
      </div>

      <div class="hud-right">
        <span v-if="pulseCount > 0" class="mono-accent">
          PULSE ×{{ String(pulseCount).padStart(2, '0') }}
        </span>
        <span class="mono-dim hide-mobile">LATENCY: ∞ MS</span>
      </div>
    </footer>
  </main>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600&family=Instrument+Serif:ital@1&family=JetBrains+Mono:wght@400;500&family=Syne:wght@700;800&display=swap');

.not-found-stage {
  --bg: #08080a;
  --ink: #f4f3ef;
  --ink-muted: rgba(244, 243, 239, 0.54);
  --line: rgba(244, 243, 239, 0.14);
  --accent: #d4ff00;

  position: relative;
  min-height: 100svh;
  width: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background-color: var(--bg);
  color: var(--ink);
  font-family: 'IBM Plex Sans Thai', system-ui, -apple-system, sans-serif;
  user-select: none;
  -webkit-font-smoothing: antialiased;
}

.not-found-stage.has-custom-cursor,
.not-found-stage.has-custom-cursor button {
  cursor: none;
}

/* Layers */
.bg-canvas {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

.grain-overlay {
  position: fixed;
  inset: -50%;
  z-index: 1;
  pointer-events: none;
  opacity: 0.055;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 220 220' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E");
  animation: grainShift 0.8s steps(2) infinite;
}

@keyframes grainShift {
  0% { transform: translate(0, 0); }
  25% { transform: translate(-2%, 1%); }
  50% { transform: translate(1%, -2%); }
  75% { transform: translate(-1%, -1%); }
  100% { transform: translate(2%, 1%); }
}

.vignette {
  position: fixed;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background: radial-gradient(
    ellipse at center,
    rgba(8, 8, 10, 0) 35%,
    rgba(8, 8, 10, 0.72) 100%
  );
}

/* Custom Cursor */
.custom-cursor {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 100;
  width: 14px;
  height: 14px;
  border-radius: 999px;
  border: 1.5px solid var(--accent);
  background: rgba(212, 255, 0, 0.14);
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1),
              height 0.28s cubic-bezier(0.22, 1, 0.36, 1),
              background-color 0.25s ease,
              border-color 0.25s ease;
  backdrop-filter: blur(2px);
}

.custom-cursor.mode-hero {
  width: 74px;
  height: 74px;
  background: rgba(212, 255, 0, 0.92);
  border-color: var(--accent);
  color: #08080a;
}

.custom-cursor.mode-link {
  width: 44px;
  height: 44px;
  background: rgba(244, 243, 239, 0.14);
  border-color: var(--ink);
  color: var(--ink);
}

.cursor-label {
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.1em;
}

/* HUD Bars */
.hud-top,
.hud-bottom {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: clamp(18px, 2.8vw, 32px) clamp(20px, 4vw, 48px);
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: none;
  border: none;
  color: var(--ink);
  padding: 6px 0;
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  transition: opacity 0.2s ease;
}

.brand-mark:hover {
  opacity: 0.78;
}

.beacon {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 12px rgba(212, 255, 0, 0.85);
  animation: pulseBeacon 2.2s ease-in-out infinite;
}

@keyframes pulseBeacon {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(0.75); opacity: 0.45; }
}

.hud-meta,
.hud-right {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.mono-dim {
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--ink-muted);
  text-transform: uppercase;
}

.mono-accent {
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--accent);
}

.divider {
  color: rgba(244, 243, 239, 0.2);
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
}

/* Hero Center */
.hero-center {
  position: relative;
  z-index: 10;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 12px clamp(20px, 4vw, 48px) 24px;
  text-align: center;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: rgba(16, 16, 20, 0.65);
  backdrop-filter: blur(8px);
  margin-bottom: clamp(12px, 2vh, 22px);
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ff453a;
  box-shadow: 0 0 10px rgba(255, 69, 58, 0.9);
}

.mono-text {
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.16em;
  color: var(--ink);
}

/* Giant 404 Kinetic Typography */
.hero-measure {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 18px;
  perspective: 900px;
}

.hero-visual {
  --spot-x: 50%;
  --spot-y: 50%;
  --spot-r: 150px;
  --chroma: 0px;
  --shift-x: 0px;
  --shift-y: 0px;
  --tilt-x: 0deg;
  --tilt-y: 0deg;

  position: relative;
  display: grid;
  place-items: center;
  transform: translate3d(var(--shift-x), var(--shift-y), 0)
             rotateX(var(--tilt-x))
             rotateY(var(--tilt-y));
  transition: transform 0.12s ease-out;
  will-change: transform;
}

.hero-visual.is-glitching {
  animation: glitchShake 0.34s steps(2) both;
}

@keyframes glitchShake {
  0% { filter: contrast(1.4); transform: translate3d(-4px, 2px, 0) skewX(-2deg); }
  25% { transform: translate3d(5px, -2px, 0) skewX(3deg); }
  50% { transform: translate3d(-3px, 1px, 0) skewX(-1deg); }
  75% { transform: translate3d(3px, 2px, 0) skewX(1deg); }
  100% { filter: none; transform: translate3d(0, 0, 0); }
}

.digits {
  grid-area: 1 / 1;
  font-family: 'Syne', sans-serif;
  font-weight: 800;
  font-size: clamp(5.8rem, 23vw, 18.5rem);
  line-height: 0.88;
  letter-spacing: -0.055em;
  white-space: nowrap;
  display: inline-flex;
  align-items: baseline;
}

.zero-italic {
  font-family: 'Instrument Serif', serif;
  font-style: italic;
  font-weight: 400;
  font-size: 1.09em;
  padding: 0 0.03em;
  transform: translateY(-0.02em);
}

.digits-outline {
  color: transparent;
  -webkit-text-stroke: 1.5px rgba(244, 243, 239, 0.28);
}

.digits-fill {
  color: var(--ink);
  clip-path: circle(var(--spot-r) at var(--spot-x) var(--spot-y));
  filter: drop-shadow(0 0 38px rgba(212, 255, 0, 0.12));
  will-change: clip-path;
}

.accent-zero {
  color: var(--accent);
}

.digits-chroma {
  pointer-events: none;
  opacity: 0.42;
  mix-blend-mode: screen;
  clip-path: circle(calc(var(--spot-r) * 1.12) at var(--spot-x) var(--spot-y));
}

.chroma-red {
  color: #ff2e4c;
  transform: translate3d(calc(var(--chroma) * -1), 0, 0);
}

.chroma-cyan {
  color: #00f0ff;
  transform: translate3d(var(--chroma), 0, 0);
}

/* Copy Block */
.copy-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: clamp(10px, 2vh, 22px);
  max-width: 580px;
}

.heading-th {
  margin: 0;
  font-size: clamp(1.35rem, 2.8vw, 2rem);
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.3;
  color: var(--ink);
}

.heading-en {
  font-family: 'Instrument Serif', serif;
  font-style: italic;
  font-weight: 400;
  font-size: 1.16em;
  color: var(--accent);
  margin-left: 6px;
}

.sub-copy {
  margin: 12px 0 22px;
  font-size: clamp(0.92rem, 1.3vw, 1.02rem);
  line-height: 1.65;
  color: var(--ink-muted);
  max-width: 460px;
}

/* Missing Path Pill */
.path-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: min(92vw, 480px);
  padding: 8px 10px 8px 14px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.03);
  color: var(--ink);
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  margin-bottom: 28px;
  transition: border-color 0.25s ease, background-color 0.25s ease;
}

.path-pill:hover {
  border-color: rgba(212, 255, 0, 0.55);
  background: rgba(212, 255, 0, 0.05);
}

.path-prefix {
  color: var(--accent);
  font-weight: 500;
  flex-shrink: 0;
}

.path-value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(244, 243, 239, 0.85);
}

.path-status {
  flex-shrink: 0;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 10px;
  letter-spacing: 0.08em;
  background: rgba(255, 69, 58, 0.16);
  color: #ff6b63;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.path-status.copied {
  background: rgba(212, 255, 0, 0.22);
  color: var(--accent);
}

/* Magnetic Buttons */
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.btn {
  position: relative;
  overflow: hidden;
  border-radius: 999px;
  padding: 15px 30px;
  font-family: 'IBM Plex Sans Thai', sans-serif;
  font-size: 0.96rem;
  font-weight: 500;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
              border-color 0.25s ease,
              color 0.25s ease;
  will-change: transform;
}

.btn-content {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.btn-primary {
  border: 1px solid var(--ink);
  background: var(--ink);
  color: #08080a;
}

.btn-primary .btn-bg {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: var(--accent);
  transform: translateY(102%);
  transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
}

.btn-primary:hover .btn-bg {
  transform: translateY(0);
}

.btn-primary:hover {
  border-color: var(--accent);
}

.btn-arrow {
  display: inline-block;
  font-family: 'JetBrains Mono', monospace;
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.btn-primary:hover .btn-arrow {
  transform: translate(3px, -3px);
}

.btn-secondary {
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.02);
  color: var(--ink);
  backdrop-filter: blur(8px);
}

.btn-secondary:hover {
  border-color: rgba(244, 243, 239, 0.55);
  background: rgba(255, 255, 255, 0.06);
}

/* Responsive Tweaks */
@media (max-width: 640px) {
  .hide-mobile {
    display: none;
  }

  .hud-hint {
    font-size: 10px;
  }

  .digits-outline {
    -webkit-text-stroke: 1px rgba(244, 243, 239, 0.32);
  }

  .btn {
    padding: 13px 24px;
    font-size: 0.92rem;
  }
}
</style>
