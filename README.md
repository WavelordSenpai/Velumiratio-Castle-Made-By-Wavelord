# Velumiratio's Castle — Built by WaveLord

Built by **WaveLord** for **Velumiratio Pen Studio** (`@velumiratio`).

> *"Each Pen Has Its Own Imperfections. No Two Are Exactly Alike. Commissions Welcome."*

## Key Experiences
- **3D Virtual Gothic Renaissance Den** (`Three.js`): Orbitable private Trinidadian study with mahogany table shop, towering bookshelf with **Velumiratio's Castle Library** W-monogram folios, drawing desk, and **The Castle Gramophone** music corner.
- **Procedural 3D Fountain Pen Engine**: Built entirely from code (`LatheGeometry` + custom curved `ExtrudeGeometry` nib with slit & breather hole + finned feed + converter). Supports 360° touch/mouse rotation, **Disassemble / Reassemble**, **Cap On/Off**, and **Try This Pen To Draw**.
- **Admin Photo / Video to 3D Pen**: Powered by Gemini Vision (`/api/gemini/analyze-pen`) to reconstruct real handcrafted pens into live 3D shop models.
- **Extractable Pro Ink Drawing Studio** (`src/components/DrawingStudio.tsx`): Variable-width fountain pen ink engine, layers, flood fill, paper grain, touch & stylus support, and PNG export.
- **Floating Pen Bubble Overlay + Voice AI Companion**: Full app collapse into a draggable fountain pen bubble with voice input (`SpeechRecognition`), Read Aloud (`SpeechSynthesis`), and persistent mini music player.

---

## Android Floating Bubble Overlay Setup (Display Over Other Apps)
The Capacitor manifest (`android/app/src/main/AndroidManifest.xml` & `capacitor.config.json`) includes `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE`, and `POST_NOTIFICATIONS`.
To enable the bubble floating over other apps on Android:
1. Open **Android > Settings > Apps > Velumiratio's Castle > Display over other apps > Allow**.
2. Inside the app, open **Settings** and tap **Enable Floating Pen Bubble - Allow Overlay**.
3. On **iPhone (iOS)**, Apple restricts cross-app overlays, so the app automatically activates **iPhone Bubble Mode - In-App** with a draggable in-app bubble, compact Picture-in-Picture style view, and notification/reminder re-entry.

---

## Phone-Friendly Deploy Checklist (GitHub → Netlify → Capacitor)

### 1. Download from Google AI Studio & Push to GitHub
1. Tap **Download / Export** in Google AI Studio to save the project `.zip` on your phone.
2. Open [github.com](https://github.com) in your mobile browser and tap **+** → **New repository** named `velumiratio-castle`.
3. Extract the `.zip` on your phone and upload all project files (including `public/icon.png`, `server.ts`, `netlify.toml`, `netlify/functions/gemini.js`, `android/`, `src/`) via **Add file → Upload files**.

### 2. Deploy Live on Netlify
1. Log into [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import an existing project** → **GitHub**.
2. Select `velumiratio-castle`.
3. Netlify reads `netlify.toml` (`Command: npm run build`, `Publish directory: dist`). Tap **Deploy site**.

### 3. Add Your Gemini API Key Safely in Netlify
1. In Netlify, open **Site configuration → Environment variables**.
2. Add:
   - Key: `GEMINI_API_KEY`
   - Value: *(your Google AI Studio Gemini API key)*
3. Trigger **Deploys → Trigger deploy → Deploy site**. Your key stays strictly server-side inside `netlify/functions/gemini.js`.

### 4. Build as a Native Phone App with Capacitor (`webDir: "dist"`)
In `capacitor.config.json`, `webDir` is `"dist"`, where Vite outputs `index.html` and assets after `npm run build`.
```bash
npm install
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npm run build
npx cap init "Velumiratio's Castle" "com.wavelord.velumiratio" --web-dir dist
npx cap add android
npx cap sync
npx cap open android
```

---

## Admin Access, Payment Settings & Bug Reports
<!-- BEFORE GITHUB SYNC: Check no secrets. BEFORE LAUNCH: Set TEST_BUILD = false, remove 0000, enable Phone/Passkey + Custom Claims. -->
- **Current Build (`TEST_BUILD = true`):** Unified **Test Admin Mode** (PIN `0000` ONLY — no phone auth, no Gmail login, no hardcoded emails). Unlocks App Admin, Bells Casino Admin, Gift Tree Preview, and Seasonal Engine preview in a **sandboxed** mode (never touches real pools, real leaderboard, real prize stock, or real gift unlock states).
- **Entry Points:** Tap **Crown 3 times** in the header, **Hold Gold Pen Buddy 3 sec**, or **Settings → Admin → Enter PIN**.
- **Production Launch:** Set `TEST_BUILD = false` in `src/config/testBuild.ts`, remove `0000`, enable **Phone Auth / Passkey** + server-side Firebase Custom Claims (`admin: true`) on the 2 authorized UIDs.

### Moving Payment Links to Netlify Environment Variables (Production)
In browser preview, payment links save to `localStorage` (`velumiratio_payment_links`). When deploying live on Netlify for all visitors to see your links across devices:
1. Open **Netlify → Site configuration → Environment variables**.
2. Add keys prefixed with `VITE_` for each recipient (e.g., `VITE_AVINASH_WIPAY_URL`, `VITE_AVINASH_PAYWISE_URL`, `VITE_AVINASH_PAYPAL_URL`, `VITE_WAVELORD_PAYPAL_URL`, `VITE_WAVELORD_BUYMEACOFFEE_URL`, etc.) or load them in `src/data/catalog.ts` inside `DEFAULT_PAYMENT_PROFILES` via `import.meta.env.VITE_*`.
3. Trigger a fresh **Netlify Deploy** so those public payment URLs are baked into the build. Never store card numbers or private API secrets in `VITE_` variables.

