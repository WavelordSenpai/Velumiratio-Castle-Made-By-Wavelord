---
title: Velumiratio's Castle — Master Engineering Codex
project: Velumiratio's Castle
studio: Velumiratio Pen Studio (@velumiratio)
umbrella: WaveLord
flagship_model: Ombre Claire ($1,850 TTD)
origin: Port of Spain, Trinidad & Tobago
version: 1.1.0
updated: 2026-11-24
tags:
  - velumiratio
  - wavelord
  - threejs
  - react-19
  - gemini-genai
  - st-page-flip
  - architecture
  - postmortem
  - master-codex
aliases:
  - Velumiratio Master Codex
  - Castle Engineering Vault
---

# Velumiratio's Castle — Master Engineering Codex

> [!abstract] Executive Summary
> **Velumiratio's Castle** is a full-stack interactive luxury 3D web and mobile-ready application built by **WaveLord** for **Velumiratio Pen Studio** (`@velumiratio`, Port of Spain, Trinidad & Tobago). It combines a real-time **Three.js** gothic Renaissance study (*The Den*), a procedural **3D Fountain Pen Inspector & 3D Calligraphy Desk**, a physical corner-peel **StPageFlip Library Reader**, a multi-layer **2D Calligraphy Studio**, a **Photo/Video-to-3D Pen Scanner** powered by **Gemini Vision**, a persistent in-app **YouTube & Audio Gramophone**, a 16-channel **Trinidad & Worldwide Payment Hub**, and a draggable **Wave Pen Buddy** AI voice companion.
>
> *"Each Pen Has Its Own Imperfections. No Two Are Exactly Alike. Commissions Welcome."*

---

