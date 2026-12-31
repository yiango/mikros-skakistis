export type LessonStepType =
  | 'move'          // Child executes a target move (or any move matching predicate)
  | 'quiz'          // Multiple-choice concrete visual board question (e.g., Legal/Illegal, CPR, Two-Question Stalemate, PC-MIC)
  | 'demo'          // Interactive observation / tap-to-continue demonstration (e.g., paper dot jumping, 5 draw rules)
  | 'live_drill';   // Live mini-practice against pedagogical endgame bot (Ladder Mate, K+Q Box + Stop Rule, K+R)

export interface LessonQuizOption {
  id: string;
  labelEl: string;
  englishSub?: string;
  correct: boolean;
  feedbackEl: string;
}

export interface BoardOverlayConfig {
  paperDotSquare?: string;          // Yellow paper dot for En Passant!
  highlightSquares?: Array<{ square: string; color: 'green' | 'gold' | 'red' | 'blue'; label?: string }>;
  highlightFiles?: string[];        // Vertical street bands (e.g., ['e']) for coordinate reading!
  highlightRanks?: number[];        // Horizontal floor bands (e.g., [4]) for coordinate reading!
  pulsePieceSquare?: string;        // Pulsing golden ring + "Πάτα!" badge for stuck-child Help Level 2!
  showAllSquareLabels?: boolean;    // Crisp on-square a1..h8 grid labels for learning coordinates!
  arrows?: Array<{ from: string; to: string; color: 'green' | 'gold' | 'red' | 'blue' }>;
  countTargetSquare?: string;       // Show X-ray attackers vs defenders overlay!
  showKqBox?: boolean;              // Show K+Q shrinking box & Stop Rule
  showRuleOfSquare?: boolean;       // Show Rule of the Square + 2nd-rank exception
  showKeySquares?: boolean;         // Show Key Squares stars & Opposition bridge
  windowSquare?: string;            // Show Back-Rank Παράθυρο window icon
}

export interface LessonStep {
  id: string;
  type: LessonStepType;
  titleEl: string;
  actionCueEl?: string;             // Crisp 1-line kid cue ("👆 Πάτα το λευκό πιόνι...")
  promptEl: string;
  whyEl?: string;                   // Warm 7-year-old explanation of WHY this rule or move works
  englishEcho?: string;
  audioKey?: string;
  fen: string;
  orientation?: 'white' | 'black';
  expectedUcis?: string[];          // For 'move' steps (empty = any legal move matching goal)
  allowAnyCheckmate?: boolean;
  wrongMoveFeedbackEl?: string;
  successEl?: string;
  hintEl?: string;
  quizOptions?: LessonQuizOption[];
  overlays?: BoardOverlayConfig;
  autoDemoMoveUci?: string;         // Optional animated setup move played before prompt (e.g., Black plays d7-d5 over yellow dot!)
  drillGoal?: 'checkmate' | 'avoid_stalemate_mate' | 'promote';
  fideKingFirstCheck?: boolean;     // Remind if child taps Rook before King during castling!
}

export interface CurriculumLesson {
  id: string;
  phase: 1 | 2 | 3 | 4 | 5;
  launchWeek?: 1 | 2 | 3 | 4;
  titleEl: string;
  subtitleEl: string;
  englishTitle: string;
  durationMins: number;
  icon: string;
  badgeEl: string;
  steps: LessonStep[];
}

