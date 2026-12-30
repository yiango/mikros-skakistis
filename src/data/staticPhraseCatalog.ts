import { CURRICULUM_LESSONS } from './curriculum';
import {
  CHESS_GLOSSARY,
  PARENT_VOICE_PROMPTS,
  speakableSquareEl,
  type CoordinateVoiceMode,
} from './glossary';
import { CURATED_PUZZLES } from './puzzles';
import { MINI_GAMES } from './miniGames';
import {
  ODDS_LADDER_ORDER,
  ODDS_TIER_LABELS,
  REFLECTION_OPTIONS,
  STATIC_COACH_LINES,
  TABLETOP_MISSIONS,
} from './staticCoachLines';
import { LESSON_STEP_WHY_EL, PUZZLE_THEME_WHY_EL } from './whyExplanations';
import {
  buildCanonicalSpokenText,
  getStaticAudioId,
  type SpeechStyle,
} from '../audio/phraseHash';

export interface StaticAudioClipEntry {
  id: string;
  style: SpeechStyle;
  text: string;
  category: string;
}

const COORD_MODES: CoordinateVoiceMode[] = ['en_letter', 'el_letter'];

export function collectAllStaticAudioClips(): StaticAudioClipEntry[] {
  const byId = new Map<string, StaticAudioClipEntry>();

  const register = (
    rawText: string | undefined,
    style: SpeechStyle,
    category: string,
    englishEcho?: string
  ) => {
    if (!rawText || !rawText.trim()) return;
    const bilingualModes = englishEcho ? [false, true] : [false];
    for (const bilingualEcho of bilingualModes) {
      for (const coordinateMode of COORD_MODES) {
        const spoken = buildCanonicalSpokenText(rawText, {
          englishEcho,
          bilingualEcho,
          coordinateMode,
        });
        const id = getStaticAudioId(style, spoken);
        if (!byId.has(id)) {
          byId.set(id, { id, style, text: spoken, category });
        }
      }
    }
  };

  // 1. Curriculum lesson scripts, prompts, hints, why explanations, help tiers, quizzes, and star celebrations
  for (const lesson of CURRICULUM_LESSONS) {
    for (const step of lesson.steps) {
      register(step.promptEl, 'warm_coach', 'lesson_prompt', step.englishEcho);
      register(step.successEl, 'excited_praise', 'lesson_feedback');
      register(step.wrongMoveFeedbackEl, 'warm_coach', 'lesson_feedback');
      register(step.hintEl, 'warm_coach', 'lesson_hint');
      register(step.whyEl || LESSON_STEP_WHY_EL[step.id], 'warm_coach', 'lesson_why');
      const firstUci = step.expectedUcis?.[0];
      if (step.type === 'move' && firstUci && firstUci.length >= 4) {
        register(
          `Κοίτα το φωτισμένο κομμάτι στο ${firstUci.slice(0, 2)}! Πού μπορεί να πάει;`,
          'warm_coach',
          'lesson_help'
        );
        register(
          `Δες το πράσινο βέλος: παίξε από το ${firstUci.slice(0, 2)} στο ${firstUci.slice(2, 4)}!`,
          'warm_coach',
          'lesson_help'
        );
      }
      for (const opt of step.quizOptions ?? []) {
        register(
          opt.feedbackEl,
          opt.correct ? 'excited_praise' : 'warm_coach',
          'lesson_quiz_feedback'
        );
      }
    }
    for (const stars of [1, 2, 3]) {
      register(
        `Συγχαρητήρια! Ολοκλήρωσες το μάθημα «${lesson.titleEl}» και κέρδισες ${stars} αστέρια!`,
        'excited_praise',
        'lesson_complete'
      );
    }
  }

  // 2. Glossary terms & Parent Voice Studio sample prompts
  for (const term of CHESS_GLOSSARY) {
    register(term.speakEl, 'warm_coach', 'glossary', term.english);
  }
  for (const prompt of PARENT_VOICE_PROMPTS) {
    register(prompt.sampleEl, 'warm_coach', 'parent_prompt');
  }

  // 3. Curated puzzles (prompts, Tier 1/2/3 hints, explanations, and theme Why explanations)
  for (const whyText of Object.values(PUZZLE_THEME_WHY_EL)) {
    register(whyText, 'warm_coach', 'puzzle_why');
  }
  for (const puzzle of CURATED_PUZZLES) {
    register(puzzle.promptEl, 'warm_coach', 'puzzle_prompt');
    register(puzzle.hint1QuestionEl, 'warm_coach', 'puzzle_hint');
    register(puzzle.explanationEl, 'excited_praise', 'puzzle_explanation');
    register(
      `Κοίτα το φωτισμένο κομμάτι στο ${puzzle.hint2PieceSquare}! Πού μπορεί να πάει;`,
      'warm_coach',
      'puzzle_hint'
    );
    for (let i = 0; i < puzzle.solutionUcis.length; i += 2) {
      const move = puzzle.solutionUcis[i];
      if (!move || move.length < 4) continue;
      register(
        `Κοίτα το φωτισμένο κομμάτι στο ${move.slice(0, 2)}! Πού μπορεί να πάει;`,
        'warm_coach',
        'puzzle_hint'
      );
      register(
        `Δες το πράσινο βέλος: παίξε από το ${move.slice(0, 2)} στο ${move.slice(2, 4)}!`,
        'warm_coach',
        'puzzle_hint'
      );
    }
  }

  // 4. Mini-games instructions, feedback, 4-corners intermediates, and all 64 coordinate squares
  for (const mg of MINI_GAMES) {
    register(mg.goalEl, 'warm_coach', 'minigame_goal');
  }
  for (const corner of ['a8', 'h8', 'h1']) {
    for (const remaining of [1, 2]) {
      register(
        `Μπράβο! Έφτασες στη γωνία ${corner}! Έμειναν ${remaining} γωνίες!`,
        'warm_coach',
        'minigame_feedback'
      );
    }
  }
  for (const file of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
    for (let rank = 1; rank <= 8; rank++) {
      const sq = `${file}${rank}`;
      for (const mode of COORD_MODES) {
        const spoken = speakableSquareEl(sq, mode);
        const id = getStaticAudioId('warm_coach', spoken);
        if (!byId.has(id)) {
          byId.set(id, { id, style: 'warm_coach', text: spoken, category: 'coordinate_square' });
        }
      }
    }
  }

  // 5. PlayArena odds-ladder intros
  for (const tier of ODDS_LADDER_ORDER) {
    register(
      `Καλή παρτίδα! ${ODDS_TIER_LABELS[tier].el}. Πριν κινήσεις, κάνε τον Έλεγχο: τι μπορεί να με κόψει;`,
      'warm_coach',
      'arena_intro'
    );
  }

  // 6. End-of-session reflection praise lines & Parent tabletop missions
  for (const opt of REFLECTION_OPTIONS) {
    register(
      `Μπράβο πρωταθλητή! ${opt} Τα λέμε πάλι αύριο!`,
      'excited_praise',
      'reflection_praise'
    );
  }
  for (const mission of TABLETOP_MISSIONS) {
    register(mission, 'warm_coach', 'tabletop_mission');
  }

  // 7. All shared static coach, praise, nudge, C-D-C, K+Q, Detective, and Arena lines
  const sharedLines: Array<[string, SpeechStyle, string]> = [
    [STATIC_COACH_LINES.lessonDefaultSuccess, 'excited_praise', 'praise'],
    [STATIC_COACH_LINES.lessonDefaultWrong, 'warm_coach', 'feedback'],
    [STATIC_COACH_LINES.lessonDrillMate, 'excited_praise', 'praise'],
    [STATIC_COACH_LINES.lessonDrillStalemate, 'calm_empathy', 'feedback'],
    [STATIC_COACH_LINES.lessonFideKingFirst, 'warm_coach', 'feedback'],
    [STATIC_COACH_LINES.kqBoxShrink, 'warm_coach', 'lesson_hint'],
    [STATIC_COACH_LINES.kqBoxStopRule, 'warm_coach', 'lesson_hint'],
    [STATIC_COACH_LINES.kqBoxKissMate, 'warm_coach', 'lesson_hint'],
    [STATIC_COACH_LINES.puzzleMixedIntro, 'warm_coach', 'puzzle_prompt'],
    [STATIC_COACH_LINES.puzzleNextMove, 'warm_coach', 'puzzle_feedback'],
    [STATIC_COACH_LINES.puzzleWrongNudge, 'warm_coach', 'puzzle_feedback'],
    [STATIC_COACH_LINES.mgHungryQueenWin, 'excited_praise', 'minigame_feedback'],
    [STATIC_COACH_LINES.mgHungryQueenCapture, 'warm_coach', 'minigame_feedback'],
    [STATIC_COACH_LINES.mgFourCornersRecord, 'excited_praise', 'minigame_feedback'],
    [STATIC_COACH_LINES.mgBotWin, 'excited_praise', 'minigame_feedback'],
    [STATIC_COACH_LINES.mgBotNoMovesWin, 'excited_praise', 'minigame_feedback'],
    [STATIC_COACH_LINES.mgBotLoss, 'calm_empathy', 'minigame_feedback'],
    [STATIC_COACH_LINES.arenaInitialPrompt, 'warm_coach', 'arena_intro'],
    [STATIC_COACH_LINES.arenaTerribleOpeningIntro, 'warm_coach', 'arena_intro'],
    [STATIC_COACH_LINES.arenaPassAndPlayIntro, 'warm_coach', 'arena_intro'],
    [STATIC_COACH_LINES.arenaWin, 'excited_praise', 'arena_outcome'],
    [STATIC_COACH_LINES.arenaLoss, 'calm_empathy', 'arena_outcome'],
    [STATIC_COACH_LINES.arenaDraw, 'calm_empathy', 'arena_outcome'],
    [STATIC_COACH_LINES.arenaMissionCastle, 'excited_praise', 'arena_praise'],
    [STATIC_COACH_LINES.arenaMissionCenter, 'excited_praise', 'arena_praise'],
    [STATIC_COACH_LINES.cdcEarlyQueenWarning, 'warm_coach', 'arena_feedback'],
    [STATIC_COACH_LINES.cdcEdgePawnWarning, 'warm_coach', 'arena_feedback'],
    [STATIC_COACH_LINES.cdcCastlingPraise, 'excited_praise', 'arena_praise'],
    [STATIC_COACH_LINES.cdcDevelopmentPraise, 'excited_praise', 'arena_praise'],
    [STATIC_COACH_LINES.cdcCenterPraise, 'excited_praise', 'arena_praise'],
    [STATIC_COACH_LINES.arenaBlunderAllSafe, 'warm_coach', 'arena_feedback'],
    [STATIC_COACH_LINES.arenaHelpBalanced, 'warm_coach', 'arena_feedback'],
    [STATIC_COACH_LINES.arenaBoardFlip, 'warm_coach', 'arena_feedback'],
    [STATIC_COACH_LINES.detectiveNoBlunders, 'warm_coach', 'detective'],
    [STATIC_COACH_LINES.detectiveSolvedPraise, 'excited_praise', 'detective'],
    [STATIC_COACH_LINES.detectiveTryAgain, 'warm_coach', 'detective'],
    [STATIC_COACH_LINES.detectiveHangingQuestion, 'warm_coach', 'detective'],
    [STATIC_COACH_LINES.detectiveThreatQuestion, 'warm_coach', 'detective'],
    [STATIC_COACH_LINES.parentCoordSample, 'warm_coach', 'parent_prompt'],
  ];

  for (const [text, style, cat] of sharedLines) {
    register(text, style, cat);
  }

  return Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
}
