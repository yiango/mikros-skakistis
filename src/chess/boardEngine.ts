import {
  Chess,
  type Color,
  type Role,
  type Square,
  type Piece,
  type NormalMove,
  makeSquare,
  parseSquare,
  parseUci,
  makeUci,
  squareFile,
  squareRank,
  opposite,
} from 'chessops';
import { Board } from 'chessops/board';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSan } from 'chessops/san';
import { attacks, between } from 'chessops/attacks';

export type { Color, Role, Square, Piece };

export const STARTING_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const PIECE_VALUES: Record<Role, number> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  king: 0,
};

export interface MoveResult {
  valid: boolean;
  fen: string;
  uci: string;
  san: string;
  captured?: Role;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isInsufficientMaterial: boolean;
  isFiftyMove: boolean;
  isEnPassant: boolean;
  isCastling: boolean;
  isPromotion: boolean;
}

export function loadChessPosition(fen: string): Chess | null {
  const setup = parseFen(fen);
  if (setup.isErr) return null;
  const pos = Chess.fromSetup(setup.value);
  if (pos.isErr) return null;
  return pos.value;
}

export function getLegalDestsMap(fen: string): Map<string, string[]> {
  const pos = loadChessPosition(fen);
  const dests = new Map<string, string[]>();
  if (!pos) return dests;

  const ctx = pos.ctx();
  for (const [sq, sqSet] of pos.allDests(ctx)) {
    const fromKey = makeSquare(sq);
    const targets: string[] = [];
    for (const toSq of sqSet) {
      // Translate chessops internal king-to-rook castling destination to standard 2-square visual destination!
      let visualTo = toSq;
      const piece = pos.board.get(sq);
      if (piece?.role === 'king' && Math.abs(squareFile(toSq) - squareFile(sq)) > 1) {
        const rank = squareRank(sq);
        const targetFile = squareFile(toSq) > squareFile(sq) ? 6 : 2;
        visualTo = (rank * 8 + targetFile) as Square;
      }
      const toKey = makeSquare(visualTo);
      if (!targets.includes(toKey)) {
        targets.push(toKey);
      }
    }
    if (targets.length > 0) {
      dests.set(fromKey, targets);
    }
  }
  return dests;
}

/**
 * Resolves a user move (from standard square keys like 'e1' -> 'g1') into chessops's internal NormalMove,
 * handling both standard castling (e1->g1) and promotion.
 */
export function resolveStandardMove(
  pos: Chess,
  fromKey: string,
  toKey: string,
  promotion?: Role
): NormalMove | null {
  const from = parseSquare(fromKey);
  const to = parseSquare(toKey);
  if (from === undefined || to === undefined) return null;

  const piece = pos.board.get(from);
  if (!piece || piece.color !== pos.turn) return null;

  // Handle standard 2-square castling input (e1->g1 or e1->c1) -> chessops rook target
  let candidateTo = to;
  if (piece.role === 'king' && Math.abs(squareFile(to) - squareFile(from)) === 2) {
    const rank = squareRank(from);
    const side = squareFile(to) > squareFile(from) ? 'h' : 'a';
    const rookSq = pos.castles.rook[pos.turn][side];
    if (rookSq !== undefined && squareRank(rookSq) === rank) {
      candidateTo = rookSq;
    }
  }

  let promo = promotion;
  if (
    piece.role === 'pawn' &&
    ((piece.color === 'white' && squareRank(to) === 7) ||
      (piece.color === 'black' && squareRank(to) === 0))
  ) {
    promo = promotion ?? 'queen';
  }

  const move: NormalMove = { from, to: candidateTo, promotion: promo };
  if (pos.isLegal(move)) return move;

  // Also check direct rook-click castling fallback
  const directMove: NormalMove = { from, to, promotion: promo };
  if (pos.isLegal(directMove)) return directMove;

  return null;
}

export function isPromotionMove(fen: string, fromKey: string, toKey: string): boolean {
  const pos = loadChessPosition(fen);
  if (!pos) return false;
  const from = parseSquare(fromKey);
  const to = parseSquare(toKey);
  if (from === undefined || to === undefined) return false;
  const piece = pos.board.get(from);
  if (!piece || piece.role !== 'pawn') return false;
  const lastRank = piece.color === 'white' ? 7 : 0;
  return squareRank(to) === lastRank && resolveStandardMove(pos, fromKey, toKey, 'queen') !== null;
}

