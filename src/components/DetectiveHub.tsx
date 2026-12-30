import React, { useMemo, useState } from 'react';
import { BookOpen, Clock, Search, CheckCircle2, Heart, Sparkles } from 'lucide-react';
import type { Role } from 'chessops';
import { ChessBoardView } from './ChessBoardView';
import { CoachBanner } from './CoachBanner';
import { greekAudio } from '../audio/greekAudioEngine';
import { applyStandardMove, getLegalDestsMap, loadChessPosition } from '../chess/boardEngine';
import { findHangingPieces } from '../chess/pedagogicalCoach';
import { STATIC_COACH_LINES } from '../data/staticCoachLines';
import { useFamilyStore, type SavedGameRecord } from '../store/useFamilyStore';

interface DetectiveHubProps {
  initialGameId?: string;
}

const SAMPLE_JOURNAL_PROMPTS = [
  'Θα ελέγχω πάντα για πιρούνια Ίππου πριν κουνήσω τη Βασίλισσα.',
  'Θα κάνω Ροκέ νωρίς και θα ανοίγω παράθυρο στο h3.',
  'Πριν από κάθε κίνηση θα ρωτάω: τι μπορεί να με κόψει;',
  'Στο φινάλε θα φέρνω τον Βασιλιά μου μπροστά να βοηθήσει!',
];

