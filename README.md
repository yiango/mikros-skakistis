# Μικρός Σκακιστής (Mikros Skakistis)

Mobile-first Greek-audio chess coaching PWA designed to take a 7-year-old from basic piece moves to ~1200–1400 Elo strength using Piagetian concrete-operational pedagogy, bilingual Greek–English terminology, open-source chess software, and human-first post-game reviews.

## Open-Source Stack (GPL-3.0)
- **Board & Rules:** [`@lichess-org/chessground`](https://github.com/lichess-org/chessground) (GPL-3.0) + [`chessops`](https://github.com/niklasf/chessops) (GPL-3.0, including kingless mini-games)
- **Frontend PWA:** React 19 + TypeScript + Vite + Tailwind CSS + `vite-plugin-pwa` (Workbox)
- **Greek Audio:** Pre-generated static MP3 clips shipped in `public/audio/` (one-off Vertex AI Gemini TTS `Aoede` build step, played before any `/api/tts` call, cached offline by Workbox `CacheFirst`), local Parent Voice Studio overrides (IndexedDB), live `/api/tts` (20 s abort timeout + IndexedDB + RAM LRU + persistent Firestore `ttsAudioCache`) for dynamic phrases, lightweight `/api/health` warmup ping on app load (`min-instances=0`), and browser `el-GR` fallback strictly as last resort
- **Family Sync:** Firebase Auth (Google Sign-In) + Firestore Enterprise (`mikros-skakistis-db`)

## Deployment Architecture
- **Frontend & Same-Origin Proxy (Firebase Hosting):** `https://nice-pen-437313-g9.web.app` (custom domain: `https://chess.learnkidsclub.com`) — serves static `dist/` PWA assets (including immutable `/audio/**`) and rewrites `/api/**` same-origin to Cloud Run (`mikros-skakistis`, `us-east1`).
- **API Backend (Google Cloud Run, `us-east1`):** `https://mikros-skakistis-529727115032.us-east1.run.app` (`min-instances=0`) — serves `/api/tts` (triple-layer per-phrase Gemini TTS cache) and `/api/health`.

## Local Development & Build
```bash
bun install
bun run pregenerate:audio  # One-off/incremental static MP3 generation for fixed phrases
bun run test               # Runs Vitest FIDE rules, curriculum, puzzle, and static audio suite
bun run build              # Outputs static PWA + bundled /audio/*.mp3 into dist/
npm run lint:rules         # Lints firestore.rules
npm start                  # Runs Node.js Express server on PORT (default 8080)
```

To override the TTS API base URL at build time:
```bash
VITE_API_BASE_URL=https://mikros-skakistis-529727115032.us-east1.run.app bun run build
```

## License
Distributed under **GNU General Public License v3.0 (GPL-3.0-or-later)**.