export function applyStandardMove(
  fen: string,
  fromKey: string,
  toKey: string,
  promotion?: Role
): MoveResult | null {
  const pos = loadChessPosition(fen);
  if (!pos) return null;

  const move = resolveStandardMove(pos, fromKey, toKey, promotion);
  if (!move) return null;

  const movingPiece = pos.board.get(move.from);
  const targetPiece = pos.board.get(move.to);
  const isCastling =
    movingPiece?.role === 'king' &&
    (Math.abs(squareFile(move.to) - squareFile(move.from)) > 1 ||
      targetPiece?.color === movingPiece.color);
  const isEnPassant =
    movingPiece?.role === 'pawn' &&
    pos.epSquare !== undefined &&
    move.to === pos.epSquare;

  const captured: Role | undefined = isEnPassant
    ? 'pawn'
    : !isCastling && targetPiece && targetPiece.color !== pos.turn
      ? targetPiece.role
      : undefined;

  const san = makeSan(pos, move);
  const standardToKey = isCastling
    ? makeSquare(
        (squareRank(move.from) * 8 + (squareFile(move.to) > squareFile(move.from) ? 6 : 2)) as Square
      )
    : makeSquare(move.to);
  const standardUci = `${makeSquare(move.from)}${standardToKey}${
    move.promotion ? (move.promotion === 'knight' ? 'n' : move.promotion[0]) : ''
  }`;

  pos.play(move);
  const nextFen = makeFen(pos.toSetup());

  return {
    valid: true,
    fen: nextFen,
    uci: standardUci,
    san,
    captured,
    isCheck: pos.isCheck(),
    isCheckmate: pos.isCheckmate(),
    isStalemate: pos.isStalemate(),
    isInsufficientMaterial: isFideDeadPosition(pos),
    isFiftyMove: pos.halfmoves >= 100,
    isEnPassant,
    isCastling,
    isPromotion: Boolean(move.promotion),
  };
}

export function applyUciMove(fen: string, uci: string): MoveResult | null {
  const fromKey = uci.slice(0, 2);
  const toKey = uci.slice(2, 4);
  const promoChar = uci[4]?.toLowerCase();
  const promoMap: Record<string, Role> = {
    q: 'queen',
    r: 'rook',
    b: 'bishop',
    n: 'knight',
  };
  return applyStandardMove(fen, fromKey, toKey, promoChar ? promoMap[promoChar] : undefined);
}

/**
 * Exact FIDE Article 5.2.2 Dead Position check (matching the handbook Table 3.5):
 * K vs K, K+B vs K, K+N vs K, K+B vs K+B on same-colored squares.
 * Note: K+2N vs K is NOT automatic dead position under FIDE because helpmate exists!
 */
export function isFideDeadPosition(pos: Chess): boolean {
  if (pos.board.pawn.nonEmpty() || pos.board.rook.nonEmpty() || pos.board.queen.nonEmpty()) {
    return false;
  }
  const minors = pos.board.bishop.union(pos.board.knight);
  const totalMinors = minors.size();
  if (totalMinors <= 1) return true; // K vs K, K+B vs K, K+N vs K
  if (totalMinors === 2 && pos.board.knight.isEmpty()) {
    // Check if 1 bishop each on same color squares
    const whiteBishops = pos.board.bishop.intersect(pos.board.white);
    const blackBishops = pos.board.bishop.intersect(pos.board.black);
    if (whiteBishops.size() === 1 && blackBishops.size() === 1) {
      const wb = whiteBishops.first()!;
      const bb = blackBishops.first()!;
      const wbColor = (squareFile(wb) + squareRank(wb)) % 2;
      const bbColor = (squareFile(bb) + squareRank(bb)) % 2;
      return wbColor === bbColor;
    }
  }
  return false;
}

export function getMaterialScore(fen: string): { white: number; black: number; diff: number } {
  const setup = parseFen(fen);
  if (setup.isErr) return { white: 0, black: 0, diff: 0 };
  const board = setup.value.board;
  let white = 0;
  let black = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = board.get(sq as Square);
    if (!p) continue;
    const val = PIECE_VALUES[p.role];
    if (p.color === 'white') white += val;
    else black += val;
  }
  return { white, black, diff: white - black };
}

/**
 * Generates Material-Odds starting FEN for the Transparent Material-Odds Ladder (Doc Section 7.2).
 * Child always plays White with full army; Bot plays Black missing odds pieces.
 */
export function getOddsStartingFen(
  tier: 'minus_QR' | 'minus_Q' | 'minus_R' | 'minus_minor' | 'even'
): string {
  switch (tier) {
    case 'minus_QR':
      return '1nb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1'; // Black down Q + a8 Rook
    case 'minus_Q':
      return 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'; // Black down Queen
    case 'minus_R':
      return '1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1'; // Black down a8 Rook
    case 'minus_minor':
      return 'r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'; // Black down b8 Knight
    case 'even':
    default:
      return STARTING_FEN;
  }
}

// ============================================================================
// KINGLESS MINI-GAME ENGINE (Pawn Wars, Piece vs. Pawns, Hungry Queen, 4 Corners)
// Powered by chessops Board & attacks — impossible with standard king-requiring engines!
// ============================================================================

export interface MiniGameState {
  board: Board;
  turn: Color;
  epSquare?: Square;
}

