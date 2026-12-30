import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { collectAllStaticAudioClips, type StaticAudioClipEntry } from '../src/data/staticPhraseCatalog';
import type { SpeechStyle } from '../src/audio/phraseHash';

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || 'nice-pen-437313-g9';
const VERTEX_LOCATION = process.env.VERTEX_LOCATION || 'us-central1';
const CANDIDATE_MODELS = [
  process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-tts',
  'gemini-2.5-flash-preview-tts',
];

const STYLE_DIRECTIONS: Record<SpeechStyle, string> = {
  warm_coach:
    'Μίλησε στα ελληνικά με ζεστή, φιλική, καθαρή και υπομονετική φωνή δασκάλου σκακιού για ένα επτάχρονο παιδί:',
  excited_praise:
    'Μίλησε στα ελληνικά με χαρούμενη, ενθαρρυντική και ζεστή φωνή επιβράβευσης για ένα επτάχρονο παιδί:',
  calm_empathy:
    'Μίλησε στα ελληνικά με ήρεμη, απαλή, καθησυχαστική και υποστηρικτική φωνή για ένα παιδί:',
};

const ROOT = path.resolve(import.meta.dir, '..');
const AUDIO_DIR = path.join(ROOT, 'public', 'audio');
const IDS_OUT = path.join(ROOT, 'src', 'audio', 'staticAudioIds.json');
const STATS_OUT = path.join(ROOT, 'src', 'audio', 'staticAudioStats.json');

let cachedToken = '';
let cachedTokenAt = 0;

function getAccessToken(): string {
  const now = Date.now();
  if (cachedToken && now - cachedTokenAt < 20 * 60 * 1000) {
    return cachedToken;
  }
  cachedToken = execFileSync('gcloud', ['auth', 'print-access-token', '--quiet'], {
    encoding: 'utf8',
  }).trim();
  cachedTokenAt = now;
  return cachedToken;
}

function parseSampleRate(mime: string): number {
  const m = /rate=(\d+)/i.exec(mime || '');
  return m ? Number(m[1]) : 24000;
}

function encodePcmToMp3(pcm: Buffer, sampleRate: number, outFile: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tmpFile = `${outFile}.tmp`;
    const ff = spawn('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-f',
      's16le',
      '-ar',
      String(sampleRate),
      '-ac',
      '1',
      '-i',
      'pipe:0',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '40k',
      '-f',
      'mp3',
      tmpFile,
    ]);

    let stderr = '';
    ff.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) {
        fs.renameSync(tmpFile, outFile);
        resolve();
      } else {
        try {
          fs.unlinkSync(tmpFile);
        } catch {
          // ignore
        }
        reject(new Error(`ffmpeg exited ${code}: ${stderr.trim()}`));
      }
    });
    ff.stdin.end(pcm);
  });
}

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

let nextSlotMs = 0;
let minIntervalMs = 700; // ~85 RPM default (safely under 100 RPM project quota)
let globalPauseUntilMs = 0;

async function waitForRateSlot(): Promise<void> {
  while (true) {
    const now = Date.now();
    const earliest = Math.max(now, nextSlotMs, globalPauseUntilMs);
    nextSlotMs = earliest + minIntervalMs;
    const wait = earliest - now;
    if (wait <= 0) return;
    await sleep(wait);
    if (Date.now() >= globalPauseUntilMs) return;
  }
}

