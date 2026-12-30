import { create } from 'zustand';
import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  signInWithGoogleFamily,
  signOutFamily,
  type SignInResult,
} from '../firebase';
import type { CoordinateVoiceMode } from '../data/glossary';
import type { CriticalMoment } from '../chess/detectiveAnalyzer';

export type OddsLadderTier = 'minus_QR' | 'minus_Q' | 'minus_R' | 'minus_minor' | 'even';
export type TimeControlOption = 'untimed' | '15+10' | '10+5';
export type InputModeOption = 'tap' | 'tap_and_drag';

export interface FamilyProfileData {
  ownerId: string;
  nickname: string;
  currentPhase: 1 | 2 | 3 | 4 | 5;
  oddsLadderTier: OddsLadderTier;
  oddsWinsAtTier: number;
  bilingualEcho: boolean;
  blunderCheckGate: boolean;
  coordinateVoiceMode: CoordinateVoiceMode;
  speechRate: 0.9 | 1.0;
  dailySessionCapMins: 15 | 20;
  timeControl: TimeControlOption;
  inputMode: InputModeOption;
  sessionDateKey: string;
  sessionSecondsToday: number;
  updatedAt: number;
}

export interface LessonProgressRecord {
  ownerId: string;
  lessonId: string;
  status: 'available' | 'practiced' | 'mastered';
  stars: number;
  completedSteps: number;
  bestScore?: number;
  lastPlayedAt: number;
}

export interface PuzzleStatRecord {
  ownerId: string;
  puzzleId: string;
  theme: string;
  phase: number;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number;
  solvedWithoutHint: boolean;
  updatedAt: number;
}

export interface SavedGameRecord {
  id: string;
  ownerId: string;
  playedAt: number;
  pgn: string;
  opponent: 'adaptive_bot' | 'terrible_opening' | 'pass_and_play' | 'endgame_bot';
  oddsTier: string;
  result: 'win' | 'loss' | 'draw';
  cooldownUntil?: number;
  proudMovePly?: number;
  journalTakeawayEl?: string;
  mistakeTags: string[];
  criticalMoments: CriticalMoment[];
  reviewed: boolean;
}

export const ODDS_LADDER_ORDER: OddsLadderTier[] = [
  'minus_QR',
  'minus_Q',
  'minus_R',
  'minus_minor',
  'even',
];

export const ODDS_TIER_LABELS: Record<OddsLadderTier, { el: string; en: string }> = {
  minus_QR: { el: 'Επίπεδο 1 (−Βασίλισσα & Πύργος)', en: 'Down Q + R' },
  minus_Q: { el: 'Επίπεδο 2 (−Βασίλισσα)', en: 'Down Queen' },
  minus_R: { el: 'Επίπεδο 3 (−Πύργος)', en: 'Down Rook' },
  minus_minor: { el: 'Επίπεδο 4 (−Ίππος)', en: 'Down Knight' },
  even: { el: 'Επίπεδο 5 (Πλήρης Σκακιέρα!)', en: 'Full Board' },
};

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_PROFILE: FamilyProfileData = {
  ownerId: '',
  nickname: 'Μικρός Σκακιστής',
  currentPhase: 1,
  oddsLadderTier: 'minus_Q',
  oddsWinsAtTier: 0,
  bilingualEcho: true,
  blunderCheckGate: true,
  coordinateVoiceMode: 'en_letter',
  speechRate: 1.0,
  dailySessionCapMins: 15,
  timeControl: 'untimed',
  inputMode: 'tap',
  sessionDateKey: todayKey(),
  sessionSecondsToday: 0,
  updatedAt: Date.now(),
};

interface FamilyStoreState {
  user: User | null;
  authReady: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  authFallbackUrl: string | null;
  authErrorMessage: string | null;
  profile: FamilyProfileData;
  lessonProgress: Record<string, LessonProgressRecord>;
  puzzleStats: Record<string, PuzzleStatRecord>;
  games: SavedGameRecord[];
  sessionSecondsLocal: number;
  reflectionModalOpen: boolean;

  initAuthAndSync: () => () => void;
  signIn: () => Promise<SignInResult>;
  signOut: () => Promise<void>;
  tickSessionSecond: () => void;
  openReflectionModal: (open: boolean) => void;

