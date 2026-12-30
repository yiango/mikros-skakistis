import { STARTING_FEN, applyUciMove, loadChessPosition } from './boardEngine';
import { findHangingPieces, detectMoveMotif } from './pedagogicalCoach';
import { silentEvaluatePosition } from './humanBot';

export interface CriticalMoment {
  ply: number;
  fenBefore: string;
  playedUci: string;
  motifTag: string;
  questionEl: string;
  hintEl: string;
  resolved: boolean;
}

export interface DetectiveReport {
  proudMovePly: number;
  proudMoveReasonEl: string;
  criticalMoments: CriticalMoment[];
  mistakeTags: string[];
}

/**
 * Human-First "Chess Detective Challenge" Analyzer (Doc Section 7.4):
 * - NEVER shows an evaluation bar or minor 0.4-pawn inaccuracies!
 * - Celebrates the child's proudest move first.
 * - Surfaces AT MOST 2 major tactical swings (>= 300cp, hanging piece, or missed mate).
 * - Produces clean mistake tags for the Parent Hub's 4-Game Recurring Mistake Radar.
 */
export function analyzeGameForDetective(
  uciMoves: string[],
  startFen: string = STARTING_FEN,
  childColor: 'white' | 'black' = 'white'
): DetectiveReport {
  let fen = startFen;
  let proudMovePly = 0;
  let bestPraiseScore = -1;
  let proudMoveReasonEl = 'Μπράβο που ολοκλήρωσες όλη την παρτίδα με υπομονή και θάρρος!';

  const rawSwings: Array<{
    ply: number;
    fenBefore: string;
    playedUci: string;
    dropCp: number;
    motifTag: string;
    questionEl: string;
    hintEl: string;
  }> = [];

  for (let i = 0; i < uciMoves.length; i++) {
    const uci = uciMoves[i];
    const posBefore = loadChessPosition(fen);
    if (!posBefore) break;
    const mover = posBefore.turn;
    const isChildTurn = mover === childColor;

    const evalBefore = isChildTurn ? silentEvaluatePosition(fen) : 0;
    const fenBefore = fen;
    const res = applyUciMove(fen, uci);
    if (!res) break;
    fen = res.fen;

    if (!isChildTurn) continue;

    // Celebrate positive milestones for the Proud Move highlight
    if (res.isCheckmate) {
      proudMovePly = i;
      bestPraiseScore = 100;
      proudMoveReasonEl = 'Καταπληκτικό Ματ! Έκλεισες την παρτίδα σαν αληθινός πρωταθλητής!';
    } else if (res.isCastling && bestPraiseScore < 60) {
      proudMovePly = i;
      bestPraiseScore = 60;
      proudMoveReasonEl = 'Έκανες ασφαλές Ροκέ και προστάτευσες τον Βασιλιά σου!';
    } else {
      const motif = detectMoveMotif(res.fen, uci.slice(2, 4), childColor);
      if (motif && bestPraiseScore < 85) {
        proudMovePly = i;
        bestPraiseScore = 85;
        proudMoveReasonEl = `Εντόπισες ${motif.greekName} Πολύ έξυπνη τακτική!`;
      } else if (res.captured && bestPraiseScore < 45) {
        proudMovePly = i;
        bestPraiseScore = 45;
        proudMoveReasonEl = 'Έκοψες εχθρικό κομμάτι με προσοχή!';
      }
    }

    // Check for major blunders only (>= 280cp swing or leaving a piece hanging)
    const evalAfter = silentEvaluatePosition(res.fen);
    const childSign = childColor === 'white' ? 1 : -1;
    const dropCp = (evalBefore - evalAfter) * childSign;

    const hangingAfter = findHangingPieces(res.fen, childColor);
    const leftMovedPieceHanging = hangingAfter.includes(uci.slice(2, 4));

    if (dropCp >= 280 || (leftMovedPieceHanging && dropCp >= 180)) {
      const motifTag = leftMovedPieceHanging
        ? 'hanging_piece'
        : res.isCheck
          ? 'unsafe_check'
          : 'missed_threat';

      rawSwings.push({
        ply: i,
        fenBefore,
        playedUci: uci,
        dropCp: Math.max(dropCp, leftMovedPieceHanging ? 300 : 280),
        motifTag,
        questionEl: leftMovedPieceHanging
          ? 'Ώρα για Ντετέκτιβ! Πριν παίξεις εδώ, ξέχασες ένα εχθρικό κομμάτι που φύλαγε το τετράγωνο. Μπορείς να βρεις μια πιο ασφαλή κίνηση;'
          : 'Εδώ η παρτίδα έγινε δύσκολη! Τι απειλούσε ο αντίπαλος σε αυτή τη θέση; Δοκίμασε μια καλύτερη άμυνα!',
        hintEl:
          'Θυμήσου τον Έλεγχο πριν παίξεις: «Τι μπορεί να με κόψει;» και τα 5 όπλα άμυνας PC-MIC!',
      });
    }
  }

  // Strictly pick AT MOST 2 decisive moments (never overwhelm a 7-year-old!)
  rawSwings.sort((a, b) => b.dropCp - a.dropCp);
  const topMoments: CriticalMoment[] = rawSwings.slice(0, 2).map((s) => ({
    ply: s.ply,
    fenBefore: s.fenBefore,
    playedUci: s.playedUci,
    motifTag: s.motifTag,
    questionEl: s.questionEl,
    hintEl: s.hintEl,
    resolved: false,
  }));
  topMoments.sort((a, b) => a.ply - b.ply);

  const mistakeTags = Array.from(new Set(topMoments.map((m) => m.motifTag)));

  return {
    proudMovePly,
    proudMoveReasonEl,
    criticalMoments: topMoments,
    mistakeTags,
  };
}
