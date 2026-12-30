import React, { useEffect, useRef, useState } from 'react';
import { Chessground } from '@lichess-org/chessground';
import type { Api } from '@lichess-org/chessground/api';
import type { Key } from '@lichess-org/chessground/types';
import type { Role } from 'chessops';
import type { BoardOverlayConfig } from '../data/curriculum';
import {
  analyzeSquareControl,
  analyzeKqBoxMethod,
  analyzeRuleOfSquare,
  analyzeKingPawnEndgame,
} from '../chess/pedagogicalCoach';
import { isPromotionMove } from '../chess/boardEngine';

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
  onMove?: (from: string, to: string, promotion?: Role) => void;
  onSquareTap?: (square: string) => void;
  onKingFirstWarning?: () => void;
}

function squareToCoords(square: string, orientation: 'white' | 'black'): { x: number; y: number } {
  const file = square.charCodeAt(0) - 97; // 0..7
  const rank = Number(square[1]) - 1; // 0..7
  const col = orientation === 'white' ? file : 7 - file;
  const row = orientation === 'white' ? 7 - rank : rank;
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

const OVERLAY_COLORS: Record<string, { fill: string; stroke: string }> = {
  green: { fill: 'rgba(34, 197, 94, 0.34)', stroke: '#15803d' },
  gold: { fill: 'rgba(250, 204, 21, 0.42)', stroke: '#b45309' },
  red: { fill: 'rgba(239, 68, 68, 0.36)', stroke: '#b91c1c' },
  blue: { fill: 'rgba(59, 130, 246, 0.32)', stroke: '#1d4ed8' },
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
  onMove,
  onSquareTap,
  onKingFirstWarning,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cgRef = useRef<Api | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: string; to: string } | null>(null);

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

  useEffect(() => {
    if (!containerRef.current) return;
    const api = Chessground(containerRef.current, {
      fen,
      orientation,
      coordinates: true,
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

  // Compute deterministic geometric overlays
  const countReport = overlays?.countTargetSquare
    ? analyzeSquareControl(fen, overlays.countTargetSquare, 'white')
    : null;
  const kqBox = overlays?.showKqBox ? analyzeKqBoxMethod(fen, 'white') : null;
  const squareRule = overlays?.showRuleOfSquare ? analyzeRuleOfSquare(fen, 'white') : null;
  const kpInfo = overlays?.showKeySquares ? analyzeKingPawnEndgame(fen, 'white') : null;

  return (
    <div className="relative w-full max-w-[440px] mx-auto aspect-square skaki-board-wrap">
      <div ref={containerRef} className="w-full h-full" />

      {/* Synchronized Custom Pedagogical SVG Overlay Layer (pointer-events-none so board touch stays 60fps!) */}
      <svg
        viewBox="0 0 800 800"
        className="pointer-events-none absolute inset-0 w-full h-full z-20 rounded-[14px]"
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

        {/* Rule of the Square translucent golden zone (Doc Section 6.2) */}
        {squareRule &&
          squareRule.squareSquares.map((sq) => {
            const c = squareToCoords(sq, orientation);
            return (
              <rect
                key={`ros-${sq}`}
                x={c.x - 48}
                y={c.y - 48}
                width={96}
                height={96}
                rx={8}
                fill="rgba(250, 204, 21, 0.28)"
                stroke="#d97706"
                strokeWidth="3"
                strokeDasharray="8 6"
              />
            );
          })}

        {/* K+Q Box Method Cage + STOP Badge (Doc Section 6.1) */}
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
                fill="rgba(59, 130, 246, 0.14)"
                stroke="#2563eb"
                strokeWidth="6"
                strokeDasharray="14 8"
              />
              {kqBox.stopRuleTriggered && (
                <g transform={`translate(${qPos.x}, ${qPos.y - 34})`}>
                  <rect x="-46" y="-18" width="92" height="30" rx="15" fill="#dc2626" stroke="#fff" strokeWidth="3" />
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="18"
                    fontWeight="900"
                  >
                    ΣΤΟΠ!
                  </text>
                </g>
              )}
            </g>
          );
        })()}

        {/* Key Squares Golden Stars + Opposition Bridge (Doc Section 6.2) */}
        {kpInfo &&
          kpInfo.keySquares.map((sq) => {
            const c = squareToCoords(sq, orientation);
            return (
              <g key={`key-${sq}`} transform={`translate(${c.x}, ${c.y})`}>
                <circle r="32" fill="rgba(250, 204, 21, 0.35)" stroke="#d97706" strokeWidth="4" />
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

        {/* Explicit square highlights & badges */}
        {overlays?.highlightSquares?.map((h) => {
          const c = squareToCoords(h.square, orientation);
          const pal = OVERLAY_COLORS[h.color] || OVERLAY_COLORS.gold;
          return (
            <g key={`hl-${h.square}`}>
              <rect
                x={c.x - 46}
                y={c.y - 46}
                width={92}
                height={92}
                rx={12}
                fill={pal.fill}
                stroke={pal.stroke}
                strokeWidth="5"
              />
              {h.label && (
                <g transform={`translate(${c.x}, ${c.y - 34})`}>
                  <rect x="-46" y="-14" width="92" height="24" rx="12" fill={pal.stroke} />
                  <text x="0" y="3" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="800">
                    {h.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Paper-Dot En Passant Yellow Circle (Doc Section 3.4!) */}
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
              <rect x="-38" y="-38" width="76" height="76" rx="14" fill="rgba(56, 189, 248, 0.35)" stroke="#0284c7" strokeWidth="5" />
              <text x="0" y="10" textAnchor="middle" fontSize="34">
                🪟
              </text>
            </g>
          );
        })()}

        {/* Counting Attackers & Defenders X-Ray Rays + Count Badge ("The Count") */}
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
              <g transform={`translate(${target.x}, ${target.y - 36})`}>
                <rect x="-54" y="-17" width="108" height="32" rx="16" fill="#1b4332" stroke="#fff" strokeWidth="3" />
                <text x="0" y="4" textAnchor="middle" fill="#ffd166" fontSize="18" fontWeight="900">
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
              opacity="0.82"
              markerEnd={`url(#arrow-${ar.color})`}
            />
          );
        })}
      </svg>

      {/* Child-friendly Promotion / Underpromotion Piece Chooser */}
      {pendingPromo && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 rounded-[14px] p-4">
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
  );
};
