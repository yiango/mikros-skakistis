import React, { useEffect, useMemo, useState } from 'react';
import { Lightbulb, Shuffle, CheckCircle2, ArrowRight, HelpCircle, Volume2 } from 'lucide-react';
import type { Role } from 'chessops';
import {
  CURATED_PUZZLES,
  PUZZLE_THEME_LABELS,
  type PuzzleTheme,
  type TacticalPuzzle,
} from '../data/puzzles';
import { PUZZLE_THEME_WHY_EL } from '../data/whyExplanations';
import { ChessBoardView } from './ChessBoardView';
import { CoachBanner } from './CoachBanner';
import { greekAudio } from '../audio/greekAudioEngine';
import {
  applyStandardMove,
  applyUciMove,
  getLegalDestsMap,
  loadChessPosition,
} from '../chess/boardEngine';
import { STATIC_COACH_LINES } from '../data/staticCoachLines';
import { useFamilyStore } from '../store/useFamilyStore';

export const PuzzleGym: React.FC = () => {
  const profile = useFamilyStore((s) => s.profile);
  const puzzleStats = useFamilyStore((s) => s.puzzleStats);
  const recordPuzzleAttempt = useFamilyStore((s) => s.recordPuzzleAttempt);

  // Start on friendly guided "Hanging Piece" mode by default (child sees clear full prompt
  // instead of being dropped cold into unlabeled detective mode!)
  const [selectedTheme, setSelectedTheme] = useState<PuzzleTheme | 'mixed'>('hangingPiece');
  const [showReadGuide, setShowReadGuide] = useState(false);

  const filteredList = useMemo(() => {
    const base =
      selectedTheme === 'mixed'
        ? [...CURATED_PUZZLES]
        : CURATED_PUZZLES.filter((p) => p.theme === selectedTheme);
    const now = Date.now();
    return base.sort((a, b) => {
      const sa = puzzleStats[a.id];
      const sb = puzzleStats[b.id];
      const dueA = !sa ? 0 : sa.nextReviewAt <= now ? 1 : 2;
      const dueB = !sb ? 0 : sb.nextReviewAt <= now ? 1 : 2;
      if (dueA !== dueB) return dueA - dueB;
      return a.rating - b.rating;
    });
  }, [selectedTheme, puzzleStats]);

  const [idx, setIdx] = useState(0);
  const puzzle: TacticalPuzzle = filteredList[idx % filteredList.length] ?? CURATED_PUZZLES[0];

  const [fen, setFen] = useState(puzzle.fen);
  const [plyIdx, setPlyIdx] = useState(0);
  const [lastMove, setLastMove] = useState<[string, string] | undefined>(undefined);
  const [hintTier, setHintTier] = useState<0 | 1 | 2 | 3>(0);
  const [usedHintOrMissed, setUsedHintOrMissed] = useState(false);
  const [solved, setSolved] = useState(false);
  const [coachMsg, setCoachMsg] = useState(puzzle.promptEl);
  const [mood, setMood] = useState<'coach' | 'celebrate' | 'think'>('coach');

  const themeWhyEl = PUZZLE_THEME_WHY_EL[puzzle.theme];

  const speak = (
    text: string,
    opts?: { style?: 'warm_coach' | 'excited_praise'; audioKey?: string }
  ) => {
    setCoachMsg(text);
    void greekAudio.speak(text, {
      audioKey: opts?.audioKey,
      coordinateMode: profile.coordinateVoiceMode,
      speechRate: profile.speechRate,
      bilingualEcho: profile.bilingualEcho,
      style: opts?.style ?? 'warm_coach',
    });
  };

  useEffect(() => {
    setFen(puzzle.fen);
    setPlyIdx(0);
    setLastMove(undefined);
    setHintTier(0);
    setUsedHintOrMissed(false);
    setSolved(false);
    setMood('coach');
    const intro =
      selectedTheme === 'mixed' ? STATIC_COACH_LINES.puzzleMixedIntro : puzzle.promptEl;
    speak(intro);
  }, [puzzle.id, selectedTheme]);

  const pos = useMemo(() => loadChessPosition(fen), [fen]);
  const dests = useMemo(() => {
    if (solved) return new Map<string, string[]>();
    return getLegalDestsMap(fen);
  }, [fen, solved]);

  const handleMove = (from: string, to: string, promotion?: Role) => {
    if (solved) return;
    const expectedUci = puzzle.solutionUcis[plyIdx];
    const res = applyStandardMove(fen, from, to, promotion);
    if (!res) return;

    const isMateAlternative = plyIdx === puzzle.solutionUcis.length - 1 && res.isCheckmate;
    if (res.uci === expectedUci || isMateAlternative) {
      greekAudio.playSfx(res.isCheck ? 'check' : res.captured ? 'capture' : 'move');
      setFen(res.fen);
      setLastMove([from, to]);

      const nextPly = plyIdx + 1;
      if (nextPly >= puzzle.solutionUcis.length || res.isCheckmate) {
        greekAudio.playSfx('success');
        setSolved(true);
        setMood('celebrate');
        speak(puzzle.explanationEl, {
          style: 'excited_praise',
          audioKey: puzzle.theme === 'fork' ? 'praise_fork' : 'praise_great',
        });
        void recordPuzzleAttempt(puzzle.id, puzzle.theme, puzzle.phase, !usedHintOrMissed);
      } else {
        setTimeout(() => {
          const replyUci = puzzle.solutionUcis[nextPly];
          const rRes = applyUciMove(res.fen, replyUci);
          if (rRes) {
            greekAudio.playSfx('move');
            setFen(rRes.fen);
            setLastMove([replyUci.slice(0, 2), replyUci.slice(2, 4)]);
            setPlyIdx(nextPly + 1);
            speak(STATIC_COACH_LINES.puzzleNextMove);
          }
        }, 420);
      }
    } else {
      greekAudio.playSfx('gentle_nudge');
      setUsedHintOrMissed(true);
      setMood('think');
      speak(STATIC_COACH_LINES.puzzleWrongNudge, {
        audioKey: 'try_again',
      });
    }
  };

  // 3-Tier Socratic Help Ladder with pulsing piece + green arrow + WHY explanation
  const handleHint = () => {
    setUsedHintOrMissed(true);
    const nextTier = Math.min(3, hintTier + 1) as 1 | 2 | 3;
    setHintTier(nextTier);
    setMood('think');
    if (nextTier === 1) {
      speak(puzzle.hint1QuestionEl);
    } else if (nextTier === 2) {
      const pieceSq = puzzle.solutionUcis[plyIdx]?.slice(0, 2) || puzzle.hint2PieceSquare;
      speak(`Κοίτα το φωτισμένο κομμάτι στο ${pieceSq}! Πού μπορεί να πάει;`);
    } else {
      const move = puzzle.solutionUcis[plyIdx];
      speak(`Δες το πράσινο βέλος: παίξε από το ${move.slice(0, 2)} στο ${move.slice(2, 4)}!`);
    }
  };

  const expectedNow = puzzle.solutionUcis[plyIdx];
  const hintOverlays = useMemo(() => {
    if (solved || hintTier < 2) return undefined;
    const fromSq = expectedNow ? expectedNow.slice(0, 2) : puzzle.hint2PieceSquare;
    if (hintTier === 2) {
      return {
        pulsePieceSquare: fromSq,
      };
    }
    return expectedNow
      ? {
          pulsePieceSquare: fromSq,
          arrows: [
            {
              from: fromSq,
              to: expectedNow.slice(2, 4),
              color: 'green' as const,
            },
          ],
        }
      : undefined;
  }, [hintTier, solved, expectedNow, puzzle.hint2PieceSquare]);

  const sideWord = puzzle.orientation === 'black' ? 'μαύρο' : 'λευκό';
  const actionCueEl = solved
    ? '🌟 Το βρήκες! Πάτα «Επόμενος Γρίφος»!'
    : `👆 Σειρά σου: Πάτα ένα ${sideWord} κομμάτι και βρες την καλύτερη κίνηση!`;

  return (
    <div className="px-3 pt-1.5 pb-24 max-w-[460px] mx-auto flex flex-col gap-2">
      {/* Horizontal theme selector (Guided Themes first -> Mixed Detective when ready!) */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {(Object.keys(PUZZLE_THEME_LABELS) as PuzzleTheme[]).map((theme) => (
          <button
            key={theme}
            type="button"
            onClick={() => {
              setSelectedTheme(theme);
              setIdx(0);
            }}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-extrabold border transition active:scale-95 ${
              selectedTheme === theme
                ? 'bg-[#1b4332] text-amber-300 border-[#1b4332] shadow-2xs'
                : 'bg-white text-stone-700 border-stone-200'
            }`}
          >
            {PUZZLE_THEME_LABELS[theme].icon} {PUZZLE_THEME_LABELS[theme].el}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setSelectedTheme('mixed');
            setIdx(0);
          }}
          className={`shrink-0 px-3 py-1 rounded-full text-xs font-extrabold border flex items-center gap-1 transition active:scale-95 ${
            selectedTheme === 'mixed'
              ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
              : 'bg-white text-stone-700 border-stone-200'
          }`}
        >
          <Shuffle className="w-3.5 h-3.5" /> Μικτά (Ντετέκτιβ)
        </button>
      </div>

      {/* Puzzle metadata pill */}
      <div className="flex items-center justify-between text-xs font-extrabold px-1">
        <span className="text-emerald-900">
          {selectedTheme === 'mixed'
            ? '🕵️ Κρυφό Μοτίβο — Διάβασε τη θέση μόνος σου!'
            : `${PUZZLE_THEME_LABELS[puzzle.theme].icon} ${puzzle.themeLabelEl}`}
        </span>
        <span className="text-stone-500">
          Γρίφος {(idx % filteredList.length) + 1}/{filteredList.length}
        </span>
      </div>

      <CoachBanner
        messageEl={coachMsg}
        actionCueEl={actionCueEl}
        englishSub={selectedTheme === 'mixed' ? 'Mixed Detective Mode' : puzzle.themeLabelEn}
        mood={mood}
      />

      <ChessBoardView
        fen={fen}
        orientation={puzzle.orientation}
        dests={dests}
        turnColor={pos?.turn ?? puzzle.orientation}
        movableColor={puzzle.orientation}
        lastMove={lastMove}
        check={pos?.isCheck() ?? false}
        inputMode={profile.inputMode}
        overlays={hintOverlays}
        viewOnly={solved}
        onMove={handleMove}
      />

      {/* Stuck-Child Structured Help & "Γιατί;" Card */}
      {(hintTier > 0 || solved) && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 space-y-2 shadow-xs">
          {hintTier >= 1 && !solved && (
            <p className="text-xs font-extrabold text-amber-950 leading-snug">
              💡 <span className="underline decoration-amber-400">Συμβουλή:</span> {puzzle.hint1QuestionEl}
            </p>
          )}
          <div className="flex items-start justify-between gap-2 bg-white/85 rounded-xl p-2.5 border border-amber-200">
            <p className="text-xs font-bold text-slate-800 leading-relaxed">
              <span className="font-black text-[#1b4332]">
                {themeWhyEl.startsWith('Γιατί') ? '🤔 ' : '🤔 Γιατί; '}
              </span>
              {themeWhyEl}
            </p>
            <button
              type="button"
              onClick={() => speak(themeWhyEl)}
              aria-label="Άκου την εξήγηση Γιατί"
              className="shrink-0 w-8 h-8 rounded-lg bg-amber-200 text-[#1b4332] flex items-center justify-center active:scale-95"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Kid-Friendly 3-Question Position Reader Guide */}
      {showReadGuide && (
        <div className="bg-white border-2 border-emerald-300 rounded-2xl p-3.5 text-xs space-y-1.5 shadow-sm">
          <p className="font-black text-[#1b4332]">🗺️ Πώς διαβάζω έναν γρίφο (3 Ερωτήσεις):</p>
          <p className="font-bold text-slate-700">1. 👀 <strong>Ασφάλεια:</strong> Απειλεί ο αντίπαλος κάποιο κομμάτι μου;</p>
          <p className="font-bold text-slate-700">2. 👑 <strong>Σαχ:</strong> Μπορώ να δώσω ασφαλές Σαχ ή Ματ στον Βασιλιά;</p>
          <p className="font-bold text-slate-700">3. 🎁 <strong>Δωρεάν Κομμάτια & Κόλπα:</strong> Υπάρχει αφύλακτο κομμάτι ή Πιρούνι / Κάρφωμα;</p>
        </div>
      )}

      {/* Thumb dock */}
      <div className="flex items-center gap-2">
        {!solved ? (
          <>
            <button
              type="button"
              onClick={handleHint}
              className="flex-1 h-12 rounded-2xl bg-amber-300 border-b-4 border-amber-500 text-[#1b4332] font-black text-sm flex items-center justify-center gap-1.5 active:scale-95 shadow-xs"
            >
              <Lightbulb className="w-4 h-4" />
              {hintTier === 0 ? 'Βοήθεια (1/3)' : hintTier === 1 ? 'Δείξε Κομμάτι (2/3)' : 'Δείξε Βέλος (3/3)'}
            </button>
            <button
              type="button"
              onClick={() => setShowReadGuide((v) => !v)}
              className="h-12 px-3.5 rounded-2xl bg-white border-2 border-emerald-300 text-emerald-900 font-black text-xs flex items-center gap-1 active:scale-95"
            >
              <HelpCircle className="w-4 h-4" /> Πώς διαβάζω;
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setIdx((i) => i + 1)}
            className="flex-1 h-13 rounded-2xl bg-[#1b4332] border-b-4 border-[#102b1f] text-white font-black text-base flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
          >
            <CheckCircle2 className="w-5 h-5 text-amber-300" />
            Επόμενος Γρίφος
            <ArrowRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
};
