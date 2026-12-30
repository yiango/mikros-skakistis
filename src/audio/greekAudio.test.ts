import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { collectAllStaticAudioClips } from '../data/staticPhraseCatalog';
import { CURRICULUM_LESSONS } from '../data/curriculum';
import { CHESS_GLOSSARY } from '../data/glossary';
import { CURATED_PUZZLES } from '../data/puzzles';
import { STATIC_COACH_LINES } from '../data/staticCoachLines';
import { sha256Hex } from './phraseHash';
import {
  TTS_FETCH_TIMEOUT_MS,
  hasStaticAudio,
  resolveHealthEndpoint,
  resolveTtsEndpoint,
} from './greekAudioEngine';
import staticAudioIds from './staticAudioIds.json';

describe('Static Greek audio bundle & TTS resilience', () => {
  it('computes SHA-256 identically to Node crypto for UTF-8 Greek text', () => {
    const sample = 'v1:warm_coach:Μπράβο! Κατέλαβες το κέντρο της σκακιέρας!';
    const expected = crypto.createHash('sha256').update(sample, 'utf8').digest('hex');
    expect(sha256Hex(sample)).toBe(expected);
  });

  it('uses a 20000 ms abort timeout for uncached /api/tts fetches and relative same-origin endpoints', () => {
    expect(TTS_FETCH_TIMEOUT_MS).toBe(20_000);
    expect(resolveTtsEndpoint()).toBe('/api/tts');
    expect(resolveHealthEndpoint()).toBe('/api/health');
  });

  it('bundles every catalogued static clip on disk in public/audio/', () => {
    const clips = collectAllStaticAudioClips();
    const idSet = new Set<string>(staticAudioIds as string[]);
    const audioDir = path.resolve(process.cwd(), 'public', 'audio');

    expect(idSet.size).toBe(clips.length);
    for (const clip of clips) {
      expect(idSet.has(clip.id), `Missing manifest ID for ${clip.id}: ${clip.text.slice(0, 40)}`).toBe(true);
      const mp3Path = path.join(audioDir, `${clip.id}.mp3`);
      expect(fs.existsSync(mp3Path), `Missing MP3 file: ${mp3Path}`).toBe(true);
      expect(fs.statSync(mp3Path).size).toBeGreaterThan(500);
    }
  });

  it('resolves lessons, glossary, puzzles, and praise lines from static audio in both coordinate & bilingual modes', () => {
    const firstStep = CURRICULUM_LESSONS[0].steps[0];
    expect(
      hasStaticAudio(firstStep.promptEl, {
        englishEcho: firstStep.englishEcho,
        bilingualEcho: true,
        coordinateMode: 'en_letter',
      })
    ).toBe(true);
    expect(
      hasStaticAudio(firstStep.promptEl, {
        englishEcho: firstStep.englishEcho,
        bilingualEcho: false,
        coordinateMode: 'el_letter',
      })
    ).toBe(true);

    const firstTerm = CHESS_GLOSSARY[0];
    expect(
      hasStaticAudio(firstTerm.speakEl, {
        englishEcho: firstTerm.english,
        bilingualEcho: true,
      })
    ).toBe(true);

    const firstPuzzle = CURATED_PUZZLES[0];
    expect(hasStaticAudio(firstPuzzle.promptEl, { coordinateMode: 'en_letter' })).toBe(true);
    expect(
      hasStaticAudio(firstPuzzle.explanationEl, {
        style: 'excited_praise',
        coordinateMode: 'el_letter',
      })
    ).toBe(true);

    expect(
      hasStaticAudio(STATIC_COACH_LINES.arenaWin, { style: 'excited_praise' })
    ).toBe(true);
    expect(
      hasStaticAudio(STATIC_COACH_LINES.arenaLoss, { style: 'calm_empathy' })
    ).toBe(true);
  });

  it('places the Read-the-Board lesson first and bundles a Why explanation for every step', async () => {
    const { LESSON_STEP_WHY_EL, PUZZLE_THEME_WHY_EL } = await import('../data/whyExplanations');
    expect(CURRICULUM_LESSONS[0].id).toBe('wk0_read_the_board');
    for (const lesson of CURRICULUM_LESSONS) {
      for (const step of lesson.steps) {
        const why = step.whyEl || LESSON_STEP_WHY_EL[step.id];
        expect(why, `Missing whyEl for ${lesson.id}/${step.id}`).toBeTruthy();
        expect(hasStaticAudio(why!, { coordinateMode: 'en_letter' })).toBe(true);
      }
    }
    for (const why of Object.values(PUZZLE_THEME_WHY_EL)) {
      expect(hasStaticAudio(why)).toBe(true);
    }
  });
});
