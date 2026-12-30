import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chessground } from '@lichess-org/chessground';
import type { Api } from '@lichess-org/chessground/api';
import type { Key } from '@lichess-org/chessground/types';
import type { Role } from 'chessops';
import { parseSquare } from 'chessops';
import type { BoardOverlayConfig } from '../data/curriculum';
import {
  analyzeSquareControl,
  analyzeKqBoxMethod,
  analyzeRuleOfSquare,
  analyzeKingPawnEndgame,
} from '../chess/pedagogicalCoach';
import { isPromotionMove, loadChessPosition } from '../chess/boardEngine';
import { PIECE_NAME_EL, speakableSquareEl } from '../data/glossary';
import { useFamilyStore } from '../store/useFamilyStore';

export interface ChessBoardViewProps {
  fen: string;
  orientation?: 'white' | 'black';
  dests?: Map<string, string[]>;
  turnColor?: 'white' | 'black';
  movableColor?: 'white' | 'black' | 'both' | undefined;
  lastMove?: [string, string];
  check?: boolean;
  inputMode?: 'tap' | 'tap_and_drag';
  overlays?: BoardOverlayConfig;
  viewOnly?: boolean;
  fideKingFirstCheck?: boolean;
  showSideHeader?: boolean;
  onMove?: (from: string, to: string, promotion?: Role) => void;
  onSquareTap?: (square: string) => void;
  onKingFirstWarning?: () => void;
}

const FILES_WHITE = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS_WHITE = [8, 7, 6, 5, 4, 3, 2, 1];

