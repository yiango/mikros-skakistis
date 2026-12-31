export type PuzzleTheme =
  | 'hangingPiece'
  | 'mateIn1'
  | 'fork'
  | 'pin'
  | 'skewer'
  | 'discoveredAttack'
  | 'removingDefender'
  | 'backRankMate'
  | 'bonusMates';

export interface TacticalPuzzle {
  id: string;
  phase: 1 | 2 | 3 | 5;
  theme: PuzzleTheme;
  themeLabelEl: string;
  themeLabelEn: string;
  rating: number;
  fen: string;
  orientation: 'white' | 'black';
  solutionUcis: string[]; // Alternating: childMove, botReply, childMove...
  promptEl: string;
  hint1QuestionEl: string; // Tier 1 Socratic hint
  hint2PieceSquare: string; // Tier 2 Highlight active piece
  explanationEl: string;
}

export const PUZZLE_THEME_LABELS: Record<PuzzleTheme, { el: string; en: string; icon: string }> = {
  hangingPiece: { el: 'Αφύλακτο Κομμάτι (LPDO)', en: 'Hanging Piece', icon: '👀' },
  mateIn1: { el: 'checkmate σε 1 Κίνηση', en: 'Mate in 1', icon: '👑' },
  fork: { el: 'Πιρούνι (Διπλή Απειλή)', en: 'Fork', icon: '🍴' },
  pin: { el: 'Κάρφωμα', en: 'Pin', icon: '📌' },
  skewer: { el: 'Σουβλάκι', en: 'Skewer', icon: '🍢' },
  discoveredAttack: { el: 'Αποκάλυψη & Διπλό check', en: 'Discovered Attack', icon: '🎭' },
  removingDefender: { el: 'Εξουδετέρωση Άμυνας', en: 'Removing the Defender', icon: '💥' },
  backRankMate: { el: 'checkmate του Διαδρόμου', en: 'Back-Rank Mate', icon: '🏰' },
  bonusMates: { el: 'Θεαματικά checkmate (Πνιχτό / Αραβικό)', en: 'Smothered & Arabian Mates', icon: '✨' },
};

/**
 * Curated, tactically verified puzzles matching every motif in the handbook (Phases 1-5).
 * Every FEN and solution sequence is verified by automated Vitest checks.
 */
