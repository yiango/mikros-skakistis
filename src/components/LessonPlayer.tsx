import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Lightbulb, RotateCcw, CheckCircle2, Star } from 'lucide-react';
import type { Role } from 'chessops';
import type { CurriculumLesson, LessonQuizOption } from '../data/curriculum';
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
  const [showHint, setShowHint] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [paperDotVisible, setPaperDotVisible] = useState(Boolean(step.overlays?.paperDotSquare));
  const [savingSync, setSavingSync] = useState(false);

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
    setShowHint(false);
    setSelectedQuizId(null);
    setMood('coach');
    setPaperDotVisible(Boolean(s.overlays?.paperDotSquare));

    if (s.autoDemoMoveUci) {
      // Animate setup move (e.g., Black sprinting d7-d5 over the yellow paper dot!)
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

  const activeOverlays = useMemo(() => {
    if (!step.overlays) return undefined;
    return {
      ...step.overlays,
      paperDotSquare: paperDotVisible ? step.overlays.paperDotSquare : undefined,
    };
  }, [step.overlays, paperDotVisible]);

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
        setMood('celebrate');
        speakCoach(step.successEl || 'Μπράβο! Πολύ σωστή κίνηση!', {
          style: 'excited_praise',
          audioKey: 'praise_great',
        });
      } else {
        greekAudio.playSfx('gentle_nudge');
        setMistakes((m) => m + 1);
        setMood('think');
        speakCoach(
          step.wrongMoveFeedbackEl ||
            'Καλή προσπάθεια! Κοίτα ξανά τη σκακιέρα και δοκίμασε άλλη κίνηση.',
          { audioKey: 'try_again' }
        );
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
        setMood('celebrate');
        speakCoach('ΡΟΥΑ ΜΑΤ! Τα κατάφερες τέλεια! Κέρδισες το φινάλε!', {
          style: 'excited_praise',
          audioKey: 'praise_mate',
        });
        return;
      }

      if (res.isStalemate) {
        greekAudio.playSfx('gentle_nudge');
        setMistakes((m) => m + 1);
        setMood('calm');
        speakCoach(
          'Ώπα! Έγινε Πατ (Ισοπαλία)! Θυμήσου τον Κανόνα ΣΤΟΠ για να μην κλείνεις τον Βασιλιά χωρίς Σαχ. Πάτα «Δοκίμασε ξανά»!',
          { style: 'calm_empathy' }
        );
        return;
      }

      // Give live K+Q Stop-Rule guidance when applicable
      if (step.overlays?.showKqBox) {
        const box = analyzeKqBoxMethod(res.fen, 'white');
        if (box?.stopRuleTriggered) {
          speakCoach(box.coachingHintEl, { audioKey: 'stop_queen' });
        }
      }

      // Pedagogical endgame bot responds smoothly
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
            className="w-full py-3.5 rounded-2xl bg-[#1b4332] text-white font-extrabold text-base shadow-sm active:scale-[0.98]"
          >
            Πίσω στο Ταξίδι μου
          </button>
        </div>
      </div>
    );
  }

  const orientation = step.orientation ?? 'white';

  return (
    <div className="px-3 pt-2 pb-4 max-w-[460px] mx-auto flex flex-col gap-2.5">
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
          <p className="text-xs font-extrabold text-emerald-800 truncate">{step.titleEl}</p>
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
        <span className="text-xs font-extrabold text-stone-500 bg-white px-2.5 py-1.5 rounded-xl border border-stone-200">
          {stepIdx + 1}/{lesson.steps.length}
        </span>
      </div>

      {/* Greek Coach Audio Banner */}
      <CoachBanner messageEl={coachMsg} englishSub={step.englishEcho} mood={mood} />

      {/* Full-Bleed Mobile Chessboard + Pedagogical SVG Overlays */}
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
          speakCoach(
            'Στους επίσημους αγώνες FIDE αγγίζουμε ΠΡΩΤΑ τον Βασιλιά με ένα χέρι και μετά τον Πύργο! Πάτα πρώτα τον Βασιλιά!'
          );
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
                className={`w-full text-left px-4 py-3 rounded-2xl border-2 font-bold text-sm shadow-sm transition active:scale-[0.99] ${style}`}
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

      {/* Hint Drawer */}
      {showHint && step.hintEl && !stepSolved && (
        <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-2xl px-3.5 py-2.5 text-sm font-bold">
          💡 {step.hintEl}
        </div>
      )}

      {/* Bottom Thumb-Safe Action Dock */}
      <div className="flex items-center gap-2 pt-1">
        {!stepSolved && step.hintEl && (
          <button
            type="button"
            onClick={() => {
              setShowHint(true);
              speakCoach(step.hintEl!);
            }}
            className="flex-1 h-12 rounded-2xl bg-amber-100 text-amber-950 font-extrabold text-sm flex items-center justify-center gap-1.5 active:scale-95"
          >
            <Lightbulb className="w-4 h-4" /> Βοήθεια
          </button>
        )}

        {(step.type === 'live_drill' || step.type === 'move') && !stepSolved && (
          <button
            type="button"
            onClick={() => {
              setFen(step.fen);
              setLastMove(undefined);
              setPaperDotVisible(Boolean(step.overlays?.paperDotSquare));
              speakCoach(step.promptEl);
            }}
            className="h-12 px-4 rounded-2xl bg-white border border-stone-200 text-stone-700 font-extrabold text-sm flex items-center justify-center gap-1.5 active:scale-95"
          >
            <RotateCcw className="w-4 h-4" /> Ξανά
          </button>
        )}

        {stepSolved && (
          <button
            type="button"
            onClick={() => void handleNext()}
            className="flex-1 h-13 rounded-2xl bg-[#1b4332] text-white font-black text-base flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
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
