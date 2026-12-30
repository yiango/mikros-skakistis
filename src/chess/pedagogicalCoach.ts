import {
  type Color,
  type Role,
  type Square,
  makeSquare,
  parseSquare,
  squareFile,
  squareRank,
  opposite,
} from 'chessops';
import { attacks, between, ray } from 'chessops/attacks';
import { parseFen } from 'chessops/fen';
import { PIECE_VALUES, loadChessPosition } from './boardEngine';

export interface AttackerInfo {
  square: string;
  role: Role;
  color: Color;
  value: number;
  isXray: boolean;
}

export interface SquareControlReport {
  targetSquare: string;
  attackers: AttackerInfo[]; // Sorted least valuable first!
  defenders: AttackerInfo[]; // Sorted least valuable first!
  attackerCount: number;
  defenderCount: number;
  isWinningCapture: boolean;
  leastValuableAttacker?: AttackerInfo;
}

/**
 * Counts ALL attackers and defenders targeting a square — including hidden X-ray pieces
 * lined up behind front attackers/defenders ("The Count" from Doc Section 4)!
 */
export function analyzeSquareControl(
  fen: string,
  targetSquareKey: string,
  attackingColor: Color
): SquareControlReport {
  const setup = parseFen(fen);
  const emptyReport: SquareControlReport = {
    targetSquare: targetSquareKey,
    attackers: [],
    defenders: [],
    attackerCount: 0,
    defenderCount: 0,
    isWinningCapture: false,
  };
  if (setup.isErr) return emptyReport;

  const targetSq = parseSquare(targetSquareKey);
  if (targetSq === undefined) return emptyReport;

  const board = setup.value.board.clone();
  const occupied = board.occupied;
  const attackers: AttackerInfo[] = [];
  const defenders: AttackerInfo[] = [];

  const collectForColor = (color: Color, out: AttackerInfo[]) => {
    const tempBoard = board.clone();
    const seen = new Set<Square>();

    // Iteratively peel direct attackers to discover X-ray pieces lined up behind them!
    for (let layer = 0; layer < 4; layer++) {
      let foundInLayer = false;
      const layerSquares: Square[] = [];

      for (const sq of tempBoard[color]) {
        if (sq === targetSq || seen.has(sq)) continue;
        const piece = tempBoard.get(sq);
        if (!piece) continue;
        const atk = attacks(piece, sq, tempBoard.occupied);
        if (atk.has(targetSq)) {
          seen.add(sq);
          layerSquares.push(sq);
          out.push({
            square: makeSquare(sq),
            role: piece.role,
            color,
            value: piece.role === 'king' ? 99 : PIECE_VALUES[piece.role],
            isXray: layer > 0,
          });
          foundInLayer = true;
        }
      }

      if (!foundInLayer) break;
      // Remove only pieces that can be slid through (same line) to uncover X-ray sliders
      for (const sq of layerSquares) {
        const piece = tempBoard.get(sq);
        if (piece && piece.role !== 'knight') {
          tempBoard.take(sq);
        }
      }
    }

    // Sort least valuable piece first (Doc Section 4 rule!)
    out.sort((a, b) => (a.isXray !== b.isXray ? (a.isXray ? 1 : -1) : a.value - b.value));
  };

  collectForColor(attackingColor, attackers);
  collectForColor(opposite(attackingColor), defenders);

  const targetPiece = setup.value.board.get(targetSq);
  const targetVal = targetPiece ? PIECE_VALUES[targetPiece.role] : 0;
  const lva = attackers[0];
  const isWinningCapture =
    attackers.length > 0 &&
    (defenders.length === 0 ||
      (lva !== undefined && lva.value < targetVal) ||
      attackers.length > defenders.length);

  return {
    targetSquare: targetSquareKey,
    attackers,
    defenders,
    attackerCount: attackers.length,
    defenderCount: defenders.length,
    isWinningCapture,
    leastValuableAttacker: lva,
  };
}

/**
 * Finds undefended ("Loose Pieces Drop Off" — LPDO) pieces for a given color.
 */
export function findHangingPieces(fen: string, victimColor: Color): string[] {
  const setup = parseFen(fen);
  if (setup.isErr) return [];
  const board = setup.value.board;
  const enemyColor = opposite(victimColor);
  const hanging: string[] = [];

  for (const sq of board[victimColor]) {
    const piece = board.get(sq);
    if (!piece || piece.role === 'king') continue;
    const sqKey = makeSquare(sq);
    const report = analyzeSquareControl(fen, sqKey, enemyColor);
    if (report.attackerCount > 0 && report.defenderCount === 0) {
      hanging.push(sqKey);
    } else if (
      report.attackerCount > 0 &&
      report.leastValuableAttacker &&
      report.leastValuableAttacker.value < PIECE_VALUES[piece.role]
    ) {
      hanging.push(sqKey);
    }
  }
  return hanging;
}

