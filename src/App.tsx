import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Gamepad2,
  Puzzle,
  Search,
  Settings,
  Star,
  Sparkles,
  CheckCircle2,
  Cloud,
  ExternalLink,
  Languages,
} from 'lucide-react';
import { CURRICULUM_LESSONS, type CurriculumLesson } from './data/curriculum';
import { LessonPlayer } from './components/LessonPlayer';
import { MiniGamesArcade } from './components/MiniGamesArcade';
import { PlayArena } from './components/PlayArena';
import { PuzzleGym } from './components/PuzzleGym';
import { DetectiveHub } from './components/DetectiveHub';
import { GlossaryView } from './components/GlossaryView';
import { ParentHub } from './components/ParentHub';
import { useFamilyStore } from './store/useFamilyStore';
import { greekAudio, warmBackendService } from './audio/greekAudioEngine';
import { REFLECTION_OPTIONS } from './data/staticCoachLines';
import { CoachAvatar } from './components/CoachAvatar';
import { getStandaloneBrowserUrl } from './firebase';

type MainTab = 'home' | 'play' | 'puzzles' | 'detective' | 'parent';
type PlaySubTab = 'arena' | 'minigames';

export const App: React.FC = () => {
  const initAuthAndSync = useFamilyStore((s) => s.initAuthAndSync);
  const user = useFamilyStore((s) => s.user);
  const authFallbackUrl = useFamilyStore((s) => s.authFallbackUrl);
  const profile = useFamilyStore((s) => s.profile);
  const lessonProgress = useFamilyStore((s) => s.lessonProgress);
  const sessionSecondsLocal = useFamilyStore((s) => s.sessionSecondsLocal);
  const reflectionModalOpen = useFamilyStore((s) => s.reflectionModalOpen);
  const tickSessionSecond = useFamilyStore((s) => s.tickSessionSecond);
  const openReflectionModal = useFamilyStore((s) => s.openReflectionModal);
  const signIn = useFamilyStore((s) => s.signIn);

  const [tab, setTab] = useState<MainTab>('home');
  const [playSubTab, setPlaySubTab] = useState<PlaySubTab>('minigames');
  const [activeLesson, setActiveLesson] = useState<CurriculumLesson | null>(null);
  const [showGlossary, setShowGlossary] = useState(false);
  const [detectiveGameId, setDetectiveGameId] = useState<string | undefined>(undefined);
  const [proudPick, setProudPick] = useState<string | null>(null);

  useEffect(() => {
    warmBackendService();
    const unsub = initAuthAndSync();
    return unsub;
  }, [initAuthAndSync]);

  // Soft 15–20 minute daily focus timer (Doc Section 7.1)
  useEffect(() => {
    const timer = window.setInterval(() => {
      tickSessionSecond();
    }, 1000);
    return () => clearInterval(timer);
  }, [tickSessionSecond]);

  const minsElapsed = Math.floor(sessionSecondsLocal / 60);
  const capMins = profile.dailySessionCapMins;
  const energyPct = Math.min(100, Math.round((minsElapsed / capMins) * 100));
  const softWrapUpReached = minsElapsed >= Math.max(12, capMins - 3);

  const completedCount = Object.keys(lessonProgress).length;
  const nextRecommendedLesson =
    CURRICULUM_LESSONS.find((l) => !lessonProgress[l.id]) ?? CURRICULUM_LESSONS[0];

  // Fullscreen subviews (Active Lesson or Glossary)
  if (activeLesson) {
    return (
      <div className="min-h-dvh bg-[#fdf8ee] pt-safe pb-safe">
        <LessonPlayer lesson={activeLesson} onExit={() => setActiveLesson(null)} />
      </div>
    );
  }

  if (showGlossary) {
    return (
      <div className="min-h-dvh bg-[#fdf8ee] pt-safe pb-safe">
        <GlossaryView onBack={() => setShowGlossary(false)} />
      </div>
    );
  }

  return (
    <div
      className="min-h-dvh bg-[#fdf8ee] flex flex-col"
      onPointerDown={() => greekAudio.unlock()}
    >
      {/* Compact Portrait Mobile Top Bar */}
      <header className="sticky top-0 z-30 bg-[#fdf8ee]/95 backdrop-blur border-b border-stone-200 pt-safe">
        <div className="max-w-[460px] mx-auto px-3.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CoachAvatar mood="coach" size="sm" />
            <div className="min-w-0">
              <h1 className="text-sm font-black text-[#1b4332] truncate leading-tight">
                {profile.nickname}
              </h1>
              {/* Soft Session Energy Bar (15-20 min guardrail, NOT a stress countdown!) */}
              <div className="flex items-center gap-1.5 mt-0.5">
                <div className="w-16 h-1.5 bg-stone-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      softWrapUpReached ? 'bg-amber-500' : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.max(8, energyPct)}%` }}
                  />
                </div>
                <span className="text-[10px] font-extrabold text-stone-500">
                  {minsElapsed}/{capMins} λ.
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowGlossary(true)}
              className="h-9 px-2.5 rounded-xl bg-white border border-stone-200 text-emerald-900 text-xs font-extrabold flex items-center gap-1 active:scale-95"
              aria-label="Ελληνικό-Αγγλικό Λεξικό"
            >
              <Languages className="w-3.5 h-3.5" /> Λεξικό
            </button>

            <button
              type="button"
              onClick={() => {
                if (user) setTab('parent');
                else void signIn();
              }}
              className={`h-9 px-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1 active:scale-95 ${
                user
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                  : 'bg-[#1b4332] text-white'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              {user ? 'Οικογένεια' : 'Σύνδεση'}
            </button>
          </div>
        </div>

        {/* Embedded preview fallback link for Google Sign-In */}
        {authFallbackUrl && (
          <div className="max-w-[460px] mx-auto px-3.5 pb-2">
            <a
              href={getStandaloneBrowserUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2 px-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-xs font-black flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Open in Browser to Sign In
            </a>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {tab === 'home' && (
          <div className="px-3.5 pt-3 pb-24 max-w-[460px] mx-auto space-y-4">
            {/* Soft 15-min wrap-up nudge */}
            {softWrapUpReached && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3 flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-amber-950">
                  🌟 Υπέροχη προπόνηση ({minsElapsed} λεπτά)! Ώρα για ένα ήρεμο κλείσιμο!
                </p>
                <button
                  type="button"
                  onClick={() => openReflectionModal(true)}
                  className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-400 text-[#1b4332] text-xs font-black"
                >
                  Κλείσιμο
                </button>
              </div>
            )}

            {/* Child-Friendly Start Hero Card — Unmistakable Primary Action! */}
            <div className="bg-gradient-to-br from-[#1b4332] to-[#2d6a4f] text-white rounded-3xl p-4 shadow-md space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider bg-white/15 px-2.5 py-0.5 rounded-full text-amber-300">
                    🐴 Γεια σου, Πρωταθλητή!
                  </span>
                  <h2 className="text-xl font-black mt-1.5 leading-tight">
                    Το Ταξίδι μου στη Σκακιέρα
                  </h2>
                  <p className="text-xs text-emerald-100 mt-1 font-semibold leading-snug">
                    Πάτα το κίτρινο κουμπί για να ξεκινήσεις το επόμενο μάθημα με τον Κόουτς Ιππάκο!
                  </p>
                </div>
                <div className="bg-white/15 rounded-2xl px-3 py-2 text-center shrink-0">
                  <div className="text-lg font-black text-amber-300">{completedCount}/{CURRICULUM_LESSONS.length}</div>
                  <div className="text-[10px] font-bold text-emerald-100">Μαθήματα</div>
                </div>
              </div>

              {/* Big Obvious Next-Lesson Launch Button */}
              <button
                type="button"
                onClick={() => {
                  greekAudio.unlock();
                  setActiveLesson(nextRecommendedLesson);
                }}
                className="w-full py-3.5 px-4 rounded-2xl bg-amber-400 border-b-4 border-amber-600 text-[#1b4332] font-black text-sm flex items-center justify-between gap-2 shadow-sm active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5 text-left min-w-0">
                  <span className="text-2xl shrink-0">{nextRecommendedLesson.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-[10px] font-black uppercase tracking-wide text-emerald-950/75">
                      {completedCount === 0 ? 'Ξεκίνα Εδώ' : 'Συνέχισε το Ταξίδι'}
                    </span>
                    <span className="block text-sm font-black leading-tight text-[#1b4332]">
                      {nextRecommendedLesson.titleEl}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 bg-[#1b4332] text-amber-300 rounded-xl px-2.5 py-1 text-xs font-black">
                  Πάμε! ▶
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTab('puzzles')}
                  className="py-2.5 px-3 rounded-2xl bg-white/15 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" /> Γρίφοι Προθέρμανση
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaySubTab('minigames');
                    setTab('play');
                  }}
                  className="py-2.5 px-3 rounded-2xl bg-white/15 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-95"
                >
                  ⚔️ Μίνι-Παιχνίδια
                </button>
              </div>
            </div>

            {/* First 4 Weeks Launch Path + Phase 5 */}
            {[
              { title: '🚀 Τα Πρώτα μας Βήματα (Διάβασμα Θέσης & Κανόνες)', lessons: CURRICULUM_LESSONS.filter((l) => l.launchWeek) },
              { title: '🏆 Επόμενο Επίπεδο — Ματ & Φινάλε Βασιλιά', lessons: CURRICULUM_LESSONS.filter((l) => !l.launchWeek) },
            ].map((group) => (
              <section key={group.title} className="space-y-2.5">
                <h3 className="text-sm font-black text-[#1b4332] px-1">{group.title}</h3>
                <div className="space-y-2.5">
                  {group.lessons.map((lesson) => {
                    const prog = lessonProgress[lesson.id];
                    const stars = prog?.stars ?? 0;
                    const isNext = lesson.id === nextRecommendedLesson.id;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => {
                          greekAudio.unlock();
                          setActiveLesson(lesson);
                        }}
                        className={`w-full text-left bg-white border-2 border-b-4 rounded-2xl p-3.5 shadow-xs flex items-center gap-3 active:scale-[0.99] transition ${
                          isNext
                            ? 'border-amber-400 ring-2 ring-amber-200/70'
                            : 'border-stone-200 hover:border-emerald-500'
                        }`}
                      >
                        <div className={`w-12 h-12 rounded-2xl text-2xl flex items-center justify-center shrink-0 ${
                          isNext ? 'bg-amber-100' : 'bg-emerald-50'
                        }`}>
                          {lesson.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                              isNext
                                ? 'bg-amber-400 text-[#1b4332]'
                                : 'bg-amber-100 text-amber-900'
                            }`}>
                              {isNext ? '▶ Επόμενο • ' : ''}{lesson.badgeEl}
                            </span>
                            <span className="text-[10px] font-bold text-stone-400">
                              ~{lesson.durationMins} λ.
                            </span>
                          </div>
                          <p className="font-black text-sm text-[#1e293b] mt-1 leading-snug">{lesson.titleEl}</p>
                          <p className="text-xs text-slate-600 font-semibold leading-snug mt-0.5">
                            {lesson.subtitleEl}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <div className="flex gap-0.5">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`w-4 h-4 ${
                                  s <= stars ? 'text-amber-400 fill-amber-400' : 'text-stone-200'
                                }`}
                              />
                            ))}
                          </div>
                          {prog?.status === 'mastered' && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {tab === 'play' && (
          <div>
            <div className="max-w-[460px] mx-auto px-3 pt-2.5">
              <div className="grid grid-cols-2 gap-2 bg-stone-200/70 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setPlaySubTab('minigames')}
                  className={`py-2 rounded-xl text-xs font-black ${
                    playSubTab === 'minigames' ? 'bg-white text-[#1b4332] shadow-xs' : 'text-stone-600'
                  }`}
                >
                  ⚔️ 5-Λεπτα Μίνι-Παιχνίδια
                </button>
                <button
                  type="button"
                  onClick={() => setPlaySubTab('arena')}
                  className={`py-2 rounded-xl text-xs font-black ${
                    playSubTab === 'arena' ? 'bg-white text-[#1b4332] shadow-xs' : 'text-stone-600'
                  }`}
                >
                  ♟️ Παρτίδα (Σκάλα & C-D-C)
                </button>
              </div>
            </div>
            {playSubTab === 'minigames' ? (
              <MiniGamesArcade />
            ) : (
              <PlayArena
                onOpenDetective={(gid) => {
                  setDetectiveGameId(gid);
                  setTab('detective');
                }}
              />
            )}
          </div>
        )}

        {tab === 'puzzles' && <PuzzleGym />}

        {tab === 'detective' && <DetectiveHub initialGameId={detectiveGameId} />}

        {tab === 'parent' && <ParentHub />}
      </main>

      {/* 30-Second End-of-Session Reflection Modal (Doc Section 7.1 & 8) */}
      {reflectionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[#faf6ee] border-2 border-amber-300 rounded-3xl p-5 max-w-[380px] w-full text-center space-y-3.5 shadow-2xl">
            <div className="text-4xl">🌟</div>
            <h2 className="text-xl font-black text-[#1b4332]">
              Τέλος Σημερινής Προπόνησης!
            </h2>
            <p className="text-xs font-bold text-slate-700 leading-relaxed">
              Έπαιξες με φανταστική συγκέντρωση για {minsElapsed} λεπτά! Ποια στιγμή σε έκανε πιο περήφανο σήμερα;
            </p>
            <div className="space-y-1.5">
              {REFLECTION_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setProudPick(opt);
                    void greekAudio.speak(`Μπράβο πρωταθλητή! ${opt} Τα λέμε πάλι αύριο!`, {
                      style: 'excited_praise',
                    });
                  }}
                  className={`w-full py-2.5 px-3 rounded-xl border-2 text-xs font-extrabold ${
                    proudPick === opt
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-white text-slate-800 border-stone-200'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openReflectionModal(false)}
              className="w-full py-3 rounded-2xl bg-[#1b4332] text-white font-black text-sm"
            >
              Τα λέμε αύριο! 👋
            </button>
          </div>
        </div>
      )}

      {/* Thumb-Safe Portrait Bottom Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-stone-200 pb-safe">
        <div className="max-w-[460px] mx-auto grid grid-cols-5 px-1 pt-1.5">
          {(
            [
              { id: 'home', label: 'Μαθήματα', icon: BookOpen },
              { id: 'play', label: 'Παιχνίδι', icon: Gamepad2 },
              { id: 'puzzles', label: 'Γρίφοι', icon: Puzzle },
              { id: 'detective', label: 'Ντετέκτιβ', icon: Search },
              { id: 'parent', label: 'Γονείς', icon: Settings },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  active ? 'text-[#1b4332] font-black' : 'text-stone-400 font-bold'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[10px] mt-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default App;
