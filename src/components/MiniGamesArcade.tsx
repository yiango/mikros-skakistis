import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Trophy, Volume2 } from 'lucide-react';
import { ChessBoardView } from './ChessBoardView';
import { CoachBanner } from './CoachBanner';
import { greekAudio } from '../audio/greekAudioEngine';
import {
  applyMiniGameMove,
  getMiniGameDests,
  getSquaresAttackedByColor,
  parseMiniGameFen,
} from '../chess/boardEngine';
import { chooseMiniGameBotMove } from '../chess/humanBot';
import { speakableSquareEl } from '../data/glossary';
import { useFamilyStore } from '../store/useFamilyStore';

type MiniGameId =
  | 'pawn_wars_4'
  | 'pawn_wars_8'
  | 'rook_vs_3_pawns'
  | 'knight_vs_2_pawns'
  | 'bishop_vs_2_pawns'
  | 'queen_vs_7_pawns'
  | 'hungry_queen'
  | 'four_corners_knight'
  | 'coordinate_race';

interface MiniGameConfig {
  id: MiniGameId;
  titleEl: string;
  subtitleEl: string;
  englishName: string;
  icon: string;
  fen: string;
  goalEl: string;
  mode: 'vs_bot' | 'solo_capture' | 'four_corners' | 'coord_race';
}

// Exact computer-solved balanced presets from Doc Section 4!
const MINI_GAMES: MiniGameConfig[] = [
  {
    id: 'pawn_wars_4',
    titleEl: 'Πόλεμος Πιονιών (4 vs 4)',
    subtitleEl: 'Πρώτος που θα φτάσει στην απέναντι άκρη κερδίζει!',
    englishName: 'Pawn Wars (4 Centered Pawns)',
    icon: '⚔️',
    fen: '8/2pppp2/8/8/8/8/2PPPP2/8 w - - 0 1',
    goalEl: 'Φέρε ένα δικό σου πιόνι στην 8η γραμμή ή κόψε όλα τα μαύρα πιόνια!',
    mode: 'vs_bot',
  },
  {
    id: 'pawn_wars_8',
    titleEl: 'Πόλεμος Πιονιών (8 vs 8)',
    subtitleEl: 'Όλα τα στρατιωτάκια στη μάχη για Ελεύθερο Πιόνι!',
    englishName: 'Pawn Wars (Full 8 Pawns)',
    icon: '🛡️',
    fen: '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1',
    goalEl: 'Δημιούργησε ένα ελεύθερο πιόνι και φτάσε πρώτος στην 8η γραμμή!',
    mode: 'vs_bot',
  },
  {
    id: 'rook_vs_3_pawns',
    titleEl: 'Πύργος vs 3 Πιόνια',
    subtitleEl: 'Τέλεια ισορροπία! Σταμάτησε και τα 3 πιόνια με 1 Πύργο.',
    englishName: 'Rook vs. 3 Pawns (Solved Balance)',
    icon: '🏰',
    fen: '8/2ppp3/8/8/8/8/8/R7 w - - 0 1',
    goalEl: 'Κόψε όλα τα 3 μαύρα πιόνια πριν φτάσει κάποιο στην 1η γραμμή!',
    mode: 'vs_bot',
  },
  {
    id: 'knight_vs_2_pawns',
    titleEl: 'Ίππος vs 2 Πιόνια',
    subtitleEl: 'Ισορροπία Ίππου — σταμάτησε τα 2 κεντρικά πιόνια!',
    englishName: 'Knight vs. 2 Pawns',
    icon: '🐴',
    fen: '8/3pp3/8/8/8/8/8/1N6 w - - 0 1',
    goalEl: 'Χρησιμοποίησε τα άλματα του Ίππου για να μπλοκάρεις και να κόψεις τα 2 πιόνια!',
    mode: 'vs_bot',
  },
  {
    id: 'bishop_vs_2_pawns',
    titleEl: 'Αξιωματικός vs 2 Πιόνια',
    subtitleEl: 'Διαγώνιος έλεγχος — σταμάτησε τα 2 πιόνια!',
    englishName: 'Bishop vs. 2 Pawns',
    icon: '🎯',
    fen: '8/3pp3/8/8/8/8/8/2B5 w - - 0 1',
    goalEl: 'Έλεγξε τις διαγώνιους και σταμάτησε και τα 2 πιόνια!',
    mode: 'vs_bot',
  },
  {
    id: 'queen_vs_7_pawns',
    titleEl: 'Βασίλισσα vs 7 Πιόνια',
    subtitleEl: 'Μεγάλη πρόκληση! Η Βασίλισσα ενάντια σε 7 πιόνια.',
    englishName: 'Queen vs. 7 Pawns',
    icon: '👑',
    fen: '8/ppppppp1/8/8/8/8/8/3Q4 w - - 0 1',
    goalEl: 'Κόψε όλα τα μαύρα πιόνια προσέχοντας να μη χάσεις τη Βασίλισσα!',
    mode: 'vs_bot',
  },
  {
    id: 'hungry_queen',
    titleEl: 'Πεινασμένη Βασίλισσα',
    subtitleEl: 'Φάε όλα τα ακίνητα πιόνια ΧΩΡΙΣ να πατήσεις σε απειλούμενο τετράγωνο!',
    englishName: 'Hungry Queen (Safety Scanning)',
    icon: '🍓',
    fen: '8/1p3p2/4p3/2p5/5p2/1p6/8/3Q4 w - - 0 1',
    goalEl: 'Φάε και τα 6 μαύρα πιόνια χωρίς ΠΟΤΕ να σταθείς διαγώνια μπροστά σε πιόνι!',
    mode: 'solo_capture',
  },
  {
    id: 'four_corners_knight',
    titleEl: 'Οι 4 Γωνίες του Ίππου',
    subtitleEl: 'Επισκέψου και τις 4 γωνίες (a1, a8, h8, h1)! Ρεκόρ: 15 άλματα!',
    englishName: 'Four Corners Knight (15-Jump Record)',
    icon: '🧭',
    fen: '8/8/8/8/8/8/8/N7 w - - 0 1',
    goalEl: 'Ξεκινάς από το a1! Πάτησε στις γωνίες a8, h8 και h1 με όσο λιγότερα άλματα μπορείς (βέλτιστο: 15)!',
    mode: 'four_corners',
  },
  {
    id: 'coordinate_race',
    titleEl: 'Αγώνας Συντεταγμένων (30")',
    subtitleEl: 'Άκου το τετράγωνο στα ελληνικά και πάτα το γρήγορα!',
    englishName: 'Coordinate Race ("Simon Says")',
    icon: '🎙️',
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    goalEl: 'Άκου τη φωνή του προπονητή και πάτα όσο περισσότερα σωστά τετράγωνα μπορείς σε 30 δευτερόλεπτα!',
    mode: 'coord_race',
  },
];