  // Firestore-backed mutations (trigger Google Sign-In on save if unauthenticated!)
  updateProfileSettings: (patch: Partial<FamilyProfileData>, persist?: boolean) => Promise<boolean>;
  recordLessonCompletion: (
    lessonId: string,
    stars: number,
    completedSteps: number,
    bestScore?: number
  ) => Promise<boolean>;
  recordPuzzleAttempt: (
    puzzleId: string,
    theme: string,
    phase: number,
    solvedWithoutHint: boolean
  ) => Promise<boolean>;
  saveCompletedGame: (
    game: Omit<SavedGameRecord, 'id' | 'ownerId'>
  ) => Promise<SavedGameRecord | null>;
  saveGameJournalAndReview: (
    gameId: string,
    journalTakeawayEl: string,
    criticalMoments: CriticalMoment[],
    reviewed: boolean
  ) => Promise<boolean>;
  getRecurringMistakeAlerts: () => Array<{ motifTag: string; count: number; labelEl: string }>;
}

const MISTAKE_LABELS: Record<string, string> = {
  hanging_piece: 'Αφύλακτα κομμάτια (LPDO)',
  unsafe_check: 'Επικίνδυνα Σαχ χωρίς έλεγχο',
  missed_threat: 'Απειλές αντιπάλου πριν παίξουμε',
};

