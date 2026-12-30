import {
  type Chess,
  type Color,
  type NormalMove,
  type Role,
  type Square,
  makeSquare,
  squareFile,
  squareRank,
  opposite,
} from 'chessops';
import {
  PIECE_VALUES,
  loadChessPosition,
  applyStandardMove,
  getMiniGameDests,
  parseMiniGameFen,
  applyMiniGameMove,
} from './boardEngine';
import { PIECE_NAME_EL, speakableSquareEl, type CoordinateVoiceMode } from '../data/glossary';
import { detectMoveMotif } from './pedagogicalCoach';

export type BotPersona = 'adaptive_bot' | 'terrible_opening' | 'endgame_bot';

// Simple human-like piece-square bonuses (encourages center control, development, castling)
const CENTER_BONUS = new Set(['e4', 'd4', 'e5', 'd5', 'c4', 'f4', 'c5', 'f5']);

function evaluateHumanBoard(pos: Chess): number {
  if (pos.isCheckmate()) {
    return pos.turn === 'white' ? -10000 : 10000;
  }
  if (pos.isStalemate() || pos.isInsufficientMaterial()) return 0;

  let score = 0;
  const occupied = pos.board.occupied;
  for (const sq of occupied) {
    const p = pos.board.get(sq);
    if (!p) continue;
    let val = PIECE_VALUES[p.role] * 100;
    const sqKey = makeSquare(sq);
    const f = squareFile(sq);
    const r = squareRank(sq);

    if (p.role === 'pawn') {
      const progress = p.color === 'white' ? r : 7 - r;
      val += progress * 8;
      if (CENTER_BONUS.has(sqKey)) val += 22;
    } else if (p.role === 'knight' || p.role === 'bishop') {
      const homeRank = p.color === 'white' ? 0 : 7;
      if (r !== homeRank) val += 18;
      if (f >= 2 && f <= 5 && r >= 2 && r <= 5) val += 16;
    } else if (p.role === 'king') {
      const homeRank = p.color === 'white' ? 0 : 7;
      // Encourage castled safety when queens exist, center activity in endgames
      const queensExist = pos.board.queen.nonEmpty();
      if (queensExist) {
        if (r === homeRank && (f === 6 || f === 2)) val += 35;
      } else {
        const distCenter = Math.abs(f - 3.5) + Math.abs(r - 3.5);
        val += Math.round((7 - distCenter) * 10);
      }
    }

    score += p.color === 'white' ? val : -val;
  }
  return score;
}

function getAllNormalMoves(pos: Chess): NormalMove[] {
  const moves: NormalMove[] = [];
  const ctx = pos.ctx();
  for (const [from, dests] of pos.allDests(ctx)) {
    const p = pos.board.get(from);
    for (const to of dests) {
      const isPromo =
        p?.role === 'pawn' &&
        ((p.color === 'white' && squareRank(to) === 7) ||
          (p.color === 'black' && squareRank(to) === 0));
      moves.push({ from, to, promotion: isPromo ? 'queen' : undefined });
    }
  }
  return moves;
}

function negamax(
  pos: Chess,
  depth: number,
  alpha: number,
  beta: number,
  colorMult: number
): number {
  if (depth === 0 || pos.isEnd()) {
    return colorMult * evaluateHumanBoard(pos);
  }
  const moves = getAllNormalMoves(pos);
  // Basic MVV ordering for fast mobile alpha-beta cutoffs
  moves.sort((a, b) => {
    const capA = pos.board.get(a.to) ? PIECE_VALUES[pos.board.get(a.to)!.role] : 0;
    const capB = pos.board.get(b.to) ? PIECE_VALUES[pos.board.get(b.to)!.role] : 0;
    return capB - capA;
  });

  let best = -99999;
  for (const m of moves) {
    const next = pos.clone();
    next.play(m);
    const val = -negamax(next, depth - 1, -beta, -alpha, -colorMult);
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }
  return best;
}

export interface BotMoveChoice {
  from: string;
  to: string;
  promotion?: Role;
  thoughtOutLoudEl: string;
}

function formatThoughtOutLoud(
  fenAfter: string,
  movedRole: Role,
  fromKey: string,
  toKey: string,
  botColor: Color,
  captured?: Role,
  isCheck?: boolean,
  coordMode: CoordinateVoiceMode = 'en_letter'
): string {
  const pieceLabel = PIECE_NAME_EL[movedRole]?.nom ?? 'Το κομμάτι μου';
  const sqSpoken = speakableSquareEl(toKey, coordMode);

  if (isCheck) {
    return `Πήγα ${pieceLabel} στο ${sqSpoken} και κάνω Σαχ στον Βασιλιά σου! Θυμήσου το CPR!`;
  }
  const motif = detectMoveMotif(fenAfter, toKey, botColor);
  if (motif) {
    return `Πήγα ${pieceLabel} στο ${sqSpoken}. Πρόσεχε! Ετοιμάζω ${motif.greekName.replace('!', '')}!`;
  }
  if (captured) {
    const capName = PIECE_NAME_EL[captured]?.acc ?? 'το κομμάτι σου';
    return `Έκοψα ${capName} στο ${sqSpoken} με ${pieceLabel}. Κοίτα αν μπορείς να ξανακόψεις!`;
  }
  return `Πήγα ${pieceLabel} από το ${speakableSquareEl(fromKey, coordMode)} στο ${sqSpoken}. Τι απειλώ τώρα;`;
}

/**
 * Selects a human-like move for the Adaptive Bot, Terrible Opening Bot, or Endgame Trainer Bot.
 */