function squareToCoords(square: string, orientation: 'white' | 'black'): { x: number; y: number } {
  const file = square.charCodeAt(0) - 97; // 0..7
  const rank = Number(square[1]) - 1; // 0..7
  const col = orientation === 'white' ? file : 7 - file;
  const row = orientation === 'white' ? 7 - rank : rank;
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

const OVERLAY_COLORS: Record<string, { fill: string; stroke: string }> = {
  green: { fill: 'rgba(34, 197, 94, 0.22)', stroke: '#15803d' },
  gold: { fill: 'rgba(250, 204, 21, 0.28)', stroke: '#b45309' },
  red: { fill: 'rgba(239, 68, 68, 0.20)', stroke: '#dc2626' },
  blue: { fill: 'rgba(59, 130, 246, 0.22)', stroke: '#1d4ed8' },
};

export const ChessBoardView: React.FC<ChessBoardViewProps> = ({
  fen,
  orientation = 'white',
  dests,
  turnColor = 'white',
  movableColor = 'white',
  lastMove,
  check = false,
  inputMode = 'tap',
  overlays,
  viewOnly = false,
  fideKingFirstCheck = false,
  showSideHeader = true,
  onMove,
  onSquareTap,
  onKingFirstWarning,
}) => {
  const coordinateVoiceMode = useFamilyStore((s) => s.profile.coordinateVoiceMode);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cgRef = useRef<Api | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: string; to: string } | null>(null);
  const [inspectedSquare, setInspectedSquare] = useState<string | null>(null);
  const [userShowGridCoords, setUserShowGridCoords] = useState(false);

  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const onSquareTapRef = useRef(onSquareTap);
  onSquareTapRef.current = onSquareTap;
  const onKingFirstRef = useRef(onKingFirstWarning);
  onKingFirstRef.current = onKingFirstWarning;
  const fenRef = useRef(fen);
  fenRef.current = fen;
  const fideCheckRef = useRef(fideKingFirstCheck);
  fideCheckRef.current = fideKingFirstCheck;

  // Reset inspected square whenever position changes cleanly
  useEffect(() => {
    setInspectedSquare(null);
  }, [fen]);

  useEffect(() => {
    if (!containerRef.current) return;
    const api = Chessground(containerRef.current, {
      fen,
      orientation,
      // Disable chessground's internal coordinates — we render a dedicated, unclipped
      // high-contrast outer frame with centered a–h & 1–8 labels for mobile clarity!
      coordinates: false,
      animation: { enabled: true, duration: 200 },
      draggable: {
        enabled: inputMode === 'tap_and_drag',
        showGhost: true,
      },
      selectable: { enabled: true },
      highlight: { lastMove: true, check: true },
      viewOnly,
      events: {
        select: (key) => {
          setInspectedSquare(key);
          onSquareTapRef.current?.(key);
          if (fideCheckRef.current && (key === 'h1' || key === 'a1' || key === 'h8' || key === 'a8')) {
            onKingFirstRef.current?.();
          }
        },
      },
      movable: {
        free: false,
        color: viewOnly ? undefined : movableColor,
        showDests: true,
        events: {
          after: (orig, dest) => {
            setInspectedSquare(dest);
            if (isPromotionMove(fenRef.current, orig, dest)) {
              setPendingPromo({ from: orig, to: dest });
            } else {
              onMoveRef.current?.(orig, dest);
            }
          },
        },
      },
    });
    cgRef.current = api;
    return () => {
      api.destroy();
      cgRef.current = null;
    };
  }, []);

  useEffect(() => {
    const api = cgRef.current;
    if (!api) return;
    const cgDests = new Map<Key, Key[]>();
    if (dests) {
      dests.forEach((targets, from) => {
        cgDests.set(from as Key, targets as Key[]);
      });
    }

    api.set({
      fen,
      orientation,
      turnColor,
      check,
      lastMove: lastMove ? [lastMove[0] as Key, lastMove[1] as Key] : undefined,
      viewOnly,
      draggable: {
        enabled: inputMode === 'tap_and_drag',
        showGhost: true,
      },
      movable: {
        free: false,
        color: viewOnly ? undefined : movableColor,
        dests: cgDests,
        showDests: true,
      },
    });
  }, [fen, orientation, dests, turnColor, movableColor, lastMove, check, viewOnly, inputMode]);

  // Describe tapped square & piece in friendly Greek so the child learns to read any position
  const inspectedInfo = useMemo(() => {
    if (!inspectedSquare) return null;
    const spoken = speakableSquareEl(inspectedSquare, coordinateVoiceMode);
    const pos = loadChessPosition(fen);
    const sq = parseSquare(inspectedSquare);
    const piece = pos && sq !== undefined ? pos.board.get(sq) : undefined;
    if (!piece) {
      return `${inspectedSquare} («${spoken}»)`;
    }
    const colorWord = piece.color === 'white' ? 'Λευκό' : 'Μαύρο';
    const pieceName = PIECE_NAME_EL[piece.role]?.nom ?? '';
    return `${inspectedSquare} («${spoken}») • ${colorWord}: ${pieceName}`;
  }, [inspectedSquare, fen, coordinateVoiceMode]);

  const showSquareLabels = Boolean(overlays?.showAllSquareLabels || userShowGridCoords);
  const files = orientation === 'white' ? FILES_WHITE : [...FILES_WHITE].reverse();
  const ranks = orientation === 'white' ? RANKS_WHITE : [...RANKS_WHITE].reverse();

  // Highlight active file & rank on the wooden frame when child taps a square or lesson teaches coordinates
  const activeFiles = new Set<string>([
    ...(overlays?.highlightFiles ?? []),
    ...(inspectedSquare ? [inspectedSquare[0]] : []),
  ]);
  const activeRanks = new Set<number>([
    ...(overlays?.highlightRanks ?? []),
    ...(inspectedSquare ? [Number(inspectedSquare[1])] : []),
  ]);

  // Compute deterministic geometric overlays
  const countReport = overlays?.countTargetSquare
    ? analyzeSquareControl(fen, overlays.countTargetSquare, 'white')
    : null;
  const kqBox = overlays?.showKqBox ? analyzeKqBoxMethod(fen, 'white') : null;
  const squareRule = overlays?.showRuleOfSquare ? analyzeRuleOfSquare(fen, 'white') : null;
  const kpInfo = overlays?.showKeySquares ? analyzeKingPawnEndgame(fen, 'white') : null;

  const sideLabel =
    movableColor === 'both'
      ? '⚪⚫ Παίζετε και οι δύο'
      : orientation === 'black'
        ? '⚫ Παίζεις με τα Μαύρα'
        : '⚪ Παίζεις με τα Λευκά';

  return (
    <div className="w-full max-w-[440px] mx-auto space-y-1.5">
      {/* Compact Child-Friendly Board Info Strip: Who you play + Live Square Reader + a1 Grid Toggle */}
      {showSideHeader && (
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-stone-200 text-[11px] font-black text-[#1b4332] shadow-2xs truncate">
            {inspectedInfo ? `📍 ${inspectedInfo}` : sideLabel}
          </span>
          <button
            type="button"
            onClick={() => setUserShowGridCoords((v) => !v)}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition active:scale-95 ${
              showSquareLabels
                ? 'bg-amber-400 text-[#1b4332] border-amber-500 shadow-2xs'
                : 'bg-white text-stone-600 border-stone-200'
            }`}
            aria-label="Εμφάνιση συντεταγμένων σε κάθε τετράγωνο"
          >
            {showSquareLabels ? '🗺️ a1–h8: ON' : '🗺️ a1–h8'}
          </button>
        </div>
      )}

      {/* High-Contrast Framed Chessboard with Dedicated Unclipped 1–8 & a–h Coordinate Rails */}
      <div className="skaki-board-wrap rounded-2xl bg-[#244c38] p-1.5 shadow-lg ring-2 ring-[#d8ccb8]">
        <div className="flex items-stretch">
          {/* Left Rank Rail (1–8): High-contrast cream on deep forest, never overlapped by pieces */}
          <div
            className="w-5 sm:w-6 shrink-0 grid grid-rows-8 select-none pr-0.5"
            aria-hidden="true"
          >
            {ranks.map((r) => {
              const lit = activeRanks.has(r);
              return (
                <div
                  key={r}
                  className={`flex items-center justify-center text-[12px] sm:text-[13px] font-black rounded-md transition-colors ${
                    lit ? 'bg-amber-400 text-[#1b4332]' : 'text-[#fef3c7]'
                  }`}
                >
                  {r}
                </div>
              );
            })}
          </div>

          {/* 8x8 Interactive Board + Non-Obscuring Pedagogical SVG Layer */}
          <div className="relative flex-1 aspect-square">
            <div ref={containerRef} className="w-full h-full" />

            <svg
              viewBox="0 0 800 800"
              className="pointer-events-none absolute inset-0 w-full h-full z-20 rounded-[10px]"
              aria-hidden="true"
            >
              <defs>
                <marker id="arrow-green" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#15803d" />
                </marker>
                <marker id="arrow-gold" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#d97706" />
                </marker>
                <marker id="arrow-red" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#dc2626" />
                </marker>
                <marker id="arrow-blue" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#2563eb" />
                </marker>
              </defs>

              {/* Highlighted Vertical Files / Streets (a–h) for Lesson 0 */}
              {overlays?.highlightFiles?.map((file) => {
                const fileIdx = file.charCodeAt(0) - 97;
                const col = orientation === 'white' ? fileIdx : 7 - fileIdx;
                return (
                  <rect
                    key={`file-${file}`}
                    x={col * 100 + 3}
                    y={3}
                    width={94}
                    height={794}
                    rx={12}
                    fill="rgba(59, 130, 246, 0.16)"
                    stroke="#2563eb"
                    strokeWidth="5"
                    strokeDasharray="12 8"
                  />
                );
              })}

              {/* Highlighted Horizontal Ranks / Floors (1–8) for Lesson 0 */}
              {overlays?.highlightRanks?.map((rank) => {
                const row = orientation === 'white' ? 8 - rank : rank - 1;
                return (
                  <rect
                    key={`rank-${rank}`}
                    x={3}
                    y={row * 100 + 3}
                    width={794}
                    height={94}
                    rx={12}
                    fill="rgba(245, 158, 11, 0.18)"
                    stroke="#d97706"
                    strokeWidth="5"
                    strokeDasharray="12 8"
                  />
                );
              })}

              {/* Optional Per-Square Address Grid (a1..h8) for learning to read positions */}
              {showSquareLabels &&
                ranks.map((r, rowIdx) =>
                  files.map((f, colIdx) => {
                    const isLight = (rowIdx + colIdx) % 2 === 0;
                    return (
                      <text
                        key={`sq-${f}${r}`}
                        x={colIdx * 100 + 10}
                        y={rowIdx * 100 + 24}
                        fill={isLight ? '#244c38' : '#fef9e7'}
                        fontSize="19"
                        fontWeight="900"
                        opacity="0.72"
                      >
                        {f}
                        {r}
                      </text>
                    );
                  })
                )}

              {/* Rule of the Square translucent golden zone */}
              {squareRule &&
                squareRule.squareSquares.map((sq) => {
                  const c = squareToCoords(sq, orientation);
                  return (
                    <rect
                      key={`ros-${sq}`}
                      x={c.x - 47}
                      y={c.y - 47}
                      width={94}
                      height={94}
                      rx={8}
                      fill="rgba(250, 204, 21, 0.22)"
                      stroke="#d97706"
                      strokeWidth="3"
                      strokeDasharray="8 6"
                    />
                  );
                })}

              {/* K+Q Box Method Cage + STOP Badge */}
              {kqBox && (() => {
                const minCol = orientation === 'white' ? kqBox.boxMinFile : 7 - kqBox.boxMaxFile;
                const maxCol = orientation === 'white' ? kqBox.boxMaxFile : 7 - kqBox.boxMinFile;
                const minRow = orientation === 'white' ? 7 - kqBox.boxMaxRank : kqBox.boxMinRank;
                const maxRow = orientation === 'white' ? 7 - kqBox.boxMinRank : kqBox.boxMaxRank;
                const qPos = squareToCoords(kqBox.queenSquare, orientation);
                return (
                  <g>
                    <rect
                      x={minCol * 100 + 6}
                      y={minRow * 100 + 6}
                      width={(maxCol - minCol + 1) * 100 - 12}
                      height={(maxRow - minRow + 1) * 100 - 12}
                      rx={14}
                      fill="rgba(59, 130, 246, 0.12)"
                      stroke="#2563eb"
                      strokeWidth="6"
                      strokeDasharray="14 8"
                    />
                    {kqBox.stopRuleTriggered && (
                      <g transform={`translate(${qPos.x}, ${Math.max(24, qPos.y - 44)})`}>
                        <rect x="-46" y="-14" width="92" height="26" rx="13" fill="#dc2626" stroke="#fff" strokeWidth="3" />
                        <text x="0" y="5" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="900">
                          ΣΤΟΠ!
                        </text>
                      </g>
                    )}
                  </g>
                );
              })()}

              {/* Key Squares Golden Stars + Opposition Bridge */}
              {kpInfo &&
                kpInfo.keySquares.map((sq) => {
                  const c = squareToCoords(sq, orientation);
                  return (
                    <g key={`key-${sq}`} transform={`translate(${c.x}, ${c.y})`}>
                      <circle r="32" fill="rgba(250, 204, 21, 0.30)" stroke="#d97706" strokeWidth="4" />
                      <text x="0" y="9" textAnchor="middle" fontSize="28">
                        ⭐
                      </text>
                    </g>
                  );
                })}
              {kpInfo && kpInfo.hasOpposition && kpInfo.whiteKingSquare && kpInfo.blackKingSquare && (() => {
                const w = squareToCoords(kpInfo.whiteKingSquare, orientation);
                const b = squareToCoords(kpInfo.blackKingSquare, orientation);
                return (
                  <line
                    x1={w.x}
                    y1={w.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="#7c3aed"
                    strokeWidth="8"
                    strokeDasharray="10 8"
                    opacity="0.85"
                  />
                );
              })()}

              {/* Explicit square highlights & crisp corner badges (never obscures piece crown) */}
              {overlays?.highlightSquares?.map((h) => {
                const c = squareToCoords(h.square, orientation);
                const pal = OVERLAY_COLORS[h.color] || OVERLAY_COLORS.gold;
                const badgeY = c.y < 100 ? c.y + 42 : c.y - 44;
                return (
                  <g key={`hl-${h.square}`}>
                    <rect
                      x={c.x - 45}
                      y={c.y - 45}
                      width={90}
                      height={90}
                      rx={12}
                      fill={pal.fill}
                      stroke={pal.stroke}
                      strokeWidth="6"
                    />
                    {h.label && (
                      <g transform={`translate(${c.x}, ${badgeY})`}>
                        <rect
                          x="-48"
                          y="-13"
                          width="96"
                          height="24"
                          rx="12"
                          fill={pal.stroke}
                          stroke="#ffffff"
                          strokeWidth="2.5"
                        />
                        <text x="0" y="4" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="900">
                          {h.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Pulsing Golden Piece Halo for Level 2 Stuck-Child Help */}
              {overlays?.pulsePieceSquare && (() => {
                const c = squareToCoords(overlays.pulsePieceSquare, orientation);
                const badgeY = c.y < 100 ? c.y + 44 : c.y - 46;
                return (
                  <g>
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r="44"
                      fill="rgba(250, 204, 21, 0.24)"
                      stroke="#f59e0b"
                      className="animate-ring-pop"
                    />
                    <g transform={`translate(${c.x}, ${badgeY})`}>
                      <rect x="-48" y="-13" width="96" height="26" rx="13" fill="#f59e0b" stroke="#fff" strokeWidth="2.5" />
                      <text x="0" y="5" textAnchor="middle" fill="#1b4332" fontSize="15" fontWeight="900">
                        👆 Πάτα!
                      </text>
                    </g>
                  </g>
                );
              })()}

              {/* Paper-Dot En Passant Yellow Circle */}
              {overlays?.paperDotSquare && (() => {
                const c = squareToCoords(overlays.paperDotSquare, orientation);
                return (
                  <g transform={`translate(${c.x}, ${c.y})`}>
                    <circle r="34" fill="#fde047" stroke="#ca8a04" strokeWidth="6" opacity="0.95" />
                    <circle r="14" fill="#fef08a" />
                  </g>
                );
              })()}

              {/* Back-Rank Escape Window / Παράθυρο */}
              {overlays?.windowSquare && (() => {
                const c = squareToCoords(overlays.windowSquare, orientation);
                return (
                  <g transform={`translate(${c.x}, ${c.y})`}>
                    <rect x="-38" y="-38" width="76" height="76" rx="14" fill="rgba(56, 189, 248, 0.28)" stroke="#0284c7" strokeWidth="5" />
                    <text x="0" y="10" textAnchor="middle" fontSize="34">
                      🪟
                    </text>
                  </g>
                );
              })()}

              {/* Counting Attackers & Defenders X-Ray Rays + Count Badge */}
              {countReport && (() => {
                const target = squareToCoords(countReport.targetSquare, orientation);
                return (
                  <g>
                    {countReport.attackers.map((a) => {
                      const from = squareToCoords(a.square, orientation);
                      return (
                        <line
                          key={`atk-${a.square}`}
                          x1={from.x}
                          y1={from.y}
                          x2={target.x}
                          y2={target.y}
                          stroke="#16a34a"
                          strokeWidth={a.isXray ? '6' : '9'}
                          strokeDasharray={a.isXray ? '12 8' : undefined}
                          opacity="0.85"
                          markerEnd="url(#arrow-green)"
                        />
                      );
                    })}
                    {countReport.defenders.map((d) => {
                      const from = squareToCoords(d.square, orientation);
                      return (
                        <line
                          key={`def-${d.square}`}
                          x1={from.x}
                          y1={from.y}
                          x2={target.x}
                          y2={target.y}
                          stroke="#dc2626"
                          strokeWidth={d.isXray ? '6' : '8'}
                          strokeDasharray={d.isXray ? '12 8' : undefined}
                          opacity="0.75"
                          markerEnd="url(#arrow-red)"
                        />
                      );
                    })}
                    <g transform={`translate(${target.x}, ${Math.max(24, target.y - 44)})`}>
                      <rect x="-54" y="-15" width="108" height="28" rx="14" fill="#1b4332" stroke="#fff" strokeWidth="3" />
                      <text x="0" y="4" textAnchor="middle" fill="#ffd166" fontSize="16" fontWeight="900">
                        ⚔ {countReport.attackerCount} vs 🛡 {countReport.defenderCount}
                      </text>
                    </g>
                  </g>
                );
              })()}

              {/* Instructional Arrows */}
              {overlays?.arrows?.map((ar, idx) => {
                const f = squareToCoords(ar.from, orientation);
                const t = squareToCoords(ar.to, orientation);
                const stroke = OVERLAY_COLORS[ar.color]?.stroke || '#15803d';
                return (
                  <line
                    key={`ar-${idx}`}
                    x1={f.x}
                    y1={f.y}
                    x2={t.x}
                    y2={t.y}
                    stroke={stroke}
                    strokeWidth="12"
                    strokeLinecap="round"
                    opacity="0.85"
                    markerEnd={`url(#arrow-${ar.color})`}
                  />
                );
              })}
            </svg>

            {/* Child-friendly Promotion / Underpromotion Piece Chooser */}
            {pendingPromo && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 rounded-[10px] p-4">
                <div className="bg-[#faf6ee] border-2 border-[#1b4332] rounded-2xl p-4 shadow-2xl w-full max-w-[300px] text-center">
                  <p className="text-base font-extrabold text-[#1b4332] mb-1">
                    Προαγωγή! Διάλεξε κομμάτι:
                  </p>
                  <p className="text-xs text-slate-600 mb-3">
                    Μπορείς να βγάλεις και 2η Βασίλισσα ή Ίππο!
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        { role: 'queen', label: 'Βασίλισσα', icon: '♕' },
                        { role: 'knight', label: 'Ίππος', icon: '♘' },
                        { role: 'rook', label: 'Πύργος', icon: '♖' },
                        { role: 'bishop', label: 'Αξιωματικός', icon: '♗' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.role}
                        type="button"
                        onClick={() => {
                          const p = pendingPromo;
                          setPendingPromo(null);
                          onMove?.(p.from, p.to, opt.role);
                        }}
                        className="flex flex-col items-center justify-center gap-0.5 py-3 rounded-xl bg-white border-2 border-emerald-200 active:scale-95 hover:border-emerald-600 shadow-sm"
                      >
                        <span className="text-3xl leading-none">{opt.icon}</span>
                        <span className="text-sm font-bold text-[#1b4332]">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom File Rail (a–h): Centered to the exact pixel under every column, never clipped */}
        <div className="flex pt-0.5 select-none" aria-hidden="true">
          <div className="w-5 sm:w-6 shrink-0" />
          <div className="flex-1 grid grid-cols-8">
            {files.map((f) => {
              const lit = activeFiles.has(f);
              return (
                <div
                  key={f}
                  className={`h-5 flex items-center justify-center text-[12px] sm:text-[13px] font-black rounded-md transition-colors ${
                    lit ? 'bg-amber-400 text-[#1b4332]' : 'text-[#fef3c7]'
                  }`}
                >
                  {f}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
