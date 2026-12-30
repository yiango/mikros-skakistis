import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { initializeApp as initializeAdminApp, getApps } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '16kb' }));

// Allowed browser origins for cross-origin API calls (Cloudflare Pages frontend + Cloud Run + local dev)
const ALLOWED_ORIGINS = new Set([
  'https://chess.learnkidsclub.com',
  'https://mikros-skakistis-529727115032.us-east1.run.app',
  'https://mikros-skakistis-zqhkcvvzta-ue.a.run.app',
  'http://localhost:5173',
  'http://localhost:8080',
]);

app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  return next();
});

// Load project ID and named Firestore database ID from firebase-applet-config.json
let projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || '';
let firestoreDatabaseId = 'mikros-skakistis-db';
try {
  const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (!projectId && cfg.projectId) projectId = cfg.projectId;
    if (cfg.firestoreDatabaseId) firestoreDatabaseId = cfg.firestoreDatabaseId;
  }
} catch {
  // Ignore config load fallback
}

// Initialize Vertex AI Gemini client using Cloud Run ADC (zero hardcoded secrets)
let genaiClient = null;
try {
  if (projectId) {
    genaiClient = new GoogleGenAI({
      vertexai: true,
      project: projectId,
      location: process.env.VERTEX_LOCATION || 'us-central1',
    });
  }
} catch (err) {
  console.warn('Vertex AI Gemini client initialization deferred:', err?.message || err);
}

// Initialize Firebase Admin Firestore for persistent cross-instance TTS phrase caching
let adminDb = null;
try {
  if (projectId) {
    const adminApp =
      getApps().length > 0 ? getApps()[0] : initializeAdminApp({ projectId });
    adminDb = getAdminFirestore(adminApp, firestoreDatabaseId);
  }
} catch (err) {
  console.warn('Firebase Admin Firestore TTS cache initialization deferred:', err?.message || err);
}

// Layer 2: In-memory LRU cache (warm Cloud Run instance hits)
const TTS_CACHE_MAX = 500;
const MAX_FIRESTORE_CLIP_BYTES = 750_000;
const ttsMemoryCache = new Map();
const inFlightSyntheses = new Map();

function getMemoryCachedAudio(key) {
  if (!ttsMemoryCache.has(key)) return null;
  const val = ttsMemoryCache.get(key);
  ttsMemoryCache.delete(key);
  ttsMemoryCache.set(key, val);
  return val;
}

function setMemoryCachedAudio(key, buffer, mimeType) {
  if (ttsMemoryCache.size >= TTS_CACHE_MAX) {
    const oldestKey = ttsMemoryCache.keys().next().value;
    if (oldestKey) ttsMemoryCache.delete(oldestKey);
  }
  ttsMemoryCache.set(key, { buffer, mimeType });
}

// Layer 3: Persistent server-only Firestore TTS cache (`ttsAudioCache/{sha256}`)
// Prevents re-billing Gemini TTS across Cloud Run cold starts and across family phones
async function getPersistentCachedAudio(cacheKey) {
  if (!adminDb) return null;
  try {
    const snap = await adminDb.collection('ttsAudioCache').doc(cacheKey).get();
    if (!snap.exists) return null;
    const data = snap.data();
    if (!data?.audioBytes) return null;
    const buf = Buffer.isBuffer(data.audioBytes)
      ? data.audioBytes
      : Buffer.from(data.audioBytes);
    const mimeType = typeof data.mimeType === 'string' ? data.mimeType : 'audio/wav';
    if (buf.length > 100) {
      return { buffer: buf, mimeType };
    }
  } catch (err) {
    console.warn('Persistent TTS cache lookup skipped:', err?.message || err);
  }
  return null;
}

async function savePersistentCachedAudio(cacheKey, buffer, mimeType, style, phraseLength) {
  if (!adminDb || buffer.length > MAX_FIRESTORE_CLIP_BYTES) return;
  try {
    await adminDb.collection('ttsAudioCache').doc(cacheKey).set({
      cacheKey,
      style,
      mimeType,
      phraseLength,
      byteLength: buffer.length,
      audioBytes: buffer,
      createdAt: Date.now(),
    });
  } catch (err) {
    console.warn('Persistent TTS cache write skipped:', err?.message || err);
  }
}

// Simple per-IP rate limiter for /api/tts
const rateBuckets = new Map();
function allowTtsRequest(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || { count: 0, resetAt: now + 60_000 };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + 60_000;
  }
  bucket.count += 1;
  rateBuckets.set(ip, bucket);
  return bucket.count <= 60;
}