## Vault Navigation Map
- [[#1. System Architecture & Runtime Topology]]
- [[#2. Complete Codebase Inventory]]
- [[#3. Deep-Dive Feature Subsystems]]
- [[#4. Problems & Root-Cause Solutions Ledger]]
- [[#5. Security, Brand & Data Contracts]]
- [[#6. Deployment, Capacitor Android & PWA]]
- [[#7. AI & Developer Onboarding Rules]]

---

## 1. System Architecture & Runtime Topology

The application runs as a unified **Node.js + Express + Vite** hybrid server (`server.ts`) listening on `0.0.0.0:3000`. In development, Express mounts `vite.middlewares` in middleware mode with HMR governed by `DISABLE_HMR`; in production, it serves the compiled `dist/` SPA bundle alongside `/api/*` endpoints (with Netlify serverless parity in `netlify/functions/gemini.js`).

```mermaid
flowchart TB
    subgraph Client ["Browser / Capacitor WebView (React 19 + Tailwind CSS v4)"]
        APP["src/App.tsx\nGlobal State & Router"]
        DEN["VirtualDen3D.tsx\nThree.js Gothic Room + Time Lighting"]
        PEN["PenStudio3D.tsx\n3D Pen Inspector + 3D Calligraphy"]
        SCAN["ScanYourPen.tsx\nPhoto/Video -> 3D Pen Builder"]
        DRAW["DrawingStudio.tsx\n2D Layered Fountain Ink Engine"]
        BOOK["LibraryReader.tsx\nMIT StPageFlip + Slow Peel Scrubber"]
        GRAM["GramophonePanel.tsx\nPersistent YouTube API + HTML5 Audio"]
        BUDDY["FloatingBuddy.tsx + VoiceChatBox.tsx\nDraggable Bubble + Mic + TTS"]
        CART["CartDrawer.tsx + DebugAndReportModal.tsx\n16-Channel Checkout & Diagnostics"]
    end

    subgraph Server ["Express Server (server.ts :3000)"]
        HEALTH["GET /api/health"]
        CHAT["POST /api/gemini/chat"]
        VISION["POST /api/gemini/analyze-pen"]
        TRANS["POST /api/gemini/transcribe"]
        TTS["POST /api/gemini/tts"]
        YT["GET /api/youtube/search"]
    end

    subgraph External ["External AI & Media Services"]
        GEM1["@google/genai v1\ngemini-4-hydrogen"]
        GEM2["@google/genai v1beta\ngemini-3.5-transcribe & gemini-3.8-flash-lite-tts"]
        YTS["YouTube Search & IFrame API"]
    end

    APP --> DEN & PEN & SCAN & DRAW & BOOK & GRAM & BUDDY & CART
    SCAN -->|Base64 Image| VISION --> GEM1
    BUDDY -->|Chat Prompt| CHAT --> GEM1
    BUDDY -->|Audio Blob| TRANS --> GEM2
    TRANS -.->|404 Fallback| GEM1
    BUDDY -->|Read Aloud| TTS --> GEM2
    GRAM -->|Query| YT --> YTS
```

> [!info] Design Philosophy
> Every visual instrument (fountain pens, leather books, candle sconces, gothic arched windows, mahogany furniture) is **procedurally constructed in TypeScript/Canvas/Three.js** rather than relying on fragile external `.glb` downloads, eliminating network 404 stalls and keeping bundle weight predictable on mobile connections.

---

## 2. Complete Codebase Inventory

| File | Responsibility | Key Exports / Contracts |
| :--- | :--- | :--- |
| `server.ts` | Unified Express + Vite server & API proxy | `/api/health`, `/api/gemini/{chat,analyze-pen,transcribe,tts}`, `/api/youtube/search` |
| `netlify/functions/gemini.js` | Production Netlify serverless mirror for Gemini chat & pen vision | `handler(event)` |
| `src/App.tsx` | Top-level SPA state, cart, persistent audio, modal orchestration | `App`, `VALID_SECTIONS` |
| `src/types.ts` | Canonical TypeScript domain models | `PenModel`, `LibraryBook`, `CartItem`, `MusicTrack`, `AdminPaymentLinks` |
| `src/data/catalog.ts` | Pen catalog (*Ombre Claire* `$1,850 TTD`), books, admin emails, quotes | `INITIAL_PENS`, `LIBRARY_BOOKS`, `ADMIN_EMAILS`, `STUDIO_BRAND`, `TTD_PER_USD` |
| `src/three/buildPenMesh.ts` | Procedural Three.js pen builder + `RoomEnvironment` PMREM + WebGL heuristic | `buildPenAssembly()`, `detectSoftwareWebGL()`, `applyStudioEnvironment()` |
| `src/three/buildBookMesh.ts` | 3D spine & cover `CanvasTexture` generator for bookshelf volumes | `buildInteractiveBookMesh()` |
| `src/components/VirtualDen3D.tsx` | 360-degree Three.js study room with time-of-day atmosphere & hotspots | `VirtualDen3D` |
| `src/components/PenStudio3D.tsx` | 3D pen disassembly, finish/nib switcher & 3D table calligraphy | `PenStudio3D` |
| `src/components/DrawingStudio.tsx` | 2D layered ink engine with velocity-width nib physics & atomic undo/redo | `DrawingStudio` |
| `src/components/LibraryReader.tsx` | Interactive StPageFlip folio reader + Slow Peel scrubber + PDF upload | `LibraryReader` |
| `src/components/GramophonePanel.tsx` | Persistent YouTube IFrame API player + backend search + audio uploader | `GramophonePanel`, `extractYouTubeId()` |
| `src/components/FloatingBuddy.tsx` | Screen-space draggable Wave Buddy bubble with quadrant-aware menu | `FloatingBuddy` |
| `src/components/VoiceChatBox.tsx` | MediaRecorder + Gemini audio transcription + Web Speech fallback + TTS | `VoiceChatBox` |
| `src/components/ScanYourPen.tsx` | Admin photo/video uploader + Gemini Vision -> live 3D pen reconstruction | `ScanYourPen` |
| `src/components/CartDrawer.tsx` | Study Bag & 16-method Payment Hub (WaveLord / Avinash profiles) | `CartDrawer`, `getCartItemKey()` |
| `src/components/DebugAndReportModal.tsx` | Settings, Admin Payment Editor, Debug Console, Bug Mailer & Codex Export | `DebugAndReportModal` |
| `src/components/CommissionsSection.tsx` | Bespoke pen commission request form + live 4-stage pipeline tracker | `CommissionsSection` |
| `src/components/GothicCrest.tsx` | Vector Blackletter `W` monogram, Tiny Castle etching, Book Cover UI | `GothicWMonogram`, `TinyCastleSketch`, `BookCoverArt` |
| `src/components/SceneErrorBoundary.tsx` | React Error Boundary isolating WebGL errors from app shell | `SceneErrorBoundary` |
| `src/utils/errorLogger.ts` | Pub/sub diagnostic ring buffer (20 events) & global error interceptor | `addDebugLog()`, `getDebugSnapshot()`, `installGlobalErrorHandlers()` |

---

## 3. Deep-Dive Feature Subsystems

### 3.1 Procedural 3D Pen & Nib Geometry (`src/three/buildPenMesh.ts`)
- **Barrel, Grip Section, Cap**: Generated using smooth `THREE.LatheGeometry` profiles parameterized by `bodyShape` (`'rounded'`, `'flat-top'`, `'slim'`, `'thick'`), `radiusScale`, and `lengthMm`.
- **Curved Fountain Pen Nib**: Built via `THREE.Shape` with quadratic/cubic Bezier shoulders, a punched circular `breatherHole` path, extruded (`ExtrudeGeometry`), and then **cylindrically wrapped** in vertex space (`angle = x / wrapRadius`) with longitudinal tip droop, an ink slit mesh, and an iridium tipping pellet.
- **Physical Materials**: Multi-coat lacquer (`MeshPhysicalMaterial` with `clearcoat: 0.95`), brushed anisotropic gold/rhodium trim rings (`anisotropy: 0.65`), and a converter glass reservoir (`transmission: 0.78` on hardware GPUs; graceful `transparent` fallback on software WebGL or mobile).

### 3.2 3D Virtual Den & Time-of-Day Atmosphere (`src/components/VirtualDen3D.tsx`)
- **Grounded Architecture**: Every piece of furniture sits flush on `y = 0` with explicit legs/plinths, stretchers, and soft `CanvasTexture` contact shadow discs beneath tables, armchairs, bookshelf, and gramophone.
- **Gothic Arched Window & Dynamic Sky**: Built using `THREE.Shape` arches with iron mullions, burgundy velvet drapes, a warm interior light shaft cone, and a runtime sky dome/backdrop texture reflecting **Day**, **Evening**, **Night**, or **Auto (Local Clock)** (automatically reading `new Date().getHours()`).
- **Safe Navigation State Machine**: Distinguishes click-taps (`pointerDistance < 8px`) from camera orbit drags so users can walk up to the shelf, orbit 360 degrees around the room, and inspect individual book spines before pulling a book open.
- **GPU Yield**: Pauses heavy frame loops automatically whenever `isModalOpen` is `true` (e.g., while reading a book or browsing YouTube in the Gramophone).

### 3.3 Tactile Book Reading Engine (`src/components/LibraryReader.tsx`)
- Uses **MIT `page-flip` (`PageFlip`)** inside a `requestAnimationFrame` mount guard so opening a book never drops frames.
- **Viewport-Fitted Pagination**: `paginateBookForFontSize()` dynamically slices text into pages sized to the active font size (`12px–22px`), completely eliminating inner scrollbars inside pages.
- **Opaque Antique Paper Stack**: Multi-layered CSS gradients + subtle ruled fiber grain + spine inset shadows prevent washed-out transparency during page flips.
- **Interactive Slow Peel Scrubber**: A bottom drag track feeds normalized coordinates directly into `pageFlip.getFlipController().fold({ x, y })`, letting users slowly peel back a corner millimeter-by-millimeter on desktop or mobile touch.

### 3.4 3D Calligraphy Desk & 2D Ink Studio (`PenStudio3D.tsx` & `DrawingStudio.tsx`)
- **Write in 3D**: Raycasts pointer coordinates onto the 3D parchment plane UV map, smooths raw input via **Exponential Moving Average (EMA)** (`0.35 * prev + 0.65 * raw`), interpolates **Quadratic Bezier splines**, stamps a `-35deg` angled calligraphy nib ellipse scaled inversely by stroke velocity (`speedFactor`), and pins the live 3D pen nib tip marker cleanly to world coordinates with velocity tilt.
- **2D Layered Studio**: Supports 5 tools (`fountain`, `brush`, `pencil`, `eraser`, `fill`), iterative stack-based scanline flood fill (`Uint8Array` visited mask), Ivory/Obsidian cotton-rag paper toggle, zoom, multi-layer visibility, and **atomic layer+pixel Undo/Redo snapshots**.

---

## 4. Problems & Root-Cause Solutions Ledger

> [!bug] Problem 1: Inverted Vertical Dragging on Wave Pen Buddy (`FloatingBuddy.tsx`)
> - **Symptom**: Dragging the floating Wave Buddy bubble *upward* moved it *downward*, and dragging *downward* moved it *upward*; dragging near screen edges could clip the popup menu off-screen.
> - **Root Cause**: The component tracked pointer deltas using screen-space top-down `e.clientY` (`offsetY = e.clientY - pos.y; nextY = e.clientY - offsetY`), **but applied `pos.y` to CSS `bottom: ${pos.y}px`**, inverting the Y-axis. Meanwhile the popup used static `bottom-20 left-0`.
> - **Solution**: Migrated `pos` strictly to top-left viewport coordinates (`left: ${pos.x}px`, `top: ${pos.y}px`), initialized cleanly near bottom-left (`window.innerHeight - 134`), added `clampBuddyPosition()` on move and `window.resize`, handled `onPointerCancel`, and added **quadrant-aware menu anchoring** (`top-16` vs `bottom-16`, `right-0` vs `left-0`).

> [!bug] Problem 2: Gemini Audio Transcription `404 NOT_FOUND` on `v1` (`server.ts`)
> - **Symptom**: Voice transcription threw `{"error":{"code":404,"message":"models/gemini-3.5-transcribe is not found for API version v1"}}`.
> - **Root Cause**: `@google/genai@^3.6.1` defaults `apiVersion` to `'v1'`, whereas `gemini-3.5-transcribe` and `gemini-3.8-flash-lite-tts` are hosted on `'v1beta'`.
> - **Solution**: Parameterized `getAiClient(apiVersion?)` in `server.ts`, routed `/api/gemini/transcribe` and `/api/gemini/tts` to `getAiClient('v1beta')`, and added an automatic `404/NOT_FOUND` fallback in `/api/gemini/transcribe` to `gemini-4-hydrogen` on `v1`.

> [!bug] Problem 3: Software WebGL GPU Lockups & Canvas Upload Stalls (`PenStudio3D.tsx`, `VirtualDen3D.tsx`)
> - **Symptom**: Browser preview environments without hardware GPUs (`SwiftShader` / `llvmpipe`) froze or crashed WebGL during 3D drawing and environment rendering.
> - **Root Cause**: Default `mipmap` regeneration on dynamic `CanvasTexture` uploads + unthrottled `requestAnimationFrame` saturated the software rasterizer; transmission shaders (`MeshPhysicalMaterial.transmission`) doubled scene render passes.
> - **Solution**: Added `detectSoftwareWebGL()` + explicit `lowPowerMode`: caps `pixelRatio = 1`, disables `shadowMap` & `transmission` refraction passes on software/mobile, sets `pTex.generateMipmaps = false` + `LinearFilter`, coalesces texture uploads to once per frame, and paces software frames using `gl.fenceSync` polling (`afterDraw`).

> [!bug] Problem 4: StPageFlip Lost Slow Corner Peel & Scroll Interference (`LibraryReader.tsx`)
> - **Symptom**: Touch-dragging book corners scrolled text instead of peeling the page, or snapped instantly with transparent-looking pages.
> - **Root Cause**: Long passages triggered internal container scrollbars (`overflow-y: auto`), and `mobileScrollSupport: true` ceded touch gestures back to the browser.
> - **Solution**: Added font-size-aware `paginateBookForFontSize()`, set `mobileScrollSupport: false`, enforced `touch-action: none` on wrappers, layered opaque parchment CSS gradients, set `flippingTime: 1180`, and built the interactive `FlipController.fold()` **Slow Peel Scrubber**.

> [!bug] Problem 5: YouTube Playback Blocked or Exited App (`GramophonePanel.tsx`, `server.ts`)
> - **Symptom**: Searching songs or playing official music videos failed inside iframes (`Error 101/150/153`), or navigating around the app killed playback.
> - **Root Cause**: Many label videos disable third-party embeds; conditionally unmounting the iframe destroyed state; YouTube search needed server-side parsing without brittle third-party API quotas.
> - **Solution**: Built server-side `/api/youtube/search` extracting `ytInitialData.videoRenderer` items; kept a single persistent YouTube IFrame API player mounted (shrinking to corner PiP or `16px` offscreen keep-alive rather than unmounting); added `scoreEmbedFriendly()` + `switchToPlayableFallback()` to automatically locate embeddable `lyrics audio` mirrors; cleared cached `ytApiPromise` on transient failures so retries recover.

> [!bug] Problem 6: Blob Memory Leaks, Cart Variant Collisions & Layer Undo Desyncs
> - **Fixes Applied During Full Audit**:
>   - `ScanYourPen.tsx`: Wrapped video frame extraction in `try/finally` so `URL.revokeObjectURL(url)` executes even on decode errors/timeouts, and added `ResizeObserver`.
>   - `LibraryReader.tsx`: Deferred `URL.createObjectURL(file)` until after DataURL fallback check so small PDFs no longer orphan an unused Blob URL.
>   - `App.tsx`: Switched cart identity to `getCartItemKey(pen)` (`id::bodyColor::nibColor`) so customized finish/nib variants add cleanly alongside defaults; revoked `blob:` URLs on uploaded book/track deletion; added `<audio onError>` recovery.
>   - `DrawingStudio.tsx`: Upgraded Undo/Redo history snapshots to store full `{ layers, activeLayerId, pixels }` atomically, synced `initialInkColor` prop changes, and ended active strokes on `window.blur`.
>   - `CartDrawer.tsx`: Preserved `?text=` order summary even when admins paste full `https://wa.me/...` links, appended query parameters before `#hash` fragments, and guarded empty carts back to `'cart'` step.

### PROBLEMS + SOLUTIONS - DO NOT REPEAT (Netlify & Explore Castle)

> [!bug] Problem 7: Netlify Secrets Scan False Positive on `ADMIN_ONLY` in PDF / Vendor Assets
> - **Symptom**: Netlify deploy blocked with a Secrets Scan hit inside `public/assets/aistudio/*.pdf` or `public/explore-castle/vendor/three.core.js`.
> - **Solution**: Rotate `ADMIN_ONLY` to a long random 20+ character value in Secrets/Env only, and set `SECRETS_SCAN_OMIT_PATHS = "public/assets/aistudio/*,public/explore-castle/vendor/*"` in `netlify.toml`.

> [!bug] Problem 8: Hardcoded `VITE_FIREBASE_PROJECT_ID` in Debug Modal
> - **Symptom**: Netlify flagged literal Firebase client identifiers in source files.
> - **Solution**: Always read `import.meta.env.VITE_FIREBASE_*` at runtime, add public Firebase keys to `SECRETS_SCAN_OMIT_KEYS` in `netlify.toml`, and show only `Configured: Yes / No` in `DebugAndReportModal.tsx`.

> [!bug] Problem 9: Stale App Version Shown on Phone After Deploy
> - **Symptom**: Mobile browsers kept running an older cached build after a fresh Netlify deploy.
> - **Solution**: Stamp `workbox.cacheId` per build with a timestamp in `vite.config.ts`, switch `VitePWA` to `registerType: 'prompt'` with `PwaUpdateBanner.tsx` (`"New version available — Tap to Update"`), serve `/`, `/index.html`, and `/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate` in `netlify.toml`, and test on phone with `?v=N`.

> [!bug] Problem 10: Explore Castle Init Timeout & Blocking Seasonal Sync
> - **Symptom**: Explore Castle timed out or stalled on startup when waiting on external CDNs or live seasonal data.
> - **Solution**: Vendor Three.js locally under `public/explore-castle/vendor/`, render immediately with the default Christmas season, apply live season via `postMessage` after `ec-ready`, isolate optional assets with `try/catch` and Low Quality fallback, and expose real Retry + progress % UI.

---

## 5. Security, Brand & Data Contracts

> [!warning] Hard Security & Identity Invariants
> 1. **Server-Side Keys Only**: `GEMINI_API_KEY` must NEVER exist in `VITE_*` variables or client bundles. All Gemini calls proxy through `server.ts` (`/api/gemini/*`) or `netlify/functions/gemini.js` with `'User-Agent': 'aistudio-build'`.
> 2. **Strict Brand Separation**: The studio brand is **Velumiratio Pen Studio (`@velumiratio`)** under **WaveLord**, inside **Velumiratio's Castle**. **Ombre Claire** (`$1,850 TTD`) is strictly the flagship pen model — never swap it in as the brand name.
> 3. **Authorized Admins**: Strictly 2 server-side Firebase UIDs carrying Custom Claim `admin: true` (Phone Auth / Passkey only, no Gmail/email auth).
> 4. **Error Log Redaction**: `errorLogger.ts` strips `/AIza[0-9A-Za-z_-]{10,}/g` before storing browser logs.

---

## 6. Deployment, Capacitor Android & PWA

- **Local / AI Studio Dev**: `npm run dev` -> `tsx server.ts` on `0.0.0.0:3000`.
- **Production Typecheck & Bundle**: `npm run lint` (`tsc --noEmit`) + `npm run build` (`vite build` -> `dist/`).
- **PWA Offline Manifest**: Configured via `vite-plugin-pwa` in `vite.config.ts` (`autoUpdate`, caching `icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, fonts, styles, and scripts).
- **Capacitor Android Wrapper**: `capacitor.config.json` targets `webDir: "dist"` with Android permissions (`SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`, `POST_NOTIFICATIONS`) enabling native floating pen overlay support (`README.md`).

---

## 7. AI & Developer Onboarding Rules

> [!tip] Quick Checkpoints for Any Future Engineer or AI
> - Never use `response.text()` as a function in `@google/genai@^3.6.1`; read `response.text` property.
> - Only use active Gemini models (`gemini-4-hydrogen` on `v1`; `gemini-3.5-transcribe` & `gemini-3.8-flash-lite-tts` on `v1beta`).
> - Whenever adding dynamic textures updated per frame in Three.js, keep `generateMipmaps = false` + `LinearFilter` and coalesce updates via a dirty ref.
> - Always anchor fixed draggable overlays with matching CSS edge units (`left` + `top` for `clientX` + `clientY`) and `touch-action: none`.
> - Remember to run both `npm run build` and `tsc --noEmit` after structural TypeScript or CSS changes.
