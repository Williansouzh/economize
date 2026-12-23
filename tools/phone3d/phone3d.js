// Celular modelado em three.js com a captura na tela. Um único contexto WebGL desenha todos os
// aparelhos da página e copia o resultado para o canvas 2D de cada lugar, porque o navegador
// limita a quantidade de contextos. O mesmo arquivo é usado no portfólio e no site do Economizze.
import * as THREE from "three"

const W = 7 // largura da tela, em unidades da cena
const BEZEL = 0.2
const DEPTH = 0.5
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches

function roundedShape(w, h, r) {
  const x = -w / 2
  const y = -h / 2
  const s = new THREE.Shape()
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

function flat(w, h, r) {
  const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 24)
  const p = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5)
  return g
}

function slab(w, h, r, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(roundedShape(w - bevel * 2, h - bevel * 2, r - bevel), {
    depth: depth - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 8,
    curveSegments: 32,
  })
  g.center()
  return g
}

function canvasTexture(w, h, paint) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  paint(c.getContext("2d"), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// Captura + barra de status, na cor do topo da própria captura.
function screenTexture(img) {
  const w = img.naturalWidth
  const bar = Math.round(w * 0.085)
  return canvasTexture(w, img.naturalHeight + bar, (g) => {
    g.drawImage(img, 0, bar)
    const [r, gr, b] = g.getImageData(4, bar + 4, 1, 1).data
    g.fillStyle = `rgb(${r},${gr},${b})`
    g.fillRect(0, 0, w, bar)
    const ink = r * 0.3 + gr * 0.6 + b * 0.1 > 140 ? "#111" : "#fff"
    g.fillStyle = ink
    g.font = `700 ${bar * 0.42}px system-ui, sans-serif`
    g.textBaseline = "middle"
    g.fillText("9:41", w * 0.075, bar * 0.56)
    for (let i = 0; i < 4; i++) g.fillRect(w * 0.76 + i * bar * 0.13, bar * (0.68 - i * 0.08), bar * 0.08, bar * (0.1 + i * 0.08))
    g.strokeStyle = ink
    g.lineWidth = bar * 0.04
    g.strokeRect(w * 0.855, bar * 0.4, bar * 0.6, bar * 0.3)
    g.fillRect(w * 0.855 + bar * 0.07, bar * 0.47, bar * 0.4, bar * 0.16)
    g.fillRect(w * 0.855 + bar * 0.62, bar * 0.49, bar * 0.05, bar * 0.12)
  })
}

let shared
function studio() {
  if (shared) return shared
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.setPixelRatio(1)
  // Ambiente próprio (sem arquivo externo): sala escura com três luzes em faixa, para o metal refletir.
  const room = new THREE.Scene()
  room.background = new THREE.Color(0x30343a)
  const panel = (x, y, z, w, h, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    m.material.color.setScalar(power)
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    room.add(m)
  }
  panel(-6, 2, 4, 2, 10, 5)
  panel(7, 1, 1, 1.2, 9, 3)
  panel(0, 8, 2, 8, 3, 2.5)
  const env = new THREE.PMREMGenerator(renderer).fromScene(room, 0.04).texture

  const glare = canvasTexture(256, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h * 0.55)
    grad.addColorStop(0, "rgba(255,255,255,.22)")
    grad.addColorStop(0.42, "rgba(255,255,255,.05)")
    grad.addColorStop(0.425, "rgba(255,255,255,0)")
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  })

  const views = new Set()
  let running = false
  let last = 0
  const loop = (now) => {
    let alive = false
    if (now - last > 30) {
      last = now
      for (const v of views) if (v.visible) v.frame(now)
    }
    for (const v of views) alive ||= v.visible && !v.still(now)
    running = alive
    if (alive) requestAnimationFrame(loop)
  }
  const wake = () => {
    if (running) return
    running = true
    requestAnimationFrame(loop)
  }
  shared = { renderer, env, glare, views, wake, size: [1, 1] }
  return shared
}