export const CURRICULUM_LESSONS: CurriculumLesson[] = [
  // =========================================================================
  // LESSON 0: HOW TO READ THE BOARD, COORDINATES & A POSITION (AND WHY!)
  // =========================================================================
  {
    id: 'wk0_read_the_board',
    phase: 1,
    launchWeek: 1,
    titleEl: 'Πώς Διαβάζουμε τη Σκακιέρα & τη Θέση',
    subtitleEl: 'Δρόμοι (a–h), Όροφοι (1–8), οι 3 ερωτήσεις του Ντετέκτιβ — και ΓΙΑΤΙ!',
    englishTitle: 'How to Read the Board & a Position',
    durationMins: 5,
    icon: '🗺️',
    badgeEl: 'Ξεκίνα Εδώ!',
    steps: [
      {
        id: 'read_1_files',
        type: 'move',
        titleEl: '1. Οι Δρόμοι της Σκακιέρας (a–h)',
        actionCueEl: '👆 Πάτα το λευκό πιόνι στο e2 και σπρώξε το στο e4!',
        promptEl:
          'Καλώς ήρθες! Η σκακιέρα είναι σαν μια μικρή πόλη. Κάτω-κάτω βλέπεις τα γράμματα a μέχρι h: είναι οι Δρόμοι από κάτω προς τα πάνω! Πάτα το λευκό πιόνι στον δρόμο e (e2) και ανέβασέ το δύο βήματα στο e4!',
        whyEl:
          'Γιατί μαθαίνουμε τους δρόμους a μέχρι h; Γιατί έτσι κάθε τετράγωνο έχει το δικό του όνομα, σαν διεύθυνση σπιτιού, και βρίσκουμε αμέσως ποιο κομμάτι κοιτάμε!',
        englishEcho: 'Files a to h are vertical streets',
        fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',
        expectedUcis: ['e2e4'],
        successEl: 'Μπράβο! Ανέβηκες τον δρόμο e από το e2 στο e4!',
        hintEl: 'Πάτα πρώτα το λευκό πιόνι στο e2 και μετά πάτα στο πράσινο τετράγωνο e4!',
        overlays: {
          highlightFiles: ['e'],
          highlightSquares: [{ square: 'e4', color: 'green', label: 'e4 ★' }],
          arrows: [{ from: 'e2', to: 'e4', color: 'green' }],
          showAllSquareLabels: true,
        },
      },
      {
        id: 'read_2_address',
        type: 'move',
        titleEl: '2. Δρόμος + Όροφος = Διεύθυνση!',
        actionCueEl: '👆 Πήδηξε με τον λευκό Ίππο πάνω στο χρυσό αστέρι f3!',
        promptEl:
          'Στα αριστερά της σκακιέρας βλέπεις τους αριθμούς 1 μέχρι 8: είναι οι Όροφοι! Όταν ενώνεις τον Δρόμο f με τον 3ο Όροφο, βρίσκεις ακριβώς το τετράγωνο f3! Πάτα το αλογάκι σου στο g1 και πήδηξε στο f3!',
        whyEl:
          'Γιατί βοηθάει η διεύθυνση; Γιατί όταν ο προπονητής σου λέει «κοίτα στο f3», το μάτι σου πάει κατευθείαν στον δρόμο f και ανεβαίνει στον 3ο όροφο χωρίς να μπερδεύεσαι!',
        englishEcho: 'Street plus floor equals square address',
        fen: '4k3/8/8/8/8/8/8/4K1N1 w - - 0 1',
        expectedUcis: ['g1f3'],
        successEl: 'Τέλεια! Τώρα ξέρεις να διαβάζεις κάθε διεύθυνση: πρώτα ο Δρόμος, μετά ο Όροφος!',
        hintEl: 'Ακολούθησε τον μπλε δρόμο f από κάτω και τον χρυσό 3ο όροφο από αριστερά: συναντιούνται στο f3!',
        overlays: {
          highlightFiles: ['f'],
          highlightRanks: [3],
          highlightSquares: [{ square: 'f3', color: 'gold', label: 'f3 ★' }],
          showAllSquareLabels: true,
        },
      },
      {
        id: 'read_3_who_attacks',
        type: 'move',
        titleEl: '3. Διάβασε τη Θέση: Ποιος με απειλεί;',
        actionCueEl: '👆 Πάτα τον λευκό Αξιωματικό στο e4 και φύγε σε ασφαλές τετράγωνο!',
        promptEl:
          'Τώρα μαθαίνουμε πώς διαβάζουμε μια θέση! Πριν παίξεις, ρώτα ΠΑΝΤΑ πρώτα: «Απειλεί ο αντίπαλος κάποιο δικό μου κομμάτι;» Κοίτα το κόκκινο βέλος: ο μαύρος Πύργος στο e8 στοχεύει τον Αξιωματικό σου στο e4! Σώσε τον σε ασφαλές τετράγωνο!',
        whyEl:
          'Γιατί ρωτάμε πρώτα ποιος μας απειλεί; Γιατί ο Αξιωματικός αξίζει 3 πόντους και κανείς δεν τον φυλάει! Αν δεν διαβάσεις την απειλή του αντιπάλου, θα τον χάσεις δωρεάν στην επόμενη κίνηση.',
        englishEcho: 'First ask: who is threatening my pieces?',
        fen: '4r1k1/8/8/8/4B3/8/5PPP/6K1 w - - 0 1',
        expectedUcis: ['e4d5', 'e4c6', 'e4b7', 'e4f5', 'e4g6', 'e4d3', 'e4c2', 'e4b1', 'e4f3'],
        wrongMoveFeedbackEl:
          'Πρόσεξε! Ο Αξιωματικός σου στο e4 κινδυνεύει ακόμα από τον μαύρο Πύργο (ή πάτησε σε απειλούμενο τετράγωνο). Μετακίνησέ τον σε ασφαλές διαγώνιο τετράγωνο όπως το d5 ή το d3!',
        successEl: 'Μπράβο Ντετέκτιβ! Διάβασες σωστά την απειλή και έσωσες τον Αξιωματικό σου!',
        hintEl: 'Πάτα τον λευκό Αξιωματικό στο e4 και πήγαινέ τον μακριά από τον δρόμο e, για παράδειγμα στο d5 ή στο d3!',
        overlays: {
          arrows: [{ from: 'e8', to: 'e4', color: 'red' }],
          highlightSquares: [{ square: 'e4', color: 'red', label: 'Κίνδυνος!' }],
        },
      },
      {
        id: 'read_4_guarded_vs_free',
        type: 'move',
        titleEl: '4. Φυλαγμένο ή Δωρεάν; (Και ΓΙΑΤΙ!)',
        actionCueEl: '👆 Κόψε με τη Βασίλισσά σου το αφύλακτο μαύρο κομμάτι!',
        promptEl:
          'Διάβασε καλά τη θέση! Η λευκή Βασίλισσα στο d4 βλέπει ΔΥΟ μαύρα κομμάτια: τον Πύργο στο d7 που τον φυλάει ο μαύρος Βασιλιάς, και τον Ίππο στο g4 που είναι εντελώς μόνος του! Ποιο από τα δύο πρέπει να κόψεις;',
        whyEl:
          'Γιατί ΔΕΝ κόβουμε τον Πύργο στο d7; Γιατί αν κόψεις στο d7, ο μαύρος Βασιλιάς από το e8 θα κόψει τη Βασίλισσά σου — χάνεις 9 πόντους για 5! Ο Ίππος στο g4 όμως δεν έχει φρουρό, άρα τον κερδίζεις δωρεάν!',
        englishEcho: 'Capture the undefended piece, not the guarded one',
        fen: '4k3/3r4/8/8/3Q2n1/8/6PP/6K1 w - - 0 1',
        expectedUcis: ['d4g4'],
        wrongMoveFeedbackEl:
          'Ώπα! Αν κόψεις στο d7, ο μαύρος Βασιλιάς από το e8 θα κόψει τη Βασίλισσά σου! Κοίτα δεξιά στο g4: ο Ίππος είναι εντελώς αφύλακτος!',
        successEl: 'Εξαιρετικό διάβασμα! Πάντα ελέγχουμε αν ένα κομμάτι έχει φρουρό πριν το κόψουμε!',
        hintEl: 'Πάτα τη λευκή Βασίλισσα στο d4 και πήγαινέ την δεξιά στον αφύλακτο μαύρο Ίππο στο g4!',
        overlays: {
          arrows: [{ from: 'e8', to: 'd7', color: 'red' }],
          highlightSquares: [
            { square: 'd7', color: 'red', label: 'Φυλάγεται!' },
            { square: 'g4', color: 'green', label: 'Δωρεάν!' },
          ],
        },
      },
      {
        id: 'read_5_why_plan',
        type: 'quiz',
        titleEl: '5. Οι 3 Ερωτήσεις Πριν από Κάθε Κίνηση',
        actionCueEl: '👆 Διάλεξε τη σωστή απάντηση παρακάτω!',
        promptEl:
          'Τέλεια, έμαθες πώς διαβάζουμε τη σκακιέρα! Ποιες είναι οι 3 ερωτήσεις που κάνουμε ΠΑΝΤΑ πριν αγγίξουμε ένα κομμάτι;',
        whyEl:
          'Γιατί λειτουργούν αυτές οι 3 ερωτήσεις σε κάθε παρτίδα; Γιατί έτσι δεν χάνεις κομμάτια από βιασύνη και βλέπεις αμέσως τα δωρεάν κομμάτια και τα checkmate!',
        englishEcho: 'The 3 questions to read any chess position',
        fen: '4k3/5ppp/8/2b5/4P3/5N2/5PPP/4R1K1 w - - 0 1',
        quizOptions: [
          {
            id: 'three_questions',
            labelEl: '1) Ποιος με απειλεί; 2) Είναι ασφαλή τα κομμάτια μου; 3) Τι μπορώ να κερδίσω;',
            englishSub: 'Threats -> Safety -> My best attack',
            correct: true,
            feedbackEl:
              'Ακριβώς! Αυτό είναι το μυστικό των δυνατών σκακιστών: πρώτα διαβάζουμε τι απειλεί ο αντίπαλος, μετά ελέγχουμε ασφάλεια και μετά επιτιθέμεθα!',
          },
          {
            id: 'rush_move',
            labelEl: 'Παίζω γρήγορα το πρώτο κομμάτι που βλέπω χωρίς να κοιτάξω τον αντίπαλο',
            englishSub: 'Move fast without looking',
            correct: false,
            feedbackEl:
              'Αν παίξουμε γρήγορα χωρίς να διαβάσουμε πρώτα τη θέση, μπορεί να αφήσουμε τη Βασίλισσα αφύλακτη ή να μη δούμε ένα check! Πρώτα κάνουμε τις 3 ερωτήσεις!',
          },
        ],
      },
    ],
  },

  // =========================================================================
  // WEEK 1 / PHASE 1: CPR CHECK ESCAPE & CASTLING (ΡΟΚΕ)
  // =========================================================================
  {
    id: 'wk1_cpr_check',
    phase: 1,
    launchWeek: 1,
    titleEl: 'Σωτηρία από check (CPR)',
    subtitleEl: 'Κόψιμο, Κάλυψη ή Φυγή — και οι 2 εξαιρέσεις!',
    englishTitle: 'Escaping Check (CPR)',
    durationMins: 4,
    icon: '🛡️',
    badgeEl: 'Εβδομάδα 1',
    steps: [
      {
        id: 'cpr_1_capture',
        type: 'move',
        titleEl: '1. Κόψιμο (Capture)',
        actionCueEl: '👆 Πάτα τον λευκό Πύργο στο a2 (ή τον Βασιλιά) και κόψε τη μαύρη Βασίλισσα!',
        promptEl:
          'check στον Βασιλιά σου! Πρώτα ελέγχουμε πάντα αν μπορούμε να ΚΟΨΟΥΜΕ το κομμάτι που κάνει check. Ποιο κομμάτι σου μπορεί να κόψει τη μαύρη Βασίλισσα στο e2;',
        whyEl:
          'Γιατί ελέγχουμε πρώτα το Κόψιμο; Γιατί αν απλώς έφευγε ο Βασιλιάς σου, η μαύρη Βασίλισσα θα έμενε ζωντανή στη σκακιέρα! Κόβοντάς την, σώζεις τον Βασιλιά σου ΚΑΙ κερδίζεις 9 πόντους!',
        englishEcho: 'Capture the checking piece',
        fen: '4k3/8/8/8/8/8/R3q3/4K3 w - - 0 1',
        expectedUcis: ['a2e2', 'e1e2'],
        successEl: 'Μπράβο! Το Κόψιμο είναι συχνά η καλύτερη άμυνα γιατί κερδίζεις και το εχθρικό κομμάτι!',
        hintEl: 'Κοίτα τη Βασίλισσα στο e2 — είναι εντελώς αφύλακτη!',
        overlays: {
          highlightSquares: [{ square: 'e2', color: 'red', label: 'check!' }],
        },
      },
      {
        id: 'cpr_2_protect',
        type: 'move',
        titleEl: '2. P — Κάλυψη / Παρεμβολή (Protect)',
        promptEl:
          'Τώρα ο μαύρος Πύργος κάνει check από μακριά στο e8. Δεν μπορείς να τον κόψεις, αλλά μπορείς να βάλεις μια ασπίδα μπροστά στον Βασιλιά σου! Βάλε τον Αξιωματικό στη μέση.',
        englishEcho: 'Block or protect',
        fen: '4r1k1/8/8/8/8/2B5/5PPP/4K3 w - - 0 1',
        expectedUcis: ['c3e5'],
        successEl: 'Τέλεια Κάλυψη! Ο Αξιωματικός έκοψε τη γραμμή του Πύργου σαν ασπίδα!',
        hintEl: 'Μετακίνησε τον Αξιωματικό στο e5 για να κλείσεις τη στήλη e!',
        overlays: {
          arrows: [{ from: 'e8', to: 'e1', color: 'red' }],
          highlightSquares: [{ square: 'e5', color: 'green', label: 'Ασπίδα' }],
        },
      },
      {
        id: 'cpr_3_knight_exception',
        type: 'quiz',
        titleEl: 'Εξαίρεση #1: check από Ίππο!',
        promptEl:
          'Ο μαύρος Ίππος στο f3 κάνει check στον Βασιλιά σου! Μπορείς να βάλεις ένα κομμάτι ανάμεσα στον Ίππο και τον Βασιλιά για να το καλύψεις;',
        englishEcho: 'Knight check cannot be blocked',
        fen: '6k1/8/8/8/8/5n2/5PPP/4K3 w - - 0 1',
        overlays: {
          highlightSquares: [
            { square: 'f3', color: 'red', label: 'Ίππος!' },
            { square: 'e1', color: 'gold' },
          ],
        },
        quizOptions: [
          {
            id: 'no_jump',
            labelEl: 'Όχι! Ο Ίππος πηδάει — μόνο Κόψιμο ή Φυγή!',
            englishSub: 'Knights jump over blockers',
            correct: true,
            feedbackEl:
              'Ακριβώς! Ο Ίππος πηδάει πάνω από τα κομμάτια, άρα το check από Ίππο ΔΕΝ καλύπτεται ποτέ. Και στο Διπλό check σώζεται ΜΟΝΟ ο Βασιλιάς με Φυγή!',
          },
          {
            id: 'yes_block',
            labelEl: 'Ναι, βάζω ένα πιόνι μπροστά',
            englishSub: 'Block with a pawn',
            correct: false,
            feedbackEl:
              'Θυμήσου τη σούπερ δύναμη του Ίππου: πηδάει πάνω από όλα τα κομμάτια! Άρα δεν μπορείς να τον μπλοκάρεις.',
          },
        ],
      },
      {
        id: 'cpr_4_double_check',
        type: 'move',
        titleEl: 'Εξαίρεση #2: Διπλό check — Μόνο Φυγή (Run)!',
        promptEl:
          'Προσοχή! Κάνουν check ΤΑΥΤΟΧΡΟΝΑ και ο Πύργος στο e8 και ο Αξιωματικός στο b4! Σε Διπλό check δεν μπορείς ούτε να κόψεις ούτε να καλύψεις. Τρέξε με τον Βασιλιά σε ασφαλές τετράγωνο!',
        englishEcho: 'Double check: King must run away',
        fen: '4r1k1/8/8/8/1b6/8/5PPP/4K3 w - - 0 1',
        expectedUcis: ['e1f1', 'e1d1'],
        successEl:
          'Φανταστικά! Θυμήθηκες και τα τρία γράμματα του CPR: Κόψιμο, Κάλυψη, Φυγή!',
        hintEl: 'Κούνησε τον Βασιλιά ένα βήμα στο f1 ή στο d1!',
        overlays: {
          arrows: [
            { from: 'e8', to: 'e1', color: 'red' },
            { from: 'b4', to: 'e1', color: 'red' },
          ],
        },
      },
    ],
  },
  {
    id: 'wk1_castling',
    phase: 1,
    launchWeek: 1,
    titleEl: 'Ροκέ: Το Ασφαλές Κάστρο',
    subtitleEl: '«Βασιλιάς δύο βήματα, Πύργος πηδάει από πάνω» + 5 κανόνες',
    englishTitle: 'Castling (Short & Long)',
    durationMins: 6,
    icon: '🏰',
    badgeEl: 'Εβδομάδα 1',
    steps: [
      {
        id: 'castle_1_short',
        type: 'move',
        titleEl: 'Μικρό Ροκέ (0-0)',
        promptEl:
          'Στο κέντρο ο Βασιλιάς κινδυνεύει! Κάνε Μικρό Ροκέ: άγγιξε ΠΡΩΤΑ τον Βασιλιά στο e1 και μετακίνησέ τον δύο τετράγωνα δεξιά στο g1. Ο Πύργος θα πηδήξει από πάνω του!',
        englishEcho: 'Short castling: King two, Rook hops over',
        audioKey: 'castling_mantra',
        fen: '4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1',
        expectedUcis: ['e1g1'],
        fideKingFirstCheck: true,
        successEl:
          'Μπράβο! Μικρό Ροκέ! Με μία μόνο κίνηση έκρυψες τον Βασιλιά πίσω από τα πιόνια ΚΑΙ έβαλες τον Πύργο στο παιχνίδι!',
        hintEl: 'Πάτα πρώτα τον Βασιλιά στο e1 και μετά πάτα στο g1!',
        overlays: {
          arrows: [
            { from: 'e1', to: 'g1', color: 'green' },
            { from: 'h1', to: 'f1', color: 'gold' },
          ],
        },
      },
      {
        id: 'castle_2_long',
        type: 'move',
        titleEl: 'Μεγάλο Ροκέ (0-0-0)',
        promptEl:
          'Και από την πλευρά της Βασίλισσας ο Βασιλιάς κινείται ΠΑΝΤΑ ακριβώς δύο τετράγωνα! Κάνε Μεγάλο Ροκέ από το e1 στο c1.',
        englishEcho: 'Long castling',
        fen: '4k3/8/8/8/8/8/PPP5/R3K3 w Q - 0 1',
        expectedUcis: ['e1c1'],
        fideKingFirstCheck: true,
        successEl: 'Τέλειο Μεγάλο Ροκέ! Πάντα δύο τετράγωνα ο Βασιλιάς, και ο Πύργος πηδάει ακριβώς δίπλα του!',
        hintEl: 'Πάτα τον Βασιλιά στο e1 και μετά στο c1!',
        overlays: {
          arrows: [
            { from: 'e1', to: 'c1', color: 'green' },
            { from: 'a1', to: 'd1', color: 'gold' },
          ],
        },
      },
      {
        id: 'castle_3_through_check',
        type: 'quiz',
        titleEl: 'Νόμιμο ή Παράνομο; (#1)',
        promptEl:
          'Κοίτα προσεκτικά! Ο μαύρος Αξιωματικός στο c4 ελέγχει το τετράγωνο f1. Μπορούν τα Λευκά να κάνουν Μικρό Ροκέ (e1 στο g1) τώρα;',
        englishEcho: 'Legal or illegal? Castling through check',
        fen: '4k3/8/8/8/2b5/8/6PP/4K2R w K - 0 1',
        overlays: {
          arrows: [{ from: 'c4', to: 'f1', color: 'red' }],
          highlightSquares: [{ square: 'f1', color: 'red', label: 'Φωτιά!' }],
        },
        quizOptions: [
          {
            id: 'illegal',
            labelEl: 'Παράνομο! Ο Βασιλιάς δεν περνάει μέσα από check',
            englishSub: 'Illegal: cannot castle through check',
            correct: true,
            feedbackEl:
              'Σωστότατος διαιτητής! Ο Βασιλιάς απαγορεύεται να φύγει από check, να περάσει πάνω από check, ή να προσγειωθεί σε check!',
          },
          {
            id: 'legal',
            labelEl: 'Νόμιμο, αφού το g1 είναι ασφαλές',
            englishSub: 'Legal',
            correct: false,
            feedbackEl:
              'Πρόσεξε το τετράγωνο f1! Ο Βασιλιάς θα έπρεπε να πατήσει πάνω στην ακτίνα του Αξιωματικού — αυτό απαγορεύεται!',
          },
        ],
      },
      {
        id: 'castle_4_myth_b1',
        type: 'quiz',
        titleEl: 'Μύθος vs Αλήθεια! (#2)',
        promptEl:
          'Τρικ ερώτηση πρωταθλητή! Ο μαύρος Πύργος στο b8 κοιτάζει το b1, όπου περνάει ο λευκός Πύργος (ΟΧΙ ο Βασιλιάς!). Επιτρέπεται το Μεγάλο Ροκέ e1 στο c1;',
        englishEcho: 'Rook crossing attacked b1 is legal!',
        fen: '1r2k3/8/8/8/8/8/P1P5/R3K3 w Q - 0 1',
        overlays: {
          arrows: [{ from: 'b8', to: 'b1', color: 'gold' }],
          highlightSquares: [
            { square: 'b1', color: 'gold', label: 'Πύργος' },
            { square: 'c1', color: 'green', label: 'Ασφαλές' },
            { square: 'd1', color: 'green', label: 'Ασφαλές' },
          ],
        },
        quizOptions: [
          {
            id: 'legal_myth',
            labelEl: 'Νόμιμο! Μόνο τα 3 τετράγωνα του Βασιλιά μετράνε!',
            englishSub: 'Legal: only the King squares matter',
            correct: true,
            feedbackEl:
              'Μπράβο! Μόνο ο Βασιλιάς (e1, d1, c1) απαγορεύεται να απειλείται! Ο Πύργος μπορεί ελεύθερα να περάσει από το b1 — ή ακόμα και να απειλείται!',
          },
          {
            id: 'illegal_myth',
            labelEl: 'Παράνομο, γιατί απειλείται το b1',
            englishSub: 'Illegal',
            correct: false,
            feedbackEl:
              'Αυτός είναι ο πιο διάσημος μύθος στο σκάκι! Στο Μεγάλο Ροκέ, ο Βασιλιάς πατάει μόνο στα e1, d1, c1 — άρα το Μεγάλο Ροκέ ΕΠΙΤΡΕΠΕΤΑΙ!',
          },
        ],
      },
    ],
  },

  // =========================================================================
  // WEEK 2 / PHASE 1–2: STALEMATE VS CHECKMATE & TWO-ROOK LADDER MATE
  // =========================================================================
  {
    id: 'wk2_stalemate',
    phase: 1,
    launchWeek: 2,
    titleEl: 'stalemate vs checkmate & οι 5 Ισοπαλίες',
    subtitleEl: 'Το Τεστ των Δύο Ερωτήσεων — και πώς σώζεσαι με stalemate!',
    englishTitle: 'Stalemate vs Checkmate & 5 Draws',
    durationMins: 5,
    icon: '⚖️',
    badgeEl: 'Εβδομάδα 2',
    steps: [
      {
        id: 'stale_1_checkmate',
        type: 'quiz',
        titleEl: 'Τεστ των 2 Ερωτήσεων: checkmate ή stalemate;',
        promptEl:
          'Κάνε τις 2 ερωτήσεις: 1) Είναι ο μαύρος Βασιλιάς στο h8 σε check τώρα; 2) Έχουν τα Μαύρα καμία νόμιμη κίνηση; Τι είναι αυτή η θέση με τη Βασίλισσα στο g7;',
        englishEcho: 'Two-question test: Checkmate!',
        fen: '7k/6Q1/5K2/8/8/8/8/8 b - - 0 1',
        overlays: {
          highlightSquares: [
            { square: 'h8', color: 'red', label: 'check!' },
            { square: 'g7', color: 'green' },
          ],
        },
        quizOptions: [
          {
            id: 'mat',
            labelEl: 'Ναι + Όχι = ΜΑΤ! (Κέρδισαν τα Λευκά!)',
            englishSub: 'Checkmate',
            correct: true,
            feedbackEl: 'Ακριβώς! Είναι σε check (Ναι) και δεν έχει καμία κίνηση (Όχι) = Ρουά checkmate!',
          },
          {
            id: 'pat',
            labelEl: 'Όχι + Όχι = STALEMATE (draw)',
            englishSub: 'Stalemate',
            correct: false,
            feedbackEl: 'Κοίτα τη λευκή Βασίλισσα στο g7! Επιτίθεται κατευθείαν στον Βασιλιά στο h8 — άρα ΕΙΝΑΙ σε check!',
          },
        ],
      },
      {
        id: 'stale_2_stalemate',
        type: 'quiz',
        titleEl: 'Προσοχή! Μόνο ένα τετράγωνο διαφορά!',
        promptEl:
          'Τώρα η λευκή Βασίλισσα πήγε στο f7 (απόσταση Ίππου από τη γωνία h8!). 1) Είναι σε check ο Βασιλιάς; 2) Έχει καμία νόμιμη κίνηση; Τι συνέβη;',
        englishEcho: 'Stalemate in the corner!',
        fen: '7k/5Q2/5K2/8/8/8/8/8 b - - 0 1',
        overlays: {
          highlightSquares: [
            { square: 'h8', color: 'gold', label: 'Όχι check' },
            { square: 'g8', color: 'red' },
            { square: 'g7', color: 'red' },
            { square: 'h7', color: 'red' },
          ],
        },
        quizOptions: [
          {
            id: 'pat_yes',
            labelEl: 'Όχι check + Καμία κίνηση = STALEMATE! (Αυτόματτο draw!)',
            englishSub: 'Stalemate: automatic draw',
            correct: true,
            feedbackEl:
              'Πολύ σωστά! Γι’ αυτό δεν βάζουμε ποτέ τη Βασίλισσα σε απόσταση Ίππου από έναν Βασιλιά που βρίσκεται στη γωνία!',
          },
          {
            id: 'mat_no',
            labelEl: 'checkmate!',
            englishSub: 'Checkmate',
            correct: false,
            feedbackEl: 'Ο μαύρος Βασιλιάς στο h8 ΔΕΝ απειλείται τώρα — αλλά όλα τα διπλανά τετράγωνα καίνε! Αυτό είναι stalemate (draw)!',
          },
        ],
      },
      {
        id: 'stale_3_magic_trick',
        type: 'move',
        titleEl: 'Το Μαγικό Κόλπο του stalemate!',
        promptEl:
          'Όταν χάνεις, το stalemate γίνεται μαγικό όπλο! Τα Μαύρα έχουν Βασίλισσα, αλλά μπορείς να θυσιάσεις τον Πύργο σου με check στο g8 ώστε όταν σε κόψει (Kxg8) να μείνεις χωρίς καμία κίνηση — STALEMATE! Παίξε Rg8+!',
        englishEcho: 'Seek stalemate on purpose!',
        fen: '7k/7p/8/6R1/8/8/5q2/7K w - - 0 1',
        expectedUcis: ['g5g8'],
        successEl:
          'Μαγικό! Μετά το αναγκαστικό Kxg8 δεν έχεις καμία νόμιμη κίνηση και δεν είσαι σε check — έσωσες την παρτίδα με stalemate!',
        hintEl: 'Δώσε check στον Βασιλιά θυσιάζοντας τον Πύργο από το g5 στο g8!',
        overlays: {
          arrows: [{ from: 'g5', to: 'g8', color: 'gold' }],
        },
      },
      {
        id: 'stale_4_five_draws',
        type: 'demo',
        titleEl: 'Οι 5 Τρόποι για draw (FIDE)',
        promptEl:
          'Θυμήσου τους 5 τρόπους για draw: 1) stalemate, 2) Νεκρή θέση (π.χ. Βασιλιάς εναντίον Βασιλιά, ή +1 Αξιωματικό/Ίππο — προσοχή: με 2 Ίππους στη FIDE συνεχίζεται!), 3) Τριπλή επανάληψη θέσης, 4) Κανόνας 50 κινήσεων, 5) Συμφωνία.',
        englishEcho: 'The 5 official draw rules',
        fen: '4k3/8/8/8/8/8/8/4KB2 w - - 0 1',
        overlays: {
          highlightSquares: [
            { square: 'e1', color: 'blue' },
            { square: 'f1', color: 'blue', label: 'Νεκρή θέση' },
          ],
        },
      },
    ],
  },
  {
    id: 'wk2_ladder_mate',
    phase: 2,
    launchWeek: 2,
    titleEl: 'checkmate της Σκάλας (2 Πύργοι)',
    subtitleEl: 'Ένας Πύργος φράχτης, ο άλλος ανεβαίνει σκαλί-σκαλί!',
    englishTitle: 'Two-Rook Ladder Mate',
    durationMins: 5,
    icon: '🪜',
    badgeEl: 'Εβδομάδα 2',
    steps: [
      {
        id: 'ladder_1_step',
        type: 'move',
        titleEl: 'Ανεβαίνουμε τη Σκάλα!',
        promptEl:
          'Ο Πύργος στο b5 κρατάει φράχτη όλη την 5η γραμμή! Σπρώξε τον μαύρο Βασιλιά πιο ψηλά δίνοντας check στην 6η γραμμή με τον Πύργο από το a4 στο a6!',
        englishEcho: 'Two-Rook Ladder Mate',
        fen: '8/8/4k3/1R6/R7/8/8/4K3 w - - 0 1',
        expectedUcis: ['a4a6'],
        successEl: 'Τέλειο σκαλοπάτι! Τώρα ο Βασιλιάς αναγκάζεται να ανέβει στην 7η γραμμή!',
        hintEl: 'Κούνησε τον Πύργο από το a4 στο a6!',
        overlays: {
          arrows: [{ from: 'a4', to: 'a6', color: 'green' }],
          highlightSquares: [{ square: 'b5', color: 'gold', label: 'Φράχτης' }],
        },
      },
      {
        id: 'ladder_2_live',
        type: 'live_drill',
        titleEl: 'Τελείωσε το checkmate της Σκάλας!',
        promptEl:
          'Σειρά σου! Ανέβα σκαλί-σκαλί μέχρι την 8η γραμμή για να κάνεις checkmate. Αν ο μαύρος Βασιλιάς πλησιάσει έναν Πύργο, στείλε τον Πύργο ήρεμα στην άλλη άκρη της σκακιέρας!',
        englishEcho: 'Complete the Ladder Mate!',
        fen: '8/3k4/R7/1R6/8/8/8/4K3 w - - 0 1',
        drillGoal: 'checkmate',
        hintEl: 'Φέρε τον Πύργο του b5 στο b7 (ή αν απειλείται, πήγαινέ τον μακριά στο h5)!',
      },
    ],
  },

  // =========================================================================
  // WEEK 3 / PHASE 1–2: PROMOTION, K+Q BOX & STOP RULE, COUNTING & PC-MIC
  // =========================================================================
  {
    id: 'wk3_promotion',
    phase: 1,
    launchWeek: 3,
    titleEl: 'Προαγωγή & Υποπροαγωγή',
    subtitleEl: '2η Βασίλισσα, κανόνας FIDE & το μυστικό του Ίππου!',
    englishTitle: 'Promotion & Underpromotion',
    durationMins: 5,
    icon: '👑',
    badgeEl: 'Εβδομάδα 3',
    steps: [
      {
        id: 'promo_1_second_queen',
        type: 'move',
        titleEl: 'Μπορείς να έχεις 2 Βασίλισσες!',
        promptEl:
          'Έχεις ήδη μία Βασίλισσα, αλλά το πιόνι σου στο e7 έφτασε στην κορυφή! Προώθησέ το στο e8 και διάλεξε ΔΕΥΤΕΡΗ Βασίλισσα! Θυμήσου: σε επίσημο αγώνα FIDE, αν χρειαστείς 2η Βασίλισσα, μην αναποδογυρίσεις Πύργο — σήκωσε το χέρι στον διαιτητή!',
        englishEcho: 'Pawn promotion to a second Queen',
        fen: '6k1/4P3/8/8/8/8/3Q4/4K3 w - - 0 1',
        expectedUcis: ['e7e8q'],
        successEl: 'Μπράβο! Μπορείς νόμιμα να έχεις 2, 3 ή και περισσότερες Βασίλισσες ταυτόχρονα!',
        hintEl: 'Σπρώξε το πιόνι στο e8 και πάτα Βασίλισσα!',
        overlays: {
          arrows: [{ from: 'e7', to: 'e8', color: 'gold' }],
        },
      },
      {
        id: 'promo_2_knight_fork',
        type: 'move',
        titleEl: 'Υποπροαγωγή #1: Βασιλικό Πιρούνι με Ίππο!',
        promptEl:
          'Έκπληξη! Αν το πιόνι στο e7 γίνει Βασίλισσα, χάνεις. Αλλά αν κάνεις ΥΠΟΠΡΟΑΓΩΓΗ σε Ίππο στο e8, κάνεις ταυτόχρονα check στον Βασιλιά στο g7 ΚΑΙ πιρούνι στη Βασίλισσα στο c7!',
        englishEcho: 'Underpromotion to a Knight fork!',
        fen: '8/2q1P1k1/8/8/8/8/8/4K3 w - - 0 1',
        expectedUcis: ['e7e8n'],
        successEl: 'Ουάου! Επική Υποπροαγωγή σε Ίππο! Κέρδισες τη μαύρη Βασίλισσα με Βασιλικό Πιρούνι!',
        hintEl: 'Σπρώξε στο e8 και διάλεξε Ίππο (αλογάκι)!',
        overlays: {
          arrows: [
            { from: 'e8', to: 'g7', color: 'gold' },
            { from: 'e8', to: 'c7', color: 'gold' },
          ],
        },
      },
      {
        id: 'promo_3_rook_avoid_stalemate',
        type: 'move',
        titleEl: 'Υποπροαγωγή #2: Πύργος για να αποφύγεις το stalemate!',
        promptEl:
          'Πρόσεξε παγίδα! Αν βγάλεις Βασίλισσα στο c8, ο μαύρος Βασιλιάς στο a7 θα πάθει ΠΑΤ! Διάλεξε Υποπροαγωγή σε Πύργο (c8=R) ώστε να κερδίσεις καθαρά!',
        englishEcho: 'Underpromote to Rook to avoid stalemate',
        fen: '8/k1P5/2K5/8/8/8/8/8 w - - 0 1',
        expectedUcis: ['c7c8r'],
        successEl: 'Εξαιρετική προσοχή! Με Πύργο στο c8 ο μαύρος Βασιλιάς έχει κίνηση (Ka6) και δεν γίνεται stalemate!',
        hintEl: 'Πήγαινε στο c8 και διάλεξε Πύργο αντί για Βασίλισσα!',
        overlays: {
          highlightSquares: [{ square: 'a7', color: 'gold', label: 'Προσοχή stalemate!' }],
        },
      },
    ],
  },
  {
    id: 'wk3_kq_box',
    phase: 2,
    launchWeek: 3,
    titleEl: 'Βασιλιάς + Βασίλισσα: Το Κουτί & ΣΤΟΠ',
    subtitleEl: 'Μίκρυνε το κουτί σε απόσταση Ίππου — ΣΤΟΠ στην άκρη!',
    englishTitle: 'K+Q Box Method & Stop Rule',
    durationMins: 6,
    icon: '📦',
    badgeEl: 'Εβδομάδα 3',
    steps: [
      {
        id: 'kq_1_shrink',
        type: 'move',
        titleEl: 'Βήμα 1: Μίκρυνε το Κουτί (Κίνηση Ίππου)',
        promptEl:
          'Βάλε τη Βασίλισσα σε απόσταση Ίππου (σχήμα Γ) από τον μαύρο Βασιλιά στο d5, ΧΩΡΙΣ check, για να μικρύνεις το κουτί του! Πήγαινε τη Βασίλισσα στο c3 ή στο b4.',
        englishEcho: 'Shrink the box at Knight distance',
        fen: '8/8/8/3k4/8/8/1Q6/4K3 w - - 0 1',
        expectedUcis: ['b2c3', 'b2b4', 'b2f6'],
        successEl: 'Μπράβο! Μίκρυνες το κουτί του Βασιλιά χωρίς ούτε ένα check!',
        hintEl: 'Δοκίμασε τη Βασίλισσα στο c3 (ένα Γ μακριά από το d5)!',
        overlays: { showKqBox: true },
      },
      {
        id: 'kq_2_stop_rule',
        type: 'move',
        titleEl: 'Βήμα 2: Ο Κανόνας ΣΤΟΠ!',
        promptEl:
          'ΣΤΟΠ Η ΒΑΣΙΛΙΣΣΑ! Ο μαύρος Βασιλιάς ακούμπησε την 8η γραμμή! Μην ξανακουνήσεις τη Βασίλισσα για να μην κάνεις stalemate στη γωνία — φέρε τώρα τον δικό σου Βασιλιά πιο κοντά!',
        englishEcho: 'Stop Rule: freeze the Queen, bring your King!',
        audioKey: 'stop_queen',
        fen: '3k4/5Q2/8/8/4K3/8/8/8 w - - 0 1',
        expectedUcis: ['e4d5', 'e4e5', 'e4f5', 'e4d4'],
        wrongMoveFeedbackEl:
          'Στοπ! Μην κουνήσεις τη Βασίλισσα τώρα — φέρε τον δικό σου Βασιλιά από το e4 προς τα πάνω!',
        successEl: 'Εξαιρετικά! Όταν ο αντίπαλος Βασιλιάς ακουμπήσει την άκρη, η Βασίλισσα παγώνει και έρχεται ο δικός σου Βασιλιάς!',
        hintEl: 'Πήγαινε τον λευκό Βασιλιά από το e4 στο d5 ή e5!',
        overlays: { showKqBox: true },
      },
      {
        id: 'kq_3_live_mate',
        type: 'live_drill',
        titleEl: 'Τελείωσε το checkmate (Χωρίς stalemate!)',
        promptEl:
          'Ο Βασιλιάς σου είναι ήδη κοντά! Τελείωσε το «Φιλί του checkmate» προστατεύοντας τη Βασίλισσα με τον Βασιλιά σου — πρόσεχε να μην κάνεις stalemate!',
        englishEcho: 'Deliver the Kiss of Death checkmate!',
        fen: '4k3/6Q1/4K3/8/8/8/8/8 w - - 0 1',
        drillGoal: 'avoid_stalemate_mate',
        overlays: { showKqBox: true },
        hintEl: 'Βάλε τη Βασίλισσα στο d7, e7, f7, g8 ή f8 με προστασία!',
      },
    ],
  },
  {
    id: 'wk3_count_pcmic',
    phase: 1,
    launchWeek: 3,
    titleEl: 'Μέτρημα & 5 Τρόποι Άμυνας (PC-MIC)',
    subtitleEl: 'Πόσοι επιτίθενται vs πόσοι φυλάνε + κρυφές ακτίνες Χ!',
    englishTitle: 'Counting Attackers & 5 Ways to Defend',
    durationMins: 5,
    icon: '🔢',
    badgeEl: 'Εβδομάδα 3',
    steps: [
      {
        id: 'count_1_xray',
        type: 'move',
        titleEl: 'Μέτρημα με Ακτίνα Χ! Ποιος κόβει πρώτος;',
        promptEl:
          'Κοίτα το μαύρο πιόνι στο e5: έχεις 2 επιτιθέμενους στη σειρά (Πύργο στο e1 ΚΑΙ Βασίλισσα πίσω του στο e2 — ακτίνα Χ!) και 1 Ίππο στο f3, απέναντι σε 2 αμυνόμενους. Κόψε ΠΡΩΤΑ με το πιο φθηνό κομμάτι!',
        englishEcho: 'Capture with your least valuable piece first',
        fen: '4r1k1/5ppp/2n5/4p3/8/5N2/4QPPP/4R1K1 w - - 0 1',
        expectedUcis: ['f3e5'],
        wrongMoveFeedbackEl:
          'Πρόσεξε! Αν κόψεις πρώτα με τη Βασίλισσα ή τον Πύργο, θα χάσεις πολύτιμο κομμάτι. Κόψε πρώτα με το πιο φθηνό κομμάτι (τον Ίππο)!',
        successEl:
          'Σωστά! 3 επιτιθέμενοι (με τη βοήθεια της ακτίνας Χ!) ενάντια σε 2 αμυνόμενους — και πάντα ξεκινάμε με το πιο φθηνό κομμάτι (Ίππος)!',
        hintEl: 'Κόψε στο e5 με τον Ίππο από το f3!',
        overlays: { countTargetSquare: 'e5' },
      },
      {
        id: 'pcmic_2_quiz',
        type: 'quiz',
        titleEl: 'Τα 5 Όπλα Άμυνας: PC-MIC!',
        promptEl:
          'Ο μαύρος Αξιωματικός απειλεί τον Ίππο σου στο c3. Μην φεύγεις πάντα τρέχοντας! Ποιοι είναι οι 5 τρόποι άμυνας PC-MIC;',
        englishEcho: 'Protect, Capture, Move, Interpose, Counter-attack',
        fen: 'r1bqk1nr/pppp1ppp/2n5/4p3/1b2P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 1',
        overlays: {
          arrows: [{ from: 'b4', to: 'c3', color: 'red' }],
          highlightSquares: [{ square: 'c3', color: 'gold', label: 'Υπό επίθεση' }],
        },
        quizOptions: [
          {
            id: 'all_5',
            labelEl: 'Υποστήριξη, Κόψιμο, Φυγή, Παρεμβολή, Αντεπίθεση (PC-MIC)',
            englishSub: 'Protect, Capture, Move, Interpose, Counter-attack',
            correct: true,
            feedbackEl:
              'Μπράβο! Θυμήσου το PC-MIC: δεν φεύγουμε απλώς — μπορούμε να φυλάξουμε (π.χ. με το πιόνι b2 ή Αξιωματικό στο d2), να κόψουμε, να παρεμβάλουμε, ή να κάνουμε αντεπίθεση!',
          },
          {
            id: 'only_run',
            labelEl: 'Μόνο να τρέξω μακριά με τον Ίππο',
            englishSub: 'Only move away',
            correct: false,
            feedbackEl: 'Η φυγή είναι μόνο 1 από τους 5 τρόπους! Εδώ ο Ίππος είναι ήδη καρφωμένος στον Βασιλιά — μπορείς να τον υποστηρίξεις ή να διώξεις τον Αξιωματικό!',
          },
        ],
      },
    ],
  },

  // =========================================================================
  // WEEK 4 / PHASE 1 & 4: EXACT 5-STEP PAPER-DOT EN PASSANT + C-D-C & NAPOLEON
  // =========================================================================
  {
    id: 'wk4_en_passant',
    phase: 1,
    launchWeek: 4,
    titleEl: 'Αν Πασάν: Η Κίτρινη Τελεία',
    subtitleEl: 'Η μέθοδος των 5 βημάτων + Γίνε εσύ ο Διαιτητής!',
    englishTitle: 'En Passant (Paper-Dot Method)',
    durationMins: 6,
    icon: '🟡',
    badgeEl: 'Εβδομάδα 4',
    steps: [
      {
        id: 'ep_step1_normal',
        type: 'move',
        titleEl: 'Βήμα 1: Πρώτα ένα Κανονικό Κόψιμο',
        promptEl:
          'Το μαύρο πιόνι έκανε μόνο ΕΝΑ βήμα (d7 στο d6). Κόψε το κανονικά διαγώνια στο d6 — θυμήσου καλά αυτό το τετράγωνο!',
        englishEcho: 'Ordinary diagonal capture first',
        fen: '7k/8/3p4/4P3/8/8/8/K7 w - - 0 1',
        expectedUcis: ['e5d6'],
        successEl: 'Τέλεια! Είδες πού προσγειώθηκε το πιόνι σου; Ακριβώς στο d6!',
        hintEl: 'Κόψε το μαύρο πιόνι από το e5 στο d6!',
        overlays: {
          highlightSquares: [{ square: 'd6', color: 'green' }],
        },
      },
      {
        id: 'ep_step2_dot_capture',
        type: 'move',
        titleEl: 'Βήμα 2 & 3: Άλμα πάνω από την Κίτρινη Τελεία!',
        promptEl:
          'Κοίτα! Βάλαμε μια κίτρινη τελεία στο d6 που φρουρείς. Το μαύρο πιόνι έτρεξε ΔΥΟ βήματα (d7–d5) πηδώντας πάνω από την τελεία! Μήπως μας ξέφυγε; Όχι! Πάτα διαγώνια πάνω στην κίτρινη τελεία d6 για Αν Πασάν!',
        englishEcho: 'Capture en passant onto the yellow dot!',
        fen: '7k/3p4/8/4P3/8/8/8/K7 b - - 0 1',
        autoDemoMoveUci: 'd7d5',
        expectedUcis: ['e5d6'],
        successEl:
          'ΦΑΝΤΑΣΤΙΚΑ! Έκανες Αν Πασάν! Πάτησες στην ίδια διαγώνιο (d6) και σήκωσες το μαύρο πιόνι από το d5 μαζί με την κίτρινη τελεία!',
        hintEl: 'Μετακίνησε το λευκό πιόνι από το e5 διαγώνια πάνω στην κίτρινη τελεία d6!',
        overlays: {
          paperDotSquare: 'd6',
          arrows: [{ from: 'e5', to: 'd6', color: 'gold' }],
        },
      },
      {
        id: 'ep_step4_expires',
        type: 'quiz',
        titleEl: 'Βήμα 4: Το Παράθυρο της Μίας Κίνησης!',
        promptEl:
          'Το μαύρο πιόνι έκανε d7–d5, αλλά εσύ έπαιξες Βασιλιά στο b1 και μετά τα Μαύρα έπαιξαν Βασιλιά στο g8. Η κίτρινη τελεία εξαφανίστηκε! Μπορείς να κάνεις Αν Πασάν ΤΩΡΑ;',
        englishEcho: 'One-turn window only!',
        fen: '6k1/8/8/3pP3/8/8/8/1K6 w - - 2 3',
        quizOptions: [
          {
            id: 'expired',
            labelEl: 'Όχι! Το Αν Πασάν ισχύει ΜΟΝΟ αμέσως στην επόμενη κίνηση!',
            englishSub: 'Expired: must play immediately on the next turn',
            correct: true,
            feedbackEl:
              'Ακριβώς! Αν παίξεις οτιδήποτε άλλο, η κίτρινη τελεία χάνεται για πάντα!',
          },
          {
            id: 'still_ok',
            labelEl: 'Ναι, μπορώ και στον επόμενο γύρο',
            englishSub: 'Still allowed',
            correct: false,
            feedbackEl: 'Όχι! Το Αν Πασάν είναι σαν φούσκα που σκάει αν δεν την πιάσεις αμέσως στον επόμενο γύρο!',
          },
        ],
      },
      {
        id: 'ep_step5_referee',
        type: 'quiz',
        titleEl: 'Βήμα 5: Γίνε εσύ ο Διαιτητής!',
        promptEl:
          'Τώρα το ρομπότ προσπαθεί να σε ξεγελάσει! Έσπρωξε το πιόνι του ΕΝΑ μόνο βήμα (από το d6 στο d5) και μετά προσπάθησε να πει ότι επιτρέπεται Αν Πασάν. Ως Διαιτητής, τι σφυρίζεις;',
        englishEcho: 'Be the referee: catch the illegal En Passant!',
        fen: '7k/8/8/3pP3/8/8/8/K7 w - - 0 1',
        overlays: {
          arrows: [{ from: 'd6', to: 'd5', color: 'red' }],
          highlightSquares: [{ square: 'd5', color: 'red', label: '1 βήμα μόνο!' }],
        },
        quizOptions: [
          {
            id: 'whistle_illegal',
            labelEl: 'Σφύριγμα! Παράνομο — ισχύει ΜΟΝΟ μετά από διπλό άλμα 2 τετραγώνων!',
            englishSub: 'Illegal: only after a two-square pawn sprint',
            correct: true,
            feedbackEl:
              'Μπράβο κύριε Διαιτητή! Έπιασες την απάτη! Το Αν Πασάν ισχύει μόνο σε διπλό άλμα, από πιόνι σε πιόνι, και μόνο αμέσως!',
          },
          {
            id: 'allow',
            labelEl: 'Επιτρέπεται κανονικά',
            englishSub: 'Legal',
            correct: false,
            feedbackEl: 'Κοίτα το κόκκινο βέλος: το πιόνι ήρθε από το d6 με ΕΝΑ βήμα, δεν πήδηξε δύο τετράγωνα!',
          },
        ],
      },
    ],
  },
  {
    id: 'wk4_cdc_napoleon',
    phase: 4,
    launchWeek: 4,
    titleEl: 'Οι 3 Χρυσοί Κανόνες & checkmate Ναπολέοντα',
    subtitleEl: 'C-D-C (Κέντρο, Ανάπτυξη, Ροκέ) + Σπάσε την παγίδα των 4 κινήσεων!',
    englishTitle: "C-D-C Principles & Refuting Scholar's Mate",
    durationMins: 6,
    icon: '⚡',
    badgeEl: 'Εβδομάδα 4',
    steps: [
      {
        id: 'nap_1_qh5',
        type: 'move',
        titleEl: 'checkmate του Ναπολέοντα — Βήμα 1 (2. Qh5)',
        promptEl:
          'Παίζεις Μαύρα! Ο αντίπαλος έβγαλε νωρίς τη Βασίλισσα στο h5 και απειλεί το πιόνι σου στο e5. ΜΗΝ πανικοβληθείς με g6 (θα σου κόψει στο e5 με check και θα χάσεις τον Πύργο στο h8!). Ανάπτυξε τον Ίππο στο c6 για να φυλάξεις το e5!',
        englishEcho: 'Defend e5 with Knight to c6!',
        fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2',
        orientation: 'black',
        expectedUcis: ['b8c6'],
        wrongMoveFeedbackEl:
          'Προσοχή στην παγίδα! Αν παίξεις g6 τώρα, η Βασίλισσα κόβει Qxe5+ κάνοντας πιρούνι στον Βασιλιά και στον Πύργο h8! Παίξε Ίππο στο c6!',
        successEl: 'Μπράβο! Ανάπτυξες Ίππο ΚΑΙ φύλαξες το e5 με μία κίνηση!',
        hintEl: 'Φέρε τον μαύρο Ίππο από το b8 στο c6!',
        overlays: {
          arrows: [{ from: 'h5', to: 'e5', color: 'red' }],
          highlightSquares: [{ square: 'c6', color: 'green' }],
        },
      },
      {
        id: 'nap_2_bc4',
        type: 'move',
        titleEl: 'Βήμα 2: Κλείσε τη Διαγώνιο (3... g6!)',
        promptEl:
          'Τώρα έπαιξε 3. Bc4 και απειλεί checkmate στο f7! Αφού το e5 φυλάγεται από τον Ίππο σου στο c6, ΤΩΡΑ είναι η σωστή στιγμή να παίξεις g6 και να διώξεις τη Βασίλισσα!',
        englishEcho: 'Push g6 to chase the Queen!',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
        orientation: 'black',
        expectedUcis: ['g7g6'],
        successEl: 'Τέλειο! Έκλεισες τη γραμμή του checkmate και έδιωξες τη Βασίλισσα με κέρδος χρόνου!',
        hintEl: 'Σπρώξε το πιόνι από το g7 στο g6!',
        overlays: {
          arrows: [
            { from: 'c4', to: 'f7', color: 'red' },
            { from: 'h5', to: 'f7', color: 'red' },
          ],
          highlightSquares: [{ square: 'g6', color: 'green' }],
        },
      },
      {
        id: 'nap_3_qf3',
        type: 'move',
        titleEl: 'Βήμα 3: Κλείσε τη Στήλη f (4... Nf6!)',
        promptEl:
          'Η λευκή Βασίλισσα υποχώρησε στο f3 και ξαναπειλεί checkmate στο f7! Κλείσε τη στήλη f αναπτύσσοντας τον άλλον Ίππο στο f6!',
        englishEcho: 'Develop Knight to f6!',
        fen: 'r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4',
        orientation: 'black',
        expectedUcis: ['g8f6'],
        successEl:
          'ΚΕΡΔΙΣΕΣ ΤΟ ΑΝΟΙΓΜΑ! Τώρα έχεις αναπτύξει και τους δύο Ίππους, ετοιμάζεις Bg7 και Ροκέ, και η λευκή Βασίλισσα έχασε 3 κινήσεις!',
        hintEl: 'Βγάλε τον Ίππο από το g8 στο f6!',
        overlays: {
          arrows: [{ from: 'f3', to: 'f7', color: 'red' }],
          highlightSquares: [{ square: 'f6', color: 'green' }],
        },
      },
    ],
  },

  // =========================================================================
  // PHASE 5: BACK-RANK LUFT + KING & PAWN 4-LAYER ENDGAME TRAINER
  // =========================================================================
  {
    id: 'p5_back_rank_luft',
    phase: 5,
    titleEl: 'checkmate του Διαδρόμου & Παράθυρο',
    subtitleEl: 'Άνοιξε έγκαιρα παράθυρο (h3) — ποτέ το επικίνδυνο f3!',
    englishTitle: 'Back-Rank Mate & Making Luft',
    durationMins: 4,
    icon: '🪟',
    badgeEl: 'Φάση 2–5',
    steps: [
      {
        id: 'br_1_attack',
        type: 'move',
        titleEl: 'Επίθεση: checkmate του Διαδρόμου!',
        promptEl:
          'Ο μαύρος Βασιλιάς στο g8 είναι κλειδωμένος πίσω από τα 3 πιόνια του! Δώσε checkmate του Διαδρόμου με τον Πύργο σου στην 8η γραμμή!',
        englishEcho: 'Back-rank checkmate',
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        expectedUcis: ['d1d8'],
        allowAnyCheckmate: true,
        successEl: 'Ρουά checkmate! Τα ίδια του τα πιόνια έκλεισαν τον δρόμο διαφυγής!',
        hintEl: 'Ανέβασε τον Πύργο από το d1 μέχρι το d8!',
        overlays: {
          arrows: [{ from: 'd1', to: 'd8', color: 'green' }],
        },
      },
      {
        id: 'br_2_luft',
        type: 'move',
        titleEl: 'Άμυνα: Άνοιξε Παράθυρο (Luft)!',
        promptEl:
          'Τώρα κινδυνεύει ο ΔΙΚΟΣ σου Βασιλιάς από checkmate του Διαδρόμου! Άνοιξε ένα ασφαλές παράθυρο διαφυγής (προσοχή: ΟΧΙ το f3 που ανοίγει τη διαγώνιο!). Ποιο πιόνι σπρώχνεις;',
        englishEcho: 'Open an escape window with h3',
        fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1',
        expectedUcis: ['h2h3', 'g2g3'],
        wrongMoveFeedbackEl:
          'Πρόσεξε το f3! Το f3 ανοίγει επικίνδυνη διαγώνιο προς τον Βασιλιά σου. Προτίμησε το παράθυρο στο h3!',
        successEl: 'Έξυπνη πρόληψη! Άνοιξες «παράθυρο» στο h3 — ο Βασιλιάς σου έχει πια έξοδο κινδύνου!',
        hintEl: 'Σπρώξε το ακριανό πιόνι από το h2 στο h3!',
        overlays: {
          windowSquare: 'h3',
          highlightSquares: [{ square: 'f3', color: 'red', label: 'Όχι f3!' }],
        },
      },
    ],
  },
  {
    id: 'p5_kp_endgames',
    phase: 5,
    titleEl: 'Φινάλε Βασιλιά & Πιονιού (4 Επίπεδα)',
    subtitleEl: 'Κανόνας Τετραγώνου, Κρίσιμα Τετράγωνα, Οποζισιόν & Πιόνι Πύργου',
    englishTitle: 'King & Pawn Endgames (4 Layers)',
    durationMins: 7,
    icon: '📐',
    badgeEl: 'Φάση 5',
    steps: [
      {
        id: 'kp_1_square',
        type: 'quiz',
        titleEl: '1. Κανόνας του Τετραγώνου (+ Εξαίρεση 2ης Γραμμής!)',
        promptEl:
          'Το λευκό σου πιόνι είναι στην 2η γραμμή (h2), άρα μπορεί να κάνει διπλό άλμα στο h4! Μετράμε το τετράγωνο από το h3. Παίζουν τα Λευκά: προλαβαίνει ο μαύρος Βασιλιάς στο b5 να πιάσει το πιόνι;',
        englishEcho: 'Rule of the Square with starting-rank exception',
        fen: '8/8/8/1k6/8/8/7P/K7 w - - 0 1',
        overlays: { showRuleOfSquare: true },
        quizOptions: [
          {
            id: 'cannot_catch',
            labelEl: 'Όχι! Ο Βασιλιάς είναι έξω από το τετράγωνο — το πιόνι βγαίνει Βασίλισσα!',
            englishSub: 'Outside the square: pawn promotes!',
            correct: true,
            feedbackEl:
              'Ακριβώς! Επειδή το h2 πηδάει αμέσως στο h4, το τετράγωνο φτάνει μέχρι τη στήλη d — ο μαύρος Βασιλιάς στο b5 δεν το προλαβαίνει ποτέ!',
          },
          {
            id: 'can_catch',
            labelEl: 'Ναι, το προλαβαίνει',
            englishSub: 'King catches it',
            correct: false,
            feedbackEl:
              'Κοίτα το χρυσό τετράγωνο! Ξεκινάει μία γραμμή πιο μπροστά (από το h3) λόγω του διπλού βήματος. Ο μαύρος Βασιλιάς είναι έξω!',
          },
        ],
      },
      {
        id: 'kp_2_key_squares',
        type: 'move',
        titleEl: '2. Ο Βασιλιάς Μπροστά & Κρίσιμα Τετράγωνα!',
        promptEl:
          'Στο φινάλε ο Βασιλιάς γίνεται επιθετικός μαχητής! Βάλε τον Βασιλιά σου ΜΠΡΟΣΤΑ από το πιόνι σου πάνω σε ένα από τα 3 χρυσά Κρίσιμα Τετράγωνα (d6, e6, f6) για εγγυημένη Προαγωγή!',
        englishEcho: 'King in front onto a Key Square!',
        fen: '4k3/8/8/3K4/4P3/8/8/8 w - - 0 1',
        expectedUcis: ['d5d6', 'd5e6'],
        successEl:
          'Μπράβο! Όταν ο Βασιλιάς σου πατήσει σε Κρίσιμο Τετράγωνο δύο γραμμές μπροστά από το πιόνι, η Προαγωγή είναι εγγυημένη!',
        hintEl: 'Ανέβασε τον λευκό Βασιλιά στο d6 ή στο e6 πάνω στο χρυσό αστέρι!',
        overlays: { showKeySquares: true },
      },
      {
        id: 'kp_3_opposition',
        type: 'move',
        titleEl: '3. Πάρε την Οποζισιόν (Άμυνα — Το Τείχος)!',
        promptEl:
          'Τώρα παίζεις ΑΜΥΝΑ με τα Μαύρα! Ο λευκός Βασιλιάς βγήκε δίπλα στο πιόνι του (d5). Πάρε αμέσως την Οποζισιόν στέκοντας ακριβώς απέναντί του στο d7 με ένα κενό τετράγωνο ανάμεσά σας!',
        englishEcho: 'Seize the Opposition to draw!',
        fen: '4k3/8/8/3KP3/8/8/8/8 b - - 0 1',
        orientation: 'black',
        expectedUcis: ['e8d7'],
        successEl:
          'Τέλειος αμυντικός! Τώρα τα Λευκά έχουν τη σειρά και αναγκάζονται να κάνουν στην άκρη — κράτησες την Οποζισιόν!',
        hintEl: 'Βάλε τον μαύρο Βασιλιά στο d7 ακριβώς απέναντι από το d5!',
        overlays: { showKeySquares: true },
      },
      {
        id: 'kp_4_rook_pawn',
        type: 'quiz',
        titleEl: '4. Η Εξαίρεση του Πιονιού Πύργου (a / h)',
        promptEl:
          'Το λευκό πιόνι είναι στην άκρη (στήλη h) και ο μαύρος Βασιλιάς έχει ήδη μπει στη γωνία h8! Μπορούν τα Λευκά να κερδίσουν με σωστή άμυνα των Μαύρων;',
        englishEcho: 'Rook-pawn theoretical draw',
        fen: '7k/8/6K1/7P/8/8/8/8 w - - 0 1',
        overlays: {
          highlightSquares: [{ square: 'h8', color: 'blue', label: 'Φρούριο stalemate' }],
        },
        quizOptions: [
          {
            id: 'draw_corner',
            labelEl: 'Όχι, είναι draw! Η άκρη δεν αφήνει χώρο — γίνεται stalemate!',
            englishSub: 'Theoretical draw because of stalemate',
            correct: true,
            feedbackEl:
              'Ακριβώς! Με πιόνι στη στήλη a ή h, αν ο αμυνόμενος Βασιλιάς φτάσει στη γωνία (a8/h8), η θέση είναι πάντα draw!',
          },
          {
            id: 'white_wins',
            labelEl: 'Ναι, το πιόνι προάγεται εύκολα',
            englishSub: 'White wins',
            correct: false,
            feedbackEl: 'Επειδή δεν υπάρχει στήλη i δεξιά του h8, ο μαύρος Βασιλιάς απλώς κρύβεται στη γωνία και ό,τι κι αν κάνουν τα Λευκά γίνεται stalemate!',
          },
        ],
      },
    ],
  },
];
