import { describe, expect, it } from 'vitest';
import {
  applyStandardMove,
  applyUciMove,
  applyMiniGameMove,
  getLegalDestsMap,
  getMiniGameDests,
  isFideDeadPosition,
  loadChessPosition,
} from './boardEngine';
import {
  analyzeSquareControl,
  analyzeKqBoxMethod,
  analyzeRuleOfSquare,
  analyzeKingPawnEndgame,
  detectMoveMotif,
} from './pedagogicalCoach';
import { CURRICULUM_LESSONS } from '../data/curriculum';
import { CURATED_PUZZLES } from '../data/puzzles';
import { speakableSquareEl } from '../data/glossary';

describe('FIDE Special Rules & Handbook Edge Cases', () => {
  it('supports Short & Long Castling with standard 2-square King notation', () => {
    const shortRes = applyStandardMove('4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1', 'e1', 'g1');
    expect(shortRes?.valid).toBe(true);
    expect(shortRes?.isCastling).toBe(true);
    expect(shortRes?.uci).toBe('e1g1');

    const longRes = applyStandardMove('4k3/8/8/8/8/8/PPP5/R3K3 w Q - 0 1', 'e1', 'c1');
    expect(longRes?.valid).toBe(true);
    expect(longRes?.isCastling).toBe(true);
    expect(longRes?.uci).toBe('e1c1');
  });

  it('forbids castling through check but ALLOWS queenside castling when b1 is attacked', () => {
    // Bishop on c4 attacks f1 -> short castling illegal
    const throughCheck = applyStandardMove('4k3/8/8/8/2b5/8/6PP/4K2R w K - 0 1', 'e1', 'g1');
    expect(throughCheck).toBeNull();

    // Black Rook on b8 attacks b1 (Rook transit square, NOT King) -> queenside castling LEGAL!
    const rookTransit = applyStandardMove('1r2k3/8/8/8/8/8/P1P5/R3K3 w Q - 0 1', 'e1', 'c1');
    expect(rookTransit?.valid).toBe(true);
    expect(rookTransit?.isCastling).toBe(true);
  });

  it('enforces En Passant immediately after d7-d5 and expires after 1 turn', () => {
    const afterSprint = applyUciMove('7k/3p4/8/4P3/8/8/8/K7 b - - 0 1', 'd7d5');
    expect(afterSprint?.valid).toBe(true);
    const epCapture = applyStandardMove(afterSprint!.fen, 'e5', 'd6');
    expect(epCapture?.valid).toBe(true);
    expect(epCapture?.isEnPassant).toBe(true);

    // If White plays Kb1 instead, En Passant expires
    const skip = applyStandardMove(afterSprint!.fen, 'a1', 'b1');
    const blackReply = applyStandardMove(skip!.fen, 'h8', 'g8');
    const lateEp = applyStandardMove(blackReply!.fen, 'e5', 'd6');
    expect(lateEp).toBeNull();
  });

  it('implements exact FIDE Article 5.2.2 Dead Position (K+2N is NOT automatic draw)', () => {
    expect(isFideDeadPosition(loadChessPosition('4k3/8/8/8/8/8/8/4KB2 w - - 0 1')!)).toBe(true);
    expect(isFideDeadPosition(loadChessPosition('4k3/8/8/8/8/8/8/4KN2 w - - 0 1')!)).toBe(true);
    expect(isFideDeadPosition(loadChessPosition('4k3/8/8/8/8/8/8/3KNN2 w - - 0 1')!)).toBe(false);
  });

  it('supports kingless mini-games (Pawn Wars & Rook vs 3 Pawns)', () => {
    const pawnWarsFen = '8/2pppp2/8/8/8/8/2PPPP2/8 w - - 0 1';
    const dests = getMiniGameDests(pawnWarsFen);
    expect(dests.get('c2')).toContain('c4');
    const moved = applyMiniGameMove(pawnWarsFen, 'c2', 'c4');
    expect(moved?.fen).toContain('2P5');
  });
});

