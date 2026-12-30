export type MiniGameId =
  | 'pawn_wars_4'
  | 'pawn_wars_8'
  | 'rook_vs_3_pawns'
  | 'knight_vs_2_pawns'
  | 'bishop_vs_2_pawns'
  | 'queen_vs_7_pawns'
  | 'hungry_queen'
  | 'four_corners_knight'
  | 'coordinate_race';

export interface MiniGameConfig {
  id: MiniGameId;
  titleEl: string;
  subtitleEl: string;
  englishName: string;
  icon: string;
  fen: string;
  goalEl: string;
  mode: 'vs_bot' | 'solo_capture' | 'four_corners' | 'coord_race';
}

// Exact computer-solved balanced presets from Doc Section 4!
export const MINI_GAMES: MiniGameConfig[] = [
  {
    id: 'pawn_wars_4',
    titleEl: 'Πόλεμος Πιονιών (4 vs 4)',
    subtitleEl: 'Πρώτος που θα φτάσει στην απέναντι άκρη κερδίζει!',
    englishName: 'Pawn Wars (4 Centered Pawns)',
    icon: '⚔️',
    fen: '8/2pppp2/8/8/8/8/2PPPP2/8 w - - 0 1',
    goalEl: 'Φέρε ένα δικό σου πιόνι στην 8η γραμμή ή κόψε όλα τα μαύρα πιόνια!',
    mode: 'vs_bot',
  },
  {
    id: 'pawn_wars_8',
    titleEl: 'Πόλεμος Πιονιών (8 vs 8)',
    subtitleEl: 'Όλα τα στρατιωτάκια στη μάχη για Ελεύθερο Πιόνι!',
    englishName: 'Pawn Wars (Full 8 Pawns)',
    icon: '🛡️',
    fen: '8/pppppppp/8/8/8/8/PPPPPPPP/8 w - - 0 1',
    goalEl: 'Δημιούργησε ένα ελεύθερο πιόνι και φτάσε πρώτος στην 8η γραμμή!',
    mode: 'vs_bot',
  },
  {
    id: 'rook_vs_3_pawns',
    titleEl: 'Πύργος vs 3 Πιόνια',
    subtitleEl: 'Τέλεια ισορροπία! Σταμάτησε και τα 3 πιόνια με 1 Πύργο.',
    englishName: 'Rook vs. 3 Pawns (Solved Balance)',
    icon: '🏰',
    fen: '8/2ppp3/8/8/8/8/8/R7 w - - 0 1',
    goalEl: 'Κόψε όλα τα 3 μαύρα πιόνια πριν φτάσει κάποιο στην 1η γραμμή!',
    mode: 'vs_bot',
  },
  {
    id: 'knight_vs_2_pawns',
    titleEl: 'Ίππος vs 2 Πιόνια',
    subtitleEl: 'Ισορροπία Ίππου — σταμάτησε τα 2 κεντρικά πιόνια!',
    englishName: 'Knight vs. 2 Pawns',
    icon: '🐴',
    fen: '8/3pp3/8/8/8/8/8/1N6 w - - 0 1',
    goalEl: 'Χρησιμοποίησε τα άλματα του Ίππου για να μπλοκάρεις και να κόψεις τα 2 πιόνια!',
    mode: 'vs_bot',
  },
  {
    id: 'bishop_vs_2_pawns',
    titleEl: 'Αξιωματικός vs 2 Πιόνια',
    subtitleEl: 'Διαγώνιος έλεγχος — σταμάτησε τα 2 πιόνια!',
    englishName: 'Bishop vs. 2 Pawns',
    icon: '🎯',
    fen: '8/3pp3/8/8/8/8/8/2B5 w - - 0 1',
    goalEl: 'Έλεγξε τις διαγώνιους και σταμάτησε και τα 2 πιόνια!',
    mode: 'vs_bot',
  },
  {
    id: 'queen_vs_7_pawns',
    titleEl: 'Βασίλισσα vs 7 Πιόνια',
    subtitleEl: 'Μεγάλη πρόκληση! Η Βασίλισσα ενάντια σε 7 πιόνια.',
    englishName: 'Queen vs. 7 Pawns',
    icon: '👑',
    fen: '8/ppppppp1/8/8/8/8/8/3Q4 w - - 0 1',
    goalEl: 'Κόψε όλα τα μαύρα πιόνια προσέχοντας να μη χάσεις τη Βασίλισσα!',
    mode: 'vs_bot',
  },
  {
    id: 'hungry_queen',
    titleEl: 'Πεινασμένη Βασίλισσα',
    subtitleEl: 'Φάε όλα τα ακίνητα πιόνια ΧΩΡΙΣ να πατήσεις σε απειλούμενο τετράγωνο!',
    englishName: 'Hungry Queen (Safety Scanning)',
    icon: '🍓',
    fen: '8/1p3p2/4p3/2p5/5p2/1p6/8/3Q4 w - - 0 1',
    goalEl: 'Φάε και τα 6 μαύρα πιόνια χωρίς ΠΟΤΕ να σταθείς διαγώνια μπροστά σε πιόνι!',
    mode: 'solo_capture',
  },
  {
    id: 'four_corners_knight',
    titleEl: 'Οι 4 Γωνίες του Ίππου',
    subtitleEl: 'Επισκέψου και τις 4 γωνίες (a1, a8, h8, h1)! Ρεκόρ: 15 άλματα!',
    englishName: 'Four Corners Knight (15-Jump Record)',
    icon: '🧭',
    fen: '8/8/8/8/8/8/8/N7 w - - 0 1',
    goalEl: 'Ξεκινάς από το a1! Πάτησε στις γωνίες a8, h8 και h1 με όσο λιγότερα άλματα μπορείς (βέλτιστο: 15)!',
    mode: 'four_corners',
  },
  {
    id: 'coordinate_race',
    titleEl: 'Αγώνας Συντεταγμένων (30")',
    subtitleEl: 'Άκου το τετράγωνο στα ελληνικά και πάτα το γρήγορα!',
    englishName: 'Coordinate Race ("Simon Says")',
    icon: '🎙️',
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    goalEl: 'Άκου τη φωνή του προπονητή και πάτα όσο περισσότερα σωστά τετράγωνα μπορείς σε 30 δευτερόλεπτα!',
    mode: 'coord_race',
  },
];
