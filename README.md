# Musita — Rune & Symbol Generator

A seed-based procedural rune and symbol generator. Type text, speak into the mic, or hit random — each input becomes stylized symbols that are fully reproducible from a shared seed.

## Features

- **8 symbol styles**: Viking, Gallifreyan, Kanji, Asian, Tsevhu, Alien, Figures, Random
- **3 text modes**: per character, per word, or whole phrase as one symbol
- **Voice input** via Web Speech API (Chrome / Android)
- **Random generation** using a separate algorithm path from text
- **Seed import/export** — same seed + same input = identical runes
- **Export** as transparent PNG, custom color, or custom background image

## Quick Start (Desktop)

```bash
npm install
npm run dev
```

Open http://localhost:5173

## Build for Production

```bash
npm run build
npm run preview
```

## Android APK

Requires [Android Studio](https://developer.android.com/studio) with SDK installed.

```bash
# First time only — initialize Capacitor Android project
npm run build
npx cap add android

# Subsequent builds
npm run build:android
npx cap open android
```

In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**

The APK will be at `android/app/build/outputs/apk/debug/app-debug.apk`.

### Install on phone

1. Enable "Install from unknown sources" on your Android device
2. Transfer the APK and install, or use `adb install android/app/build/outputs/apk/debug/app-debug.apk`

## Seed Files

Export a `.json` seed file from the **Import / Export** tab. It contains:

- `masterSeed` — determines text-to-rune mapping
- `algorithmSalt` — separates random generation from text input
- `settings` — symbol type, stroke weight, complexity, etc.

Importing the same file guarantees identical output for the same input.

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS 4
- Capacitor 8 (Android)
- Procedural SVG generation (no AI, no random dots)

## Project Structure

```
src/
  lib/
    generators/   # Style-specific rune algorithms
    rng.ts        # Seeded PRNG
    seed.ts       # Seed management
    renderer.ts   # SVG/canvas rendering & export
  components/     # UI tabs
  context/        # App state
```