export function chooseBotMove(
  fen: string,
  persona: BotPersona,
  difficulty: 'gentle' | 'club_kid' | 'strong' = 'gentle',
  coordMode: CoordinateVoiceMode = 'en_letter'
): BotMoveChoice | null {
  const pos = loadChessPosition(fen);
  if (!pos || pos.isEnd()) return null;

  const moves = getAllNormalMoves(pos);
  if (moves.length === 0) return null;

  const botColor = pos.turn;
  const colorMult = botColor === 'white' ? 1 : -1;

  // Special Persona 1: "Terrible Opening" Bot (Doc Section 5.3)
  // Violates C-D-C: pushes edge pawns (a/h), wanders Queen, avoids center & castling!
  if (persona === 'terrible_opening' && pos.fullmoves <= 7) {
    const awfulMoves = moves.filter((m) => {
      const p = pos.board.get(m.from);
      if (!p) return false;
      const toKey = makeSquare(m.to);
      if (p.role === 'pawn' && (toKey.startsWith('a') || toKey.startsWith('h'))) return true;
      if (p.role === 'queen' && !pos.board.get(m.to)) return true;
      if (p.role === 'king' && Math.abs(squareFile(m.to) - squareFile(m.from)) === 1) return true;
      return false;
    });
    if (awfulMoves.length > 0) {
      const pick = awfulMoves[Math.floor(Math.random() * awfulMoves.length)];
      const fromKey = makeSquare(pick.from);
      const toKey = makeSquare(pick.to);
      const piece = pos.board.get(pick.from)!;
      return {
        from: fromKey,
        to: toKey,
        promotion: pick.promotion,
        thoughtOutLoudEl: `Χαχα, παίζω το ${PIECE_NAME_EL[piece.role].nom} στο ${speakableSquareEl(toKey, coordMode)} χωρίς να με νοιάζει το κέντρο! Πώς θα με τιμωρήσεις με το C-D-C;`,
      };
    }
  }

  // Score every legal move with depth 2 search (fast & non-blocking on mobile phones)
  const depth = difficulty === 'strong' ? 2 : 1;
  const scored = moves.map((m) => {
    const next = pos.clone();
    next.play(m);
    let score = -negamax(next, depth, -99999, 99999, -colorMult);

    // Endgame K+Q defender prefers running toward the center (or edges gently)
    if (persona === 'endgame_bot' && pos.board[botColor].size() === 1) {
      const kf = squareFile(m.to);
      const kr = squareRank(m.to);
      const centerDist = Math.abs(kf - 3.5) + Math.abs(kr - 3.5);
      score += Math.round((7 - centerDist) * 18);
    }

    return { move: m, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Human-like top-k softmax sampling so games feel varied and natural (never robotic)
  let chosen = scored[0].move;
  if (persona === 'adaptive_bot' && scored.length > 1) {
    const poolSize = difficulty === 'gentle' ? Math.min(4, scored.length) : difficulty === 'club_kid' ? Math.min(2, scored.length) : 1;
    // Never intentionally throw a Queen for free, stay honest like a real material-odds coach (Doc Section 7.2)
    const topScore = scored[0].score;
    const reasonable = scored
      .slice(0, poolSize)
      .filter((s) => topScore - s.score <= (difficulty === 'gentle' ? 95 : 40));
    chosen = reasonable[Math.floor(Math.random() * reasonable.length)]?.move ?? scored[0].move;
  }

  const fromKey = makeSquare(chosen.from);
  const movingPiece = pos.board.get(chosen.from)!;
  let visualToKey = makeSquare(chosen.to);
  if (movingPiece.role === 'king' && Math.abs(squareFile(chosen.to) - squareFile(chosen.from)) > 1) {
    const rank = squareRank(chosen.from);
    const targetFile = squareFile(chosen.to) > squareFile(chosen.from) ? 6 : 2;
    visualToKey = makeSquare((rank * 8 + targetFile) as Square);
  }

  const sim = applyStandardMove(fen, fromKey, visualToKey, chosen.promotion);
  const thoughtOutLoudEl = sim
    ? formatThoughtOutLoud(
        sim.fen,
        movingPiece.role,
        fromKey,
        visualToKey,
        botColor,
        sim.captured,
        sim.isCheck,
        coordMode
      )
    : `Έπαιξα στο ${speakableSquareEl(visualToKey, coordMode)}.`;

  return {
    from: fromKey,
    to: visualToKey,
    promotion: chosen.promotion,
    thoughtOutLoudEl,
  };
}

/**
 * AI Opponent for kingless Mini-Games (Pawn Wars & Piece vs. Pawns)
 */
export function chooseMiniGameBotMove(fen: string): { from: string; to: string } | null {
  const dests = getMiniGameDests(fen);
  const state = parseMiniGameFen(fen);
  if (!state || dests.size === 0) return null;

  const candidates: Array<{ from: string; to: string; score: number }> = [];
  for (const [from, targets] of dests.entries()) {
    for (const to of targets) {
      const sim = applyMiniGameMove(fen, from, to);
      if (!sim) continue;
      let score = Math.random() * 12;
      if (sim.promoted) score += 500;
      if (sim.captured) score += PIECE_VALUES[sim.captured] * 40;
      if (sim.landedOnAttacked) score -= 35;
      // Encourage pawns advancing
      const rank = Number(to[1]);
      score += state.turn === 'black' ? (8 - rank) * 6 : rank * 6;
      candidates.push({ from, to, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0] ? { from: candidates[0].from, to: candidates[0].to } : null;
}

/**
 * Quick static material+tactical score from White's POV (used silently by Detective Analyzer — NEVER shown as an eval bar!)
 */
export function silentEvaluatePosition(fen: string): number {
  const pos = loadChessPosition(fen);
  if (!pos) return 0;
  const colorMult = pos.turn === 'white' ? 1 : -1;
  return colorMult * negamax(pos, 2, -99999, 99999, colorMult);
}
