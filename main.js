const {
    app,
    BrowserWindow,
    ipcMain,
    screen,
    dialog,
    safeStorage,
    globalShortcut
} = require("electron")

const fs = require("fs")
const path = require("path")
const { execFile } = require("child_process")

if (process.platform === "linux" && process.env.DISPLAY) {
    app.commandLine.appendSwitch("ozone-platform", "x11")
    app.commandLine.appendSwitch("ignore-gpu-blocklist")
}

let autoUpdater = null
try {
    autoUpdater = require("electron-updater").autoUpdater
} catch (err) {
    console.warn("[updater] electron-updater no disponible:", err && err.message)
}


function aplicarReglasHyprland() {
    if (process.platform !== "linux") return
    if (!process.env.HYPRLAND_INSTANCE_SIGNATURE) return

    const regla =
        'hl.window_rule({ name = "asistentefinal-transparente", ' +
        'match = { class = "asistentefinal" }, ' +
        'float = true, center = false, no_blur = true, no_shadow = true, ' +
        'opacity = "1.0 override 1.0" })'

    const sinBarra =
        'hl.window_rule({ match = { class = "asistentefinal" }, ' +
        '["hyprbars:no_bar"] = true })'

    execFile("hyprctl", ["eval", regla], { timeout: 2000 }, (err) => {
        if (err) console.error("[main] hyprctl eval:", err.message)
    })
    execFile("hyprctl", ["eval", sinBarra], { timeout: 2000 }, (err) => {
        if (err) console.error("[main] hyprctl eval:", err.message)
    })
}

let win

let isExpanded = false
let tamanoBurbuja = 85

let savedPosition = {
x: null,
y: null
}

let posicionOriginal = {
x: null,
y: null
}

let pendingExpand = null

function resetearPosicion() {
    if (!win || win.isDestroyed()) return
    const p = isExpanded && savedPosition.x !== null ? savedPosition : posicionOriginal
    if (!p || p.x === null) return
    win.setPosition(Math.round(p.x), Math.round(p.y))
}

function createWindow() {

const { x: ax, y: ay, width: sw, height: sh } =
    screen.getPrimaryDisplay().workArea

const x0 = ax + sw - 125
const y0 = ay + sh - 125

win = new BrowserWindow({

    width: 85,
    height: 85,

    x: x0,
    y: y0,

    transparent: true,

    frame: false,

    backgroundColor: "#00000000",

    alwaysOnTop: true,

    skipTaskbar: true,



    webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        devTools: true
    }
})

win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || !input.control || input.alt || input.meta) return
    const k = input.key
    const z = win.webContents.getZoomFactor()
    if (k === "-" || k === "Subtract") {
        event.preventDefault()
        win.webContents.setZoomFactor(Math.max(0.25, Math.round((z - 0.1) * 100) / 100))
    } else if (k === "+" || k === "=" || k === "Add") {
        event.preventDefault()
        win.webContents.setZoomFactor(Math.min(5, Math.round((z + 0.1) * 100) / 100))
    } else if (k === "0") {
        event.preventDefault()
        win.webContents.setZoomFactor(1)
    }
})

win.setMinimumSize(85, 85)
win.setMaximumSize(85, 85)
win.setHasShadow(false)

win.loadFile("index.html")

win.once("ready-to-show", () => {
    win.show()
    setTimeout(() => {
        if (!win || win.isDestroyed() || isExpanded) return
        const [w, h] = win.getSize()
        const nx = ax + sw - 40 - w
        const ny = ay + sh - 40 - h
        const [cx, cy] = win.getPosition()
        if (cx !== nx || cy !== ny) win.setPosition(nx, ny)
        posicionOriginal = { x: nx, y: ny }
    }, 150)
})

}

app.whenReady().then(() => {
    aplicarReglasHyprland()
    createWindow()

    if (!globalShortcut.register("Control+Alt+R", resetearPosicion)) {
        console.warn("[main] no se pudo registrar Ctrl+Alt+R global")
    }

    if (autoUpdater && app.isPackaged) {
        autoUpdater.autoDownload = true
        autoUpdater.on("error", (err) => {
            console.error("[updater]", err && err.message)
        })
        autoUpdater.checkForUpdatesAndNotify().catch((err) => {
            console.error("[updater]", err && err.message)
        })
    }
})

/* =========================
MOVER VENTANA
========================= */

ipcMain.on(
"move-window",
(e, dx, dy) => {

    if (!win || win.isDestroyed()) return

    const [x, y] = win.getPosition()
    const [w, h] = win.getSize()
    const { x: ax, y: ay, width: sw, height: sh } =
        screen.getDisplayNearestPoint({ x: x + w / 2, y: y + h / 2 }).workArea

    const visible = 60
    const nx = Math.max(ax - w + visible, Math.min(x + dx, ax + sw - visible))
    const ny = Math.max(ay - h + visible, Math.min(y + dy, ay + sh - visible))

    win.setPosition(Math.round(nx), Math.round(ny))
}

)