export interface DetectedMotif {
  motif: 'fork' | 'pin' | 'skewer' | 'discovered_check' | 'back_rank_threat' | 'hanging_capture';
  greekName: string;
  englishName: string;
  attackerSquare?: string;
  targetSquares: string[];
  explanationEl: string;
}

/**
 * Deterministic tactical motif detector after a move lands on `movedToSquare`.
 * Zero hallucination — pure board geometry!
 */
export function detectMoveMotif(
  fenAfterMove: string,
  movedToSquare: string,
  moverColor: Color
): DetectedMotif | null {
  const pos = loadChessPosition(fenAfterMove);
  if (!pos) return null;
  const sq = parseSquare(movedToSquare);
  if (sq === undefined) return null;
  const piece = pos.board.get(sq);
  if (!piece || piece.color !== moverColor) return null;

  const enemyColor = opposite(moverColor);
  const attacked = attacks(piece, sq, pos.board.occupied);
  const highValueTargets: Array<{ sq: Square; key: string; role: Role; val: number }> = [];

  for (const tsq of attacked.intersect(pos.board[enemyColor])) {
    const tp = pos.board.get(tsq);
    if (!tp) continue;
    const val = tp.role === 'king' ? 100 : PIECE_VALUES[tp.role];
    const ctrl = analyzeSquareControl(fenAfterMove, makeSquare(tsq), moverColor);
    const isTargetVulnerable =
      tp.role === 'king' ||
      val > PIECE_VALUES[piece.role] ||
      ctrl.defenderCount === 0;
    if (isTargetVulnerable) {
      highValueTargets.push({ sq: tsq, key: makeSquare(tsq), role: tp.role, val });
    }
  }

  // 1. Fork detection (attacks 2+ valuable or undefended targets!)
  if (highValueTargets.length >= 2) {
    const hasKing = highValueTargets.some((t) => t.role === 'king');
    const hasQueen = highValueTargets.some((t) => t.role === 'queen');
    const royalLabel = hasKing && hasQueen ? 'Βασιλικό Πιρούνι!' : 'Πιρούνι!';
    return {
      motif: 'fork',
      greekName: royalLabel,
      englishName: hasKing && hasQueen ? 'Royal Fork' : 'Fork',
      attackerSquare: movedToSquare,
      targetSquares: highValueTargets.map((t) => t.key),
      explanationEl: `${royalLabel} Απειλείς ταυτόχρονα ${highValueTargets.map((t) => t.key).join(' και ')}!`,
    };
  }

  // 2. Pin & Skewer detection for line pieces (Bishop, Rook, Queen)
  if (piece.role === 'bishop' || piece.role === 'rook' || piece.role === 'queen') {
    for (const frontSq of attacked.intersect(pos.board[enemyColor])) {
      const frontPiece = pos.board.get(frontSq);
      if (!frontPiece) continue;
      // Look behind frontSq along the exact same ray
      const lineRay = ray(sq, frontSq);
      const boardWithoutFront = pos.board.clone();
      boardWithoutFront.take(frontSq);
      const behindAttacks = attacks(piece, sq, boardWithoutFront.occupied)
        .intersect(lineRay)
        .intersect(pos.board[enemyColor]);

      for (const backSq of behindAttacks) {
        if (backSq === frontSq || !between(sq, backSq).has(frontSq)) continue;
        const backPiece = pos.board.get(backSq);
        if (!backPiece) continue;
        const frontVal = frontPiece.role === 'king' ? 100 : PIECE_VALUES[frontPiece.role];
        const backVal = backPiece.role === 'king' ? 100 : PIECE_VALUES[backPiece.role];

        if (backVal > frontVal && backVal >= 5) {
          const isAbsolute = backPiece.role === 'king';
          return {
            motif: 'pin',
            greekName: isAbsolute ? 'Απόλυτο Κάρφωμα!' : 'Σχετικό Κάρφωμα!',
            englishName: isAbsolute ? 'Absolute Pin' : 'Relative Pin',
            attackerSquare: movedToSquare,
            targetSquares: [makeSquare(frontSq), makeSquare(backSq)],
            explanationEl: isAbsolute
              ? `Απόλυτο κάρφωμα στο ${makeSquare(frontSq)}! Δεν μπορεί να κουνηθεί γιατί πίσω είναι ο Βασιλιάς.`
              : `Σχετικό κάρφωμα στο ${makeSquare(frontSq)} μπροστά από το ${makeSquare(backSq)}!`,
          };
        }
        if (frontVal > backVal && frontVal >= 5 && backVal >= 3) {
          return {
            motif: 'skewer',
            greekName: 'Σουβλάκι!',
            englishName: 'Skewer',
            attackerSquare: movedToSquare,
            targetSquares: [makeSquare(frontSq), makeSquare(backSq)],
            explanationEl: `Σουβλάκι! Το πολύτιμο κομμάτι στο ${makeSquare(frontSq)} πρέπει να φύγει, αποκαλύπτοντας το ${makeSquare(backSq)}!`,
          };
        }
      }
    }
  }

  return null;
}