export const DetectiveHub: React.FC<DetectiveHubProps> = ({ initialGameId }) => {
  const games = useFamilyStore((s) => s.games);
  const profile = useFamilyStore((s) => s.profile);
  const user = useFamilyStore((s) => s.user);
  const signIn = useFamilyStore((s) => s.signIn);
  const saveGameJournalAndReview = useFamilyStore((s) => s.saveGameJournalAndReview);

  const [activeGameId, setActiveGameId] = useState<string | null>(initialGameId ?? null);
  const [overrideCooldown, setOverrideCooldown] = useState(false);
  const [momentIdx, setMomentIdx] = useState(0);
  const [journalDraft, setJournalDraft] = useState('');
  const [savingJournal, setSavingJournal] = useState(false);
  const [coachMsg, setCoachMsg] = useState(
    'Πρόκληση του Σκακιστικού Ντετέκτιβ! Πάντα βλέπουμε πρώτα τι κάναμε καλά και μετά 1-2 στιγμές χωρίς αγχωτικές μπάρες!'
  );
  const [solvedCurrentMoment, setSolvedCurrentMoment] = useState(false);

  const selectedGame: SavedGameRecord | undefined = useMemo(
    () => games.find((g) => g.id === activeGameId),
    [games, activeGameId]
  );

  const openReview = (g: SavedGameRecord) => {
    setActiveGameId(g.id);
    setMomentIdx(0);
    setSolvedCurrentMoment(false);
    setOverrideCooldown(false);
    setJournalDraft(g.journalTakeawayEl || '');
    const firstQ = g.criticalMoments[0]?.questionEl || STATIC_COACH_LINES.detectiveNoBlunders;
    setCoachMsg(firstQ);
    void greekAudio.speak(firstQ, {
      coordinateMode: profile.coordinateVoiceMode,
      speechRate: profile.speechRate,
    });
  };

  if (selectedGame) {
    const now = Date.now();
    const coolingDown =
      !overrideCooldown &&
      selectedGame.cooldownUntil !== undefined &&
      selectedGame.cooldownUntil > now;
    const minsLeft = coolingDown
      ? Math.max(1, Math.ceil((selectedGame.cooldownUntil! - now) / 60000))
      : 0;

    if (coolingDown) {
      return (
        <div className="px-4 py-6 max-w-[460px] mx-auto space-y-4">
          <div className="bg-sky-50 border-2 border-sky-200 rounded-3xl p-6 text-center space-y-4 shadow-sm">
            <Heart className="w-12 h-12 text-sky-600 mx-auto" />
            <h2 className="text-xl font-black text-[#1b4332]">Κανόνας 10 Λεπτών Ηρεμίας</h2>
            <p className="text-sm font-bold text-slate-700 leading-relaxed">
              Μετά από μια δύσκολη ήττα, αφήνουμε το μυαλό να ξεκουραστεί για περίπου {minsLeft} λεπτά πριν κάνουμε την ανάλυση Ντετέκτιβ.
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveGameId(null)}
                className="w-full py-3 rounded-2xl bg-[#1b4332] text-white font-extrabold text-sm"
              >
                Πίσω στις Παρτίδες
              </button>
              <button
                type="button"
                onClick={() => setOverrideCooldown(true)}
                className="w-full py-2.5 rounded-2xl bg-white border border-sky-300 text-sky-900 font-bold text-xs"
              >
                Είμαστε ήρεμοι — Συνέχεια στην Ανάλυση (Γονέας)
              </button>
            </div>
          </div>
        </div>
      );
    }

    const moment = selectedGame.criticalMoments[momentIdx];
    const pos = moment ? loadChessPosition(moment.fenBefore) : null;
    const dests = moment && !solvedCurrentMoment ? getLegalDestsMap(moment.fenBefore) : new Map();

    const handleDetectiveTry = (from: string, to: string, promotion?: Role) => {
      if (!moment) return;
      const res = applyStandardMove(moment.fenBefore, from, to, promotion);
      if (!res) return;
      const hanging = findHangingPieces(res.fen, 'white');
      if (res.uci !== moment.playedUci && !hanging.includes(to)) {
        greekAudio.playSfx('success');
        setSolvedCurrentMoment(true);
        const praise = STATIC_COACH_LINES.detectiveSolvedPraise;
        setCoachMsg(praise);
        void greekAudio.speak(praise, { style: 'excited_praise', audioKey: 'praise_great' });
      } else {
        greekAudio.playSfx('gentle_nudge');
        const nudge = STATIC_COACH_LINES.detectiveTryAgain;
        setCoachMsg(nudge);
        void greekAudio.speak(nudge);
      }
    };

    const handleSaveJournal = async () => {
      setSavingJournal(true);
      const updatedMoments = selectedGame.criticalMoments.map((m, idx) =>
        idx <= momentIdx ? { ...m, resolved: true } : m
      );
      await saveGameJournalAndReview(
        selectedGame.id,
        journalDraft.trim() || 'Έλεγξα τις απειλές του αντιπάλου πριν παίξω!',
        updatedMoments,
        true
      );
      setSavingJournal(false);
      greekAudio.playSfx('success');
      setActiveGameId(null);
    };

    return (
      <div className="px-3 pt-3 pb-24 max-w-[460px] mx-auto space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveGameId(null)}
            className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-extrabold text-stone-700"
          >
            ← Πίσω
          </button>
          <span className="text-sm font-black text-[#1b4332]">🕵️ Πρόκληση Ντετέκτιβ</span>
          <span className="text-xs font-bold text-stone-500">
            {selectedGame.criticalMoments.length > 0
              ? `Στιγμή ${momentIdx + 1}/${selectedGame.criticalMoments.length}`
              : 'Καθαρή παρτίδα!'}
          </span>
        </div>

        {/* Celebrate Proud Move first — NEVER show an engine eval bar! */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-amber-950">
          <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Ποια κίνηση σε έκανε πιο περήφανο; (Παρτίδα: {selectedGame.pgn.slice(0, 48)}
            {selectedGame.pgn.length > 48 ? '...' : ''})
          </span>
        </div>

        <CoachBanner
          messageEl={coachMsg}
          actionCueEl={
            solvedCurrentMoment
              ? '🌟 Τέλεια λύση Ντετέκτιβ!'
              : '🕵️ Βρες μια πιο ασφαλή λευκή κίνηση στη σκακιέρα!'
          }
          mood={solvedCurrentMoment ? 'celebrate' : 'think'}
        />

        {moment && (
          <ChessBoardView
            fen={moment.fenBefore}
            orientation="white"
            dests={dests}
            turnColor={pos?.turn ?? 'white'}
            movableColor="white"
            inputMode={profile.inputMode}
            overlays={{
              arrows: [
                {
                  from: moment.playedUci.slice(0, 2),
                  to: moment.playedUci.slice(2, 4),
                  color: 'red',
                },
              ],
            }}
            onMove={handleDetectiveTry}
          />
        )}

        {moment && momentIdx < selectedGame.criticalMoments.length - 1 && solvedCurrentMoment && (
          <button
            type="button"
            onClick={() => {
              const next = momentIdx + 1;
              setMomentIdx(next);
              setSolvedCurrentMoment(false);
              setCoachMsg(selectedGame.criticalMoments[next].questionEl);
            }}
            className="w-full py-3 rounded-2xl bg-emerald-700 text-white font-extrabold text-sm"
          >
            Επόμενη Στιγμή Ντετέκτιβ →
          </button>
        )}

        {/* ONE Lesson in ONE Sentence — Chess Journal (Doc Section 7.4) */}
        <div className="bg-white border-2 border-emerald-200 rounded-2xl p-3.5 space-y-2.5 shadow-sm">
          <label className="block text-sm font-black text-[#1b4332]">
            📓 Ένα Μάθημα σε Μία Πρόταση (Ημερολόγιο Σκακιού):
          </label>
          <textarea
            rows={2}
            maxLength={280}
            value={journalDraft}
            onChange={(e) => setJournalDraft(e.target.value)}
            placeholder="π.χ. Θα κοιτάζω πρώτα για πιρούνια Ίππου πριν παίξω..."
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold focus:outline-none focus:border-emerald-600"
          />
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_JOURNAL_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setJournalDraft(p)}
                className="text-[11px] font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-full px-2.5 py-1 text-left"
              >
                + {p.slice(0, 34)}...
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={savingJournal}
            onClick={() => void handleSaveJournal()}
            className="w-full py-3 rounded-2xl bg-[#1b4332] text-white font-extrabold text-sm flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-amber-300" />
            {savingJournal ? 'Αποθήκευση...' : 'Αποθήκευση στο Ημερολόγιο'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-3.5 pt-3 pb-24 max-w-[460px] mx-auto space-y-3">
      <div className="bg-[#1b4332] text-white rounded-3xl p-4 shadow-sm space-y-1">
        <h2 className="text-xl font-black flex items-center gap-2">
          <Search className="w-5 h-5 text-amber-300" /> Ντετέκτιβ & Ημερολόγιο
        </h2>
        <p className="text-xs text-emerald-100 font-semibold">
          Ήρεμη ανάλυση χωρίς αγχωτικές μπάρες! Δες μόνο 1-2 καθοριστικές στιγμές και κράτα ένα μάθημα σε μία πρόταση.
        </p>
      </div>

      {!user && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 text-center space-y-2.5">
          <p className="text-sm font-extrabold text-amber-950">
            Συνδέσου με τον οικογενειακό λογαριασμό Google για να αποθηκεύονται οι παρτίδες και το Ημερολόγιο Σκακιού σε όλα τα τηλέφωνα!
          </p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="px-4 py-2.5 rounded-xl bg-[#1b4332] text-white font-extrabold text-sm"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {games.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-6 text-center space-y-2">
          <BookOpen className="w-9 h-9 text-emerald-700 mx-auto" />
          <p className="font-extrabold text-sm text-slate-800">Δεν υπάρχουν ακόμα παρτίδες</p>
          <p className="text-xs text-slate-600 font-semibold">
            Παίξε μια παρτίδα στην καρτέλα «Παιχνίδι» και έλα εδώ για την Πρόκληση του Ντετέκτιβ!
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {games.map((g) => {
            const badge =
              g.result === 'win'
                ? 'bg-emerald-100 text-emerald-900'
                : g.result === 'loss'
                  ? 'bg-sky-100 text-sky-900'
                  : 'bg-amber-100 text-amber-900';
            const resText = g.result === 'win' ? 'Νίκη' : g.result === 'loss' ? 'Μάθημα' : 'Ισοπαλία';
            const cooling = g.cooldownUntil && g.cooldownUntil > Date.now();
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => openReview(g)}
                className="w-full text-left bg-white border-2 border-stone-200 hover:border-emerald-500 rounded-2xl p-3.5 shadow-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-black px-2.5 py-0.5 rounded-full ${badge}`}>
                    {resText} • {g.oddsTier}
                  </span>
                  <span className="text-[11px] font-bold text-stone-500">
                    {new Date(g.playedAt).toLocaleDateString('el-GR')}
                  </span>
                </div>
                {g.journalTakeawayEl ? (
                  <p className="text-xs font-bold text-[#1b4332] bg-emerald-50 rounded-xl px-2.5 py-1.5">
                    📓 «{g.journalTakeawayEl}»
                  </p>
                ) : (
                  <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                    {cooling ? (
                      <>
                        <Clock className="w-3.5 h-3.5 text-sky-600" /> Ηρεμία 10 λεπτών ενεργή — πάτα για έλεγχο
                      </>
                    ) : (
                      <>🕵️ Πάτα για Πρόκληση Ντετέκτιβ ({g.criticalMoments.length} στιγμές)</>
                    )}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