async function synthesizeClip(clip: StaticAudioClipEntry, outFile: string): Promise<void> {
  const ttsSafeText = clip.text.replace(/γάμα/gi, 'γάμμα');
  const prompt = `${STYLE_DIRECTIONS[clip.style]}\n"${ttsSafeText}"`;
  const payload = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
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

  const model = CANDIDATE_MODELS[0];
  const url = `https://${VERTEX_LOCATION}-aiplatform.googleapis.com/v1/projects/${PROJECT_ID}/locations/${VERTEX_LOCATION}/publishers/google/models/${model}:generateContent`;

  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 10; attempt++) {
    await waitForRateSlot();
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${getAccessToken()}`,
          'X-Goog-User-Project': PROJECT_ID,
          'Content-Type': 'application/json',
        },
        body: payload,
      });

      if (resp.status === 429 || resp.status >= 500) {
        const errText = await resp.text();
        lastErr = new Error(`HTTP ${resp.status} on ${model}: ${errText.slice(0, 200)}`);
        if (resp.status === 429) {
          // Pause all workers briefly so the rolling 60s quota window drains cleanly
          globalPauseUntilMs = Math.max(globalPauseUntilMs, Date.now() + 8000);
        }
        const backoff = Math.min(25000, 2500 * Math.pow(1.6, attempt)) + Math.random() * 1000;
        await sleep(backoff);
        continue;
      }

      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`HTTP ${resp.status} on ${model}: ${errText.slice(0, 300)}`);
      }

      const data = (await resp.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              inlineData?: { data?: string; mimeType?: string };
            }>;
          };
        }>;
      };

      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const audioPart = parts.find((p) => p?.inlineData?.data);
      if (!audioPart?.inlineData?.data) {
        lastErr = new Error(`Empty audio response on ${model} for ${clip.id}`);
        await sleep(1000 * (attempt + 1));
        continue;
      }

      const rawBytes = Buffer.from(audioPart.inlineData.data, 'base64');
      const mime = audioPart.inlineData.mimeType || 'audio/L16;rate=24000';
      if (mime.toLowerCase().includes('l16') || mime.toLowerCase().includes('pcm')) {
        await encodePcmToMp3(rawBytes, parseSampleRate(mime), outFile);
      } else {
        fs.writeFileSync(outFile, rawBytes);
      }
      return;
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      const backoff = Math.min(20000, 1500 * Math.pow(1.6, attempt)) + Math.random() * 500;
      await sleep(backoff);
    }
  }
  throw lastErr ?? new Error(`Failed to synthesize ${clip.id}`);
}

async function main() {
  const args = process.argv.slice(2);
  const concurrencyArg = args.find((a) => a.startsWith('--concurrency='));
  const rpmArg = args.find((a) => a.startsWith('--rpm='));
  const limitArg = args.find((a) => a.startsWith('--limit='));
  const prune = args.includes('--prune');

  const concurrency = concurrencyArg ? Math.max(1, Number(concurrencyArg.split('=')[1])) : 8;
  const rpm = rpmArg ? Math.max(10, Number(rpmArg.split('=')[1])) : 85;
  minIntervalMs = Math.ceil(60_000 / rpm);
  const limit = limitArg ? Number(limitArg.split('=')[1]) : Infinity;

  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const clips = collectAllStaticAudioClips();
  const totalCatalogChars = clips.reduce((sum, c) => sum + c.text.length, 0);

  const missing = clips.filter((c) => {
    const f = path.join(AUDIO_DIR, `${c.id}.mp3`);
    return !fs.existsSync(f) || fs.statSync(f).size < 500;
  });

  const toRun = missing.slice(0, limit);
  console.log(
    `Catalog: ${clips.length} clips (${totalCatalogChars} chars) | Existing: ${
      clips.length - missing.length
    } | To generate now: ${toRun.length} (concurrency=${concurrency}, rpm=${rpm})`
  );

  // Prime token before starting workers
  if (toRun.length > 0) {
    getAccessToken();
  }

  const startedAt = Date.now();
  let completed = 0;
  let generatedChars = 0;
  const failed: Array<{ id: string; text: string; error: string }> = [];

  let cursor = 0;
  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= toRun.length) return;
      const clip = toRun[idx];
      const outFile = path.join(AUDIO_DIR, `${clip.id}.mp3`);
      try {
        await synthesizeClip(clip, outFile);
        completed += 1;
        generatedChars += clip.text.length;
        if (completed % 25 === 0 || completed === toRun.length) {
          const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
          const rate = (completed / Math.max(0.1, (Date.now() - startedAt) / 60000)).toFixed(1);
          console.log(
            `Progress: ${completed}/${toRun.length} generated (${generatedChars} chars) in ${elapsed}s (~${rate} clips/min)`
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failed.push({ id: clip.id, text: clip.text.slice(0, 60), error: msg });
        console.error(`FAIL ${clip.id}: ${msg}`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, toRun.length)) }, worker));

  // Optional prune of orphaned files not in current catalog
  if (prune) {
    const activeSet = new Set(clips.map((c) => `${c.id}.mp3`));
    for (const name of fs.readdirSync(AUDIO_DIR)) {
      if (name.endsWith('.mp3') && !activeSet.has(name)) {
        fs.unlinkSync(path.join(AUDIO_DIR, name));
      }
    }
  }

  // Write manifest of all clips actually present on disk
  const presentClips = clips.filter((c) => {
    const f = path.join(AUDIO_DIR, `${c.id}.mp3`);
    return fs.existsSync(f) && fs.statSync(f).size >= 500;
  });

  let totalBytes = 0;
  let presentChars = 0;
  for (const c of presentClips) {
    totalBytes += fs.statSync(path.join(AUDIO_DIR, `${c.id}.mp3`)).size;
    presentChars += c.text.length;
  }

  fs.writeFileSync(IDS_OUT, JSON.stringify(presentClips.map((c) => c.id)), 'utf8');
  const stats = {
    generatedAt: new Date().toISOString(),
    model: CANDIDATE_MODELS[0],
    voice: 'Aoede',
    format: 'audio/mpeg (24kHz mono 40kbps CBR)',
    catalogClips: clips.length,
    bundledClips: presentClips.length,
    totalCharacters: presentChars,
    totalBytes,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
  };
  fs.writeFileSync(STATS_OUT, JSON.stringify(stats, null, 2) + '\n', 'utf8');

  console.log('SUMMARY:', JSON.stringify(stats, null, 2));
  if (failed.length > 0) {
    console.error(`FAILED_COUNT: ${failed.length}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
