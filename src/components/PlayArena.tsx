import React, { useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
  Hand,
  Sparkles,
  Heart,
  RotateCcw,
  Users,
  Bot,
  Flame,
  CheckCircle2,
  Lightbulb,
} from 'lucide-react';
import type { Role } from 'chessops';
import { ChessBoardView } from './ChessBoardView';
import { CoachBanner } from './CoachBanner';
import { greekAudio } from '../audio/greekAudioEngine';
import {
  STARTING_FEN,
  applyStandardMove,
  getLegalDestsMap,
  getMaterialScore,
  getOddsStartingFen,
  loadChessPosition,
} from '../chess/boardEngine';
import { chooseBotMove } from '../chess/humanBot';
import { evaluateOpeningCdc, findHangingPieces } from '../chess/pedagogicalCoach';
import { analyzeGameForDetective } from '../chess/detectiveAnalyzer';
import { STATIC_COACH_LINES } from '../data/staticCoachLines';
import {
  ODDS_TIER_LABELS,
  useFamilyStore,
  type SavedGameRecord,
} from '../store/useFamilyStore';

type ArenaMode = 'adaptive_bot' | 'terrible_opening' | 'pass_and_play';

const SECRET_MISSIONS = [
  { id: 'castle10', textEl: 'Μυστική Αποστολή: Κάνε Ροκέ μέχρι την 10η κίνηση!' },
  { id: 'center', textEl: 'Μυστική Αποστολή: Έλεγξε το κέντρο (e4, d4, e5, d5) και βγάλε 2 ελαφρά κομμάτια!' },
  { id: 'safe_hands', textEl: 'Μυστική Αποστολή: Κάνε Έλεγχο πριν από κάθε κίνηση — μηδέν αφύλακτα κομμάτια!' },
  { id: 'luft', textEl: 'Μυστική Αποστολή: Αφού κάνεις Ροκέ, άνοιξε παράθυρο (h3) όταν ανοίξει το κέντρο!' },
];

interface PlayArenaProps {
  onOpenDetective: (gameId?: string) => void;
}

