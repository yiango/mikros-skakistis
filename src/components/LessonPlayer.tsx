import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Lightbulb,
  RotateCcw,
  CheckCircle2,
  Star,
  HelpCircle,
  Volume2,
} from 'lucide-react';
import type { Role } from 'chessops';
import type { BoardOverlayConfig, CurriculumLesson, LessonQuizOption } from '../data/curriculum';
import { LESSON_STEP_WHY_EL } from '../data/whyExplanations';
import { ChessBoardView } from './ChessBoardView';
import { CoachBanner } from './CoachBanner';
import { greekAudio } from '../audio/greekAudioEngine';
import {
  applyStandardMove,
  applyUciMove,
  getLegalDestsMap,
  loadChessPosition,
} from '../chess/boardEngine';
import { chooseBotMove } from '../chess/humanBot';
import { analyzeKqBoxMethod } from '../chess/pedagogicalCoach';
import { STATIC_COACH_LINES } from '../data/staticCoachLines';
import { useFamilyStore } from '../store/useFamilyStore';

interface LessonPlayerProps {
  lesson: CurriculumLesson;
  onExit: () => void;
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({ lesson, onExit }) => {
  const profile = useFamilyStore((s) => s.profile);
  const recordLessonCompletion = useFamilyStore((s) => s.recordLessonCompletion);

  const [stepIdx, setStepIdx] = useState(0);
  const step = lesson.steps[stepIdx];

  const [fen, setFen] = useState(step.fen);
  const [lastMove, setLastMove] = useState<[string, string] | undefined>(undefined);
  const [coachMsg, setCoachMsg] = useState(step.promptEl);
  const [mood, setMood] = useState<'coach' | 'celebrate' | 'calm' | 'think'>('coach');
  const [stepSolved, setStepSolved] = useState(step.type === 'demo');
  // 3-level progressive stuck-child Help Ladder:
  // 0 = hidden, 1 = Explain position + WHY, 2 = Pulse the piece to tap, 3 = Show green arrow + exact move
  const [helpTier, setHelpTier] = useState<0 | 1 | 2 | 3>(0);
  const [showWhyBox, setShowWhyBox] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [paperDotVisible, setPaperDotVisible] = useState(Boolean(step.overlays?.paperDotSquare));
  const [savingSync, setSavingSync] = useState(false);

  const whyText = step.whyEl || LESSON_STEP_WHY_EL[step.id];
  const primaryMoveUci = step.expectedUcis?.[0];
  const canVisualStepHelp = step.type === 'move' && Boolean(primaryMoveUci && primaryMoveUci.length >= 4);

  const speakCoach = (
    text: string,
    opts?: { style?: 'warm_coach' | 'excited_praise' | 'calm_empathy'; audioKey?: string; englishEcho?: string }
  ) => {
    setCoachMsg(text);
    void greekAudio.speak(text, {
      audioKey: opts?.audioKey,
      englishEcho: opts?.englishEcho,
      bilingualEcho: profile.bilingualEcho,
      coordinateMode: profile.coordinateVoiceMode,
      speechRate: profile.speechRate,
      style: opts?.style ?? 'warm_coach',
    });
  };

  useEffect(() => {
    const s = lesson.steps[stepIdx];
    setFen(s.fen);
    setLastMove(undefined);
    setStepSolved(s.type === 'demo');
    setHelpTier(0);
    setShowWhyBox(s.type === 'demo');
    setSelectedQuizId(null);
    setMood('coach');
    setPaperDotVisible(Boolean(s.overlays?.paperDotSquare));

    if (s.autoDemoMoveUci) {
      const timer = setTimeout(() => {
        const res = applyUciMove(s.fen, s.autoDemoMoveUci!);
        if (res) {
          greekAudio.playSfx('move');
          setFen(res.fen);
          setLastMove([s.autoDemoMoveUci!.slice(0, 2), s.autoDemoMoveUci!.slice(2, 4)]);
        }
        speakCoach(s.promptEl, { audioKey: s.audioKey, englishEcho: s.englishEcho });
      }, 700);
      return () => clearTimeout(timer);
    }

    speakCoach(s.promptEl, { audioKey: s.audioKey, englishEcho: s.englishEcho });
    return () => {
      greekAudio.stopSpeech();
    };
  }, [stepIdx, lesson.id]);

  const pos = useMemo(() => loadChessPosition(fen), [fen]);
  const dests = useMemo(() => {
    if (stepSolved || step.type === 'quiz' || step.type === 'demo') {
      return new Map<string, string[]>();
    }
    return getLegalDestsMap(fen);
  }, [fen, stepSolved, step.type]);

  // Combine step overlays with progressive stuck-child visual help (Level 2 pulse + Level 3 arrow)
  const activeOverlays = useMemo<BoardOverlayConfig | undefined>(() => {
    const base: BoardOverlayConfig = step.overlays
      ? {
          ...step.overlays,
          paperDotSquare: paperDotVisible ? step.overlays.paperDotSquare : undefined,
        }
      : {};

    if (!stepSolved && canVisualStepHelp && primaryMoveUci) {
      const fromSq = primaryMoveUci.slice(0, 2);
      const toSq = primaryMoveUci.slice(2, 4);
      if (helpTier === 2) {
        base.pulsePieceSquare = fromSq;
      } else if (helpTier === 3) {
        base.pulsePieceSquare = fromSq;
        base.arrows = [
          ...(base.arrows ?? []),
          { from: fromSq, to: toSq, color: 'green' },
        ];
      }
    }

    return Object.keys(base).length > 0 ? base : undefined;
  }, [step.overlays, paperDotVisible, stepSolved, canVisualStepHelp, primaryMoveUci, helpTier]);

  const actionCueEl = useMemo(() => {
    if (stepSolved) {
      return stepIdx < lesson.steps.length - 1
        ? '🌟 Μπράβο! Πάτα «Επόμενο Βήμα» παρακάτω!'
        : '🏆 Μπράβο! Πάτα «Τέλος Μαθήματος!»';
    }
    if (step.actionCueEl) return step.actionCueEl;
    if (step.type === 'quiz') return '👆 Διάλεξε τη σωστή απάντηση παρακάτω!';
    if (step.type === 'demo') return '👀 Κοίτα τη σκακιέρα και πάτα «Επόμενο Βήμα»!';
    const side = (step.orientation ?? 'white') === 'black' ? 'μαύρο' : 'λευκό';
    if (step.type === 'live_drill') return `🎮 Σειρά σου: Πάτα ένα ${side} κομμάτι και παίξε!`;
    return `👆 Σειρά σου: Πάτα ένα ${side} κομμάτι και κάνε τη σωστή κίνηση!`;
  }, [stepSolved, stepIdx, lesson.steps.length, step]);

  const handleProgressiveHelp = () => {
    const maxTier: 1 | 3 = canVisualStepHelp ? 3 : 1;
    const nextTier = Math.min(maxTier, helpTier + 1) as 1 | 2 | 3;
    setHelpTier(nextTier);
    setShowWhyBox(true);
    setMood('think');

    if (nextTier === 1) {
      const explainText = step.hintEl || whyText || STATIC_COACH_LINES.lessonDefaultWrong;
      speakCoach(explainText);
    } else if (nextTier === 2 && primaryMoveUci) {
      const fromSq = primaryMoveUci.slice(0, 2);
      speakCoach(`Κοίτα το φωτισμένο κομμάτι στο ${fromSq}! Πού μπορεί να πάει;`);
    } else if (nextTier === 3 && primaryMoveUci) {
      const fromSq = primaryMoveUci.slice(0, 2);
      const toSq = primaryMoveUci.slice(2, 4);
      speakCoach(`Δες το πράσινο βέλος: παίξε από το ${fromSq} στο ${toSq}!`);
    }
  };

  const handleMove = (from: string, to: string, promotion?: Role) => {
    if (stepSolved) return;
    const res = applyStandardMove(fen, from, to, promotion);
    if (!res) return;

    if (step.type === 'move') {
      const matchedExpected =
        (step.expectedUcis && step.expectedUcis.includes(res.uci)) ||
        (step.allowAnyCheckmate && res.isCheckmate);

      if (matchedExpected) {
        greekAudio.playSfx('success');
        setFen(res.fen);
        setLastMove([from, to]);
        if (res.isEnPassant) setPaperDotVisible(false);
        setStepSolved(true);
        setShowWhyBox(true);
        setMood('celebrate');
        speakCoach(step.successEl || STATIC_COACH_LINES.lessonDefaultSuccess, {
          style: 'excited_praise',
          audioKey: 'praise_great',
        });
      } else {
        greekAudio.playSfx('gentle_nudge');
        setMistakes((m) => m + 1);
        setMood('think');
        speakCoach(step.wrongMoveFeedbackEl || STATIC_COACH_LINES.lessonDefaultWrong, {
          audioKey: 'try_again',
        });
      }
      return;
    }

    if (step.type === 'live_drill') {
      greekAudio.playSfx(res.isCheck ? 'check' : res.captured ? 'capture' : 'move');
      setFen(res.fen);
      setLastMove([from, to]);

      if (res.isCheckmate) {
        greekAudio.playSfx('success');
        setStepSolved(true);
        setShowWhyBox(true);
        setMood('celebrate');
        speakCoach(STATIC_COACH_LINES.lessonDrillMate, {
          style: 'excited_praise',
          audioKey: 'praise_mate',
        });
        return;
      }

      if (res.isStalemate) {
        greekAudio.playSfx('gentle_nudge');
        setMistakes((m) => m + 1);
        setMood('calm');
        speakCoach(STATIC_COACH_LINES.lessonDrillStalemate, { style: 'calm_empathy' });
        return;
      }

      if (step.overlays?.showKqBox) {
        const box = analyzeKqBoxMethod(res.fen, 'white');
        if (box?.stopRuleTriggered) {
          speakCoach(box.coachingHintEl, { audioKey: 'stop_queen' });
        }
      }

      setTimeout(() => {
        const botChoice = chooseBotMove(res.fen, 'endgame_bot', 'gentle', profile.coordinateVoiceMode);
        if (!botChoice) return;
        const botRes = applyStandardMove(res.fen, botChoice.from, botChoice.to, botChoice.promotion);
        if (botRes) {
          greekAudio.playSfx('move');
          setFen(botRes.fen);
          setLastMove([botChoice.from, botChoice.to]);
        }
      }, 420);
    }
  };

  const handleQuizOption = (opt: LessonQuizOption) => {
    setSelectedQuizId(opt.id);
    if (opt.correct) {
      greekAudio.playSfx('success');
      setStepSolved(true);
      setShowWhyBox(true);
      setMood('celebrate');
      speakCoach(opt.feedbackEl, { style: 'excited_praise' });
    } else {
      greekAudio.playSfx('gentle_nudge');
      setMistakes((m) => m + 1);
      setMood('think');
      speakCoach(opt.feedbackEl);
    }
  };

  const handleNext = async () => {
    if (stepIdx < lesson.steps.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      const earnedStars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
      setFinished(true);
      setMood('celebrate');
      speakCoach(
        `Συγχαρητήρια! Ολοκλήρωσες το μάθημα «${lesson.titleEl}» και κέρδισες ${earnedStars} αστέρια!`,
        { style: 'excited_praise' }
      );
      setSavingSync(true);
      await recordLessonCompletion(lesson.id, earnedStars, lesson.steps.length);
      setSavingSync(false);
    }
  };

  if (finished) {
    const earnedStars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
    return (
      <div className="px-4 py-6 max-w-[440px] mx-auto text-center space-y-5">
        <div className="bg-white border-2 border-amber-300 rounded-3xl p-6 shadow-md space-y-4">
          <div className="text-5xl">{lesson.icon}</div>
          <h2 className="text-2xl font-black text-[#1b4332]">Μπράβο Πρωταθλητή!</h2>
          <p className="text-sm font-bold text-slate-600">{lesson.titleEl}</p>
          <div className="flex justify-center gap-2 py-2">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-10 h-10 ${
                  s <= earnedStars ? 'text-amber-400 fill-amber-400' : 'text-stone-200'
                }`}
              />
            ))}
          </div>
          <p className="text-sm text-emerald-800 bg-emerald-50 rounded-xl p-3 font-semibold">
            {savingSync
              ? 'Αποθήκευση προόδου στην οικογένεια...'
              : 'Έμαθες μια ακόμα σπουδαία ικανότητα! Θυμήσου να τη δοκιμάσεις και στη φυσική σου σκακιέρα!'}
          </p>
          <button
            type="button"
            onClick={onExit}
            className="w-full py-3.5 rounded-2xl bg-[#1b4332] border-b-4 border-[#122e22] text-white font-extrabold text-base shadow-sm active:scale-[0.98]"
          >
            Πίσω στο Ταξίδι μου
          </button>
        </div>
      </div>
    );
  }

  const orientation = step.orientation ?? 'white';
  const helpButtonLabel =
    helpTier === 0
      ? canVisualStepHelp
        ? 'Βοήθεια (1/3)'
        : 'Εξήγησέ μου'
      : helpTier === 1 && canVisualStepHelp
        ? 'Δείξε Κομμάτι (2/3)'
        : canVisualStepHelp
          ? 'Δείξε Κίνηση (3/3)'
          : 'Άκου ξανά τη βοήθεια';

  return (
    <div className="px-3 pt-2 pb-6 max-w-[460px] mx-auto flex flex-col gap-2.5">
      {/* Top step bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            greekAudio.stopSpeech();
            onExit();
          }}
          className="h-10 px-3 rounded-xl bg-white border border-stone-200 text-stone-700 font-bold text-sm flex items-center gap-1.5 active:scale-95"
        >
          <ArrowLeft className="w-4 h-4" /> Πίσω
        </button>
        <div className="flex-1 text-center min-w-0">
          <p className="text-xs font-extrabold text-emerald-900 truncate">{step.titleEl}</p>
          <div className="flex items-center justify-center gap-1.5 mt-1">
            {lesson.steps.map((st, idx) => (
              <span
                key={st.id}
                className={`h-2 rounded-full transition-all ${
                  idx < stepIdx
                    ? 'w-5 bg-emerald-600'
                    : idx === stepIdx
                      ? 'w-7 bg-amber-500'
                      : 'w-2.5 bg-stone-300'
                }`}
              />
            ))}
          </div>
        </div>
        <span className="text-xs font-extrabold text-stone-600 bg-white px-2.5 py-1.5 rounded-xl border border-stone-200">
          {stepIdx + 1}/{lesson.steps.length}
        </span>
      </div>

      {/* Full Unclipped Greek Coach Audio Banner + Action Cue */}
      <CoachBanner
        messageEl={coachMsg}
        actionCueEl={actionCueEl}
        englishSub={step.englishEcho}
        mood={mood}
      />

      {/* High-Contrast Framed Chessboard + Pedagogical SVG Overlays */}
      <ChessBoardView
        fen={fen}
        orientation={orientation}
        dests={dests}
        turnColor={pos?.turn ?? orientation}
        movableColor={step.type === 'move' || step.type === 'live_drill' ? orientation : undefined}
        lastMove={lastMove}
        check={pos?.isCheck() ?? false}
        inputMode={profile.inputMode}
        overlays={activeOverlays}
        viewOnly={step.type === 'quiz' || step.type === 'demo' || stepSolved}
        fideKingFirstCheck={step.fideKingFirstCheck}
        onMove={handleMove}
        onKingFirstWarning={() => {
          greekAudio.playSfx('gentle_nudge');
          speakCoach(STATIC_COACH_LINES.lessonFideKingFirst);
        }}
      />

      {/* Quiz Options (Concrete Inquiry) */}
      {step.type === 'quiz' && step.quizOptions && (
        <div className="space-y-2">
          {step.quizOptions.map((opt) => {
            const isPicked = selectedQuizId === opt.id;
            const style =
              isPicked && opt.correct
                ? 'bg-emerald-600 text-white border-emerald-700'
                : isPicked && !opt.correct
                  ? 'bg-amber-50 text-amber-950 border-amber-400'
                  : 'bg-white text-slate-800 border-stone-200 hover:border-emerald-400';
            return (
              <button
                key={opt.id}
                type="button"
                disabled={stepSolved}
                onClick={() => handleQuizOption(opt)}
                className={`w-full text-left px-4 py-3 rounded-2xl border-2 border-b-4 font-bold text-sm shadow-xs transition active:scale-[0.99] ${style}`}
              >
                <div>{opt.labelEl}</div>
                {profile.bilingualEcho && opt.englishSub && (
                  <div className={`text-xs mt-0.5 ${isPicked && opt.correct ? 'text-emerald-100' : 'text-slate-500'}`}>
                    {opt.englishSub}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Structured Stuck-Child Help + "Γιατί;" Explanation Card */}
      {(helpTier > 0 || showWhyBox) && (step.hintEl || whyText) && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 space-y-2 shadow-xs">
          {helpTier > 0 && step.hintEl && !stepSolved && (
            <div className="text-sm font-extrabold text-amber-950 leading-snug">
              💡 <span className="underline decoration-amber-400">Συμβουλή:</span> {step.hintEl}
            </div>
          )}
          {whyText && (
            <div className="flex items-start justify-between gap-2 bg-white/80 rounded-xl p-2.5 border border-amber-200">
              <p className="text-xs font-bold text-slate-800 leading-relaxed">
                <span className="font-black text-[#1b4332]">
                  {whyText.startsWith('Γιατί') ? '🤔 ' : '🤔 Γιατί; '}
                </span>
                {whyText}
              </p>
              <button
                type="button"
                onClick={() => speakCoach(whyText)}
                aria-label="Άκου την εξήγηση Γιατί"
                className="shrink-0 w-8 h-8 rounded-lg bg-amber-200 text-[#1b4332] flex items-center justify-center active:scale-95"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Bottom Thumb-Safe Action Dock */}
      <div className="flex items-center gap-2 pt-1">
        {!stepSolved && (
          <>
            <button
              type="button"
              onClick={handleProgressiveHelp}
              className="flex-1 h-12 rounded-2xl bg-amber-300 border-b-4 border-amber-500 text-[#1b4332] font-black text-sm flex items-center justify-center gap-1.5 active:scale-95 shadow-xs"
            >
              <Lightbulb className="w-4 h-4" /> {helpButtonLabel}
            </button>
            {whyText && !showWhyBox && (
              <button
                type="button"
                onClick={() => {
                  setShowWhyBox(true);
                  speakCoach(whyText);
                }}
                className="h-12 px-3.5 rounded-2xl bg-white border-2 border-emerald-300 text-[#1b4332] font-black text-xs flex items-center justify-center gap-1 active:scale-95"
              >
                <HelpCircle className="w-4 h-4" /> Γιατί;
              </button>
            )}
          </>
        )}

        {(step.type === 'live_drill' || step.type === 'move') && !stepSolved && (
          <button
            type="button"
            onClick={() => {
              setFen(step.fen);
              setLastMove(undefined);
              setHelpTier(0);
              setPaperDotVisible(Boolean(step.overlays?.paperDotSquare));
              speakCoach(step.promptEl, {
                audioKey: step.audioKey,
                englishEcho: step.englishEcho,
              });
            }}
            className="h-12 px-3.5 rounded-2xl bg-white border-2 border-stone-200 text-stone-700 font-extrabold text-sm flex items-center justify-center gap-1 active:scale-95"
          >
            <RotateCcw className="w-4 h-4" /> Ξανά
          </button>
        )}

        {stepSolved && (
          <button
            type="button"
            onClick={() => void handleNext()}
            className="flex-1 h-13 rounded-2xl bg-[#1b4332] border-b-4 border-[#102b1f] text-white font-black text-base flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
          >
            <CheckCircle2 className="w-5 h-5 text-amber-300" />
            {stepIdx < lesson.steps.length - 1 ? 'Επόμενο Βήμα' : 'Τέλος Μαθήματος!'}
            <ArrowRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
};
