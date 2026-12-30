import React from 'react';

export type CoachMood = 'coach' | 'celebrate' | 'calm' | 'think';

interface CoachAvatarProps {
  mood?: CoachMood;
  speaking?: boolean;
  size?: 'sm' | 'md';
}

/**
 * Friendly illustrated pony coach ("Κόουτς Ιππάκος") for a 7-year-old.
 * Expressive moods keep the app warm, reassuring, and playful.
 */
export const CoachAvatar: React.FC<CoachAvatarProps> = ({
  mood = 'coach',
  speaking = false,
  size = 'md',
}) => {
  const dims = size === 'sm' ? 'w-10 h-10' : 'w-12 h-12';
  const bg =
    mood === 'celebrate'
      ? 'from-amber-400 to-orange-400 border-amber-200'
      : mood === 'calm'
        ? 'from-sky-500 to-cyan-600 border-sky-200'
        : mood === 'think'
          ? 'from-emerald-600 to-teal-700 border-emerald-200'
          : 'from-[#1b4332] to-[#2d6a4f] border-amber-300';

  return (
    <div
      className={`relative shrink-0 ${dims} rounded-2xl bg-gradient-to-br ${bg} border-2 flex items-center justify-center shadow-sm ${
        speaking ? 'animate-gentle-pulse ring-3 ring-amber-300/80' : ''
      }`}
    >
      <svg viewBox="0 0 64 64" className="w-[86%] h-[86%]" aria-hidden="true">
        {/* Cute Knight Ears */}
        <path d="M18 22 L15 9 L27 16 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M46 22 L49 9 L37 16 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="2.5" strokeLinejoin="round" />
        {/* Warm Mane Tuft */}
        <path d="M27 14 Q32 7 38 14 Q34 19 27 17 Z" fill="#fef08a" stroke="#78350f" strokeWidth="2" />
        {/* Rounded Friendly Pony Face */}
        <ellipse cx="32" cy="36" rx="18" ry="17" fill="#fde68a" stroke="#78350f" strokeWidth="2.5" />
        {/* Soft Snout */}
        <ellipse cx="32" cy="44" rx="12" ry="8" fill="#fef3c7" stroke="#92400e" strokeWidth="1.8" />
        {/* Rosy Cheeks */}
        <circle cx="19" cy="39" r="3.2" fill="#fda4af" opacity="0.7" />
        <circle cx="45" cy="39" r="3.2" fill="#fda4af" opacity="0.7" />

        {/* Expressive Eyes */}
        {mood === 'celebrate' ? (
          <>
            <path d="M21 31 Q24 27 27 31" fill="none" stroke="#1e293b" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M37 31 Q40 27 43 31" fill="none" stroke="#1e293b" strokeWidth="2.8" strokeLinecap="round" />
          </>
        ) : mood === 'think' ? (
          <>
            <circle cx="24" cy="31" r="3.2" fill="#1e293b" />
            <circle cx="25" cy="29.8" r="1.1" fill="#fff" />
            <circle cx="40" cy="31" r="3.2" fill="#1e293b" />
            <circle cx="41" cy="29.8" r="1.1" fill="#fff" />
            {/* Cute detective glasses */}
            <circle cx="24" cy="31" r="6" fill="none" stroke="#0f766e" strokeWidth="2" />
            <circle cx="40" cy="31" r="6" fill="none" stroke="#0f766e" strokeWidth="2" />
            <line x1="30" y1="31" x2="34" y2="31" stroke="#0f766e" strokeWidth="2" />
          </>
        ) : (
          <>
            <circle cx="24" cy="31" r="3.2" fill="#1e293b" />
            <circle cx="25" cy="29.8" r="1.2" fill="#fff" />
            <circle cx="40" cy="31" r="3.2" fill="#1e293b" />
            <circle cx="41" cy="29.8" r="1.2" fill="#fff" />
          </>
        )}

        {/* Smile / Expression */}
        {mood === 'celebrate' ? (
          <path d="M25 43 Q32 50 39 43" fill="none" stroke="#78350f" strokeWidth="2.6" strokeLinecap="round" />
        ) : mood === 'think' ? (
          <path d="M27 45 Q32 43 37 45" fill="none" stroke="#78350f" strokeWidth="2.3" strokeLinecap="round" />
        ) : (
          <path d="M26 44 Q32 48.5 38 44" fill="none" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
        )}

        {/* Celebration Star Crown */}
        {mood === 'celebrate' && (
          <text x="48" y="16" fontSize="14">
            ⭐
          </text>
        )}
      </svg>
    </div>
  );
};
