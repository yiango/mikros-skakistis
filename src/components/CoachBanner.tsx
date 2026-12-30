import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { greekAudio } from '../audio/greekAudioEngine';
import { useFamilyStore } from '../store/useFamilyStore';
import { CoachAvatar, type CoachMood } from './CoachAvatar';

interface CoachBannerProps {
  messageEl: string;
  actionCueEl?: string;
  englishSub?: string;
  mood?: CoachMood;
}

export const CoachBanner: React.FC<CoachBannerProps> = ({
  messageEl,
  actionCueEl,
  englishSub,
  mood = 'coach',
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(greekAudio.isMuted());
  const bilingualEcho = useFamilyStore((s) => s.profile.bilingualEcho);

  useEffect(() => {
    return greekAudio.onSpeakingChange(setSpeaking);
  }, []);

  const bgTone =
    mood === 'celebrate'
      ? 'bg-amber-50 border-amber-400 shadow-amber-100'
      : mood === 'calm'
        ? 'bg-sky-50 border-sky-300 shadow-sky-100'
        : mood === 'think'
          ? 'bg-teal-50/70 border-teal-300 shadow-teal-100'
          : 'bg-white border-emerald-300 shadow-emerald-100/60';

  const cueTone =
    mood === 'celebrate'
      ? 'bg-amber-200/80 text-amber-950'
      : mood === 'calm'
        ? 'bg-sky-100 text-sky-900'
        : 'bg-emerald-100 text-emerald-950';

  return (
    <div
      className={`w-full max-w-[440px] mx-auto rounded-3xl border-2 ${bgTone} px-3 py-2.5 shadow-sm transition-colors`}
    >
      {/* Clear, unmistakable Action Cue so a 7-year-old always knows what to do right now */}
      {actionCueEl && (
        <div
          className={`mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black tracking-tight ${cueTone}`}
        >
          <span>{actionCueEl}</span>
        </div>
      )}

      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={() => void greekAudio.replayLast()}
          aria-label="Άκου ξανά τον προπονητή"
          className="active:scale-95 transition-transform"
        >
          <CoachAvatar mood={mood} speaking={speaking} />
        </button>

        {/* Full unwrapped instruction text — NEVER truncated with line-clamp! */}
        <button
          type="button"
          onClick={() => void greekAudio.replayLast()}
          className="flex-1 text-left min-w-0 py-0.5"
        >
          <p className="text-[14px] leading-snug font-extrabold text-[#1e293b] break-words">
            {messageEl}
          </p>
          {bilingualEcho && englishSub && (
            <p className="text-[11px] font-bold text-emerald-700/90 mt-1">
              🇬🇧 {englishSub}
            </p>
          )}
        </button>

        <div className="shrink-0 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => void greekAudio.replayLast()}
            aria-label="Άκου ξανά"
            title="Άκου ξανά"
            className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-200 flex items-center justify-center active:scale-95"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              greekAudio.setMuted(next);
            }}
            aria-label={muted ? 'Ενεργοποίηση ήχου' : 'Σίγαση ήχου'}
            title={muted ? 'Ήχος ON' : 'Σίγαση'}
            className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 border border-stone-200 flex items-center justify-center active:scale-95"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-600" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