// ============================================================================
// PHASE 4: C-D-C OPENING PRINCIPLES EVALUATOR (Doc Section 5.3)
// ============================================================================

export interface CdcFeedback {
  centerControlled: boolean;
  minorsDeveloped: number;
  hasCastled: boolean;
  warningEl?: string;
  praiseEl?: string;
}

export function evaluateOpeningCdc(
  fen: string,
  color: Color,
  lastMoveFrom?: string,
  lastMoveTo?: string,
  moveNumber = 1
): CdcFeedback {
  const pos = loadChessPosition(fen);
  if (!pos) return { centerControlled: false, minorsDeveloped: 0, hasCastled: false };

  const centerSquares = ['e4', 'd4', 'e5', 'd5']
    .map((k) => parseSquare(k)!)
    .filter((s) => s !== undefined);

  let centerControlled = false;
  for (const csq of centerSquares) {
    const p = pos.board.get(csq);
    if (p && p.color === color) centerControlled = true;
  }

  const homeRank = color === 'white' ? 0 : 7;
  let minorsDeveloped = 0;
  for (const sq of pos.board[color].intersect(pos.board.knight.union(pos.board.bishop))) {
    if (squareRank(sq) !== homeRank) minorsDeveloped += 1;
  }

  const kingSq = pos.board.kingOf(color);
  const hasCastled =
    kingSq !== undefined &&
    squareRank(kingSq) === homeRank &&
    (squareFile(kingSq) === 6 || squareFile(kingSq) === 2);

  let warningEl: string | undefined;
  let praiseEl: string | undefined;

  if (moveNumber <= 10 && lastMoveTo) {
    const toSq = parseSquare(lastMoveTo);
    const movedPiece = toSq !== undefined ? pos.board.get(toSq) : undefined;

    if (movedPiece?.role === 'queen' && minorsDeveloped < 2 && moveNumber <= 5) {
      warningEl =
        'Πρόσεξε! Η Βασίλισσα βγήκε πολύ νωρίς μόνη της. Θυμήσου το C-D-C: πρώτα ανάπτυξε Ίππους και Αξιωματικούς!';
    } else if (
      movedPiece?.role === 'pawn' &&
      (lastMoveTo.startsWith('a') || lastMoveTo.startsWith('h')) &&
      moveNumber <= 6
    ) {
      warningEl =
        'Τα ακριανά πιόνια δεν βοηθούν το κέντρο στην αρχή! Προτίμησε κέντρο, Ίππους, Αξιωματικούς και Ροκέ.';
    } else if (
      movedPiece?.role === 'king' &&
      lastMoveFrom &&
      Math.abs(squareFile(parseSquare(lastMoveTo)!) - squareFile(parseSquare(lastMoveFrom)!)) === 2
    ) {
      praiseEl = 'Μπράβο! Έκανες γρήγορο Ροκέ — ο Βασιλιάς σου είναι ασφαλής!';
    } else if (
      (movedPiece?.role === 'knight' || movedPiece?.role === 'bishop') &&
      lastMoveFrom &&
      squareRank(parseSquare(lastMoveFrom)!) === homeRank
    ) {
      praiseEl = 'Τέλεια ανάπτυξη! Ένα ακόμα ελαφρύ κομμάτι μπήκε στη μάχη!';
    } else if (movedPiece?.role === 'pawn' && ['e4', 'd4', 'e5', 'd5'].includes(lastMoveTo)) {
      praiseEl = 'Μπράβο! Κατέλαβες το κέντρο της σκακιέρας!';
    }
  }

  return { centerControlled, minorsDeveloped, hasCastled, warningEl, praiseEl };
}