export const PlayArena: React.FC<PlayArenaProps> = ({ onOpenDetective }) => {
  const profile = useFamilyStore((s) => s.profile);
  const saveCompletedGame = useFamilyStore((s) => s.saveCompletedGame);

  const [mode, setMode] = useState<ArenaMode>('adaptive_bot');
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [startFen, setStartFen] = useState(() => getOddsStartingFen(profile.oddsLadderTier));
  const [fen, setFen] = useState(() => getOddsStartingFen(profile.oddsLadderTier));
  const [uciHistory, setUciHistory] = useState<string[]>([]);
  const [sanHistory, setSanHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<[string, string] | undefined>(undefined);
  const [thinkingOutLoud, setThinkingOutLoud] = useState(true);
  const [mission, setMission] = useState(SECRET_MISSIONS[0]);
  const [missionDone, setMissionDone] = useState(false);

  // "Sit on Your Hands" Pre-Move Blunder Check state (Doc Section 5.1)
  const [blunderCheckPassed, setBlunderCheckPassed] = useState(!profile.blunderCheckGate);
  const [showDangerPulse, setShowDangerPulse] = useState(false);

  const [coachMsg, setCoachMsg] = useState<string>(STATIC_COACH_LINES.arenaInitialPrompt);
  const [mood, setMood] = useState<'coach' | 'celebrate' | 'calm' | 'think'>('coach');
  const [outcome, setOutcome] = useState<'win' | 'loss' | 'draw' | null>(null);
  const [savedGame, setSavedGame] = useState<SavedGameRecord | null>(null);
  const [botThinking, setBotThinking] = useState(false);

  // Optional slow increment clock (10+5 or 15+10 ONLY when unlocked in Parent Settings; default untimed!)
  const initialClockSec =
    profile.timeControl === '15+10' ? 900 : profile.timeControl === '10+5' ? 600 : 0;
  const incrementSec =
    profile.timeControl === '15+10' ? 10 : profile.timeControl === '10+5' ? 5 : 0;
  const [whiteSec, setWhiteSec] = useState(initialClockSec);
  const [blackSec, setBlackSec] = useState(initialClockSec);

  const pos = useMemo(() => loadChessPosition(fen), [fen]);
  const turnColor = pos?.turn ?? 'white';

  const speak = (
    text: string,
    opts?: { style?: 'warm_coach' | 'excited_praise' | 'calm_empathy'; audioKey?: string }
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

  const resetGame = (nextMode: ArenaMode = mode) => {
    greekAudio.unlock();
    setMode(nextMode);
    const nextStart =
      nextMode === 'adaptive_bot'
        ? getOddsStartingFen(profile.oddsLadderTier)
        : STARTING_FEN;
    setStartFen(nextStart);
    setFen(nextStart);
    setOrientation('white');
    setUciHistory([]);
    setSanHistory([]);
    setLastMove(undefined);
    setOutcome(null);
    setSavedGame(null);
    setMissionDone(false);
    setMission(SECRET_MISSIONS[Math.floor(Math.random() * SECRET_MISSIONS.length)]);
    setBlunderCheckPassed(!profile.blunderCheckGate);
    setShowDangerPulse(false);
    setWhiteSec(initialClockSec);
    setBlackSec(initialClockSec);
    setMood('coach');
    speak(
      nextMode === 'terrible_opening'
        ? STATIC_COACH_LINES.arenaTerribleOpeningIntro
        : nextMode === 'pass_and_play'
          ? STATIC_COACH_LINES.arenaPassAndPlayIntro
          : `Καλή παρτίδα! ${ODDS_TIER_LABELS[profile.oddsLadderTier].el}. Πριν κινήσεις, κάνε τον Έλεγχο: τι μπορεί να με κόψει;`
    );
  };

  // Optional slow clock tick
  useEffect(() => {
    if (profile.timeControl === 'untimed' || outcome || uciHistory.length === 0) return;
    const t = window.setInterval(() => {
      if (turnColor === 'white') setWhiteSec((s) => Math.max(0, s - 1));
      else setBlackSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [profile.timeControl, turnColor, outcome, uciHistory.length]);

  const finishGame = async (
    result: 'win' | 'loss' | 'draw',
    finalUcis: string[],
    finalSans: string[]
  ) => {
    setOutcome(result);
    const report = analyzeGameForDetective(finalUcis, startFen, orientation);
    const pgn = finalSans
      .map((s, idx) => (idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ${s}` : s))
      .join(' ');

    if (result === 'win') {
      greekAudio.playSfx('success');
      setMood('celebrate');
      speak(STATIC_COACH_LINES.arenaWin, {
        style: 'excited_praise',
        audioKey: 'praise_mate',
      });
    } else if (result === 'loss') {
      setMood('calm');
      // 10-Minute Cool-Down Empathy Rule (Doc Section 8)
      speak(STATIC_COACH_LINES.arenaLoss, { style: 'calm_empathy', audioKey: 'loss_empathy' });
    } else {
      setMood('calm');
      speak(STATIC_COACH_LINES.arenaDraw, { style: 'calm_empathy' });
    }

    const saved = await saveCompletedGame({
      playedAt: Date.now(),
      pgn,
      opponent: mode,
      oddsTier: mode === 'adaptive_bot' ? profile.oddsLadderTier : 'even',
      result,
      ...(result === 'loss' ? { cooldownUntil: Date.now() + 10 * 60 * 1000 } : {}),
      proudMovePly: report.proudMovePly,
      mistakeTags: report.mistakeTags,
      criticalMoments: report.criticalMoments,
      reviewed: false,
    });
    if (saved) setSavedGame(saved);
  };

  const dests = useMemo(() => {
    if (outcome || botThinking) return new Map<string, string[]>();
    if (mode !== 'pass_and_play' && turnColor !== orientation) return new Map<string, string[]>();
    if (profile.blunderCheckGate && !blunderCheckPassed && mode !== 'pass_and_play') {
      return new Map<string, string[]>();
    }
    return getLegalDestsMap(fen);
  }, [fen, outcome, botThinking, mode, turnColor, orientation, profile.blunderCheckGate, blunderCheckPassed]);

  const hangingWhiteSquares = useMemo(() => {
    if (!showDangerPulse) return [];
    return findHangingPieces(fen, orientation);
  }, [fen, orientation, showDangerPulse]);

  const handlePlayerMove = (from: string, to: string, promotion?: Role) => {
    if (outcome) return;
    const res = applyStandardMove(fen, from, to, promotion);
    if (!res) return;

    greekAudio.playSfx(res.isCheck ? 'check' : res.captured ? 'capture' : 'move');
    const nextUcis = [...uciHistory, res.uci];
    const nextSans = [...sanHistory, res.san];
    setFen(res.fen);
    setUciHistory(nextUcis);
    setSanHistory(nextSans);
    setLastMove([from, to]);
    setShowDangerPulse(false);
    if (incrementSec > 0) {
      if (turnColor === 'white') setWhiteSec((s) => s + incrementSec);
      else setBlackSec((s) => s + incrementSec);
    }

    // Evaluate C-D-C principles & Secret Mission
    const moveNum = Math.ceil(nextUcis.length / 2);
    const cdc = evaluateOpeningCdc(res.fen, orientation, from, to, moveNum);
    if (res.isCheck && !res.isCheckmate) {
      speak(STATIC_COACH_LINES.arenaCheck, { style: 'warm_coach' });
    } else if (mission.id === 'castle10' && cdc.hasCastled && moveNum <= 10 && !missionDone) {
      setMissionDone(true);
      speak(STATIC_COACH_LINES.arenaMissionCastle, {
        style: 'excited_praise',
      });
    } else if (mission.id === 'center' && cdc.centerControlled && cdc.minorsDeveloped >= 2 && !missionDone) {
      setMissionDone(true);
      speak(STATIC_COACH_LINES.arenaMissionCenter, {
        style: 'excited_praise',
      });
    } else if (cdc.warningEl && mode !== 'pass_and_play') {
      speak(cdc.warningEl);
    } else if (cdc.praiseEl && mode !== 'pass_and_play') {
      speak(cdc.praiseEl, { style: 'excited_praise' });
    }

    if (res.isCheckmate) {
      void finishGame(turnColor === orientation ? 'win' : 'loss', nextUcis, nextSans);
      return;
    }
    if (res.isStalemate || res.isInsufficientMaterial || res.isFiftyMove) {
      void finishGame('draw', nextUcis, nextSans);
      return;
    }

    if (mode === 'pass_and_play') {
      return;
    }

    // Trigger bot reply
    setBotThinking(true);
    setTimeout(() => {
      const botChoice = chooseBotMove(
        res.fen,
        mode === 'terrible_opening' ? 'terrible_opening' : 'adaptive_bot',
        profile.oddsLadderTier === 'even' ? 'club_kid' : 'gentle',
        profile.coordinateVoiceMode
      );
      setBotThinking(false);
      if (!botChoice) return;

      const bRes = applyStandardMove(res.fen, botChoice.from, botChoice.to, botChoice.promotion);
      if (!bRes) return;

      greekAudio.playSfx(bRes.isCheck ? 'check' : bRes.captured ? 'capture' : 'move');
      const u2 = [...nextUcis, bRes.uci];
      const s2 = [...nextSans, bRes.san];
      setFen(bRes.fen);
      setUciHistory(u2);
      setSanHistory(s2);
      setLastMove([botChoice.from, botChoice.to]);
      if (profile.blunderCheckGate) setBlunderCheckPassed(false);

      if (bRes.isCheckmate) {
        void finishGame('loss', u2, s2);
        return;
      }
      if (bRes.isStalemate || bRes.isInsufficientMaterial || bRes.isFiftyMove) {
        void finishGame('draw', u2, s2);
        return;
      }

      if (bRes.isCheck && !bRes.isCheckmate) {
        speak(STATIC_COACH_LINES.arenaCheck, { style: 'warm_coach' });
      } else if (thinkingOutLoud) {
        speak(botChoice.thoughtOutLoudEl);
      }
    }, 520);
  };

  // Transparent Board Flip equalizer (Doc Section 7.2)
  const mat = getMaterialScore(fen);
  const childAdvantage = orientation === 'white' ? mat.diff : -mat.diff;
  const offerFlip = mode === 'adaptive_bot' && !outcome && childAdvantage <= -5;

  const formatClock = (s: number) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="px-3 pt-2 pb-24 max-w-[460px] mx-auto flex flex-col gap-2.5">
      {/* Mode switcher pills */}
      <div className="grid grid-cols-3 gap-1.5 bg-white p-1 rounded-2xl border border-stone-200 shadow-xs">
        {(
          [
            { id: 'adaptive_bot', label: 'Σκάλα', icon: Bot },
            { id: 'terrible_opening', label: 'Κακό Άνοιγμα', icon: Flame },
            { id: 'pass_and_play', label: 'Δίπλα-Δίπλα', icon: Users },
          ] as const
        ).map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => resetGame(m.id)}
              className={`py-2 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition ${
                active ? 'bg-[#1b4332] text-white shadow-xs' : 'text-stone-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {m.label}
            </button>
          );
        })}
      </div>

      {/* Secret Mission & Odds badge */}
      <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 rounded-2xl px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-amber-950 min-w-0">
          {missionDone ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
          )}
          <span className="truncate">{mission.textEl}</span>
        </div>
        {profile.timeControl !== 'untimed' && (
          <span className="shrink-0 font-black text-[#1b4332] bg-white px-2 py-0.5 rounded-lg border border-amber-200">
            ⏱ {formatClock(orientation === 'white' ? whiteSec : blackSec)}
          </span>
        )}
      </div>

      {/* Coach Audio Banner */}
      <CoachBanner
        messageEl={coachMsg}
        actionCueEl={
          outcome
            ? outcome === 'win'
              ? '🏆 Νίκησες! Μπράβο πρωταθλητή!'
              : outcome === 'loss'
                ? '💙 Καλή προσπάθεια! Πάρε μια ανάσα!'
                : '🤝 Ωραία ισοπαλία!'
            : botThinking
              ? '🤔 Ο αντίπαλος σκέφτεται την κίνησή του...'
              : mode !== 'pass_and_play' && profile.blunderCheckGate && !blunderCheckPassed
                ? '✋ Πρώτα πάτα το κίτρινο κουμπί «Έλεγξα» παρακάτω!'
                : mode === 'pass_and_play'
                  ? turnColor === 'white'
                    ? '⚪ Σειρά των Λευκών!'
                    : '⚫ Σειρά των Μαύρων!'
                  : '👆 Σειρά σου: Πάτα ένα κομμάτι σου και παίξε!'
        }
        englishSub={
          mode === 'adaptive_bot'
            ? ODDS_TIER_LABELS[profile.oddsLadderTier].en
            : mode === 'terrible_opening'
              ? 'Terrible Opening Challenge (C-D-C)'
              : 'Side-by-Side Co-Play'
        }
        mood={mood}
      />

      {/* Board */}
      <ChessBoardView
        fen={fen}
        orientation={orientation}
        dests={dests}
        turnColor={turnColor}
        movableColor={mode === 'pass_and_play' ? 'both' : orientation}
        lastMove={lastMove}
        check={pos?.isCheck() ?? false}
        inputMode={profile.inputMode}
        viewOnly={Boolean(outcome)}
        overlays={(() => {
          const highlights: Array<{ square: string; color: 'red' | 'green'; label: string }> = [];
          if (showDangerPulse) {
            for (const sq of hangingWhiteSquares) {
              highlights.push({ square: sq, color: 'red', label: 'Κίνδυνος!' });
            }
            const enemyColor = orientation === 'white' ? 'black' : 'white';
            for (const sq of findHangingPieces(fen, enemyColor)) {
              highlights.push({ square: sq, color: 'green', label: 'Δωρεάν!' });
            }
          }
          return highlights.length > 0 ? { highlightSquares: highlights } : undefined;
        })()}
        onMove={handlePlayerMove}
      />

      {/* "Sit on Your Hands" Blunder Check Gate (Doc Section 5.1) */}
      {!outcome && mode !== 'pass_and_play' && profile.blunderCheckGate && !blunderCheckPassed && (
        <button
          type="button"
          onClick={() => {
            setShowDangerPulse(true);
            setBlunderCheckPassed(true);
            const hanging = findHangingPieces(fen, orientation);
            if (hanging.length > 0) {
              speak(
                `Μπράβο που έλεγξες! Πρόσεξε στο ${hanging.join(', ')} — κάποιο κομμάτι σου απειλείται! Τώρα παίξε έξυπνα!`
              );
            } else {
              speak(STATIC_COACH_LINES.arenaBlunderAllSafe);
            }
          }}
          className="w-full py-3.5 px-4 rounded-2xl bg-amber-400 border-b-4 border-amber-600 text-[#1b4332] font-black text-sm shadow-md flex items-center justify-center gap-2 active:scale-[0.98]"
        >
          <Hand className="w-5 h-5" />
          Κάτσε στα χέρια σου: Έλεγξα τι μπορεί να με κόψει!
        </button>
      )}

      {/* Board Flip offer when child falls far behind (Doc Section 7.2) */}
      {offerFlip && (
        <button
          type="button"
          onClick={() => {
            const nextOrient = orientation === 'white' ? 'black' : 'white';
            setOrientation(nextOrient);
            setBlunderCheckPassed(true);
            speak(STATIC_COACH_LINES.arenaBoardFlip);
          }}
          className="w-full py-2.5 px-3 rounded-2xl bg-sky-100 border border-sky-300 text-sky-950 font-extrabold text-xs flex items-center justify-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Θέλεις να γυρίσουμε τη σκακιέρα για να παίξεις τη δυνατή πλευρά;
        </button>
      )}

      {/* 10-Minute Cool-Down Empathy Card after a Loss (Doc Section 8) */}
      {outcome && (
        <div
          className={`rounded-3xl border-2 p-4 text-center space-y-3 shadow-sm ${
            outcome === 'loss'
              ? 'bg-sky-50 border-sky-200'
              : 'bg-amber-50 border-amber-300'
          }`}
        >
          <div className="flex items-center justify-center gap-2 text-lg font-black text-[#1b4332]">
            {outcome === 'loss' ? (
              <>
                <Heart className="w-5 h-5 text-sky-600 fill-sky-200" />
                Καλή Παρτίδα! (Κανόνας 10 Λεπτών)
              </>
            ) : outcome === 'win' ? (
              <>🏆 Συγχαρητήρια! Καλή Παρτίδα!</>
            ) : (
              <>🤝 Draw — Καλή Παρτίδα!</>
            )}
          </div>
          <p className="text-xs font-bold text-slate-700 leading-relaxed">
            {outcome === 'loss'
              ? 'Ακόμα και οι Παγκόσμιοι Πρωταθλητές χάνουν! Πάρε μια βαθιά ανάσα, πιες λίγο νερό, και αργότερα μπορούμε να κάνουμε την Πρόκληση του Ντετέκτιβ.'
              : 'Η παρτίδα αποθηκεύτηκε! Μπορείς να δεις την κίνηση που σε έκανε πιο περήφανο στον Ντετέκτιβ.'}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => resetGame(mode)}
              className="flex-1 py-3 rounded-2xl bg-[#1b4332] text-white font-extrabold text-sm"
            >
              Νέα Παρτίδα
            </button>
            <button
              type="button"
              onClick={() => onOpenDetective(savedGame?.id)}
              className="flex-1 py-3 rounded-2xl bg-white border-2 border-emerald-300 text-[#1b4332] font-extrabold text-sm"
            >
              🕵️ Ντετέκτιβ
            </button>
          </div>
        </div>
      )}

      {/* Bottom controls + Live Coach Position Help Button */}
      {!outcome && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setShowDangerPulse(true);
              setBlunderCheckPassed(true);
              setMood('think');
              const myHanging = findHangingPieces(fen, orientation);
              const enemyColor = orientation === 'white' ? 'black' : 'white';
              const enemyHanging = findHangingPieces(fen, enemyColor);
              if (myHanging.length > 0) {
                speak(
                  `Βοήθεια θέσης! Πρόσεξε τα κόκκινα τετράγωνα (${myHanging.join(', ')}) — κάποιο κομμάτι σου απειλείται! Φύλαξέ το ή φύγε σε ασφαλές τετράγωνο!`
                );
              } else if (enemyHanging.length > 0) {
                speak(
                  `Βοήθεια θέσης! Κοίτα τα πράσινα τετράγωνα (${enemyHanging.join(', ')}) — ο αντίπαλος άφησε κομμάτι αφύλακτο!`
                );
              } else {
                speak(STATIC_COACH_LINES.arenaHelpBalanced);
              }
            }}
            className="h-11 px-3 rounded-2xl bg-amber-300 border-b-4 border-amber-500 text-[#1b4332] font-black text-xs flex items-center gap-1 active:scale-95 shrink-0"
          >
            <Lightbulb className="w-4 h-4" /> Βοήθεια
          </button>
          <button
            type="button"
            onClick={() => setThinkingOutLoud((v) => !v)}
            className={`flex-1 h-11 rounded-2xl border font-bold text-xs px-2 flex items-center justify-center gap-1 ${
              thinkingOutLoud
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-white border-stone-200 text-stone-600'
            }`}
          >
            🗣️ {thinkingOutLoud ? 'Φωνή: ΝΑΙ' : 'Φωνή: ΟΧΙ'}
          </button>
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
            className="h-11 px-3 rounded-2xl bg-white border border-stone-200 text-stone-700 font-bold text-xs flex items-center gap-1"
            aria-label="Γύρισε τη σκακιέρα"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => resetGame(mode)}
            className="h-11 px-3 rounded-2xl bg-white border border-stone-200 text-stone-700 font-bold text-xs flex items-center gap-1"
            aria-label="Νέα παρτίδα"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
