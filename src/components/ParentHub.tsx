import React, { useEffect, useRef, useState } from 'react';
import {
  Lock,
  Mic,
  Square,
  Play,
  Trash2,
  Volume2,
  AlertTriangle,
  Clock,
  RefreshCw,
  LogOut,
  ExternalLink,
  Compass,
  Award,
} from 'lucide-react';
import {
  ODDS_LADDER_ORDER,
  ODDS_TIER_LABELS,
  useFamilyStore,
  type OddsLadderTier,
  type TimeControlOption,
} from '../store/useFamilyStore';
import { PARENT_VOICE_PROMPTS, speakableSquareEl } from '../data/glossary';
import { greekAudio } from '../audio/greekAudioEngine';
import { localMediaDb } from '../db/localMediaDb';
import { getStandaloneBrowserUrl } from '../firebase';

const TABLETOP_MISSIONS = [
  'Κάνε Ροκέ μέχρι τη 10η κίνηση!',
  'Κάτσε στα χέρια σου: μηδέν αφύλακτα κομμάτια σε όλη την παρτίδα!',
  'Φέρε και τους δύο Ίππους και τους δύο Αξιωματικούς έξω πριν κουνήσεις τη Βασίλισσα!',
  'Κέρδισε πρώτος 1 κεντρικό πιόνι (e4/d4/e5/d5)!',
  'Άνοιξε «παράθυρο» (h3 ή h6) αφού κάνεις Ροκέ!',
];