// ============================================================================
// PHASE 5 ENDGAME GEOMETRY OVERLAYS (K+Q Box & Stop Rule, Rule of Square, Key Squares, Opposition)
// ============================================================================

export interface KqBoxOverlay {
  boxMinFile: number;
  boxMaxFile: number;
  boxMinRank: number;
  boxMaxRank: number;
  queenSquare: string;
  enemyKingSquare: string;
  isKnightDistance: boolean;
  stopRuleTriggered: boolean; // True when enemy King is on the edge — FREEZE THE QUEEN!
  coachingHintEl: string;
}

export function analyzeKqBoxMethod(fen: string, attackerColor: Color = 'white'): KqBoxOverlay | null {
  const pos = loadChessPosition(fen);
  if (!pos) return null;
  const qSq = pos.board.queen.intersect(pos.board[attackerColor]).first();
  const ekSq = pos.board.kingOf(opposite(attackerColor));
  const akSq = pos.board.kingOf(attackerColor);
  if (qSq === undefined || ekSq === undefined || akSq === undefined) return null;

  const qf = squareFile(qSq);
  const qr = squareRank(qSq);
  const kf = squareFile(ekSq);
  const kr = squareRank(ekSq);

  const boxMinFile = kf > qf ? qf + 1 : 0;
  const boxMaxFile = kf < qf ? qf - 1 : 7;
  const boxMinRank = kr > qr ? qr + 1 : 0;
  const boxMaxRank = kr < qr ? qr - 1 : 7;

  const df = Math.abs(qf - kf);
  const dr = Math.abs(qr - kr);
  const isKnightDistance = (df === 2 && dr === 1) || (df === 1 && dr === 2);

  const onEdge = kf === 0 || kf === 7 || kr === 0 || kr === 7;
  const kingsDist = Math.max(Math.abs(squareFile(akSq) - kf), Math.abs(squareRank(akSq) - kr));

  let coachingHintEl =
    'Μίκρυνε το κουτί βάζοντας τη Βασίλισσα σε απόσταση Ίππου (σχήμα Γ) από τον Βασιλιά — χωρίς Σαχ!';
  if (onEdge && kingsDist > 2) {
    coachingHintEl =
      'ΣΤΟΠ Η ΒΑΣΙΛΙΣΣΑ! Ο αντίπαλος Βασιλιάς ακούμπησε την άκρη. Μην ξανακουνήσεις τη Βασίλισσα για να μην κάνεις Πατ — φέρε τώρα τον δικό σου Βασιλιά κοντά!';
  } else if (onEdge && kingsDist <= 2) {
    coachingHintEl =
      'Ο Βασιλιάς σου έφτασε! Τώρα δώσε το «Φιλί του Ματ» με τη Βασίλισσα ακριβώς μπροστά του, προστατευμένη από τον Βασιλιά σου!';
  }

  return {
    boxMinFile,
    boxMaxFile,
    boxMinRank,
    boxMaxRank,
    queenSquare: makeSquare(qSq),
    enemyKingSquare: makeSquare(ekSq),
    isKnightDistance,
    stopRuleTriggered: onEdge,
    coachingHintEl,
  };
}

export interface RuleOfSquareOverlay {
  pawnSquare: string;
  effectiveStartRank: number; // Accounts for 2nd/7th rank double-step shift!
  squareSquares: string[];
  enemyKingInside: boolean;
  isStartingRankException: boolean;
  explanationEl: string;
}

