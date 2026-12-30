import React, { useEffect, useMemo, useState } from 'react';
import { Lightbulb, Shuffle, CheckCircle2, ArrowRight, Eye } from 'lucide-react';
import type { Role } from 'chessops';
import {
  CURATED_PUZZLES,
  PUZZLE_THEME_LABELS,
  type PuzzleTheme,
  type TacticalPuzzle,
} from '../data/puzzles';
import { ChessBoardView } from './ChessBoardView';
import { CoachBanner } from './CoachBanner';
import { greekAudio } from '../audio/greekAudioEngine';
import {
  applyStandardMove,
  applyUciMove,
  getLegalDestsMap,
  loadChessPosition,
} from '../chess/boardEngine';
import { useFamilyStore } from '../store/useFamilyStore';

export const PuzzleGym: React.FC = () => {
  const profile = useFamilyStore((s) => s.profile);
  const puzzleStats = useFamilyStore((s) => s.puzzleStats);
  const recordPuzzleAttempt = useFamilyStore((s) => s.recordPuzzleAttempt);

  const [selectedTheme, setSelectedTheme] = useState<PuzzleTheme | 'mixed'>('mixed');
  const [showCctChecklist, setShowCctChecklist] = useState(false);

  const filteredList = useMemo(() => {
    const base =
      selectedTheme === 'mixed'
        ? [...CURATED_PUZZLES]
        : CURATED_PUZZLES.filter((p) => p.theme === selectedTheme);
    // Prioritize SM-2 due puzzles first!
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
      selectedTheme === 'mixed'
        ? 'Λειτουργία Ντετέκτιβ χωρίς ετικέτα! Κάνε CCT (Σαχ, Κοψίματα, Απειλές) και βρες την καλύτερη κίνηση!'
        : puzzle.promptEl;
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
        // Play forced opponent reply
        setTimeout(() => {
          const replyUci = puzzle.solutionUcis[nextPly];
          const rRes = applyUciMove(res.fen, replyUci);
          if (rRes) {
            greekAudio.playSfx('move');
            setFen(rRes.fen);
            setLastMove([replyUci.slice(0, 2), replyUci.slice(2, 4)]);
            setPlyIdx(nextPly + 1);
            speak('Ωραία πρώτη κίνηση! Τώρα βρες τη συνέχεια!');
          }
        }, 420);
      }
    } else {
      greekAudio.playSfx('gentle_nudge');
      setUsedHintOrMissed(true);
      setMood('think');
      speak('Κοντά έπεσες! Θυμήσου το CCT: έλεγξε πρώτα όλα τα Σαχ και μετά τα Κοψίματα!', {
        audioKey: 'try_again',
      });
    }
  };

  // 3-Tier Socratic Hint Ladder (never spoils the answer on first tap!)
  const handleHint = () => {
    setUsedHintOrMissed(true);
    const nextTier = Math.min(3, hintTier + 1) as 1 | 2 | 3;
    setHintTier(nextTier);
    if (nextTier === 1) {
      speak(puzzle.hint1QuestionEl);
    } else if (nextTier === 2) {
      speak(`Κοίτα το φωτισμένο κομμάτι στο ${puzzle.hint2PieceSquare}! Πού μπορεί να πάει;`);
    } else {
      const move = puzzle.solutionUcis[plyIdx];
      speak(`Δες το πράσινο βέλος: παίξε από το ${move.slice(0, 2)} στο ${move.slice(2, 4)}!`);
    }
  };

  const expectedNow = puzzle.solutionUcis[plyIdx];
  const hintOverlays = useMemo(() => {
    if (solved || hintTier < 2) return undefined;
    if (hintTier === 2) {
      return {
        highlightSquares: [
          {
            square: expectedNow ? expectedNow.slice(0, 2) : puzzle.hint2PieceSquare,
            color: 'gold' as const,
            label: 'Κοίτα εδώ!',
          },
        ],
      };
    }
    return expectedNow
      ? {
          arrows: [
            {
              from: expectedNow.slice(0, 2),
              to: expectedNow.slice(2, 4),
              color: 'green' as const,
            },
          ],
        }
      : undefined;
  }, [hintTier, solved, expectedNow, puzzle.hint2PieceSquare]);

  return (
    <div className="px-3 pt-2 pb-24 max-w-[460px] mx-auto flex flex-col gap-2.5">
      {/* Horizontal theme selector (Isolated -> Mixed Detective without labels!) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => {
            setSelectedTheme('mixed');
            setIdx(0);
          }}
          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold border flex items-center gap-1 ${
            selectedTheme === 'mixed'
              ? 'bg-[#1b4332] text-amber-300 border-[#1b4332]'
              : 'bg-white text-stone-700 border-stone-200'
          }`}
        >
          <Shuffle className="w-3.5 h-3.5" /> Μικτά (Ντετέκτιβ)
        </button>
        {(Object.keys(PUZZLE_THEME_LABELS) as PuzzleTheme[]).map((theme) => (
          <button
            key={theme}
            type="button"
            onClick={() => {
              setSelectedTheme(theme);
              setIdx(0);
            }}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold border ${
              selectedTheme === theme
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-stone-700 border-stone-200'
            }`}
          >
            {PUZZLE_THEME_LABELS[theme].icon} {PUZZLE_THEME_LABELS[theme].el}
          </button>
        ))}
      </div>

      {/* Puzzle metadata pill */}
      <div className="flex items-center justify-between text-xs font-extrabold px-1">
        <span className="text-emerald-900">
          {selectedTheme === 'mixed'
            ? '🕵️ Κρυφό Μοτίβο — Βρες το μόνος σου!'
            : `${PUZZLE_THEME_LABELS[puzzle.theme].icon} ${puzzle.themeLabelEl}`}
        </span>
        <span className="text-stone-500">
          Γρίφος {(idx % filteredList.length) + 1}/{filteredList.length}
        </span>
      </div>

      <CoachBanner
        messageEl={coachMsg}
        englishSub={selectedTheme === 'mixed' ? 'Mixed Tactics (CCT)' : puzzle.themeLabelEn}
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

      {/* Expandable 5-Step CCT Thinking Loop Checklist (Doc Section 5.1) */}
      {showCctChecklist && (
        <div className="bg-white border-2 border-emerald-200 rounded-2xl p-3 text-xs space-y-1.5 shadow-sm">
          <p className="font-black text-[#1b4332]">🧠 Ο Κύκλος Σκέψης CCT (5 Βήματα):</p>
          <p className="font-semibold text-slate-700">1. Ασφάλεια (LPDO): Τι απειλεί ο αντίπαλος; Υπάρχει αφύλακτο κομμάτι;</p>
          <p className="font-semibold text-slate-700">2. Σαχ (Checks): Ποια Σαχ μπορώ να δώσω;</p>
          <p className="font-semibold text-slate-700">3. Κοψίματα (Captures): Ποια κομμάτια μπορώ να κόψω;</p>
          <p className="font-semibold text-slate-700">4. Απειλές (Threats): Μπορώ να κάνω Πιρούνι, Κάρφωμα ή Σουβλάκι;</p>
          <p className="font-semibold text-slate-700">5. Τελικός Έλεγχος: Αν παίξω εκεί, μπορεί να με κόψει ο αντίπαλος;</p>
        </div>
      )}

      {/* Thumb dock */}
      <div className="flex items-center gap-2">
        {!solved ? (
          <>
            <button
              type="button"
              onClick={handleHint}
              className="flex-1 h-12 rounded-2xl bg-amber-100 text-amber-950 font-extrabold text-sm flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Lightbulb className="w-4 h-4" />
              {hintTier === 0 ? 'Βοήθεια (1/3)' : hintTier === 1 ? 'Δείξε Κομμάτι (2/3)' : 'Δείξε Βέλος (3/3)'}
            </button>
            <button
              type="button"
              onClick={() => setShowCctChecklist((v) => !v)}
              className="h-12 px-4 rounded-2xl bg-white border border-emerald-200 text-emerald-900 font-extrabold text-xs flex items-center gap-1.5"
            >
              <Eye className="w-4 h-4" /> CCT
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setIdx((i) => i + 1)}
            className="flex-1 h-13 rounded-2xl bg-[#1b4332] text-white font-black text-base flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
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
