import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { greekAudio } from '../audio/greekAudioEngine';
import { useFamilyStore } from '../store/useFamilyStore';

interface CoachBannerProps {
  messageEl: string;
  englishSub?: string;
  mood?: 'coach' | 'celebrate' | 'calm' | 'think';
}

export const CoachBanner: React.FC<CoachBannerProps> = ({
  messageEl,
  englishSub,
  mood = 'coach',
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(greekAudio.isMuted());
  const bilingualEcho = useFamilyStore((s) => s.profile.bilingualEcho);

  useEffect(() => {
    return greekAudio.onSpeakingChange(setSpeaking);
  }, []);

  const avatar =
    mood === 'celebrate' ? '🌟' : mood === 'calm' ? '💙' : mood === 'think' ? '🦉' : '🐴';

  const bgTone =
    mood === 'celebrate'
      ? 'bg-amber-50 border-amber-300'
      : mood === 'calm'
        ? 'bg-sky-50 border-sky-200'
        : 'bg-white border-emerald-200';

  return (
    <div
      className={`w-full max-w-[440px] mx-auto rounded-2xl border-2 ${bgTone} px-3 py-2.5 shadow-sm flex items-center gap-2.5 transition-colors`}
    >
      <button
        type="button"
        onClick={() => void greekAudio.replayLast()}
        aria-label="Άκου ξανά τον προπονητή"
        className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center text-2xl bg-[#1b4332] text-amber-300 shadow-sm active:scale-95 ${
          speaking ? 'animate-gentle-pulse ring-2 ring-amber-400' : ''
        }`}
      >
        {avatar}
      </button>

      <button
        type="button"
        onClick={() => void greekAudio.replayLast()}
        className="flex-1 text-left min-w-0"
      >
        <p className="text-[14px] leading-snug font-bold text-[#1f2933] line-clamp-3">
          {messageEl}
        </p>
        {bilingualEcho && englishSub && (
          <p className="text-[11px] font-semibold text-emerald-700 mt-0.5 truncate">
            {englishSub}
          </p>
        )}
      </button>

      <div className="shrink-0 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => void greekAudio.replayLast()}
          aria-label="Επανάληψη ήχου"
          className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-900 flex items-center justify-center active:scale-95"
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
          className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center active:scale-95"
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-600" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