// Wrap raw 16-bit mono PCM (L16) into a valid RIFF WAV buffer for iOS Safari & Android Chrome
function pcmToWavBuffer(pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function parseSampleRateFromMime(mimeType) {
  const m = /rate=(\d+)/i.exec(mimeType || '');
  return m ? Number(m[1]) : 24000;
}

const STYLE_DIRECTIONS = {
  warm_coach:
    'Μίλησε στα ελληνικά με ζεστή, φιλική, καθαρή και υπομονετική φωνή δασκάλου σκακιού για ένα επτάχρονο παιδί:',
  excited_praise:
    'Μίλησε στα ελληνικά με χαρούμενη, ενθαρρυντική και ζεστή φωνή επιβράβευσης για ένα επτάχρονο παιδί:',
  calm_empathy:
    'Μίλησε στα ελληνικά με ήρεμη, απαλή, καθησυχαστική και υποστηρικτική φωνή για ένα παιδί:',
};

async function synthesizeWithGemini(rawText, style) {
  const candidateModels = [
    process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-tts',
    'gemini-2.5-flash-preview-tts',
  ];
  const ttsSafeText = rawText.replace(/γάμα/gi, 'γάμμα');
  const prompt = `${STYLE_DIRECTIONS[style]}\n"${ttsSafeText}"`;

  for (const model of candidateModels) {
    try {
      const response = await genaiClient.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: 'Aoede',
              },
            },
          },
        },
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => p?.inlineData?.data);
      if (audioPart?.inlineData?.data) {
        const rawBytes = Buffer.from(audioPart.inlineData.data, 'base64');
        const mime = audioPart.inlineData.mimeType || 'audio/L16;rate=24000';

        let outBuf = rawBytes;
        let outMime = mime;
        if (mime.toLowerCase().includes('l16') || mime.toLowerCase().includes('pcm')) {
          outBuf = pcmToWavBuffer(rawBytes, parseSampleRateFromMime(mime));
          outMime = 'audio/wav';
        }
        return { buffer: outBuf, mimeType: outMime };
      }
    } catch (err) {
      console.warn(`Gemini TTS attempt failed on ${model}:`, err?.message || err);
    }
  }
  return null;
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    ttsConfigured: Boolean(genaiClient),
    persistentTtsCache: Boolean(adminDb),
    corsOrigins: Array.from(ALLOWED_ORIGINS),
  });
});

async function handleTtsRequest(req, res) {
  const ip =
    req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.ip || 'local';
  if (!allowTtsRequest(ip)) {
    return res.status(429).json({ error: 'Too many audio requests' });
  }

  const rawTextSource = req.method === 'GET' ? req.query?.text : req.body?.text;
  const rawStyleSource = req.method === 'GET' ? req.query?.style : req.body?.style;

  const rawText = typeof rawTextSource === 'string' ? rawTextSource.trim() : '';
  const style =
    typeof rawStyleSource === 'string' && STYLE_DIRECTIONS[rawStyleSource]
      ? rawStyleSource
      : 'warm_coach';

  if (!rawText || rawText.length > 420) {
    return res.status(400).json({ error: 'Text must be between 1 and 420 characters.' });
  }

  const normalizedKeyInput = `v1:Aoede:${style}:${rawText.replace(/\s+/g, ' ')}`;
  const cacheKey = crypto.createHash('sha256').update(normalizedKeyInput).digest('hex');

  // 1. Warm RAM LRU hit
  const memHit = getMemoryCachedAudio(cacheKey);
  if (memHit) {
    res.setHeader('Content-Type', memHit.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-TTS-Cache', 'HIT-MEMORY');
    return res.send(memHit.buffer);
  }

  // 2. Persistent Firestore hit (survives Cloud Run cold starts & shared across family phones!)
  const persistHit = await getPersistentCachedAudio(cacheKey);
  if (persistHit) {
    setMemoryCachedAudio(cacheKey, persistHit.buffer, persistHit.mimeType);
    res.setHeader('Content-Type', persistHit.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-TTS-Cache', 'HIT-PERSISTENT');
    return res.send(persistHit.buffer);
  }

  if (!genaiClient) {
    return res.status(503).json({ error: 'TTS client unavailable' });
  }

  // 3. Deduplicate concurrent requests for the same uncached phrase
  let pending = inFlightSyntheses.get(cacheKey);
  if (!pending) {
    pending = synthesizeWithGemini(rawText, style)
      .then(async (result) => {
        if (result) {
          setMemoryCachedAudio(cacheKey, result.buffer, result.mimeType);
          await savePersistentCachedAudio(
            cacheKey,
            result.buffer,
            result.mimeType,
            style,
            rawText.length
          );
        }
        return result;
      })
      .finally(() => {
        inFlightSyntheses.delete(cacheKey);
      });
    inFlightSyntheses.set(cacheKey, pending);
  }

  const synthesized = await pending;
  if (!synthesized) {
    return res.status(502).json({ error: 'Greek audio synthesis unavailable' });
  }

  res.setHeader('Content-Type', synthesized.mimeType);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-TTS-Cache', 'MISS');
  return res.send(synthesized.buffer);
}

app.post('/api/tts', handleTtsRequest);
app.get('/api/tts', handleTtsRequest);

// Serve built Vite SPA & PWA assets (for direct Cloud Run visits)
const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.includes(`${path.sep}audio${path.sep}`) || filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(PORT, host, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
