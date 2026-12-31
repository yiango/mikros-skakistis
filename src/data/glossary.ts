export type CoordinateVoiceMode = 'en_letter' | 'el_letter';

export interface ChessTerm {
  id: string;
  category:
    | 'piece'
    | 'geometry'
    | 'state'
    | 'special_move'
    | 'tactic'
    | 'endgame'
    | 'etiquette';
  greekOfficial: string;
  greekColloquial?: string;
  english: string;
  pronunciation: string;
  notationLatin?: string;
  notationGreek?: string;
  points?: string;
  storyEl: string;
  speakEl: string;
}

export const CHESS_GLOSSARY: ChessTerm[] = [
  // Pieces
  {
    id: 'king',
    category: 'piece',
    greekOfficial: 'Βασιλιάς (Ρήγας)',
    greekColloquial: 'Ρουά',
    english: 'King',
    pronunciation: 'Va-si-liás / Rí-gas',
    notationLatin: 'K',
    notationGreek: 'Ρ',
    points: '∞',
    storyEl:
      'Στα ελληνικά βιβλία ο Βασιλιάς γράφεται με Ρ (από το Ρήγας), γιατί το Β το πήρε ήδη η Βασίλισσα! Στην αρχή κρύβεται ασφαλής, αλλά στο φινάλε γίνεται επιθετικός μαχητής!',
    speakEl:
      'Ο Βασιλιάς, ή αλλιώς Ρήγας! Γράφεται με το γράμμα Ρω στα ελληνικά, γιατί το Βήτα το πήρε η Βασίλισσα. Στην αρχή προστατεύεται με ροκέ, και στο τέλος της παρτίδας βγαίνει μπροστά να πολεμήσει!',
  },
  {
    id: 'queen',
    category: 'piece',
    greekOfficial: 'Βασίλισσα',
    english: 'Queen',
    pronunciation: 'Va-sí-lis-sa',
    notationLatin: 'Q',
    notationGreek: 'Β',
    points: '9',
    storyEl:
      'Το πιο δυνατό κομμάτι (βαριά κομμάτια μαζί με τους Πύργους). Αξίζει 9 πόντους — αλλά μην τη βγάζεις πολύ νωρίς μόνη της στην επίθεση!',
    speakEl:
      'Η Βασίλισσα! Το πιο δυνατό κομμάτι στη σκακιέρα, αξίζει εννέα πόντους. Μπορεί να πάει ευθεία και διαγώνια, αλλά πρόσεχε να μην τη βγάζεις πολύ νωρίς μόνη της!',
  },
  {
    id: 'rook',
    category: 'piece',
    greekOfficial: 'Πύργος',
    english: 'Rook',
    pronunciation: 'Pýr-gos',
    notationLatin: 'R',
    notationGreek: 'Π',
    points: '5',
    storyEl:
      'Σημαίνει κάστρο ή πύργος! Κινείται σε ευθείες στήλες και γραμμές. Ένας ενεργός Πύργος σε ανοιχτή στήλη αξίζει ακόμα περισσότερο από 5 πόντους!',
    speakEl:
      'Ο Πύργος! Αξίζει πέντε πόντους και κινείται σε ευθείες γραμμές και στήλες. Όταν κάνεις ροκέ, ο Πύργος πηδάει πάνω από τον Βασιλιά για να μπει στη μάχη!',
  },
  {
    id: 'bishop',
    category: 'piece',
    greekOfficial: 'Αξιωματικός',
    greekColloquial: 'τρελός',
    english: 'Bishop',
    pronunciation: 'A-xi-o-ma-ti-kós / tre-lós',
    notationLatin: 'B',
    notationGreek: 'Α',
    points: '3',
    storyEl:
      'Επίσημα λέγεται Αξιωματικός, ενώ φιλικά τον λένε «τρελό» (από το γαλλικό fou). Γλιστράει στις διαγώνιους του ίδιου χρώματος!',
    speakEl:
      'Ο Αξιωματικός, που πολλές φορές τον φωνάζουμε και τρελό! Αξίζει τρεις πόντους και τρέχει πάντα στις διαγώνιους του ίδιου χρώματος.',
  },
  {
    id: 'knight',
    category: 'piece',
    greekOfficial: 'Ίππος',
    greekColloquial: 'άλογο / αλογάκι',
    english: 'Knight',
    pronunciation: 'Íp-pos / a-lo-gá-ki',
    notationLatin: 'N',
    notationGreek: 'Ι',
    points: '3',
    storyEl:
      'Το μοναδικό κομμάτι που πηδάει πάνω από άλλα σε σχήμα Γ! Το σαχ του Ίππου ΔΕΝ μπορεί ποτέ να καλυφθεί — μόνο να τον κόψεις ή να φύγει ο Βασιλιάς.',
    speakEl:
      'Ο Ίππος, ή αλλιώς αλογάκι! Αξίζει τρεις πόντους, πηδάει σε σχήμα Γάμα πάνω από άλλα κομμάτια και λατρεύει τα βασιλικά πιρούνια!',
  },
  {
    id: 'pawn',
    category: 'piece',
    greekOfficial: 'Πιόνι',
    greekColloquial: 'πιονάκι / στρατιωτάκι',
    english: 'Pawn',
    pronunciation: 'Pi-ó-ni / stra-ti-o-tá-ki',
    notationLatin: '(file)',
    notationGreek: '(στήλη)',
    points: '1',
    storyEl:
      'Το γενναίο στρατιωτάκι! Προχωράει μπροστά, κόβει διαγώνια, και αν φτάσει στην τελευταία γραμμή κερδίζει Προαγωγή σε Βασίλισσα, Πύργο, Αξιωματικό ή Ίππο!',
    speakEl:
      'Το Πιόνι, το μικρό μας στρατιωτάκι! Αξίζει έναν πόντο, αλλά αν φτάσει στην απέναντι άκρη της σκακιέρας μεταμορφώνεται σε όποιο κομμάτι θέλεις!',
  },

  // Board Geometry
  {
    id: 'chessboard',
    category: 'geometry',
    greekOfficial: 'Σκακιέρα',
    english: 'Chessboard',
    pronunciation: 'Ska-kié-ra',
    storyEl: '64 τετράγωνα. Το κάτω δεξιά τετράγωνο είναι ΠΑΝΤΑ λευκό!',
    speakEl: 'Η σκακιέρα έχει εξήντα τέσσερα τετράγωνα. Θυμήσου: το κάτω δεξιά τετράγωνο είναι πάντα λευκό!',
  },
  {
    id: 'file',
    category: 'geometry',
    greekOfficial: 'Κάθετη / Στήλη',
    english: 'File',
    pronunciation: 'Ká-the-ti / Stí-li',
    notationLatin: 'a–h',
    notationGreek: 'α–θ',
    storyEl: 'Οι κάθετοι δρόμοι από κάτω προς τα πάνω: a μέχρι h (ή α–θ στα παλιά ελληνικά βιβλία).',
    speakEl: 'Στήλη ή κάθετη είναι οι δρόμοι από κάτω προς τα πάνω, με τα γράμματα από έι μέχρι έιτς.',
  },
  {
    id: 'rank',
    category: 'geometry',
    greekOfficial: 'Οριζόντια / Γραμμή',
    english: 'Rank',
    pronunciation: 'O-ri-zó-ntia / Gram-mí',
    notationLatin: '1–8',
    notationGreek: '1–8',
    storyEl: 'Οι οριζόντιες σειρές 1 έως 8 από την πλευρά των Λευκών.',
    speakEl: 'Γραμμή ή οριζόντια είναι οι σειρές από το ένα μέχρι το οκτώ.',
  },
  {
    id: 'diagonal',
    category: 'geometry',
    greekOfficial: 'Διαγώνιος',
    english: 'Diagonal',
    pronunciation: 'Dia-gó-nios',
    storyEl: 'Λοξή ευθεία από τετράγωνα του ίδιου χρώματος — ο δρόμος του Αξιωματικού και της Βασίλισσας.',
    speakEl: 'Διαγώνιος είναι η λοξή γραμμή από τετράγωνα του ίδιου χρώματος.',
  },

  // Game States & Special Moves
  {
    id: 'check',
    category: 'state',
    greekOfficial: 'Σαχ',
    english: 'Check',
    pronunciation: 'Sach',
    notationLatin: '+',
    notationGreek: '+',
    storyEl: 'Ο Βασιλιάς δέχεται επίθεση! Θυμήσου το CPR: Κόψιμο, Κάλυψη, ή Φυγή!',
    speakEl: 'Check! Ο Βασιλιάς απειλείται. Θυμήσου τα τρία βήματα: Κόψιμο, Κάλυψη ή Φυγή!',
  },
  {
    id: 'checkmate',
    category: 'state',
    greekOfficial: 'Ματ (Ρουά Ματ)',
    english: 'Checkmate',
    pronunciation: 'Mat',
    notationLatin: '#',
    notationGreek: '# / ++',
    storyEl: 'Ο Βασιλιάς είναι σε Σαχ ΚΑΙ δεν υπάρχει καμία νόμιμη κίνηση. Η παρτίδα τελειώνει αμέσως!',
    speakEl: 'Checkmate! Ο Βασιλιάς απειλείται και δεν έχει καμία σωτηρία. Συγχαρητήρια!',
  },
  {
    id: 'stalemate',
    category: 'state',
    greekOfficial: 'Πατ',
    english: 'Stalemate',
    pronunciation: 'Pat',
    storyEl: 'Δεν υπάρχει Σαχ, αλλά δεν υπάρχει ούτε μία νόμιμη κίνηση! Αυτόματη ισοπαλία!',
    speakEl: 'Stalemate! Ο Βασιλιάς δεν είναι σε check, αλλά δεν μπορεί να κουνηθεί κανένα κομμάτι. Είναι αυτόματα ισοπαλία!',
  },
  {
    id: 'draw',
    category: 'state',
    greekOfficial: 'Ισοπαλία / Νεκρή θέση',
    greekColloquial: 'ρεμί',
    english: 'Draw / Dead Position',
    pronunciation: 'I-so-pa-lí-a / Ne-krí thé-si',
    notationLatin: '(=)',
    storyEl: 'Ισοπαλία γίνεται με Πατ, Νεκρή θέση, Τριπλή επανάληψη, Κανόνα 50 κινήσεων, ή Συμφωνία.',
    speakEl: 'Draw! Κανείς δεν χάνει και κανείς δεν κερδίζει.',
  },
  {
    id: 'castling',
    category: 'special_move',
    greekOfficial: 'Ροκέ (Μικρό / Μεγάλο)',
    english: 'Castling (Short / Long)',
    pronunciation: 'Ro-ké (Mi-kró / Me-gá-lo)',
    notationLatin: '0-0 / 0-0-0',
    notationGreek: '0-0 / 0-0-0',
    storyEl: 'Βασιλιάς 2 βήματα, Πύργος πηδάει από πάνω! Πάντα αγγίζουμε πρώτα τον Βασιλιά με ένα χέρι.',
    speakEl: 'Ροκέ! Η μοναδική κίνηση όπου κινούνται δύο κομμάτια μαζί: ο Βασιλιάς πάει δύο τετράγωνα και ο Πύργος πηδάει από πάνω του!',
  },
  {
    id: 'en_passant',
    category: 'special_move',
    greekOfficial: 'Εν διελεύσει',
    greekColloquial: 'Αν πασάν',
    english: 'En Passant',
    pronunciation: 'An pa-sán',
    notationLatin: 'e.p.',
    notationGreek: 'ε.δ.',
    storyEl: 'Όταν ένα εχθρικό πιόνι κάνει άλμα 2 τετραγώνων δίπλα σου, μπορείς να το κόψεις πάνω στην κίτρινη τελεία — αλλά ΜΟΝΟ αμέσως στον επόμενο γύρο!',
    speakEl: 'Αν πασάν, δηλαδή εν διελεύσει! Αν ένα εχθρικό πιόνι πηδήξει δύο τετράγωνα δίπλα σου, μπορείς να το κόψεις διαγώνια, αλλά μόνο αμέσως στην επόμενη κίνηση!',
  },
  {
    id: 'promotion',
    category: 'special_move',
    greekOfficial: 'Προαγωγή / Υποπροαγωγή',
    english: 'Promotion / Underpromotion',
    pronunciation: 'Pro-a-go-gí',
    notationLatin: 'e8=Q',
    notationGreek: 'ε8=Β',
    storyEl: 'Το πιόνι στην τελευταία γραμμή γίνεται Βασίλισσα, Πύργος, Αξιωματικός ή Ίππος — ακόμα κι αν έχεις ήδη Βασίλισσα!',
    speakEl: 'Προαγωγή! Όταν το πιόνι φτάσει στην τελευταία γραμμή, μεταμορφώνεται αμέσως σε Βασίλισσα, Πύργο, Αξιωματικό ή Ίππο!',
  },

  // Tactics
  {
    id: 'fork',
    category: 'tactic',
    greekOfficial: 'Πιρούνι / Διπλή απειλή',
    english: 'Fork / Double Attack',
    pronunciation: 'Pi-roú-ni',
    storyEl: 'Ένα κομμάτι τσιμπάει ταυτόχρονα 2 ή περισσότερους στόχους — ειδικά το Βασιλικό Πιρούνι με τον Ίππο!',
    speakEl: 'Πιρούνι! Ένα κομμάτι σου απειλεί δύο εχθρικά κομμάτια ταυτόχρονα, όπως ένα πιρούνι με δύο δόντια!',
  },
  {
    id: 'pin',
    category: 'tactic',
    greekOfficial: 'Κάρφωμα (Απόλυτο / Σχετικό)',
    english: 'Pin (Absolute / Relative)',
    pronunciation: 'Kár-fo-ma',
    storyEl: 'Το πολύτιμο κομμάτι κρύβεται πίσω, οπότε το μπροστινό παγώνει! Συσσώρευσε κι άλλους επιτιθέμενους πάνω του!',
    speakEl: 'Κάρφωμα! Ένα κομμάτι δεν μπορεί να κουνηθεί γιατί πίσω του κρύβεται ο Βασιλιάς ή η Βασίλισσα.',
  },
  {
    id: 'skewer',
    category: 'tactic',
    greekOfficial: 'Σουβλάκι',
    english: 'Skewer',
    pronunciation: 'Sou-vlá-ki',
    storyEl: 'Το ανάποδο του καρφώματος: το πολύτιμο κομμάτι στέκεται ΜΠΡΟΣΤΑ, αναγκάζεται να φύγει, και τρως αυτό που είναι πίσω!',
    speakEl: 'Σουβλάκι! Απειλείς το πολύτιμο κομμάτι μπροστά, αναγκάζεται να φύγει, και κερδίζεις το κομμάτι πίσω του!',
  },
  {
    id: 'discovered_attack',
    category: 'tactic',
    greekOfficial: 'Αποκάλυψη / Διπλό Σαχ',
    english: 'Discovered Attack / Double Check',
    pronunciation: 'A-po-ká-ly-psi',
    storyEl: 'Κουνάς ένα κομμάτι στην άκρη και αποκαλύπτεις μια κρυφή επίθεση από πίσω! Το Διπλό Σαχ αντιμετωπίζεται ΜΟΝΟ μετακινώντας τον Βασιλιά.',
    speakEl: 'Αποκάλυψη! Κουνάς ένα κομμάτι σου και ξεσκεπάζεις έναν κρυφό Πύργο ή Αξιωματικό από πίσω!',
  },
  {
    id: 'removing_defender',
    category: 'tactic',
    greekOfficial: 'Εξουδετέρωση της άμυνας',
    greekColloquial: 'Εκτροπή / Υπερφορτωμένο',
    english: 'Removing the Defender',
    pronunciation: 'E-xou-de-té-ro-si',
    storyEl: 'Όταν ένα κομμάτι προσπαθεί να φυλάει δύο στόχους μαζί, είναι υπερφορτωμένο — διώξε το ή κόψε το!',
    speakEl: 'Εξουδετέρωση της άμυνας! Βρες ποιο κομμάτι φυλάει τον στόχο σου και διώξε το ή κόψε το!',
  },
  {
    id: 'back_rank',
    category: 'tactic',
    greekOfficial: 'Ματ του διαδρόμου & Παράθυρο',
    english: 'Back-Rank Mate & Luft',
    pronunciation: 'Mat tou dia-dró-mou / Pa-rá-thy-ro',
    storyEl: 'Όταν ο Βασιλιάς είναι κλειδωμένος πίσω από 3 πιόνια, άνοιξε έγκαιρα ένα παράθυρο (π.χ. h3 — όχι f3!).',
    speakEl: 'Ματ του διαδρόμου! Για να προστατευτείς, άνοιξε ένα μικρό παράθυρο σπρώχνοντας το πιόνι του άκρου!',
  },
  {
    id: 'scholars_mate',
    category: 'tactic',
    greekOfficial: 'Ματ του Ναπολέοντα',
    english: "Scholar's Mate",
    pronunciation: 'Mat tou Na-po-lé-o-nta',
    storyEl: 'Η παγίδα των 4 κινήσεων στο f7! Μην πανικοβληθείς με g6 πριν αμυνθείς: παίξε Ίππο στο c6, μετά g6, μετά Ίππο στο f6!',
    speakEl: 'Ματ του Ναπολέοντα! Ξέρουμε το μυστικό για να το σταματήσουμε: πρώτα Ίππος στο σι έξι, μετά πιόνι στο τζι έξι, και μετά Ίππος στο εφ έξι!',
  },

  // Endgame & Etiquette
  {
    id: 'passed_pawn',
    category: 'endgame',
    greekOfficial: 'Ελεύθερο πιόνι',
    english: 'Passed Pawn',
    pronunciation: 'E-léf-the-ro pi-ó-ni',
    storyEl: 'Ένα πιόνι που δεν έχει κανένα εχθρικό πιόνι μπροστά του ή δίπλα του να το σταματήσει!',
    speakEl: 'Ελεύθερο πιόνι! Έχει καθαρό δρόμο προς την προαγωγή!',
  },
  {
    id: 'rule_of_square',
    category: 'endgame',
    greekOfficial: 'Κανόνας του τετραγώνου',
    english: 'Rule of the Square',
    pronunciation: 'Ka-nó-nas tou te-tra-gó-nou',
    storyEl: 'Σχεδίασε ένα τετράγωνο από το πιόνι μέχρι την τελευταία γραμμή. Αν ο εχθρικός Βασιλιάς μπαίνει μέσα, το προλαβαίνει!',
    speakEl: 'Κανόνας του τετραγώνου! Αν ο αντίπαλος Βασιλιάς δεν μπορεί να μπει μέσα στο τετράγωνο, το πιόνι σου φτάνει μόνο του στην κορυφή!',
  },
  {
    id: 'opposition',
    category: 'endgame',
    greekOfficial: 'Οποζισιόν & Κρίσιμα τετράγωνα',
    english: 'Opposition & Key Squares',
    pronunciation: 'O-po-zi-sión',
    storyEl: 'Όταν οι δύο Βασιλιάδες κοιτάζονται με ένα κενό τετράγωνο ανάμεσά τους, όποιος ΔΕΝ έχει τη σειρά κρατάει την Οποζισιόν!',
    speakEl: 'Οποζισιόν! Οι δύο Βασιλιάδες κοιτάζονται πρόσωπο με πρόσωπο με ένα τετράγωνο ανάμεσά τους.',
  },
  {
    id: 'touch_move',
    category: 'etiquette',
    greekOfficial: 'Αγγίζεις–μετακινείς / Διορθώνω',
    english: "Touch-Move / J'adoube",
    pronunciation: 'An-gí-zeis me-ta-ki-neís / Di-or-thó-no',
    storyEl: 'Στους αγώνες όποιο κομμάτι αγγίξεις πρέπει να το παίξεις — εκτός αν πεις πρώτα «Διορθώνω»!',
    speakEl: 'Αγγίζεις, μετακινείς! Αν θέλεις απλώς να ισιώσεις ένα κομμάτι, πες πρώτα Διορθώνω!',
  },
  {
    id: 'good_game',
    category: 'etiquette',
    greekOfficial: 'Καλή παρτίδα!',
    english: 'Good game!',
    pronunciation: 'Ka-lí par-tí-da',
    storyEl: 'Πάντα δίνουμε το χέρι πριν και μετά την παρτίδα με ένα χαμόγελο, είτε κερδίσουμε είτε χάσουμε!',
    speakEl: 'Καλή παρτίδα! Στο σκάκι σεβόμαστε πάντα τον αντίπαλό μας.',
  },
];