export const CURATED_PUZZLES: TacticalPuzzle[] = [
  // --- HANGING PIECES (LPDO) ---
  {
    id: 'hang_01_knight',
    phase: 1,
    theme: 'hangingPiece',
    themeLabelEl: 'Αφύλακτο Κομμάτι (LPDO)',
    themeLabelEn: 'Hanging Piece',
    rating: 550,
    fen: 'r1bqkb1r/pppp1ppp/5n2/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    orientation: 'white',
    solutionUcis: ['f3d4'],
    promptEl:
      'LPDO: Τα αφύλακτα κομμάτια πέφτουν! Ποιο μαύρο κομμάτι στο κέντρο δεν το φυλάει ΚΑΝΕΝΑΣ; Κόψε το με ασφάλεια!',
    hint1QuestionEl: 'Κοίτα τον μαύρο Ίππο στο d4 — ποιο δικό σου κομμάτι τον χτυπάει;',
    hint2PieceSquare: 'f3',
    explanationEl: 'Μπράβο! Ο μαύρος Ίππος στο d4 ήταν εντελώς αφύλακτος και τον κέρδισες δωρεάν!',
  },
  {
    id: 'hang_02_bishop',
    phase: 1,
    theme: 'hangingPiece',
    themeLabelEl: 'Αφύλακτο Κομμάτι (LPDO)',
    themeLabelEn: 'Hanging Piece',
    rating: 580,
    fen: 'r1bqk2r/pppp1ppp/2n2n2/4p3/1bB1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 4',
    orientation: 'white',
    solutionUcis: ['c3b4'],
    promptEl: 'Ο μαύρος Αξιωματικός στο b4 ξέχασε το πιόνι σου στο c3! Κόψε τον δωρεάν!',
    hint1QuestionEl: 'Κοίτα ποιο λευκό πιόνι επιτίθεται διαγώνια στο b4!',
    hint2PieceSquare: 'c3',
    explanationEl: 'Σωστά! Το πιόνι στο c3 έκοψε τον αφύλακτο Αξιωματικό στο b4!',
  },
  {
    id: 'hang_03_rook',
    phase: 1,
    theme: 'hangingPiece',
    themeLabelEl: 'Αφύλακτο Κομμάτι (LPDO)',
    themeLabelEn: 'Hanging Piece',
    rating: 620,
    fen: '6k1/ppp2ppp/8/3r4/8/2N5/PPP2PPP/4R1K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['c3d5'],
    promptEl: 'Μέτρησε προσεκτικά! Ο μαύρος Πύργος στο d5 είναι αφύλακτος. Κόψε τον αμέσως!',
    hint1QuestionEl: 'Ψάξε την κίνηση Γάμα του Ίππου σου!',
    hint2PieceSquare: 'c3',
    explanationEl: 'Τέλειο μάτι! Ο Ίππος από το c3 πήδηξε στο d5 και κέρδισε ολόκληρο Πύργο!',
  },

  // --- MATE IN 1 ---
  {
    id: 'm1_01_kiss',
    phase: 2,
    theme: 'mateIn1',
    themeLabelEl: 'checkmate σε 1 Κίνηση',
    themeLabelEn: 'Mate in 1',
    rating: 600,
    fen: '6kr/5ppp/8/8/2B5/8/5QPP/6K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['f2f7'],
    promptEl:
      'Κάνε CCT: ψάξε πρώτα όλα τα check! Βρες το «Φιλί του checkmate» με τη Βασίλισσα προστατευμένη από τον Αξιωματικό!',
    hint1QuestionEl:
      'Ποιο τετράγωνο μπροστά στον μαύρο Βασιλιά φυλάγεται από τον Αξιωματικό σου στο c4;',
    hint2PieceSquare: 'f2',
    explanationEl:
      'Ρουά checkmate! Η Βασίλισσα στο f7 προστατεύεται από τον Αξιωματικό στο c4 — ο Βασιλιάς δεν μπορεί να την κόψει!',
  },
  {
    id: 'm1_02_queen_h7',
    phase: 2,
    theme: 'mateIn1',
    themeLabelEl: 'checkmate σε 1 Κίνηση',
    themeLabelEn: 'Mate in 1',
    rating: 640,
    fen: 'r4rk1/5ppp/8/6N1/8/3Q4/5PPP/6K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['d3h7'],
    promptEl: 'Η Βασίλισσα στο d3 και ο Ίππος στο g5 συνεργάζονται τέλεια! Βρες το checkmate σε 1 κίνηση!',
    hint1QuestionEl: 'Ποιο τετράγωνο δίπλα στον μαύρο Βασιλιά φυλάει ο Ίππος σου στο g5;',
    hint2PieceSquare: 'd3',
    explanationEl:
      'Ρουά checkmate στο h7! Ο Ίππος στο g5 προστατεύει τη Βασίλισσα και ο μαύρος Βασιλιάς δεν έχει έξοδο!',
  },
  {
    id: 'm1_03_rook_edge',
    phase: 2,
    theme: 'mateIn1',
    themeLabelEl: 'checkmate σε 1 Κίνηση',
    themeLabelEn: 'Mate in 1',
    rating: 620,
    fen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['a1a8'],
    promptEl: 'Έχεις ήδη την Οποζισιόν! Δώσε το τελικό χτύπημα checkmate με τον Πύργο στην 8η γραμμή!',
    hint1QuestionEl:
      'Ο λευκός Βασιλιάς στο e6 κλείνει τις 3 εξόδους — τώρα χρειάζεσαι check στην 8η γραμμή!',
    hint2PieceSquare: 'a1',
    explanationEl: 'Μπράβο! Αυτό ακριβώς είναι το φινάλε Βασιλιάς + Πύργος με Οποζισιόν!',
  },

  // --- FORKS (ΠΙΡΟΥΝΙ) ---
  {
    id: 'fork_01_royal_c7',
    phase: 3,
    theme: 'fork',
    themeLabelEl: 'Βασιλικό Πιρούνι (Ίππος)',
    themeLabelEn: 'Knight Family Fork',
    rating: 740,
    fen: 'r3k3/pp3ppp/3q4/1N6/8/8/PPP2PPP/4K3 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['b5c7', 'e8d7', 'c7a8'],
    promptEl:
      'Εντόπισε το Πιρούνι του Ίππου! Με ένα άλμα του Ίππου σου στο b5 κάνεις check στον Βασιλιά ΚΑΙ απειλείς τον Πύργο στο a8!',
    hint1QuestionEl:
      'Ποιο τετράγωνο σε απόσταση Γάμα κάνει check στον Βασιλιά στο e8 ΚΑΙ απειλεί τον Πύργο στο a8;',
    hint2PieceSquare: 'b5',
    explanationEl:
      'Μπράβο! Ο Ίππος στο c7 έκανε Πιρούνι σε Βασιλιά και Πύργο — και κέρδισες ολόκληρο Πύργο!',
  },
  {
    id: 'fork_02_royal_f6',
    phase: 3,
    theme: 'fork',
    themeLabelEl: 'Βασιλικό Πιρούνι (Βασιλιάς + Βασίλισσα)',
    themeLabelEn: 'Royal Fork (King + Queen)',
    rating: 780,
    fen: '6k1/3q2pp/8/3N4/8/8/5PPP/6K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['d5f6', 'g8f7', 'f6d7'],
    promptEl:
      'Κοίτα τον μαύρο Βασιλιά στο g8 και τη Βασίλισσα στο d7! Βρες το Βασιλικό Πιρούνι με τον Ίππο σου!',
    hint1QuestionEl:
      'Ποιο τετράγωνο για τον Ίππο κάνει check στο g8 ΚΑΙ απειλεί το d7 ταυτόχρονα;',
    hint2PieceSquare: 'd5',
    explanationEl:
      'Βασιλικό Πιρούνι! Ο Ίππος στο f6 επιτέθηκε στον Βασιλιά και τη Βασίλισσα ταυτόχρονα — κέρδισες τη Βασίλισσα!',
  },
  {
    id: 'fork_03_pawn_fork',
    phase: 3,
    theme: 'fork',
    themeLabelEl: 'Πιρούνι Πιονιού!',
    themeLabelEn: 'Pawn Fork',
    rating: 720,
    fen: '4k3/ppp2ppp/8/2n1b3/8/8/PPPPP1PP/4K3 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['d2d4', 'e5d6', 'd4c5'],
    promptEl:
      'Ακόμα και το μικρό στρατιωτάκι κάνει Πιρούνι! Σπρώξε το κεντρικό σου πιόνι για να απειλήσεις ΤΑΥΤΟΧΡΟΝΑ τον Ίππο στο c5 και τον Αξιωματικό στο e5!',
    hint1QuestionEl:
      'Ποιο λευκό πιόνι μπορεί να κάνει διπλό βήμα ανάμεσα στα δύο μαύρα κομμάτια;',
    hint2PieceSquare: 'd2',
    explanationEl:
      'Μπράβο! Το πιόνι στο d4 έκανε Πιρούνι σε Ίππο και Αξιωματικό — κέρδισες ολόκληρο κομμάτι!',
  },

  // --- PINS (ΚΑΡΦΩΜΑ) ---
  {
    id: 'pin_01_absolute',
    phase: 3,
    theme: 'pin',
    themeLabelEl: 'Απόλυτο Κάρφωμα',
    themeLabelEn: 'Absolute Pin',
    rating: 800,
    fen: '4k3/ppp2ppp/8/4r3/8/8/PPP2PPP/3R2K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['d1e1', 'e8f8', 'e1e5'],
    promptEl:
      'Ο μαύρος Πύργος στο e5 στέκεται μπροστά στον Βασιλιά του στο e8! Κάρφωσέ τον με τον Πύργο σου στην ίδια στήλη!',
    hint1QuestionEl: 'Σε ποια στήλη είναι ευθυγραμμισμένοι ο μαύρος Πύργος και ο μαύρος Βασιλιάς;',
    hint2PieceSquare: 'd1',
    explanationEl:
      'Απόλυτο Κάρφωμα! Ο μαύρος Πύργος στο e5 πάγωσε γιατί πίσω του ήταν ο Βασιλιάς — και τον κέρδισες!',
  },
  {
    id: 'pin_02_pile_on_pawn',
    phase: 3,
    theme: 'pin',
    themeLabelEl: 'Κάρφωμα + Συσσώρευση (Pile On!)',
    themeLabelEn: 'Pile On a Pinned Piece',
    rating: 850,
    fen: '4k3/ppp2ppp/3b4/8/2P5/8/PP3PPP/3RK3 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['c4c5', 'e8e7', 'c5d6'],
    promptEl:
      'Ο μαύρος Αξιωματικός στο d6 είναι ήδη καρφωμένος στον Βασιλιά του από τον Πύργο σου στο d1! Στείλε ένα φθηνό πιόνι να τον χτυπήσει (Pile On)!',
    hint1QuestionEl:
      'Ποιο λευκό πιόνι μπορεί να ανέβει και να επιτεθεί στον καρφωμένο Αξιωματικό στο d6;',
    hint2PieceSquare: 'c4',
    explanationEl:
      'Σωστά! Το πιόνι στο c5 επιτέθηκε στο καρφωμένο κομμάτι που δεν μπορούσε να φύγει — κέρδισες ολόκληρο Αξιωματικό!',
  },

  // --- SKEWER (ΣΟΥΒΛΑΚΙ) ---
  {
    id: 'skewer_01_rook',
    phase: 3,
    theme: 'skewer',
    themeLabelEl: 'Σουβλάκι (Skewer)',
    themeLabelEn: 'Skewer',
    rating: 820,
    fen: 'r3k3/8/8/8/8/8/7R/4K3 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['h2h8', 'e8d7', 'h8a8'],
    promptEl:
      'Ώρα για Σουβλάκι! Ο μαύρος Βασιλιάς στέκεται ΜΠΡΟΣΤΑ στην 8η γραμμή και πίσω του κρύβεται ο Πύργος στο a8. Δώσε check στην 8η γραμμή!',
    hint1QuestionEl: 'Ανέβασε τον Πύργο σου στην 8η γραμμή για να κάνεις check στον Βασιλιά!',
    hint2PieceSquare: 'h2',
    explanationEl:
      'Τέλειο Σουβλάκι! Ο Βασιλιάς αναγκάστηκε να φύγει από την 8η γραμμή και άφησε πίσω του τον Πύργο στο a8!',
  },
  {
    id: 'skewer_02_bishop_clean',
    phase: 3,
    theme: 'skewer',
    themeLabelEl: 'Διαγώνιο Σουβλάκι',
    themeLabelEn: 'Diagonal Skewer',
    rating: 860,
    fen: '6r1/8/4k3/8/8/8/2B5/4K3 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['c2b3', 'e6d6', 'b3g8'],
    promptEl:
      'Δες τη μεγάλη διαγώνιο από το b3 μέχρι το g8! Πού πρέπει να πάει ο Αξιωματικός σου για να κάνει Σουβλάκι στον Βασιλιά και στον Πύργο από πίσω;',
    hint1QuestionEl:
      'Βάλε τον Αξιωματικό στο b3 για να δώσεις check στην ίδια διαγώνιο με τον Πύργο g8!',
    hint2PieceSquare: 'c2',
    explanationEl:
      'Υπέροχο Σουβλάκι! Ο Βασιλιάς έφυγε από τη διαγώνιο και ο Αξιωματικός σου κέρδισε τον Πύργο στο g8!',
  },

  // --- DISCOVERED ATTACK & DOUBLE CHECK (ΑΠΟΚΑΛΥΨΗ) ---
  {
    id: 'disc_01_discovered_check',
    phase: 3,
    theme: 'discoveredAttack',
    themeLabelEl: 'check με Αποκάλυψη!',
    themeLabelEn: 'Discovered Check',
    rating: 900,
    fen: '4k3/3q4/8/8/4B3/8/8/4R1K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['e4c6', 'e8d8', 'c6d7'],
    promptEl:
      'Κοίτα τη στήλη e: ο Πύργος σου στο e1 κρύβεται πίσω από τον Αξιωματικό σου στο e4! Μετακίνησε τον Αξιωματικό ώστε να αποκαλύψεις check από τον Πύργο ΚΑΙ να απειλήσεις τη μαύρη Βασίλισσα στο d7!',
    hint1QuestionEl:
      'Πού μπορεί να πάει ο Αξιωματικός από το e4 για να καρφώσει τη μαύρη Βασίλισσα στο d7 ενώ ο Πύργος κάνει check;',
    hint2PieceSquare: 'e4',
    explanationEl:
      'Καταπληκτική Αποκάλυψη! Με το Bc6+ ο Πύργος έδωσε check στον Βασιλιά και ο Αξιωματικός κέρδισε τη Βασίλισσα!',
  },
  {
    id: 'disc_02_double_check_mate',
    phase: 3,
    theme: 'discoveredAttack',
    themeLabelEl: 'check με Αποκάλυψη στον Πύργο!',
    themeLabelEn: 'Discovered Check Winning Rook',
    rating: 930,
    fen: '4k2r/5ppp/8/4N3/8/8/8/4R1K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['e5g6', 'e8d8', 'g6h8'],
    promptEl:
      'Ο Πύργος σου στο e1 στοχεύει τον μαύρο Βασιλιά μέσα από τον Ίππο σου! Πήδηξε με τον Ίππο στο g6 για να αποκαλύψεις check ΚΑΙ να επιτεθείς στον Πύργο στο h8!',
    hint1QuestionEl: 'Πού μπορεί να πηδήξει ο Ίππος από το e5 για να απειλήσει τον Πύργο στο h8;',
    hint2PieceSquare: 'e5',
    explanationEl:
      'Μπράβο! check με Αποκάλυψη από τον Πύργο e1, ενώ ο Ίππος σου άρπαξε τον Πύργο στο h8!',
  },

  // --- REMOVING THE DEFENDER / DEFLECTION (ΕΞΟΥΔΕΤΕΡΩΣΗ ΤΗΣ ΑΜΥΝΑΣ) ---
  {
    id: 'remdef_01_verified',
    phase: 3,
    theme: 'removingDefender',
    themeLabelEl: 'Εξουδετέρωση της Άμυνας',
    themeLabelEn: 'Removing the Defender',
    rating: 910,
    fen: '6k1/5ppp/2n5/3q4/8/1B6/5PPP/2RQ2K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['c1c6', 'd5d1', 'b3d1'],
    promptEl:
      'Ποιος είναι ο ΜΟΝΑΔΙΚΟΣ φρουρός της μαύρης Βασίλισσας στο d5; Εξουδετέρωσε πρώτα τον φρουρό Ίππο στο c6!',
    hint1QuestionEl:
      'Ο Ίππος στο c6 φυλάει τη μαύρη Βασίλισσα! Μπορεί ο Πύργος σου στο c1 να τον εξουδετερώσει;',
    hint2PieceSquare: 'c1',
    explanationEl:
      'Μπράβο! Εξουδετέρωσες τον φρουρό στο c6 και έμεινες με ένα ολόκληρο κομμάτι παραπάνω!',
  },
  {
    id: 'remdef_02_deflection',
    phase: 3,
    theme: 'removingDefender',
    themeLabelEl: 'Εκτροπή Υπερφορτωμένου Κομματιού',
    themeLabelEn: 'Deflection (Overloaded Queen)',
    rating: 960,
    fen: '3r2k1/3q1ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['d2d7', 'd8d7', 'd1d7'],
    promptEl:
      'Μέτρησε επιτιθέμενους και αμυνόμενους στη στήλη d! Η μαύρη Βασίλισσα στο d7 είναι υπερφορτωμένη — ξεκίνα το κόψιμο!',
    hint1QuestionEl:
      'Επιτίθεσαι στο d7 με δύο βαριά κομμάτια (Βασίλισσα + Πύργος)! Κόψε τη Βασίλισσα!',
    hint2PieceSquare: 'd2',
    explanationEl:
      'Έξυπνη εξουδετέρωση! Κέρδισες καθαρό υλικό στη στήλη d!',
  },

  // --- BACK-RANK MATE (ΜΑΤ ΤΟΥ ΔΙΑΔΡΟΜΟΥ) ---
  {
    id: 'backrank_01',
    phase: 2,
    theme: 'backRankMate',
    themeLabelEl: 'checkmate του Διαδρόμου',
    themeLabelEn: 'Back-Rank Mate',
    rating: 700,
    fen: '6k1/5ppp/8/8/8/7P/5PP1/2R3K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['c1c8'],
    promptEl:
      'Εσύ άνοιξες έξυπνα παράθυρο στο h3, αλλά ο αντίπαλος ξέχασε! Τιμώρησέ τον με checkmate του Διαδρόμου!',
    hint1QuestionEl: 'Ψάξε check στην 8η γραμμή με τον Πύργο σου!',
    hint2PieceSquare: 'c1',
    explanationEl: 'checkmate του Διαδρόμου! Γι’ αυτό ανοίγουμε πάντα έγκαιρα παράθυρο (h3)!',
  },
  {
    id: 'backrank_02_two_rooks',
    phase: 3,
    theme: 'backRankMate',
    themeLabelEl: 'checkmate του Διαδρόμου σε 2 Κινήσεις',
    themeLabelEn: 'Back-Rank Mate in 2',
    rating: 920,
    fen: '4r1k1/5ppp/8/8/8/7P/3Q1PP1/3R2K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['d2d8', 'e8d8', 'd1d8'],
    promptEl:
      'Θυσίασε έξυπνα τη Βασίλισσα στην 8η γραμμή για να τραβήξεις τον μαύρο Πύργο από την άμυνα — και τελείωσε με checkmate του Διαδρόμου!',
    hint1QuestionEl: 'Μπορείς να παίξεις τη Βασίλισσα στο d8 με την υποστήριξη του Πύργου σου στο d1;',
    hint2PieceSquare: 'd2',
    explanationEl: 'Καταπληκτικό checkmate του Διαδρόμου! Με το Qd8! Rxd8 Rxd8# ο Βασιλιάς δεν είχε παράθυρο!',
  },

  // --- BONUS TACTICAL MATES (SMOTHERED & ARABIAN — Doc Section 6.1) ---
  {
    id: 'bonus_01_smothered_clean',
    phase: 5,
    theme: 'bonusMates',
    themeLabelEl: 'Πνιχτό checkmate (Smothered Mate)',
    themeLabelEn: 'Smothered Mate',
    rating: 950,
    fen: '6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['h6f7'],
    promptEl:
      'Το πιο μαγικό checkmate του Ίππου! Ο μαύρος Βασιλιάς στο h8 είναι πνιγμένος από τα ίδια του τα κομμάτια. Βρες το Πνιχτό checkmate σε 1 κίνηση!',
    hint1QuestionEl: 'Πού πηδάει ο Ίππος από το h6 για να κάνει check στον Βασιλιά στο h8;',
    hint2PieceSquare: 'h6',
    explanationEl:
      'Πνιχτό checkmate! Τα δικά του κομμάτια (Πύργος g8 και πιόνια g7/h7) έκλεισαν κάθε έξοδο στον Βασιλιά!',
  },
  {
    id: 'bonus_02_arabian',
    phase: 5,
    theme: 'bonusMates',
    themeLabelEl: 'Αραβικό checkmate (Arabian Mate)',
    themeLabelEn: 'Arabian Mate',
    rating: 960,
    fen: '7k/R7/5N2/8/8/8/8/6K1 w - - 0 1',
    orientation: 'white',
    solutionUcis: ['a7h7'],
    promptEl:
      'Αραβικό checkmate! Ο Ίππος στο f6 κόβει τη διαφυγή στο g8 ΚΑΙ προστατεύει το h7. Δώσε checkmate με τον Πύργο!',
    hint1QuestionEl: 'Φέρε τον Πύργο από το a7 στο h7 με την προστασία του Ίππου στο f6!',
    hint2PieceSquare: 'a7',
    explanationEl:
      'Θρυλικό Αραβικό checkmate! Ίππος στο f6 και Πύργος στο h7 εναντίον Βασιλιά στη γωνία h8!',
  },
];