export const ParentHub: React.FC = () => {
  const user = useFamilyStore((s) => s.user);
  const syncStatus = useFamilyStore((s) => s.syncStatus);
  const authFallbackUrl = useFamilyStore((s) => s.authFallbackUrl);
  const profile = useFamilyStore((s) => s.profile);
  const signIn = useFamilyStore((s) => s.signIn);
  const signOut = useFamilyStore((s) => s.signOut);
  const updateProfileSettings = useFamilyStore((s) => s.updateProfileSettings);
  const getRecurringMistakeAlerts = useFamilyStore((s) => s.getRecurringMistakeAlerts);

  // Parent Gate (Multiplication challenge so a 7-year-old doesn't accidentally edit settings)
  const [unlocked, setUnlocked] = useState(false);
  const [gateInput, setGateInput] = useState('');
  const [gateA] = useState(() => 6 + Math.floor(Math.random() * 4));
  const [gateB] = useState(() => 7 + Math.floor(Math.random() * 3));

  const [section, setSection] = useState<'settings' | 'voice' | 'tabletop' | 'clubs'>('settings');

  // Parent Voice Studio state
  const [recordedKeys, setRecordedKeys] = useState<Set<string>>(new Set());
  const [recordingKey, setRecordingKey] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Tabletop Companion state (Clock Demystifier + Coordinate Caller + Mission Dealer)
  const [tabletopMission, setTabletopMission] = useState(TABLETOP_MISSIONS[0]);
  const [calledCoord, setCalledCoord] = useState<string>('e4');
  const [clockRunning, setClockRunning] = useState<'white' | 'black' | null>(null);
  const [clockW, setClockW] = useState(900); // 15+10 default
  const [clockB, setClockB] = useState(900);
  const [clockInc, setClockInc] = useState(10);

  useEffect(() => {
    localMediaDb.parentVoices
      .toArray()
      .then((rows) => setRecordedKeys(new Set(rows.map((r) => r.audioKey))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!clockRunning) return;
    const t = window.setInterval(() => {
      if (clockRunning === 'white') setClockW((s) => Math.max(0, s - 1));
      else setClockB((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [clockRunning]);

  const startRecording = async (audioKey: string, labelEl: string) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        await localMediaDb.parentVoices.put({
          audioKey,
          labelEl,
          mimeType: blob.type,
          blob,
          recordedAt: Date.now(),
        });
        setRecordedKeys((prev) => new Set([...prev, audioKey]));
        setRecordingKey(null);
      };
      recorderRef.current = rec;
      setRecordingKey(audioKey);
      rec.start();
    } catch {
      setRecordingKey(null);
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
  };

  const deleteRecording = async (audioKey: string) => {
    await localMediaDb.parentVoices.delete(audioKey);
    setRecordedKeys((prev) => {
      const next = new Set(prev);
      next.delete(audioKey);
      return next;
    });
  };

  const alerts = getRecurringMistakeAlerts();

  if (!unlocked) {
    return (
      <div className="px-4 py-8 max-w-[420px] mx-auto">
        <div className="bg-white border-2 border-stone-200 rounded-3xl p-6 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-[#1b4332] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-[#1b4332]">Γωνιά Γονέα</h2>
          <p className="text-xs font-bold text-slate-600">
            Για να ανοίξουν οι ρυθμίσεις οικογένειας, η Φωνή Γονέα και οι τοπικοί όμιλοι, λύσε τον πολλαπλασιασμό:
          </p>
          <p className="text-2xl font-black text-[#1b4332]">
            {gateA} × {gateB} = ?
          </p>
          <input
            type="number"
            inputMode="numeric"
            value={gateInput}
            onChange={(e) => {
              const v = e.target.value;
              setGateInput(v);
              if (Number(v) === gateA * gateB) {
                setUnlocked(true);
              }
            }}
            placeholder="Απάντηση"
            className="w-36 mx-auto text-center text-xl font-black rounded-2xl border-2 border-emerald-300 py-2.5 focus:outline-none focus:border-[#1b4332]"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="px-3.5 pt-3 pb-24 max-w-[460px] mx-auto space-y-3">
      {/* Family Sync Account Card */}
      <div className="bg-[#1b4332] text-white rounded-3xl p-4 space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs text-emerald-200 font-bold">Οικογενειακός Συγχρονισμός</p>
            <h2 className="text-lg font-black">
              {user ? user.displayName || user.email : 'Σύνδεση Οικογένειας'}
            </h2>
          </div>
          {user ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="px-3 py-1.5 rounded-xl bg-white/15 text-xs font-extrabold flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" /> Έξοδος
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signIn()}
              className="px-3.5 py-2 rounded-xl bg-amber-400 text-[#1b4332] text-xs font-black"
            >
              Sign in with Google
            </button>
          )}
        </div>
        <p className="text-[11px] text-emerald-100 font-semibold">
          {user
            ? syncStatus === 'synced'
              ? '✓ Συγχρονισμένο σε πραγματικό χρόνο σε όλα τα τηλέφωνα της οικογένειας.'
              : 'Συγχρονισμός προόδου...'
            : 'Συνδέσου με Google για συγχρονισμό μαθημάτων, γρίφων και Ημερολογίου ανάμεσα στα κινητά.'}
        </p>
        {authFallbackUrl && (
          <a
            href={getStandaloneBrowserUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-[#1b4332] text-xs font-black"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open in Browser to Sign In
          </a>
        )}
      </div>

      {/* 4-Game Recurring Mistake Radar (Doc Section 7.4) */}
      {alerts.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 space-y-1">
          <p className="text-sm font-black text-amber-950 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Ραντάρ Επαναλαμβανόμενου Λάθους (4 παρτίδες)
          </p>
          {alerts.map((a) => (
            <p key={a.motifTag} className="text-xs font-bold text-amber-900">
              • «{a.labelEl}» εμφανίστηκε σε 4 συνεχόμενες παρτίδες — καλή στιγμή για ένα φιλικό μάθημα με προπονητή ομίλου!
            </p>
          ))}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="grid grid-cols-4 gap-1 bg-white p-1 rounded-2xl border border-stone-200 text-[11px] font-extrabold">
        {(
          [
            { id: 'settings', label: 'Ρυθμίσεις' },
            { id: 'voice', label: 'Φωνή μας' },
            { id: 'tabletop', label: 'Σκακιέρα' },
            { id: 'clubs', label: 'Κύπρος/GR' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id)}
            className={`py-2 rounded-xl ${
              section === t.id ? 'bg-[#1b4332] text-white' : 'text-stone-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: SETTINGS (INCLUDING COORDINATE VOICE TOGGLE — DECISION #3!) */}
      {section === 'settings' && (
        <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-4">
          {/* Child Nickname */}
          <div>
            <label className="text-xs font-black text-stone-600">Όνομα / Ψευδώνυμο Παιδιού</label>
            <input
              type="text"
              maxLength={40}
              value={profile.nickname}
              onChange={(e) => void updateProfileSettings({ nickname: e.target.value }, false)}
              onBlur={() => void updateProfileSettings({ nickname: profile.nickname.trim() || 'Μικρός Σκακιστής' }, true)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-bold"
            />
          </div>

          {/* Decision #3: Spoken Coordinate Convention Toggle */}
          <div className="space-y-1.5 border-t border-stone-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#1b4332]">
                🎙️ Προφορά Συντεταγμένων (e4, f7)
              </span>
              <button
                type="button"
                onClick={() => {
                  const sample = `Ίππος στο ${speakableSquareEl('f3', profile.coordinateVoiceMode)}, στόχος το ${speakableSquareEl('e5', profile.coordinateVoiceMode)}!`;
                  void greekAudio.speak(sample, {
                    coordinateMode: profile.coordinateVoiceMode,
                    speechRate: profile.speechRate,
                  });
                }}
                className="text-[11px] font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full flex items-center gap-1"
              >
                <Volume2 className="w-3 h-3" /> Δοκιμή
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void updateProfileSettings({ coordinateVoiceMode: 'en_letter' })}
                className={`p-2.5 rounded-xl border-2 text-left text-xs font-bold ${
                  profile.coordinateVoiceMode === 'en_letter'
                    ? 'border-[#1b4332] bg-emerald-50 text-[#1b4332]'
                    : 'border-stone-200 text-stone-600'
                }`}
              >
                <div>Αγγλικό γράμμα + Ελλ. αριθμός</div>
                <div className="text-[11px] opacity-75">«ι-τέσσερα», «εφ-επτά»</div>
              </button>
              <button
                type="button"
                onClick={() => void updateProfileSettings({ coordinateVoiceMode: 'el_letter' })}
                className={`p-2.5 rounded-xl border-2 text-left text-xs font-bold ${
                  profile.coordinateVoiceMode === 'el_letter'
                    ? 'border-[#1b4332] bg-emerald-50 text-[#1b4332]'
                    : 'border-stone-200 text-stone-600'
                }`}
              >
                <div>Ελληνική φωνητική</div>
                <div className="text-[11px] opacity-75">«έψιλον-τέσσερα», «ζήτα-επτά»</div>
              </button>
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2.5 border-t border-stone-100 pt-3 text-xs font-bold">
            <label className="flex items-center justify-between gap-2">
              <span>Δίγλωσση Ηχώ (Ελληνικά + Αγγλικός όρος)</span>
              <input
                type="checkbox"
                checked={profile.bilingualEcho}
                onChange={(e) => void updateProfileSettings({ bilingualEcho: e.target.checked })}
                className="w-5 h-5 accent-[#1b4332]"
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span>✋ Κάτσε στα χέρια σου (Έλεγχος πριν την κίνηση)</span>
              <input
                type="checkbox"
                checked={profile.blunderCheckGate}
                onChange={(e) => void updateProfileSettings({ blunderCheckGate: e.target.checked })}
                className="w-5 h-5 accent-[#1b4332]"
              />
            </label>
          </div>

          {/* Material Odds Ladder */}
          <div className="border-t border-stone-100 pt-3 space-y-1.5">
            <label className="text-xs font-black text-[#1b4332]">
              🪜 Σκάλα Υλικού Πλεονεκτήματος (Στόχος 30–40% δίκαιες νίκες)
            </label>
            <select
              value={profile.oddsLadderTier}
              onChange={(e) =>
                void updateProfileSettings({
                  oddsLadderTier: e.target.value as OddsLadderTier,
                  oddsWinsAtTier: 0,
                })
              }
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold bg-white"
            >
              {ODDS_LADDER_ORDER.map((tier) => (
                <option key={tier} value={tier}>
                  {ODDS_TIER_LABELS[tier].el}
                </option>
              ))}
            </select>
          </div>

          {/* Daily Focus Cap, Speech Speed & Slow Clock Only */}
          <div className="grid grid-cols-3 gap-2 border-t border-stone-100 pt-3 text-xs">
            <div>
              <label className="font-black text-stone-600 block mb-1">Όριο (λεπτά)</label>
              <select
                value={profile.dailySessionCapMins}
                onChange={(e) =>
                  void updateProfileSettings({
                    dailySessionCapMins: Number(e.target.value) as 15 | 20,
                  })
                }
                className="w-full rounded-xl border border-stone-300 px-2 py-2 font-bold bg-white"
              >
                <option value={15}>15 λεπτά</option>
                <option value={20}>20 λεπτά</option>
              </select>
            </div>
            <div>
              <label className="font-black text-stone-600 block mb-1">Ταχύτητα Φωνής</label>
              <select
                value={profile.speechRate}
                onChange={(e) =>
                  void updateProfileSettings({
                    speechRate: Number(e.target.value) as 0.9 | 1.0,
                  })
                }
                className="w-full rounded-xl border border-stone-300 px-2 py-2 font-bold bg-white"
              >
                <option value={0.9}>Ήρεμη (0.9x)</option>
                <option value={1.0}>Κανονική (1.0x)</option>
              </select>
            </div>
            <div>
              <label className="font-black text-stone-600 block mb-1">Ρολόι (όχι Blitz!)</label>
              <select
                value={profile.timeControl}
                onChange={(e) =>
                  void updateProfileSettings({
                    timeControl: e.target.value as TimeControlOption,
                  })
                }
                className="w-full rounded-xl border border-stone-300 px-2 py-2 font-bold bg-white"
              >
                <option value="untimed">Χωρίς ρολόι</option>
                <option value="15+10">15+10 Rapid</option>
                <option value="10+5">10+5 Rapid</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: PARENT VOICE STUDIO (Local MediaRecorder Overrides) */}
      {section === 'voice' && (
        <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
          <div>
            <h3 className="text-sm font-black text-[#1b4332]">🎙️ Η Φωνή του Μπαμπά / της Μαμάς</h3>
            <p className="text-xs text-slate-600 font-semibold mt-0.5">
              Ηχογράφησε σύντομες φράσεις με τη δική σου φωνή (αποθηκεύονται τοπικά μόνο στη συσκευή σου). Όταν υπάρχουν, παίζουν αυτόματα αντί της συνθετικής φωνής!
            </p>
          </div>
          <div className="space-y-2">
            {PARENT_VOICE_PROMPTS.map((p) => {
              const hasRec = recordedKeys.has(p.audioKey);
              const isRec = recordingKey === p.audioKey;
              return (
                <div
                  key={p.audioKey}
                  className="rounded-xl border border-stone-200 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-[#1b4332]">{p.labelEl}</p>
                    <p className="text-[11px] text-slate-600 truncate">«{p.sampleEl}»</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isRec ? (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="h-9 px-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold flex items-center gap-1 animate-pulse"
                      >
                        <Square className="w-3.5 h-3.5" /> Στοπ
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void startRecording(p.audioKey, p.labelEl)}
                        className="h-9 px-2.5 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-extrabold flex items-center gap-1"
                      >
                        <Mic className="w-3.5 h-3.5" /> {hasRec ? 'Ξανά' : 'Εγγραφή'}
                      </button>
                    )}
                    {hasRec && !isRec && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void greekAudio.speak(p.sampleEl, { audioKey: p.audioKey })
                          }
                          className="h-9 w-9 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center"
                          aria-label="Αναπαραγωγή"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteRecording(p.audioKey)}
                          className="h-9 w-9 rounded-xl bg-stone-100 text-stone-600 flex items-center justify-center"
                          aria-label="Διαγραφή"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: TABLETOP COMPANION MODE (Physical Wooden/Vinyl Board Helpers) */}
      {section === 'tabletop' && (
        <div className="space-y-3">
          {/* Audio Coordinate Caller for Real Board */}
          <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-2.5">
            <h3 className="text-sm font-black text-[#1b4332] flex items-center gap-1.5">
              <Compass className="w-4 h-4" /> Φυσική Σκακιέρα: Εκφωνητής Τετραγώνων
            </h3>
            <p className="text-xs text-slate-600 font-semibold">
              Το παιδί ακουμπάει ένα πιόνι πάνω στο πραγματικό ξύλινο ταμπλό όταν ακούσει το τετράγωνο!
            </p>
            <div className="flex items-center justify-between bg-emerald-50 rounded-2xl p-3">
              <span className="text-3xl font-black text-[#1b4332]">{calledCoord}</span>
              <button
                type="button"
                onClick={() => {
                  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
                  const sq = `${files[Math.floor(Math.random() * 8)]}${1 + Math.floor(Math.random() * 8)}`;
                  setCalledCoord(sq);
                  void greekAudio.speak(speakableSquareEl(sq, profile.coordinateVoiceMode), {
                    coordinateMode: profile.coordinateVoiceMode,
                  });
                }}
                className="px-4 py-2.5 rounded-xl bg-[#1b4332] text-white font-extrabold text-xs"
              >
                Νέο Τετράγωνο 🔊
              </button>
            </div>
          </div>

          {/* Secret Mission Card Dealer */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
            <h3 className="text-sm font-black text-amber-950">🃏 Κάρτα Μυστικής Αποστολής</h3>
            <p className="text-sm font-bold text-slate-800">{tabletopMission}</p>
            <button
              type="button"
              onClick={() => {
                const pick = TABLETOP_MISSIONS[Math.floor(Math.random() * TABLETOP_MISSIONS.length)];
                setTabletopMission(pick);
                void greekAudio.speak(pick);
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-400 text-[#1b4332] font-black text-xs"
            >
              Τράβηξε Νέα Κάρτα
            </button>
          </div>

          {/* Clock Demystifier (Doc Section 7.3: 15+10 increment tick-up!) */}
          <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#1b4332] flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> Εξοικείωση με Ρολόι (15+10)
              </h3>
              <button
                type="button"
                onClick={() => {
                  setClockRunning(null);
                  setClockW(900);
                  setClockB(900);
                  setClockInc(10);
                }}
                className="text-xs font-bold text-stone-600 flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
            <p className="text-[11px] text-slate-600 font-semibold">
              Πάτα το ρολόι σου μετά την κίνηση για να δεις τα +10 δευτερόλεπτα να ανεβαίνουν! Πρώτα κουνάμε το κομμάτι (ή προάγουμε το πιόνι) και ΜΕΤΑ πατάμε ρολόι με το ίδιο χέρι.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (clockRunning === 'white') setClockW((s) => s + clockInc);
                  setClockRunning('black');
                  greekAudio.playSfx('move');
                }}
                className={`py-5 rounded-2xl border-2 text-center ${
                  clockRunning === 'white'
                    ? 'bg-emerald-700 text-white border-emerald-900'
                    : 'bg-stone-50 text-stone-800 border-stone-200'
                }`}
              >
                <div className="text-xs font-bold">Λευκά</div>
                <div className="text-2xl font-black mt-1">
                  {Math.floor(clockW / 60)}:{String(clockW % 60).padStart(2, '0')}
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (clockRunning === 'black') setClockB((s) => s + clockInc);
                  setClockRunning('white');
                  greekAudio.playSfx('move');
                }}
                className={`py-5 rounded-2xl border-2 text-center ${
                  clockRunning === 'black'
                    ? 'bg-slate-800 text-white border-slate-950'
                    : 'bg-stone-50 text-stone-800 border-stone-200'
                }`}
              >
                <div className="text-xs font-bold">Μαύρα</div>
                <div className="text-2xl font-black mt-1">
                  {Math.floor(clockB / 60)}:{String(clockB % 60).padStart(2, '0')}
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: CYPRUS (KYSO) & GREECE (ESO) CLUB & SAFE PLATFORM GUIDE */}
      {section === 'clubs' && (
        <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3 text-xs leading-relaxed">
          <h3 className="text-sm font-black text-[#1b4332] flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-500" /> Όμιλοι & Αγώνες (Κύπρος & Ελλάδα)
          </h3>
          <div className="bg-emerald-50 rounded-xl p-3 space-y-1">
            <p className="font-black text-emerald-950">🇨🇾 Κύπρος — ΚΥ.Σ.Ο. (KYSO)</p>
            <p className="font-semibold text-slate-700">
              • <strong>Σ.Ο. Κάισσα / The Chess Hub (Στρόβολος):</strong> Ακαδημία παίδων & φιλικά παιδικά φεστιβάλ U8/U10.<br />
              • <strong>Ο.ΦΙ.Σ. Στροβόλου, Σ.Ο. Αρίων, Σ.Ο. Λευκωσίας, SIMBA Trainers Academy</strong>.<br />
              • <strong>Έγγραφα για επίσημα πρωταθλήματα U7/U8:</strong> Αθλητική Ταυτότητα ΚΥ.Σ.Ο. + έγκυρο Δελτίο Υγείας ΚΟΑ.
            </p>
          </div>
          <div className="bg-sky-50 rounded-xl p-3 space-y-1">
            <p className="font-black text-sky-950">🇬🇷 Ελλάδα — Ε.Σ.Ο. (ESO)</p>
            <p className="font-semibold text-slate-700">
              Τοπικοί σύλλογοι με τη <em>Μέθοδο Βήμα-Βήμα (Steps Method — Μικρά Βήματα 1 & 2, Βήμα 1)</em>, Πανελλήνια Σχολικά Πρωταθλήματα & Πανελλήνιο Παμπαίδων Κ.8.
            </p>
          </div>
          <div className="bg-amber-50 rounded-xl p-3 space-y-1">
            <p className="font-black text-amber-950">🛡️ Ασφαλείς Ψηφιακές Πλατφόρμες</p>
            <p className="font-semibold text-slate-700">
              • <strong>ChessKid.com:</strong> Ιδανικό για ασφαλείς αργές παρτίδες (10+5 / 15+10) με συνομηλίκους (μηδέν ανοιχτό chat).<br />
              • <strong>Lichess.org (με Kid Mode ΚΛΕΙΔΩΜΕΝΟ ON):</strong> Δωρεάν θεματικοί γρίφοι χωρίς διαφημίσεις.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