// Spoken coordinate helpers supporting the Parent Toggle (Decision #3)
const EN_FILE_SPOKEN_IN_GREEK: Record<string, string> = {
  a: 'έι',
  b: 'μπι',
  c: 'σι',
  d: 'ντι',
  e: 'ι',
  f: 'εφ',
  g: 'τζι',
  h: 'έιτς',
};

const EL_FILE_SPOKEN_IN_GREEK: Record<string, string> = {
  a: 'άλφα',
  b: 'βήτα',
  c: 'γάμα',
  d: 'δέλτα',
  e: 'έψιλον',
  f: 'ζήτα',
  g: 'ήτα',
  h: 'θήτα',
};

const GREEK_NUMBERS: Record<string, string> = {
  '1': 'ένα',
  '2': 'δύο',
  '3': 'τρία',
  '4': 'τέσσερα',
  '5': 'πέντε',
  '6': 'έξι',
  '7': 'επτά',
  '8': 'οκτώ',
};

export function speakableSquareEl(
  square: string,
  mode: CoordinateVoiceMode
): string {
  const file = square[0]?.toLowerCase() ?? '';
  const rank = square[1] ?? '';
  const fileWord =
    mode === 'en_letter'
      ? EN_FILE_SPOKEN_IN_GREEK[file] ?? file
      : EL_FILE_SPOKEN_IN_GREEK[file] ?? file;
  const rankWord = GREEK_NUMBERS[rank] ?? rank;
  return `${fileWord} ${rankWord}`;
}