function buildPhone(texture, aspect) {
  const { env, glare } = studio()
  const sw = W
  const sh = W / aspect
  const bw = sw + BEZEL * 2
  const bh = sh + BEZEL * 2
  const R = bw * 0.135
  const phone = new THREE.Group()

  const metal = new THREE.MeshStandardMaterial({ color: 0x8d9096, metalness: 1, roughness: 0.28, envMap: env })
  const back = new THREE.MeshStandardMaterial({ color: 0x1b1d21, metalness: 0.5, roughness: 0.42, envMap: env })
  phone.add(new THREE.Mesh(slab(bw + 0.14, bh + 0.14, R + 0.07, DEPTH, 0.14), metal))

  const front = DEPTH / 2
  const layer = (geometry, material, z) => {
    const m = new THREE.Mesh(geometry, material)
    m.position.z = z
    phone.add(m)
    return m
  }
  layer(flat(bw - 0.04, bh - 0.04, R - 0.02), new THREE.MeshBasicMaterial({ color: 0x030304, toneMapped: false }), front + 0.01)
  const screen = layer(flat(sw, sh, R - BEZEL), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }), front + 0.02)
  layer(new THREE.CircleGeometry(W * 0.025, 32), new THREE.MeshBasicMaterial({ color: 0x050507 }), front + 0.03).position.y =
    sh / 2 - W * 0.0425
  layer(
    flat(sw, sh, R - BEZEL),
    new THREE.MeshBasicMaterial({ map: glare, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    front + 0.04,
  )

  const rear = layer(flat(bw - 0.04, bh - 0.04, R - 0.02), back, -front - 0.01)
  rear.rotation.y = Math.PI
  const island = layer(slab(bw * 0.44, bw * 0.44, bw * 0.12, 0.3, 0.08), back, -front - 0.1)
  island.position.set(bw * 0.2, bh / 2 - bw * 0.3, -front - 0.1)
  const lensGlass = new THREE.MeshStandardMaterial({ color: 0x05070c, metalness: 0.9, roughness: 0.05, envMap: env })
  for (const [dx, dy] of [[-0.09, 0.09], [-0.09, -0.09], [0.09, 0]]) {
    for (const [radius, depth, material] of [[0.082, 0.16, metal], [0.06, 0.2, lensGlass]]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(bw * radius, bw * radius, depth, 40), material)
      lens.rotation.x = Math.PI / 2
      lens.position.set(island.position.x + bw * dx, island.position.y + bw * dy, -front - 0.2)
      phone.add(lens)
    }
  }

  const button = (x, y, h) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, h, 4, 12), metal)
    m.position.set(x, y, 0)
    phone.add(m)
  }
  button(bw / 2 + 0.04, bh * 0.17, bh * 0.09) // energia
  button(-bw / 2 - 0.04, bh * 0.22, bh * 0.06) // volume
  button(-bw / 2 - 0.04, bh * 0.13, bh * 0.06)

  return { group: phone, screen, width: bw + 0.4, height: bh + 0.14 }
}

const load = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

/**
 * Desenha celulares 3D num canvas 2D.
 * - mode "row": um aparelho por imagem (até 3), o do meio à frente.
 * - mode "single": um aparelho só; show(i) dá uma volta e troca a tela no verso.
 * `yaw` é a inclinação de repouso em radianos.
 */
