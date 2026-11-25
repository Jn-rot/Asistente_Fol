(function () {
  const Core = window.RobotCore
  const heads = new Map()
  const FRAME_MS = 16
  const FRAME_MS_IDLE = 33
  let last = 0
  let morphing = false

  function loop(t) {
    last = t
    if (!document.hidden) {
      heads.forEach(item => {
        const intervalo = item.core.state === "idle" || item.core.state === "sleeping" ? FRAME_MS_IDLE : FRAME_MS
        if (!item.visible || t - item.lastDraw < intervalo) return
        if (morphing && item.frozen) return
        if (item.paused && item.drawnPaused) return
        const dt = Math.min(0.08, item.lastUpdate ? (t - item.lastUpdate) / 1000 : 0)
        item.lastUpdate = t
        item.lastDraw = t
        item.drawnPaused = item.paused
        item.core.update(item.paused ? 0.016 : dt * item.speed)
        item.core.draw(item.canvas)
        item.frozen = morphing
        const dpr = Math.min(item.core.dprCap || 1, window.devicePixelRatio || 1)
        const w = item.canvas.width / dpr + "px"
        const h = item.canvas.height / dpr + "px"
        if (item.canvas.style.width !== w) item.canvas.style.width = w
        if (item.canvas.style.height !== h) item.canvas.style.height = h
      })
    }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)

  function mount(id, host, opts) {
    if (!Core || !host) return
    const old = heads.get(id)
    if (old) old.canvas.remove()
    const canvas = document.createElement("canvas")
    canvas.className = "robot-canvas"
    canvas.setAttribute("aria-hidden", "true")
    host.appendChild(canvas)
    const core = new Core.Head(opts || {})
    heads.set(id, {
      host, canvas, core,
      visible: opts ? opts.visible !== false : true,
      paused: opts ? opts.paused === true : false,
      speed: opts && opts.speed ? opts.speed : 1,
      lastDraw: 0,
      lastUpdate: 0,
      drawnPaused: false,
      frozen: false
    })
  }

  function update(id, opts) {
    const item = heads.get(id)
    if (!item || !opts) return
    if (opts.state && opts.state !== item.core.state) {
      item.core.setState(opts.state)
      item.drawnPaused = false
    }
    if (opts.shape || opts.box || opts.dprCap || typeof opts.antenna === "boolean") {
      item.core.setOptions({ shape: opts.shape, box: opts.box, dprCap: opts.dprCap, antenna: opts.antenna })
    }
    if (opts.colors) item.core.setColors(opts.colors.shell, opts.colors.trim, opts.colors.screen)
    if (typeof opts.visible === "boolean") item.visible = opts.visible
    if (typeof opts.paused === "boolean") {
      if (item.paused !== opts.paused) item.drawnPaused = false
      item.paused = opts.paused
    }
    if (typeof opts.speed === "number" && opts.speed > 0) item.speed = opts.speed
  }

  function updateAll(opts) {
    heads.forEach((_, id) => update(id, opts))
  }

  function setMorph(on) {
    const value = !!on
    if (morphing === value) return
    morphing = value
    heads.forEach(item => { item.lastDraw = 0; item.frozen = false })
  }

  function destroy(id) {
    const item = heads.get(id)
    if (!item) return
    item.canvas.remove()
    heads.delete(id)
  }

  window.RobotFace = { mount, update, updateAll, setMorph, destroy, shapes: Core ? Core.shapes : [] }
})()