export function parseMiniGameFen(fen: string): MiniGameState | null {
  const setup = parseFen(fen);
  if (setup.isErr) return null;
  return {
    board: setup.value.board,
    turn: setup.value.turn,
    epSquare: setup.value.epSquare,
  };
}

export function serializeMiniGameFen(state: MiniGameState): string {
  return makeFen({
    board: state.board,
    turn: state.turn,
    castlingRights: Board.empty().occupied,
    epSquare: state.epSquare,
    halfmoves: 0,
    fullmoves: 1,
    pockets: undefined,
    remainingChecks: undefined,
  });
}

export function getMiniGameDests(fen: string): Map<string, string[]> {
  const state = parseMiniGameFen(fen);
  const dests = new Map<string, string[]>();
  if (!state) return dests;

  const { board, turn } = state;
  const occupied = board.occupied;
  const ownPieces = board[turn];
  const enemyPieces = board[opposite(turn)];

  for (const sq of ownPieces) {
    const piece = board.get(sq);
    if (!piece) continue;
    const targets: string[] = [];

    if (piece.role === 'pawn') {
      const dir = turn === 'white' ? 8 : -8;
      const startRank = turn === 'white' ? 1 : 6;
      const oneStep = (sq + dir) as Square;
      if (oneStep >= 0 && oneStep < 64 && !occupied.has(oneStep)) {
        targets.push(makeSquare(oneStep));
        const twoStep = (sq + dir * 2) as Square;
        if (squareRank(sq) === startRank && !occupied.has(twoStep)) {
          targets.push(makeSquare(twoStep));
        }
      }
      const pawnAtk = attacks(piece, sq, occupied);
      for (const atkSq of pawnAtk) {
        if (enemyPieces.has(atkSq) || atkSq === state.epSquare) {
          targets.push(makeSquare(atkSq));
        }
      }
    } else {
      const pieceAtk = attacks(piece, sq, occupied).diff(ownPieces);
      for (const toSq of pieceAtk) {
        targets.push(makeSquare(toSq));
      }
    }

    if (targets.length > 0) {
      dests.set(makeSquare(sq), targets);
    }
  }
  return dests;
}

export function applyMiniGameMove(
  fen: string,
  fromKey: string,
  toKey: string,
  keepTurn = false
): { fen: string; captured?: Role; promoted?: boolean; landedOnAttacked?: boolean } | null {
  const state = parseMiniGameFen(fen);
  if (!state) return null;

  const from = parseSquare(fromKey);
  const to = parseSquare(toKey);
  if (from === undefined || to === undefined) return null;

  const dests = getMiniGameDests(fen);
  if (!dests.get(fromKey)?.includes(toKey)) return null;

  const moving = state.board.get(from);
  if (!moving) return null;

  const board = state.board.clone();
  let captured = board.get(to)?.role;

  // Handle en passant capture in Pawn Wars
  if (moving.role === 'pawn' && state.epSquare === to && !captured) {
    const capSq = (moving.color === 'white' ? to - 8 : to + 8) as Square;
    captured = board.get(capSq)?.role;
    board.take(capSq);
  }

  board.take(from);
  let promoted = false;
  if (
    moving.role === 'pawn' &&
    ((moving.color === 'white' && squareRank(to) === 7) ||
      (moving.color === 'black' && squareRank(to) === 0))
  ) {
    board.set(to, { color: moving.color, role: 'queen' });
    promoted = true;
  } else {
    board.set(to, moving);
  }

  // Check if landing square is attacked by enemy pieces (for Hungry Queen!)
  const enemyColor = opposite(moving.color);
  let landedOnAttacked = false;
  for (const esq of board[enemyColor]) {
    const ep = board.get(esq);
    if (!ep) continue;
    if (attacks(ep, esq, board.occupied).has(to)) {
      landedOnAttacked = true;
      break;
    }
  }

  let nextEp: Square | undefined;
  if (moving.role === 'pawn' && Math.abs(squareRank(to) - squareRank(from)) === 2) {
    nextEp = ((from + to) / 2) as Square;
  }

  const nextFen = serializeMiniGameFen({
    board,
    turn: keepTurn ? state.turn : opposite(state.turn),
    epSquare: keepTurn ? undefined : nextEp,
  });

  return { fen: nextFen, captured, promoted, landedOnAttacked };
}

export function getSquaresAttackedByColor(fen: string, color: Color): Set<string> {
  const setup = parseFen(fen);
  const attacked = new Set<string>();
  if (setup.isErr) return attacked;
  const board = setup.value.board;
  for (const sq of board[color]) {
    const piece = board.get(sq);
    if (!piece) continue;
    for (const target of attacks(piece, sq, board.occupied)) {
      attacked.add(makeSquare(target));
    }
  }
  return attacked;
}

export { makeSquare, parseSquare, parseUci, makeUci, squareFile, squareRank, opposite, between };