export async function mountPhones(canvas, { sources, mode = "row", yaw = -0.28, pointerTarget = canvas }) {
  const imgs = await Promise.all(sources.map(load))
  const s = studio()
  const ctx = canvas.getContext("2d")
  const textures = imgs.map(screenTexture)
  const aspect = (t) => t.image.width / t.image.height
  const scene = new THREE.Scene()
  const sun = new THREE.DirectionalLight(0xffffff, 1.2)
  sun.position.set(-8, 10, 12)
  scene.add(sun, new THREE.AmbientLight(0xffffff, 0.35))

  const count = mode === "single" ? 1 : textures.length
  const phones = textures.slice(0, count).map((t) => buildPhone(t, aspect(t)))
  const gap = 1.1
  const step = (phones[0]?.width ?? W) + gap
  phones.forEach((p, i) => {
    const off = i - (count - 1) / 2
    p.base = { x: off * step, y: count > 1 && off !== 0 ? -0.9 : 0, z: off === 0 && count > 1 ? 1.2 : 0, ry: count > 1 ? -off * 0.3 + yaw * 0.4 : yaw }
    p.group.position.set(p.base.x, p.base.y, p.base.z)
    scene.add(p.group)
  })
  const fullW = phones[0].width + step * (count - 1) + 0.8
  const fullH = phones[0].height + (count > 1 ? 1.4 : 0.6)
  const camera = new THREE.PerspectiveCamera(18, 1, 1, 400)

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  let shown = 0
  let spin = null // { from: ms, to: índice, swapped }
  let dirty = 3

  const view = {
    visible: false,
    still: () => calm() && !spin && dirty <= 0,
    frame(now) {
      const cw = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2))
      const ch = Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 2))
      if (!cw || !ch) return
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw
        canvas.height = ch
      }
      if (cw > s.size[0] || ch > s.size[1]) {
        s.size = [Math.max(cw, s.size[0]), Math.max(ch, s.size[1])]
        s.renderer.setSize(s.size[0], s.size[1], false)
      }
      camera.aspect = cw / ch
      const fov = Math.tan((camera.fov * Math.PI) / 360)
      camera.position.z = Math.max(fullH / 2 / fov, fullW / 2 / fov / camera.aspect) + 2
      camera.updateProjectionMatrix()

      pointer.x += (pointer.tx - pointer.x) * 0.12
      pointer.y += (pointer.ty - pointer.y) * 0.12
      const t = calm() ? 0 : now / 1000
      let turn = 0
      if (spin) {
        const k = Math.min((now - spin.from) / 900, 1)
        turn = (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2) * Math.PI * 2
        if (!spin.swapped && turn >= Math.PI) {
          phones[0].screen.material.map = textures[spin.to]
          spin.swapped = true
        }
        if (k === 1) spin = null
      }
      phones.forEach((p, i) => {
        p.group.rotation.set(
          0.04 + pointer.y * 0.22 + Math.sin(t * 0.7 + i) * 0.025,
          p.base.ry + pointer.x * 0.45 + Math.sin(t * 0.5 + i * 2) * 0.09 + turn,
          0,
        )
        p.group.position.y = p.base.y + Math.sin(t * 0.9 + i * 1.7) * 0.16
      })

      s.renderer.setViewport(0, 0, cw, ch)
      s.renderer.setScissor(0, 0, cw, ch)
      s.renderer.setScissorTest(true)
      s.renderer.clear()
      s.renderer.render(scene, camera)
      ctx.clearRect(0, 0, cw, ch)
      ctx.drawImage(s.renderer.domElement, 0, s.size[1] - ch, cw, ch, 0, 0, cw, ch)
      dirty--
    },
  }
  s.views.add(view)

  const redraw = () => {
    dirty = 2
    s.wake()
  }
  const move = (e) => {
    if (calm() || e.pointerType !== "mouse") return
    const r = canvas.getBoundingClientRect()
    pointer.tx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width))
    pointer.ty = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / r.height))
    redraw()
  }
  const leave = () => {
    pointer.tx = pointer.ty = 0
    redraw()
  }
  pointerTarget.addEventListener("pointermove", move)
  pointerTarget.addEventListener("pointerleave", leave)
  const seen = new IntersectionObserver(([e]) => {
    view.visible = e.isIntersecting
    if (view.visible) redraw()
  }, { rootMargin: "200px" })
  seen.observe(canvas)
  const sized = new ResizeObserver(redraw)
  sized.observe(canvas)

  return {
    show(i) {
      if (i === shown || !textures[i]) return
      shown = i
      if (calm()) phones[0].screen.material.map = textures[i]
      else spin = { from: performance.now(), to: i, swapped: false }
      redraw()
    },
    dispose() {
      seen.disconnect()
      sized.disconnect()
      pointerTarget.removeEventListener("pointermove", move)
      pointerTarget.removeEventListener("pointerleave", leave)
      s.views.delete(view)
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose()
      })
      textures.forEach((t) => t.dispose())
    },
  }
}