export const useFamilyStore = create<FamilyStoreState>((set, get) => ({
  user: null,
  authReady: false,
  syncStatus: 'idle',
  authFallbackUrl: null,
  authErrorMessage: null,
  profile: DEFAULT_PROFILE,
  lessonProgress: {},
  puzzleStats: {},
  games: [],
  sessionSecondsLocal: 0,
  reflectionModalOpen: false,

  initAuthAndSync: () => {
    let unsubs: Unsubscribe[] = [];
    const clearListeners = () => {
      unsubs.forEach((u) => u());
      unsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      clearListeners();
      if (!user) {
        set({
          user: null,
          authReady: true,
          syncStatus: 'idle',
          lessonProgress: {},
          puzzleStats: {},
          games: [],
        });
        return;
      }

      set({ user, authReady: true, syncStatus: 'syncing', authFallbackUrl: null, authErrorMessage: null });

      // 1. Listen to familyProfiles scoped by ownerId
      const profileRef = doc(db, 'familyProfiles', user.uid);
      unsubs.push(
        onSnapshot(
          profileRef,
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as Partial<FamilyProfileData>;
              const today = todayKey();
              const isSameDay = data.sessionDateKey === today;
              set((st) => ({
                profile: {
                  ...DEFAULT_PROFILE,
                  ...data,
                  ownerId: user.uid,
                  sessionDateKey: today,
                  sessionSecondsToday: isSameDay ? data.sessionSecondsToday ?? 0 : 0,
                },
                sessionSecondsLocal: Math.max(
                  st.sessionSecondsLocal,
                  isSameDay ? data.sessionSecondsToday ?? 0 : 0
                ),
                syncStatus: 'synced',
              }));
            } else {
              // Seed initial profile document for the signed-in family owner
              const initial: FamilyProfileData = {
                ...get().profile,
                ownerId: user.uid,
                sessionDateKey: todayKey(),
                updatedAt: Date.now(),
              };
              setDoc(profileRef, initial, { merge: true }).catch((err) =>
                handleFirestoreError(err, OperationType.WRITE, `familyProfiles/${user.uid}`)
              );
              set({ profile: initial, syncStatus: 'synced' });
            }
          },
          (err) => {
            set({ syncStatus: 'error' });
            handleFirestoreError(err, OperationType.GET, `familyProfiles/${user.uid}`);
          }
        )
      );

      // 2. Listen to lessonProgress scoped by where('ownerId', '==', user.uid)
      const lessonsQuery = query(
        collection(db, 'lessonProgress'),
        where('ownerId', '==', user.uid)
      );
      unsubs.push(
        onSnapshot(
          lessonsQuery,
          (snap) => {
            const map: Record<string, LessonProgressRecord> = {};
            snap.forEach((d) => {
              const rec = d.data() as LessonProgressRecord;
              map[rec.lessonId] = rec;
            });
            set({ lessonProgress: map, syncStatus: 'synced' });
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'lessonProgress')
        )
      );

      // 3. Listen to puzzleStats scoped by where('ownerId', '==', user.uid)
      const puzzlesQuery = query(
        collection(db, 'puzzleStats'),
        where('ownerId', '==', user.uid)
      );
      unsubs.push(
        onSnapshot(
          puzzlesQuery,
          (snap) => {
            const map: Record<string, PuzzleStatRecord> = {};
            snap.forEach((d) => {
              const rec = d.data() as PuzzleStatRecord;
              map[rec.puzzleId] = rec;
            });
            set({ puzzleStats: map, syncStatus: 'synced' });
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'puzzleStats')
        )
      );

      // 4. Listen to games scoped by where('ownerId', '==', user.uid)
      const gamesQuery = query(
        collection(db, 'games'),
        where('ownerId', '==', user.uid)
      );
      unsubs.push(
        onSnapshot(
          gamesQuery,
          (snap) => {
            const list: SavedGameRecord[] = [];
            snap.forEach((d) => {
              list.push({ ...(d.data() as Omit<SavedGameRecord, 'id'>), id: d.id });
            });
            list.sort((a, b) => b.playedAt - a.playedAt);
            set({ games: list, syncStatus: 'synced' });
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'games')
        )
      );
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  },

  signIn: async () => {
    const res = await signInWithGoogleFamily();
    if (!res.user && res.needsStandaloneTab) {
      set({
        authFallbackUrl: window.location.href,
        authErrorMessage:
          res.errorMessage || 'Η σύνδεση χρειάζεται ξεχωριστή καρτέλα browser.',
      });
    } else if (!res.user && res.errorMessage) {
      set({ authErrorMessage: res.errorMessage });
    } else {
      set({ authFallbackUrl: null, authErrorMessage: null });
    }
    return res;
  },

  signOut: async () => {
    await signOutFamily();
  },

  tickSessionSecond: () => {
    const nextSec = get().sessionSecondsLocal + 1;
    const capSecs = get().profile.dailySessionCapMins * 60;
    set({ sessionSecondsLocal: nextSec });
    // Trigger gentle 30-second Reflection modal right at the 20-minute (or 15-min) guardrail
    if (nextSec === capSecs) {
      set({ reflectionModalOpen: true });
    }
    // Sync elapsed session minutes to Firestore once per minute when signed in
    const u = auth.currentUser;
    if (u && nextSec % 60 === 0) {
      const profileRef = doc(db, 'familyProfiles', u.uid);
      setDoc(
        profileRef,
        {
          ownerId: u.uid,
          sessionDateKey: todayKey(),
          sessionSecondsToday: nextSec,
          updatedAt: Date.now(),
        },
        { merge: true }
      ).catch(() => {});
    }
  },

  openReflectionModal: (open) => set({ reflectionModalOpen: open }),

  updateProfileSettings: async (patch, persist = true) => {
    const updatedLocal: FamilyProfileData = {
      ...get().profile,
      ...patch,
      updatedAt: Date.now(),
    };
    set({ profile: updatedLocal });

    if (!persist) return true;

    let currentUser = auth.currentUser;
    if (!currentUser) {
      const res = await get().signIn();
      currentUser = res.user;
    }
    if (!currentUser) return false;

    const payload: FamilyProfileData = {
      ...updatedLocal,
      ownerId: currentUser.uid,
      sessionDateKey: todayKey(),
      sessionSecondsToday: get().sessionSecondsLocal,
      updatedAt: Date.now(),
    };
    try {
      await setDoc(doc(db, 'familyProfiles', currentUser.uid), payload, { merge: true });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `familyProfiles/${currentUser.uid}`);
    }
  },

  recordLessonCompletion: async (lessonId, stars, completedSteps, bestScore) => {
    const existing = get().lessonProgress[lessonId];
    const nextStars = Math.max(existing?.stars ?? 0, stars);
    const nextBest =
      bestScore !== undefined
        ? Math.max(existing?.bestScore ?? 0, bestScore)
        : existing?.bestScore;

    let currentUser = auth.currentUser;
    if (!currentUser) {
      const res = await get().signIn();
      currentUser = res.user;
    }
    if (!currentUser) return false;

    const docId = `${currentUser.uid}_${lessonId}`;
    const record: LessonProgressRecord = {
      ownerId: currentUser.uid,
      lessonId,
      status: nextStars >= 3 ? 'mastered' : 'practiced',
      stars: nextStars,
      completedSteps: Math.max(existing?.completedSteps ?? 0, completedSteps),
      ...(nextBest !== undefined ? { bestScore: nextBest } : {}),
      lastPlayedAt: Date.now(),
    };

    try {
      await setDoc(doc(db, 'lessonProgress', docId), record, { merge: true });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `lessonProgress/${docId}`);
    }
  },

  recordPuzzleAttempt: async (puzzleId, theme, phase, solvedWithoutHint) => {
    const existing = get().puzzleStats[puzzleId];
    const now = Date.now();
    // SM-2 Spaced Repetition calculation
    let ease = existing?.easeFactor ?? 2.5;
    let reps = existing?.repetitions ?? 0;
    let intervalDays = existing?.intervalDays ?? 1;

    if (solvedWithoutHint) {
      reps += 1;
      intervalDays =
        reps === 1 ? 1 : reps === 2 ? 3 : Math.min(3650, Math.round(intervalDays * ease));
      ease = Math.min(2.8, ease + 0.1);
    } else {
      reps = 0;
      intervalDays = 1;
      ease = Math.max(1.3, ease - 0.2);
    }

    let currentUser = auth.currentUser;
    if (!currentUser) {
      const res = await get().signIn();
      currentUser = res.user;
    }
    if (!currentUser) return false;

    const docId = `${currentUser.uid}_${puzzleId}`;
    const record: PuzzleStatRecord = {
      ownerId: currentUser.uid,
      puzzleId,
      theme,
      phase,
      easeFactor: Number(ease.toFixed(2)),
      intervalDays,
      repetitions: reps,
      nextReviewAt: now + intervalDays * 86_400_000,
      solvedWithoutHint,
      updatedAt: now,
    };

    try {
      await setDoc(doc(db, 'puzzleStats', docId), record, { merge: true });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `puzzleStats/${docId}`);
    }
  },

  saveCompletedGame: async (game) => {
    let currentUser = auth.currentUser;
    if (!currentUser) {
      const res = await get().signIn();
      currentUser = res.user;
    }
    if (!currentUser) return null;

    const id = `${currentUser.uid}_${game.playedAt}`;
    const record: Omit<SavedGameRecord, 'id'> = {
      ...game,
      ownerId: currentUser.uid,
    };

    try {
      await setDoc(doc(db, 'games', id), record);

      // Transparent Material-Odds Ladder advancement (Doc Section 7.2)
      if (game.opponent === 'adaptive_bot' && game.result === 'win') {
        const prof = get().profile;
        const wins = prof.oddsWinsAtTier + 1;
        const curIdx = ODDS_LADDER_ORDER.indexOf(prof.oddsLadderTier);
        if (wins >= 2 && curIdx < ODDS_LADDER_ORDER.length - 1) {
          await get().updateProfileSettings({
            oddsLadderTier: ODDS_LADDER_ORDER[curIdx + 1],
            oddsWinsAtTier: 0,
          });
        } else {
          await get().updateProfileSettings({ oddsWinsAtTier: wins });
        }
      }

      return { ...record, id };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `games/${id}`);
    }
  },

  saveGameJournalAndReview: async (gameId, journalTakeawayEl, criticalMoments, reviewed) => {
    let currentUser = auth.currentUser;
    if (!currentUser) {
      const res = await get().signIn();
      currentUser = res.user;
    }
    if (!currentUser) return false;

    try {
      await setDoc(
        doc(db, 'games', gameId),
        {
          ownerId: currentUser.uid,
          journalTakeawayEl: journalTakeawayEl.slice(0, 300),
          criticalMoments,
          reviewed,
        },
        { merge: true }
      );
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
    }
  },

  getRecurringMistakeAlerts: () => {
    // Doc Section 7.4: Flag if the exact same mistake appears across 4 consecutive games!
    const recent = get().games.slice(0, 4);
    if (recent.length < 4) return [];
    const counts: Record<string, number> = {};
    for (const g of recent) {
      const unique = new Set(g.mistakeTags || []);
      unique.forEach((tag) => {
        counts[tag] = (counts[tag] || 0) + 1;
      });
    }
    return Object.entries(counts)
      .filter(([, count]) => count >= 4)
      .map(([motifTag, count]) => ({
        motifTag,
        count,
        labelEl: MISTAKE_LABELS[motifTag] || motifTag,
      }));
  },
}));