export const PIECE_NAME_EL: Record<string, { nom: string; acc: string; english: string }> = {
  king: { nom: 'ο Βασιλιάς', acc: 'τον Βασιλιά', english: 'King' },
  queen: { nom: 'η Βασίλισσα', acc: 'τη Βασίλισσα', english: 'Queen' },
  rook: { nom: 'ο Πύργος', acc: 'τον Πύργο', english: 'Rook' },
  bishop: { nom: 'ο Αξιωματικός', acc: 'τον Αξιωματικό', english: 'Bishop' },
  knight: { nom: 'ο Ίππος', acc: 'τον Ίππο', english: 'Knight' },
  pawn: { nom: 'το Πιόνι', acc: 'το Πιόνι', english: 'Pawn' },
};

// Normalize common chess coordinates inside arbitrary Greek text for TTS clarity
export function normalizeGreekSpeechText(
  text: string,
  mode: CoordinateVoiceMode
): string {
  return text.replace(/\b([a-h][1-8])\b/g, (_, sq: string) =>
    speakableSquareEl(sq, mode)
  );
}

// Curated Parent Voice Studio prompts (local recording overrides)
export const PARENT_VOICE_PROMPTS: Array<{
  audioKey: string;
  labelEl: string;
  sampleEl: string;
}> = [
  { audioKey: 'praise_great', labelEl: 'Έπαινος για σωστή κίνηση', sampleEl: 'Μπράβο αγόρι μου! Πολύ έξυπνη κίνηση!' },
  { audioKey: 'praise_fork', labelEl: 'Έπαινος για Πιρούνι', sampleEl: 'Τέλειο πιρούνι! Έπιασες δύο στόχους μαζί!' },
  { audioKey: 'praise_mate', labelEl: 'Έπαινος για Ματ', sampleEl: 'Checkmate! Καταπληκτικό τελείωμα!' },
  { audioKey: 'blunder_check', labelEl: 'Υπενθύμιση Ελέγχου', sampleEl: 'Κάτσε στα χέρια σου! Τι μπορώ να κόψω, και τι μπορεί να με κόψει;' },
  { audioKey: 'try_again', labelEl: 'Ήρεμη ενθάρρυνση', sampleEl: 'Κοντά έπεσες! Πάρε μια ανάσα και κοίτα ξανά τη σκακιέρα.' },
  { audioKey: 'loss_empathy', labelEl: 'Μετά από ήττα', sampleEl: 'Καλή παρτίδα! Και οι Παγκόσμιοι Πρωταθλητές χάνουν. Είμαι περήφανος για την προσπάθειά σου!' },
  { audioKey: 'castling_mantra', labelEl: 'Σύνθημα Ροκέ', sampleEl: 'Βασιλιάς δύο βήματα, Πύργος πηδάει από πάνω!' },
  { audioKey: 'stop_queen', labelEl: 'Κανόνας Στοπ (Βασίλισσα)', sampleEl: 'Στοπ η Βασίλισσα! Τώρα φέρε τον Βασιλιά σου να βοηθήσει!' },
];