const ALL_SQUARES: string[] = [];
for (const f of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
  for (let r = 1; r <= 8; r++) {
    ALL_SQUARES.push(`${f}${r}`);
  }
}

export const MiniGamesArcade: React.FC = () => {
  const profile = useFamilyStore((s) => s.profile);
  const recordLessonCompletion = useFamilyStore((s) => s.recordLessonCompletion);

  const [active, setActive] = useState<MiniGameConfig | null>(null);
  const [fen, setFen] = useState('');
  const [lastMove, setLastMove] = useState<[string, string] | undefined>(undefined);
  const [coachMsg, setCoachMsg] = useState('');
  const [mood, setMood] = useState<'coach' | 'celebrate' | 'calm' | 'think'>('coach');
  const [gameOver, setGameOver] = useState<'win' | 'loss' | null>(null);

  // Four corners knight state
  const [visitedCorners, setVisitedCorners] = useState<string[]>(['a1']);
  const [jumpCount, setJumpCount] = useState(0);

  // Coordinate race state
  const [raceRunning, setRaceRunning] = useState(false);
  const [raceTarget, setRaceTarget] = useState('e4');
  const [raceScore, setRaceScore] = useState(0);
  const [raceTimeLeft, setRaceTimeLeft] = useState(30);
  const [raceFlash, setRaceFlash] = useState<{ sq: string; color: 'green' | 'red' } | null>(null);
  const timerRef = useRef<number | null>(null);

  const speak = (text: string, style: 'warm_coach' | 'excited_praise' | 'calm_empathy' = 'warm_coach') => {
    setCoachMsg(text);
    void greekAudio.speak(text, {
      coordinateMode: profile.coordinateVoiceMode,
      speechRate: profile.speechRate,
      bilingualEcho: profile.bilingualEcho,
      style,
    });
  };

  const startMiniGame = (cfg: MiniGameConfig) => {
    greekAudio.unlock();
    setActive(cfg);
    setFen(cfg.fen);
    setLastMove(undefined);
    setGameOver(null);
    setMood('coach');
    setVisitedCorners(['a1']);
    setJumpCount(0);
    setRaceRunning(false);
    setRaceScore(0);
    setRaceTimeLeft(30);
    setRaceFlash(null);
    speak(cfg.goalEl);
  };

  // Coordinate race countdown
  useEffect(() => {
    if (!raceRunning) return;
    timerRef.current = window.setInterval(() => {
      setRaceTimeLeft((t) => {
        if (t <= 1) {
          setRaceRunning(false);
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [raceRunning]);

  useEffect(() => {
    if (active?.mode === 'coord_race' && raceTimeLeft === 0 && !raceRunning) {
      setGameOver('win');
      setMood('celebrate');
      speak(
        `Τέλος χρόνου! Βρήκες ${raceScore} σωστά τετράγωνα σε 30 δευτερόλεπτα! Φοβερή ταχύτητα!`,
        'excited_praise'
      );
      void recordLessonCompletion('mg_coordinate_race', raceScore >= 10 ? 3 : 2, 1, raceScore);
    }
  }, [raceTimeLeft, raceRunning]);

  const callNextCoordinate = () => {
    const nextSq = ALL_SQUARES[Math.floor(Math.random() * ALL_SQUARES.length)];
    setRaceTarget(nextSq);
    const spoken = speakableSquareEl(nextSq, profile.coordinateVoiceMode);
    setCoachMsg(`Βρες το τετράγωνο: ${nextSq} («${spoken}»)!`);
    void greekAudio.speak(spoken, {
      coordinateMode: profile.coordinateVoiceMode,
      speechRate: profile.speechRate,
    });
  };

  const dests = useMemo(() => {
    if (!active || gameOver || active.mode === 'coord_race') return new Map<string, string[]>();
    const st = parseMiniGameFen(fen);
    if (!st || st.turn !== 'white') return new Map<string, string[]>();
    return getMiniGameDests(fen);
  }, [active, fen, gameOver]);

  const handleMiniMove = (from: string, to: string) => {
    if (!active || gameOver) return;

    // 1. Hungry Queen (Solo capture, zero landings on attacked squares!)
    if (active.mode === 'solo_capture') {
      const attackedByPawns = getSquaresAttackedByColor(fen, 'black');
      if (attackedByPawns.has(to)) {
        greekAudio.playSfx('gentle_nudge');
        setMood('think');
        speak(
          `Ωχ! Το τετράγωνο ${to} φυλάγεται διαγώνια από μαύρο πιόνι! Σκάναρε πρώτα για ασφάλεια και διάλεξε άλλο τετράγωνο!`
        );
        return;
      }
      const res = applyMiniGameMove(fen, from, to, true);
      if (!res) return;
      greekAudio.playSfx(res.captured ? 'capture' : 'move');
      setFen(res.fen);
      setLastMove([from, to]);

      const nextState = parseMiniGameFen(res.fen);
      if (nextState && nextState.board.black.isEmpty()) {
        greekAudio.playSfx('success');
        setGameOver('win');
        setMood('celebrate');
        speak('Μπράβο! Η Πεινασμένη Βασίλισσα έφαγε όλα τα πιόνια χωρίς ούτε ένα λάθος!', 'excited_praise');
        void recordLessonCompletion(`mg_${active.id}`, 3, 1);
      } else if (res.captured) {
        speak('Μιαμ! Ασφαλές κόψιμο! Ποιο πιόνι είναι ασφαλές επόμενο;');
      }
      return;
    }

    // 2. Four Corners Knight (Track corners & 15-jump record!)
    if (active.mode === 'four_corners') {
      const res = applyMiniGameMove(fen, from, to, true);
      if (!res) return;
      greekAudio.playSfx('move');
      setFen(res.fen);
      setLastMove([from, to]);
      const nextJumps = jumpCount + 1;
      setJumpCount(nextJumps);

      const corners = ['a1', 'a8', 'h8', 'h1'];
      let updatedVisited = visitedCorners;
      if (corners.includes(to) && !visitedCorners.includes(to)) {
        updatedVisited = [...visitedCorners, to];
        setVisitedCorners(updatedVisited);
        greekAudio.playSfx('success');
        if (updatedVisited.length === 4) {
          setGameOver('win');
          setMood('celebrate');
          const recNote =
            nextJumps <= 15
              ? 'ΕΠΙΑΣΕΣ ΤΟ ΠΑΓΚΟΣΜΙΟ ΡΕΚΟΡ ΤΩΝ 15 ΑΛΜΑΤΩΝ!'
              : `Τελείωσες σε ${nextJumps} άλματα! Μπορείς να πλησιάσεις το ρεκόρ των 15;`;
          speak(`Φοβερό αλογάκι! Πάτησες και στις 4 γωνίες! ${recNote}`, 'excited_praise');
          void recordLessonCompletion('mg_four_corners', nextJumps <= 18 ? 3 : 2, 1, nextJumps);
        } else {
          speak(`Μπράβο! Έφτασες στη γωνία ${to}! Έμειναν ${4 - updatedVisited.length} γωνίες!`);
        }
      }
      return;
    }

    // 3. VS Bot Kingless Games (Pawn Wars & Piece vs. Pawns)
    const res = applyMiniGameMove(fen, from, to, false);
    if (!res) return;
    greekAudio.playSfx(res.captured ? 'capture' : 'move');
    setFen(res.fen);
    setLastMove([from, to]);

    const afterWhite = parseMiniGameFen(res.fen);
    if (res.promoted || (afterWhite && afterWhite.board.black.isEmpty()) || getMiniGameDests(res.fen).size === 0) {
      greekAudio.playSfx('success');
      setGameOver('win');
      setMood('celebrate');
      speak('ΝΙΚΗ! Κέρδισες το μίνι-παιχνίδι σαν αληθινός στρατηγός!', 'excited_praise');
      void recordLessonCompletion(`mg_${active.id}`, 3, 1);
      return;
    }

    // Bot reply
    setTimeout(() => {
      const botMove = chooseMiniGameBotMove(res.fen);
      if (!botMove) {
        setGameOver('win');
        setMood('celebrate');
        speak('Νίκη! Ο αντίπαλος δεν έχει άλλη κίνηση!', 'excited_praise');
        return;
      }
      const bRes = applyMiniGameMove(res.fen, botMove.from, botMove.to, false);
      if (!bRes) return;
      greekAudio.playSfx(bRes.captured ? 'capture' : 'move');
      setFen(bRes.fen);
      setLastMove([botMove.from, botMove.to]);

      const afterBlack = parseMiniGameFen(bRes.fen);
      if (bRes.promoted || (afterBlack && afterBlack.board.white.isEmpty()) || getMiniGameDests(bRes.fen).size === 0) {
        setGameOver('loss');
        setMood('calm');
        speak(
          'Καλή προσπάθεια! Τα μαύρα πιόνια πέρασαν αυτή τη φορά. Πάμε ξανά — τώρα ξέρεις το κόλπο!',
          'calm_empathy'
        );
      }
    }, 450);
  };

  if (!active) {
    return (
      <div className="px-3.5 pt-3 pb-24 max-w-[460px] mx-auto space-y-3">
        <div className="bg-[#1b4332] text-white rounded-3xl p-4 shadow-sm">
          <h2 className="text-xl font-black">5-Λεπτα Μίνι-Παιχνίδια</h2>
          <p className="text-xs text-emerald-100 mt-1 font-semibold">
            Μικρή σκακιέρα, μεγάλη συγκέντρωση! Κάθε παιχνίδι χτίζει μια σούπερ ικανότητα χωρίς σύγχυση.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {MINI_GAMES.map((mg) => (
            <button
              key={mg.id}
              type="button"
              onClick={() => startMiniGame(mg)}
              className="w-full text-left bg-white border-2 border-stone-200 hover:border-emerald-500 rounded-2xl p-3.5 shadow-sm flex items-center gap-3 active:scale-[0.99] transition"
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-2xl flex items-center justify-center shrink-0">
                {mg.icon}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-sm text-[#1f2933]">{mg.titleEl}</p>
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{mg.subtitleEl}</p>
                {profile.bilingualEcho && (
                  <p className="text-[11px] font-bold text-emerald-700 mt-0.5">{mg.englishName}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="px-3 pt-2 pb-24 max-w-[460px] mx-auto flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            greekAudio.stopSpeech();
            setRaceRunning(false);
            setActive(null);
          }}
          className="h-10 px-3 rounded-xl bg-white border border-stone-200 text-stone-700 font-bold text-sm flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Μίνι-Παιχνίδια
        </button>
        <span className="text-sm font-black text-[#1b4332] truncate">{active.titleEl}</span>
        <button
          type="button"
          onClick={() => startMiniGame(active)}
          className="h-10 w-10 rounded-xl bg-white border border-stone-200 flex items-center justify-center text-stone-700"
          aria-label="Επανεκκίνηση"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Mode-specific status bar */}
      {active.mode === 'four_corners' && (
        <div className="flex items-center justify-between bg-white border border-emerald-200 rounded-2xl px-3.5 py-2 text-xs font-extrabold">
          <span>Γωνίες: {visitedCorners.length}/4 ({visitedCorners.join(', ')})</span>
          <span className="text-emerald-800">Άλματα: {jumpCount} (Ρεκόρ: 15)</span>
        </div>
      )}

      {active.mode === 'coord_race' && (
        <div className="flex items-center justify-between bg-white border border-amber-300 rounded-2xl px-3.5 py-2 text-sm font-black">
          <span className="text-emerald-800">Σκορ: {raceScore}</span>
          <span className="text-amber-700">⏱ {raceTimeLeft}s</span>
          {!raceRunning ? (
            <button
              type="button"
              onClick={() => {
                setRaceScore(0);
                setRaceTimeLeft(30);
                setGameOver(null);
                setRaceRunning(true);
                callNextCoordinate();
              }}
              className="px-3 py-1 rounded-xl bg-[#1b4332] text-white text-xs font-extrabold"
            >
              Έναρξη!
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                const spoken = speakableSquareEl(raceTarget, profile.coordinateVoiceMode);
                void greekAudio.speak(spoken, { coordinateMode: profile.coordinateVoiceMode });
              }}
              className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-extrabold flex items-center gap-1"
            >
              <Volume2 className="w-3.5 h-3.5" /> Ξανά
            </button>
          )}
        </div>
      )}

      <CoachBanner messageEl={coachMsg} englishSub={active.englishName} mood={mood} />

      <ChessBoardView
        fen={fen}
        orientation="white"
        dests={dests}
        turnColor="white"
        movableColor={active.mode === 'coord_race' ? undefined : 'white'}
        lastMove={lastMove}
        inputMode={profile.inputMode}
        viewOnly={active.mode === 'coord_race' || Boolean(gameOver)}
        overlays={
          active.mode === 'four_corners'
            ? {
                highlightSquares: ['a1', 'a8', 'h8', 'h1'].map((sq) => ({
                  square: sq,
                  color: visitedCorners.includes(sq) ? 'green' : 'gold',
                  label: visitedCorners.includes(sq) ? '✓' : '★',
                })),
              }
            : active.mode === 'coord_race' && raceFlash
              ? { highlightSquares: [{ square: raceFlash.sq, color: raceFlash.color }] }
              : undefined
        }
        onMove={handleMiniMove}
        onSquareTap={(sq) => {
          if (active.mode !== 'coord_race' || !raceRunning) return;
          if (sq === raceTarget) {
            greekAudio.playSfx('success');
            setRaceScore((s) => s + 1);
            setRaceFlash({ sq, color: 'green' });
            setTimeout(() => setRaceFlash(null), 280);
            callNextCoordinate();
          } else {
            greekAudio.playSfx('gentle_nudge');
            setRaceFlash({ sq, color: 'red' });
            setTimeout(() => setRaceFlash(null), 280);
          }
        }}
      />

      {gameOver && (
        <div className="bg-white border-2 border-amber-300 rounded-2xl p-4 text-center space-y-2.5 shadow-sm">
          <div className="flex items-center justify-center gap-2 text-lg font-black text-[#1b4332]">
            <Trophy className="w-5 h-5 text-amber-500" />
            {gameOver === 'win' ? 'Φοβερή προσπάθεια!' : 'Πάμε άλλον ένα γύρο!'}
          </div>
          <button
            type="button"
            onClick={() => startMiniGame(active)}
            className="w-full py-3 rounded-2xl bg-[#1b4332] text-white font-extrabold text-sm active:scale-[0.98]"
          >
            Παίξε Ξανά
          </button>
        </div>
      )}
    </div>
  );
};