ipcMain.on("resetear-posicion", resetearPosicion)

/* =========================
ESTILO DE CARA (burbuja mas grande para el robot)
========================= */

ipcMain.on("estilo-cara", (e, estilo) => {
    if (!win || win.isDestroyed()) return
    const size = estilo === "robot" ? 160 : 85
    tamanoBurbuja = size
    if (isExpanded) return
    const [w, h] = win.getSize()
    const [x, y] = win.getPosition()
    const nx = x + w - size
    const ny = y + h - size
    win.setMinimumSize(size, size)
    win.setMaximumSize(size, size)
    win.setBounds({ x: nx, y: ny, width: size, height: size })
})

/* =========================
EXPANDIR
========================= */

ipcMain.on(
"expandir",
(e) => {

    if (!win) return
    if (isExpanded) return

    const [x, y] =
        win.getPosition()

    savedPosition = {
        x,
        y
    }

    const { x: ax, y: ay, width: sw, height: sh } =
        screen.getDisplayNearestPoint({ x: x + 42, y: y + 42 }).workArea

    const PANEL_W = 540
    const PANEL_H = 650

    // espacio disponible a la derecha y abajo de la burbuja
    let ew = Math.round(Math.min(PANEL_W, ax + sw - 5 - x))
    let eh = Math.round(Math.min(PANEL_H, ay + sh - 5 - y))

    // si no alcanza, el panel se abre hacia el interior del monitor
    let nx = x
    let ny = y
    if (ew < PANEL_W) {
        nx = Math.round(Math.max(ax + 5, Math.min(x, ax + sw - 5 - PANEL_W)))
        ew = Math.round(Math.min(PANEL_W, ax + sw - 5 - nx))
    }
    if (eh < PANEL_H) {
        ny = Math.round(Math.max(ay + 5, Math.min(y, ay + sh - 5 - PANEL_H)))
        eh = Math.round(Math.min(PANEL_H, ay + sh - 5 - ny))
    }

    const ox = x - nx
    const oy = y - ny

    // la ventana aún NO se mueve: primero la esfera se dibuja
    // donde está la burbuja y se anuncia el desplazamiento del morph
    pendingExpand = {
        ew,
        eh,
        nx,
        ny,
        maxW: sw,
        maxH: sh
    }

    e.sender.send("expansion-size", ew, eh, ox, oy)
}

)

ipcMain.on(
"expandir-go",
() => {

    if (!win) return
    if (isExpanded) return
    if (!pendingExpand) return

    const { ew, eh, nx, ny, maxW, maxH } = pendingExpand
    pendingExpand = null

    win.webContents.setZoomFactor(1)
    win.setMinimumSize(240, 340)
    win.setMaximumSize(maxW, maxH)
    win.setBounds({ width: ew, height: eh, x: nx, y: ny })
    isExpanded = true
}

)

/* =========================
CONTRAER
========================= */

ipcMain.on(
"contraer",
(e) => {

    if (!win) return
    if (!isExpanded) return

    win.setMinimumSize(tamanoBurbuja, tamanoBurbuja)
    win.setMaximumSize(tamanoBurbuja, tamanoBurbuja)
    win.webContents.setZoomFactor(1)
    win.setBounds({
        width: tamanoBurbuja,
        height: tamanoBurbuja,
        x: Math.round(savedPosition.x),
        y: Math.round(savedPosition.y)
    })
    isExpanded = false

    // la ventana ya es una burbuja de nuevo: la renderer ancla la esfera a su esquina
    e.sender.send("collapse-done")
}

)

/* =========================
RESIZE
========================= */

ipcMain.on(
"resize-window",
(e, w, h) => {
    if (!win || !isExpanded) return
    const zoom = win.webContents.getZoomFactor()
    const [maxW, maxH] = win.getMaximumSize()
    w = Math.max(240, Math.min(Math.round(w * zoom), maxW))
    h = Math.max(340, Math.min(Math.round(h * zoom), maxH))
    let [x, y] = win.getPosition()
    // nunca salir del monitor: si no cabe, se recoloca hacia el interior
    const { x: ax, y: ay, width: sw, height: sh } =
        screen.getDisplayNearestPoint({ x: x + 42, y: y + 42 }).workArea
    x = Math.min(x, ax + sw - 5 - w)
    y = Math.min(y, ay + sh - 5 - h)
    win.setBounds({
        width: w,
        height: h,
        x: Math.round(x),
        y: Math.round(y)
    })
}

)

/* =========================
OJOS: SEGUIMIENTO GLOBAL DEL MOUSE EN TODO EL MONITOR
========================= */

let ojosTimer = null

