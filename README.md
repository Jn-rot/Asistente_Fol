<div align="center">

# Fol

**Asistente de escritorio flotante con chat, voz, imágenes y sesiones locales cifradas.**

`v1.0.5` · Electron · Groq · Whisper · Pollinations

</div>

---

## Índice

- [Descargas](#descargas)
- [Qué es Fol](#qué-es-fol)
- [Características](#características)
- [La cara de Fol](#la-cara-de-fol)
- [Inicio rápido](#inicio-rápido)
- [Configuración](#configuración)
- [Uso](#uso)
- [Desarrollo](#desarrollo)
- [Estructura](#estructura)
- [Créditos](#créditos)
- [Licencia](#licencia)

---

## Descargas

Los instaladores se publican en **GitHub Releases**.

| Plataforma | Archivo | Enlace |
| --- | --- | --- |
| Windows | `Fol-Setup-1.0.5.exe` | [Descargar](https://github.com/Jn-rot/Asistente_Fol/releases/download/v1.0.5/Fol-Setup-1.0.5.exe) |
| Linux AppImage | `Fol-1.0.5.AppImage` | [Descargar](https://github.com/Jn-rot/Asistente_Fol/releases/download/v1.0.5/Fol-1.0.5.AppImage) |
| Linux Debian | `Fol-1.0.5.deb` | [Descargar](https://github.com/Jn-rot/Asistente_Fol/releases/download/v1.0.5/Fol-1.0.5.deb) |
| Versiones | Todas | [Releases](https://github.com/Jn-rot/Asistente_Fol/releases) |

> [!NOTE]
> El ejecutable, el acceso directo y el icono de la aplicación llevan el nombre **Fol**. En Linux, el paquete `.deb` instala un lanzador visible en el menú de aplicaciones.

> [!WARNING]
> Los instaladores **no incluyen ninguna API key**. Configura una clave propia desde **Ajustes** la primera vez que abras la app.

> [!TIP]
> En Windows, el navegador o SmartScreen pueden mostrar una advertencia de “archivo no reconocido” mientras el instalador gana reputación. Si descargaste desde este repositorio, elige **Más información → Ejecutar de todas formas**. Las compilaciones firmadas digitalmente reducen esa advertencia.

---

## Qué es Fol

Fol es una ventana flotante que empieza siendo una burbuja pequeña y se transforma en un panel de chat. Conversa con modelos de Groq, dicta texto con Whisper, genera imágenes con Pollinations y guarda tus sesiones cifradas en tu equipo.

```mermaid
flowchart LR
    A[Burbuja flotante] --> B[Panel de chat]
    B --> C[Groq en streaming]
    B --> D[Whisper para voz]
    B --> E[Pollinations para imágenes]
    B --> F[Sesiones cifradas]
    B --> G[Descarga de archivos]
```

<details>
<summary>Privacidad de principio a fin</summary>

- El chat va directo a Groq; no hay servidor propio intermedio.
- Las imágenes se piden directamente a Pollinations.
- Las conversaciones y la API key se guardan cifradas con `safeStorage`.
- El archivo `config.js` está excluido de Git y de los instaladores.

</details>

---

## Características

| Área | Qué incluye |
| --- | --- |
| Interfaz | Burbuja flotante, morph a panel, barra lateral y búsqueda de sesiones |
| Chat | Respuestas en streaming mediante Groq (`openai/gpt-oss-120b`) |
| Voz | Dictado con `whisper-large-v3-turbo` y respuestas habladas opcionales |
| Imágenes | Generación vía Pollinations y descarga directa |
| Archivos | Bloques descargables generados por el asistente |
| Sesiones | Creación, eliminación y búsqueda; guardado local cifrado |
| Ajustes | API key, nombre, aspecto de la cara y preferencias visuales |
| Actualizaciones | Autoactualización desde GitHub Releases con `electron-updater` |

---

## La cara de Fol

Fol puede mostrar una cara robot con más personalidad: nombre propio, forma, colores y reacciones que siguen el estado de la conversación.

### Ajustes de la cara robot

- **Nombre:** cambia el título de la app, la barra lateral y el nombre en los mensajes.
- **Forma:** TV, cuadrado, círculo o hexágono.
- **Colores:** carcasa, borde/antena y pantalla LED.
- **Antena:** activable o desactivable.
- **Velocidad y pausa:** control del ritmo de animación.
- **Vista previa:** prueba de estados sin salir de Ajustes.

### Estados y reacciones

| Estado | Cuándo aparece |
| --- | --- |
| `idle` | Reposo |
| `thinking` | Al enviar un mensaje |
| `searching` | Al buscar conversaciones en la barra lateral |
| `listening` | Mientras el micrófono está grabando |
| `speaking` | Mientras llega la respuesta en streaming |
| `working` | Al descargar una imagen o un archivo |
| `happy` | Cuando la respuesta termina correctamente |
| `error` | Fallo de API, micrófono o transcripción |
| `sleeping` | Tras 90 segundos de inactividad; cualquier movimiento lo despierta |

---

## Inicio rápido

### Linux AppImage

```bash
chmod +x Fol-*.AppImage
./Fol-*.AppImage
```

### Linux Debian

```bash
sudo apt install ./Fol-1.0.5.deb
```

Después abre **Fol** desde el menú de aplicaciones.

### Windows

1. Descarga `Fol-Setup-1.0.5.exe`.
2. Ejecuta el instalador.
3. Si aparece SmartScreen, elige **Más información → Ejecutar de todas formas**.

> [!NOTE]
> En Windows, desinstalar Fol elimina también los chats y la clave guardada.

---

## Configuración

### API key de Groq

1. Crea una cuenta en [Groq Console](https://console.groq.com).
2. Genera una clave en **API Keys**.
3. Abre Fol y pulsa el icono de engranaje de Ajustes.
4. Pega la clave (`gsk_...`) y guárdala.

La clave queda cifrada en tu equipo y solo necesitas configurarla una vez.

<details>
<summary>Solo para desarrollo</summary>

Crea `config.example.js` como plantilla y mantén `config.js` fuera de Git:

```js
const API_KEY = "tu_clave_local"
module.exports = { API_KEY }
```

`config.js` está ignorado por Git y excluido del empaquetado.

</details>

### Respuestas en voz

El botón de altavoz junto al micrófono activa que Fol responda hablando a todos los mensajes. Cuando usas el micrófono, Fol responde en voz una vez aunque el botón esté desactivado.

Las respuestas usan las voces del sistema. Si no hay voces en español instaladas, el dictado seguirá funcionando pero no se escuchará audio. En Linux puedes instalar `speech-dispatcher` y `espeak-ng`.

---

## Uso

| Acción | Resultado |
| --- | --- |
| Clic en la burbuja | Abre el panel de chat |
| Arrastrar la burbuja | Mueve la ventana flotante |
| Arrastrar la barra superior | Mueve el panel expandido |
| Nueva conversación | Crea una sesión nueva |
| Buscador de sesiones | Filtra el historial |
| Botón de papelera | Elimina una conversación |
| Engranaje de Ajustes | API key y preferencias |
| Botón de colapso | Vuelve a la burbuja |
| `Ctrl` + `-` / `+` / `0` | Alejar, acercar y restablecer zoom |

---

## Desarrollo

```bash
git clone https://github.com/Jn-rot/Asistente_Fol.git
cd Asistente_Fol
npm install
npm start
```

| Script | Descripción |
| --- | --- |
| `npm start` | Ejecuta la app en modo desarrollo |
| `npm run dist:linux` | Genera AppImage y `.deb` |
| `npm run dist:win` | Genera instalador NSIS |
| `npm run dist` | Genera Linux y Windows |
| `npm run release` | Compila y publica en GitHub Releases |

---

## Estructura

```text
Asistente_Fol/
├── main.js                 # Electron, ventana, IPC y cifrado
├── index.html              # Burbuja, panel y ajustes
├── config.example.js       # Plantilla de API key
├── build/
│   ├── icon.svg            # Icono fuente
│   ├── icon.png            # Icono para empaquetado
│   └── icon.ico            # Icono de Windows
├── css/
│   ├── style.css           # Burbuja y morph
│   ├── claude.css          # Chat, ajustes y tema
│   └── face.css            # Expresiones
├── js/
│   ├── chat.js             # Chat, sesiones, voz y ajustes
│   ├── robot-core.js       # Renderer de la cara robot
│   └── robot-face.js       # Adaptador de animación
└── .github/workflows/      # Publicación de releases
```

---

## Créditos

- Interfaz y app: Jannel ([Jn-rot](https://github.com/Jn-rot)).
- Renderer robot basado en robot-heads, MIT © 2026 Fayaz Ahmed.

---

## Licencia

MIT © 2026 Jannel ([Jn-rot](https://github.com/Jn-rot)).