export function analyzeRuleOfSquare(fen: string, pawnColor: Color = 'white'): RuleOfSquareOverlay | null {
  const pos = loadChessPosition(fen);
  if (!pos) return null;
  const pawnSq = pos.board.pawn.intersect(pos.board[pawnColor]).first();
  const ekSq = pos.board.kingOf(opposite(pawnColor));
  if (pawnSq === undefined || ekSq === undefined) return null;

  const pf = squareFile(pawnSq);
  const pr = squareRank(pawnSq);
  const isStartingRankException =
    (pawnColor === 'white' && pr === 1) || (pawnColor === 'black' && pr === 6);

  // Starting-rank exception (Doc Section 6.2): measure from one rank further forward!
  const effectiveStartRank = isStartingRankException
    ? pawnColor === 'white'
      ? 2
      : 5
    : pr;

  const promoRank = pawnColor === 'white' ? 7 : 0;
  const steps = Math.abs(promoRank - effectiveStartRank);
  const kf = squareFile(ekSq);
  const kr = squareRank(ekSq);
  const dirFile = kf >= pf ? 1 : -1;

  const squareSquares: string[] = [];
  const minR = Math.min(effectiveStartRank, promoRank);
  const maxR = Math.max(effectiveStartRank, promoRank);
  const minF = Math.max(0, Math.min(pf, pf + dirFile * steps));
  const maxF = Math.min(7, Math.max(pf, pf + dirFile * steps));

  for (let r = minR; r <= maxR; r++) {
    for (let f = minF; f <= maxF; f++) {
      squareSquares.push(makeSquare((r * 8 + f) as Square));
    }
  }

  // If it's defender's turn, they get 1 extra step toward the square
  const defenderMoveBonus = pos.turn !== pawnColor ? 1 : 0;
  const fileDist = Math.abs(kf - pf);
  const rankDist = pawnColor === 'white' ? Math.max(0, effectiveStartRank - kr) : Math.max(0, kr - effectiveStartRank);
  const enemyKingInside =
    fileDist - defenderMoveBonus <= steps && rankDist - defenderMoveBonus <= 0;

  return {
    pawnSquare: makeSquare(pawnSq),
    effectiveStartRank,
    squareSquares,
    enemyKingInside,
    isStartingRankException,
    explanationEl: enemyKingInside
      ? 'Ο αντίπαλος Βασιλιάς προλαβαίνει να μπει μέσα στο τετράγωνο! Χρειάζεσαι τον δικό σου Βασιλιά μπροστά από το πιόνι.'
      : isStartingRankException
        ? 'Θυμήσου την εξαίρεση της 2ης γραμμής! Επειδή το πιόνι κάνει διπλό βήμα, μετράμε το τετράγωνο μία γραμμή πιο μπροστά — ο Βασιλιάς ΔΕΝ το προλαβαίνει!'
        : 'Ο αντίπαλος Βασιλιάς είναι έξω από το τετράγωνο — το πιόνι σου τρέχει μόνο του για Προαγωγή!',
  };
}

export interface KeySquaresAndOpposition {
  keySquares: string[];
  hasOpposition: boolean;
  oppositionHolder?: Color;
  whiteKingSquare?: string;
  blackKingSquare?: string;
  isRookPawn: boolean;
}

export function analyzeKingPawnEndgame(fen: string, attackerColor: Color = 'white'): KeySquaresAndOpposition {
  const pos = loadChessPosition(fen);
  if (!pos) return { keySquares: [], hasOpposition: false, isRookPawn: false };

  const wk = pos.board.kingOf('white');
  const bk = pos.board.kingOf('black');
  const pawnSq = pos.board.pawn.intersect(pos.board[attackerColor]).first();

  let isRookPawn = false;
  const keySquares: string[] = [];

  if (pawnSq !== undefined) {
    const pf = squareFile(pawnSq);
    const pr = squareRank(pawnSq);
    isRookPawn = pf === 0 || pf === 7;
    if (!isRookPawn) {
      // Non-rook pawn on 2nd, 3rd, or 4th rank -> 3 key squares two ranks ahead (Doc Section 6.2)
      const dir = attackerColor === 'white' ? 1 : -1;
      const ahead = (attackerColor === 'white' ? pr <= 3 : pr >= 4) ? 2 : 1;
      const targetRank = pr + dir * ahead;
      if (targetRank >= 0 && targetRank <= 7) {
        for (let df = -1; df <= 1; df++) {
          const f = pf + df;
          if (f >= 0 && f <= 7) {
            keySquares.push(makeSquare((targetRank * 8 + f) as Square));
          }
        }
      }
    }
  }

  let hasOpposition = false;
  let oppositionHolder: Color | undefined;
  if (wk !== undefined && bk !== undefined) {
    const df = Math.abs(squareFile(wk) - squareFile(bk));
    const dr = Math.abs(squareRank(wk) - squareRank(bk));
    const directOpp = (df === 0 && dr === 2) || (dr === 0 && df === 2);
    if (directOpp) {
      hasOpposition = true;
      // Player who does NOT have to move holds the opposition!
      oppositionHolder = opposite(pos.turn);
    }
  }

  return {
    keySquares,
    hasOpposition,
    oppositionHolder,
    whiteKingSquare: wk !== undefined ? makeSquare(wk) : undefined,
    blackKingSquare: bk !== undefined ? makeSquare(bk) : undefined,
    isRookPawn,
  };
}