describe('Deterministic Pedagogical Coach & Bilingual Coordinates', () => {
  it('detects X-ray attackers & least valuable attacker first (The Count)', () => {
    const report = analyzeSquareControl(
      '4r1k1/5ppp/2n5/4p3/8/5N2/4QPPP/4R1K1 w - - 0 1',
      'e5',
      'white'
    );
    expect(report.attackerCount).toBe(3); // Knight f3, Queen e2, X-ray Rook e1!
    expect(report.defenderCount).toBe(2); // Knight c6, Rook e8
    expect(report.leastValuableAttacker?.role).toBe('knight');
  });

  it('triggers K+Q Stop Rule when enemy King touches the edge', () => {
    const box = analyzeKqBoxMethod('3k4/5Q2/8/8/4K3/8/8/8 w - - 0 1', 'white');
    expect(box?.stopRuleTriggered).toBe(true);
  });

  it('applies Rule of the Square 2nd-rank starting-square shift accurately', () => {
    const ros = analyzeRuleOfSquare('8/8/8/1k6/8/8/7P/K7 w - - 0 1', 'white');
    expect(ros?.isStartingRankException).toBe(true);
    expect(ros?.enemyKingInside).toBe(false);
  });

  it('identifies Key Squares and Opposition parity', () => {
    const kp = analyzeKingPawnEndgame('4k3/8/8/3K4/4P3/8/8/8 w - - 0 1', 'white');
    expect(kp.keySquares).toEqual(['d6', 'e6', 'f6']);
    const opp = analyzeKingPawnEndgame('8/3k4/8/3KP3/8/8/8/8 w - - 0 1', 'white');
    expect(opp.hasOpposition).toBe(true);
    expect(opp.oppositionHolder).toBe('black'); // White to move -> Black holds opposition!
  });

  it('detects Knight Royal Fork deterministically', () => {
    const res = applyUciMove('6k1/3q2pp/8/3N4/8/8/5PPP/6K1 w - - 0 1', 'd5f6');
    const motif = detectMoveMotif(res!.fen, 'f6', 'white');
    expect(motif?.motif).toBe('fork');
  });

  it('speaks coordinates in both parent-toggle Greek conventions', () => {
    expect(speakableSquareEl('e4', 'en_letter')).toBe('ι τέσσερα');
    expect(speakableSquareEl('e4', 'el_letter')).toBe('έψιλον τέσσερα');
    expect(speakableSquareEl('f7', 'en_letter')).toBe('εφ επτά');
    expect(speakableSquareEl('f7', 'el_letter')).toBe('ζήτα επτά');
  });
});

describe('Curriculum & Curated Puzzles 100% Move Legality Audit', () => {
  it('validates every move step in CURRICULUM_LESSONS', () => {
    for (const lesson of CURRICULUM_LESSONS) {
      for (const step of lesson.steps) {
        let fen = step.fen;
        expect(loadChessPosition(fen), `Invalid FEN in ${lesson.id}/${step.id}`).not.toBeNull();
        if (step.autoDemoMoveUci) {
          const setupRes = applyUciMove(fen, step.autoDemoMoveUci);
          expect(setupRes?.valid, `Invalid autoDemoMoveUci in ${lesson.id}/${step.id}`).toBe(true);
          fen = setupRes!.fen;
        }
        if (step.type === 'move' && step.expectedUcis) {
          for (const uci of step.expectedUcis) {
            const res = applyUciMove(fen, uci);
            expect(res?.valid, `Illegal expected move ${uci} in ${lesson.id}/${step.id}`).toBe(true);
          }
        }
        expect(getLegalDestsMap(fen)).toBeInstanceOf(Map);
      }
    }
  });

  it('validates every solution line in CURATED_PUZZLES', () => {
    for (const p of CURATED_PUZZLES) {
      let fen = p.fen;
      expect(loadChessPosition(fen), `Invalid FEN in puzzle ${p.id}`).not.toBeNull();
      for (const uci of p.solutionUcis) {
        const res = applyUciMove(fen, uci);
        expect(res?.valid, `Illegal move ${uci} in puzzle ${p.id}`).toBe(true);
        fen = res!.fen;
      }
      if (p.theme === 'mateIn1' || p.theme === 'backRankMate' || p.theme === 'bonusMates') {
        const finalPos = loadChessPosition(fen);
        expect(finalPos?.isCheckmate(), `Puzzle ${p.id} must end in checkmate`).toBe(true);
      }
    }
  });
});
