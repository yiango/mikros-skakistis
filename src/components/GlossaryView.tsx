import React, { useState } from 'react';
import { Volume2, ArrowLeft } from 'lucide-react';
import { CHESS_GLOSSARY, type ChessTerm, speakableSquareEl } from '../data/glossary';
import { greekAudio } from '../audio/greekAudioEngine';
import { useFamilyStore } from '../store/useFamilyStore';

const CATEGORY_TABS: Array<{ id: ChessTerm['category'] | 'all'; labelEl: string }> = [
  { id: 'piece', labelEl: 'Κομμάτια' },
  { id: 'special_move', labelEl: 'Ειδικές Κινήσεις' },
  { id: 'tactic', labelEl: 'Τακτικές' },
  { id: 'state', labelEl: 'Check / Checkmate / Stalemate' },
  { id: 'endgame', labelEl: 'Φινάλε' },
  { id: 'geometry', labelEl: 'Σκακιέρα' },
  { id: 'etiquette', labelEl: 'Ήθος' },
];

interface GlossaryViewProps {
  onBack: () => void;
}

export const GlossaryView: React.FC<GlossaryViewProps> = ({ onBack }) => {
  const profile = useFamilyStore((s) => s.profile);
  const [cat, setCat] = useState<ChessTerm['category']>('piece');
  const [activeId, setActiveId] = useState<string | null>(null);

  const items = CHESS_GLOSSARY.filter((t) => t.category === cat);

  const playTerm = (term: ChessTerm) => {
    setActiveId(term.id);
    void greekAudio.speak(term.speakEl, {
      englishEcho: term.english,
      bilingualEcho: profile.bilingualEcho,
      coordinateMode: profile.coordinateVoiceMode,
      speechRate: profile.speechRate,
    });
  };

  return (
    <div className="px-3.5 pt-3 pb-24 max-w-[460px] mx-auto space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="h-10 px-3 rounded-xl bg-white border border-stone-200 text-stone-700 font-bold text-sm flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Πίσω
        </button>
        <h2 className="text-lg font-black text-[#1b4332]">Ελληνικό–Αγγλικό Λεξικό</h2>
        <span className="w-12" />
      </div>

      {/* Greek Workbook Notation Decoder Card (Doc Section 2!) */}
      <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3.5 text-xs space-y-1.5">
        <p className="font-black text-[#1b4332] text-sm">
          📖 Μυστικό Ελληνικής Σημειογραφίας (FIDE)
        </p>
        <p className="font-semibold text-slate-700 leading-relaxed">
          Ο <strong>Βασιλιάς</strong> γράφεται με <strong>Ρ</strong> (από το <em>Ρήγας</em>), ποτέ Β, γιατί το <strong>Β</strong> είναι της <strong>Βασίλισσας</strong>!
        </p>
        <div className="grid grid-cols-5 gap-1.5 pt-1 text-center font-black">
          {[
            { gr: 'Ρ', en: 'K', name: 'Βασιλιάς' },
            { gr: 'Β', en: 'Q', name: 'Βασίλισσα' },
            { gr: 'Π', en: 'R', name: 'Πύργος' },
            { gr: 'Α', en: 'B', name: 'Αξιωμ.' },
            { gr: 'Ι', en: 'N', name: 'Ίππος' },
          ].map((n) => (
            <div key={n.gr} className="bg-white rounded-xl py-1.5 border border-amber-200">
              <div className="text-emerald-900 text-sm">{n.gr} / {n.en}</div>
              <div className="text-[10px] text-slate-500 font-bold">{n.name}</div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-600 pt-1">
          Συντεταγμένες: <code>a–h</code> (παλιά ελληνικά βιβλία: <code>α–θ</code>). Παράδειγμα ήχου: <strong>e4</strong> = «{speakableSquareEl('e4', profile.coordinateVoiceMode)}».
        </p>
      </div>

      {/* Category pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {CATEGORY_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setCat(t.id as ChessTerm['category'])}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold border ${
              cat === t.id
                ? 'bg-[#1b4332] text-white border-[#1b4332]'
                : 'bg-white text-stone-700 border-stone-200'
            }`}
          >
            {t.labelEl}
          </button>
        ))}
      </div>

      {/* Term Cards */}
      <div className="space-y-2.5">
        {items.map((term) => (
          <button
            key={term.id}
            type="button"
            onClick={() => playTerm(term)}
            className={`w-full text-left bg-white rounded-2xl border-2 p-3.5 shadow-sm transition active:scale-[0.99] ${
              activeId === term.id ? 'border-emerald-600 bg-emerald-50/40' : 'border-stone-200'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-black text-[#1b4332]">{term.greekOfficial}</span>
                  {term.greekColloquial && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      «{term.greekColloquial}»
                    </span>
                  )}
                  {term.points && (
                    <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">
                      {term.points} π.
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-emerald-700 mt-0.5">
                  {term.english} • <em>{term.pronunciation}</em>
                  {term.notationLatin && (
                    <span className="ml-1.5 text-stone-500">
                      [{term.notationLatin}
                      {term.notationGreek ? ` / ${term.notationGreek}` : ''}]
                    </span>
                  )}
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-900 flex items-center justify-center shrink-0">
                <Volume2 className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xs text-slate-700 font-semibold mt-2 leading-relaxed">
              {term.storyEl}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};