ipcMain.on(
"ojos-activar",
() => {

    if (ojosTimer) return
    if (!win) return

    ojosTimer = setInterval(() => {

        if (!win || win.isDestroyed()) {
            clearInterval(ojosTimer)
            ojosTimer = null
            return
        }

        const p = screen.getCursorScreenPoint()

        const { x: ax, y: ay, width: sw, height: sh } =
            screen.getDisplayNearestPoint(p).workArea

        const dx = (p.x - (ax + sw / 2)) / (sw / 2)
        const dy = (p.y - (ay + sh / 2)) / (sh / 2)

        win.webContents.send("ojos-pos", dx, dy)
    }, 33)
}

)

/* =========================
DESCARGAR ARCHIVO (imagen o texto)
========================= */

ipcMain.handle(
"descargar-archivo",
async (e, { nombre, bytes, texto }) => {

    if (!win) return false

    const { canceled, filePath } = await dialog.showSaveDialog(win, {
        defaultPath: nombre || "archivo.txt"
    })

    if (canceled || !filePath) return false

    try {
        if (bytes) {
            fs.writeFileSync(filePath, Buffer.from(bytes))
        } else {
            fs.writeFileSync(filePath, texto ?? "", "utf8")
        }
        return true
    } catch (err) {
        console.error("[main] descargar-archivo:", err && err.message)
        return false
    }
}

)

/* =========================
SESIONES (guardado local cifrado)
======================== */

function rutaSesiones() {
    return path.join(app.getPath("userData"), "sesiones.bin")
}

ipcMain.handle("sesiones-cargar", () => {
    try {
        const p = rutaSesiones()
        if (!fs.existsSync(p)) return []
        const raw = fs.readFileSync(p)
        let json
        if (raw.slice(0, 4).toString("utf8") === "ENC:") {
            const buf = Buffer.from(raw.slice(4).toString("utf8"), "base64")
            json = safeStorage.decryptString(buf)
        } else {
            json = raw.toString("utf8")
        }
        const data = JSON.parse(json)
        return Array.isArray(data) ? data : []
    } catch (err) {
        console.error("[main] sesiones-cargar:", err && err.message)
        return []
    }
})

ipcMain.handle("sesiones-guardar", (e, sesiones) => {
    try {
        const p = rutaSesiones()
        fs.mkdirSync(path.dirname(p), { recursive: true })
        const json = JSON.stringify(Array.isArray(sesiones) ? sesiones : [])

        let out
        if (safeStorage.isEncryptionAvailable()) {
            const cifrado = safeStorage.encryptString(json).toString("base64")
            out = Buffer.from("ENC:" + cifrado, "utf8")
        } else {
            out = Buffer.from(json, "utf8")
        }

        const tmp = p + ".tmp"
        fs.writeFileSync(tmp, out, { mode: 0o600 })
        fs.renameSync(tmp, p)
        try { fs.chmodSync(p, 0o600) } catch { }
        return true
    } catch (err) {
        console.error("[main] sesiones-guardar:", err && err.message)
        return false
    }
})

/* =========================
API KEY (guardado local cifrado)
======================== */

function rutaApiKey() {
    return path.join(app.getPath("userData"), "apikey.bin")
}

function leerCifrado(p) {
    if (!fs.existsSync(p)) return null
    const raw = fs.readFileSync(p)
    if (raw.slice(0, 4).toString("utf8") === "ENC:") {
        return safeStorage.decryptString(Buffer.from(raw.slice(4).toString("utf8"), "base64"))
    }
    return raw.toString("utf8")
}

function escribirCifrado(p, texto) {
    fs.mkdirSync(path.dirname(p), { recursive: true })
    let out
    if (safeStorage.isEncryptionAvailable()) {
        out = Buffer.from("ENC:" + safeStorage.encryptString(texto).toString("base64"), "utf8")
    } else {
        out = Buffer.from(texto, "utf8")
    }
    const tmp = p + ".tmp"
    fs.writeFileSync(tmp, out, { mode: 0o600 })
    fs.renameSync(tmp, p)
    try { fs.chmodSync(p, 0o600) } catch { }
}

ipcMain.handle("apikey-cargar", () => {
    try {
        return leerCifrado(rutaApiKey()) || ""
    } catch (err) {
        console.error("[main] apikey-cargar:", err && err.message)
        return ""
    }
})

ipcMain.handle("apikey-guardar", (e, key) => {
    try {
        const limpia = String(key || "").trim()
        if (!limpia) {
            try { fs.unlinkSync(rutaApiKey()) } catch { }
            return true
        }
        escribirCifrado(rutaApiKey(), limpia)
        return true
    } catch (err) {
        console.error("[main] apikey-guardar:", err && err.message)
        return false
    }
})

/* =========================
CERRAR APP
========================= */

app.on("will-quit", () => {
    globalShortcut.unregisterAll()
})

app.on(
"window-all-closed",
() => {
    if (ojosTimer) {
        clearInterval(ojosTimer)
        ojosTimer = null
    }
    app.quit()
}
)

process.on("uncaughtException", (err) => {
    console.error("[main] uncaughtException:", err && err.message)
})