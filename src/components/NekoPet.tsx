"use client";

import React, { useEffect, useRef, useState } from "react";
import { EyeOff, PawPrint } from "lucide-react";

/**
 * Neko98-inspired Pixel Pet (Obsidian & Crimson Shiba/Hound)
 * Implements the classic Neko state machine:
 * - 8-directional movement with integer deltas (prevents wall flickering)
 * - Idle progression: Sit -> Playful Wag -> Ear Scratch -> Yawn -> Sleep (Zzz) -> Awake (!)
 * - Viewport boundary detection (excluding scrollbars) with wall-digging animation
 * - mousedown click detection to cycle through 5 behavior modes:
 *   0: Chase Cursor, 1: Playful Dodge, 2: Free Roam, 3: Patrol Pace, 4: Fetch Ball
 */

type BehaviorMode = 0 | 1 | 2 | 3 | 4;

type PetState =
  | "STOP"
  | "JARE"
  | "KAKI"
  | "AKUBI"
  | "SLEEP"
  | "AWAKE"
  | "MOVE"
  | "WALL";

const MODE_LABELS: Record<BehaviorMode, string> = {
  0: "Chase Cursor",
  1: "Playful Dodge",
  2: "Free Roam",
  3: "Patrol Pace",
  4: "Fetch Ball",
};

// Palette for our High-Contrast Silver/White & Crimson Husky/Shiba (16x16 pixel grid)
const PALETTE: Record<string, string> = {
  ".": "transparent",
  "K": "#18181B", // Crisp dark outline
  "D": "#D4D4D8", // Bright silver-grey coat (high contrast on #070709)
  "G": "#FFFFFF", // Pure white highlight
  "W": "#F4F4F6", // Off-white muzzle/chest/paws
  "R": "#E50914", // Crimson collar / ball
  "N": "#FF1723", // Bright crimson accent
  "E": "#09090B", // Dark expressive eyes
  "P": "#FB7185", // Tongue / inner ear
};

// 16x16 Pixel Sprites
const SPRITES = {
  // Sitting alert facing front
  sit: [
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "...KDDDDDDDDK...",
    "..KDDWDDDDWDDK..",
    "..KDWEDDDDEWDK..",
    "..KDDDDKKDDDDK..",
    "...KDDWWWWDDK...",
    "....KRRRRRRK....",
    "...KDDWWWWDDK...",
    "...KDDWWWWDDK...",
    "...KDDDDDDDDK...",
    "..KDDKDDDDKDDK..",
    "..KWWK....KWWK..",
    "..KKK......KKK..",
    "................",
  ],
  // Playful tail wag / tongue out
  wag: [
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "...KDDDDDDDDK...",
    "..KDDWDDDDWDDK..",
    "..KDWEDDDDEWDK..",
    "..KDDDDKKDDDDK..",
    "...KDDWPPWDDK...",
    "....KRRRRRRK....",
    "...KDDWWWWDDK.KK",
    "...KDDWWWWDDKGDK",
    "...KDDDDDDDDKDK.",
    "..KDDKDDDDKDDK..",
    "..KWWK....KWWK..",
    "..KKK......KKK..",
    "................",
  ],
  // Scratching ear
  scratch1: [
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "...KDDDDDDDDK...",
    "..KDDWDDDDWDDK..",
    "..KDDKDDDDKDDK..",
    "..KDDDDKKDDDDK..",
    "...KDDWWWWDDK...",
    "....KRRRRRRK....",
    "..KKDDWWWWDDK...",
    ".KWWDDDDDDDDK...",
    "..KKDDDDDDDDK...",
    "...KDKDDDDKDDK..",
    "...KKK....KWWK..",
    "..........KKK...",
    "................",
  ],
  scratch2: [
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "...KDDDDDDDDK...",
    "..KDDWDDDDWDDK..",
    "..KDDKDDDDKDDK..",
    "..KDDDDKKDDDDK..",
    "...KDDWWWWDDK...",
    "....KRRRRRRK....",
    "...KDDWWWWDDK...",
    "..KWWDDDDDDDK...",
    "..KDDDDDDDDDK...",
    "...KDKDDDDKDDK..",
    "...KKK....KWWK..",
    "..........KKK...",
    "................",
  ],
  // Yawn
  yawn: [
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "...KDDDDDDDDK...",
    "..KDDWDDDDWDDK..",
    "..KDDKDDDDKDDK..",
    "..KDDWPPPPWDDK..",
    "...KDDPPPPDDK...",
    "....KRRRRRRK....",
    "...KDDWWWWDDK...",
    "...KDDWWWWDDK...",
    "...KDDDDDDDDK...",
    "..KDDKDDDDKDDK..",
    "..KWWK....KWWK..",
    "..KKK......KKK..",
    "................",
  ],
  // Sleeping curled up (2 frames)
  sleep1: [
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "....KKKKKK......",
    "...KDDDDDDKK....",
    "..KDDKDDKDDDK...",
    "..KDDDDDDDDDDK..",
    ".KDDWDDDDDRRDDK.",
    ".KDDDDDDDDDDDDK.",
    "..KWWWWWWDDDDK..",
    "...KKKKKKKKKK...",
    "................",
    "................",
  ],
  sleep2: [
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    ".....KKKKKK.....",
    "...KKDDDDDDK....",
    "..KDDKDDKDDDK...",
    "..KDDDDDDDDDDK..",
    ".KDDWDDDDDRRDDK.",
    ".KDDDDDDDDDDDDK.",
    "..KWWWWWWDDDDK..",
    "...KKKKKKKKKK...",
    "................",
    "................",
  ],
  // Awake startled
  awake: [
    ".......NN.......",
    ".......NN.......",
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "..KDDWDDDDWDDK..",
    "..KDWEDDDDEWDK..",
    "..KDDDDKKDDDDK..",
    "...KDDWWWWDDK...",
    "....KRRRRRRK....",
    "...KDDWWWWDDK...",
    "...KDDDDDDDDK...",
    "..KDDKDDDDKDDK..",
    "..KWWK....KWWK..",
    "..KKK......KKK..",
    "................",
  ],
  // Running Right (2 frames)
  runR1: [
    "................",
    "................",
    "........KK.KK...",
    ".......KDGKGDK..",
    ".......KDDDDDK..",
    "......KDDDWEDDK.",
    "......KDDDDDDKK.",
    "..KK...KRRRWWK..",
    ".KDGKKKKDDDDK...",
    "..KDDDDDDDDDK...",
    "..KDDDDDDDDDK...",
    "..KDDKKKKDDDK...",
    ".KWWK....KWWK...",
    ".KKK......KKK...",
    "................",
    "................",
  ],
  runR2: [
    "................",
    "................",
    "........KK.KK...",
    ".......KDGKGDK..",
    ".......KDDDDDK..",
    "......KDDDWEDDK.",
    "......KDDDDDDKK.",
    "...KK..KRRRWWK..",
    "..KDGKKKDDDDK...",
    "..KDDDDDDDDDK...",
    "..KDDDDDDDDDK...",
    "...KDDKKKDDK....",
    "....KWWKKWWK....",
    "....KKK..KKK....",
    "................",
    "................",
  ],
  // Running Up (2 frames)
  runU1: [
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "...KDDDDDDDDK...",
    "...KDDDDDDDDK...",
    "....KRRRRRRK....",
    "...KDDDDDDDDK...",
    "...KDDDDDDDDK...",
    "...KDDDDDDDDK...",
    "..KWWKDDDDKWWK..",
    "..KKK.KDDK.KKK..",
    "......KWWK......",
    "......KKKK......",
    "................",
    "................",
    "................",
  ],
  runU2: [
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "...KDDDDDDDDK...",
    "...KDDDDDDDDK...",
    "....KRRRRRRK....",
    "...KDDDDDDDDK...",
    "...KDDDDDDDDK...",
    "..KWWKDDDDKWWK..",
    "..KKK.KDDK.KKK..",
    "......KDDK......",
    ".......KK.......",
    "................",
    "................",
    "................",
    "................",
  ],
  // Running Down (2 frames)
  runD1: [
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "..KDDWDDDDWDDK..",
    "..KDWEDDDDEWDK..",
    "..KDDDDKKDDDDK..",
    "...KDDWWWWDDK...",
    "....KRRRRRRK....",
    "...KDDWWWWDDK...",
    "..KWWKDDDDKWWK..",
    "..KKK.KDDK.KKK..",
    ".....KWWKWWK....",
    ".....KKK.KKK....",
    "................",
    "................",
    "................",
  ],
  runD2: [
    "....KK....KK....",
    "...KDGK..KGDK...",
    "...KDDKKKKDDK...",
    "..KDDWDDDDWDDK..",
    "..KDWEDDDDEWDK..",
    "..KDDDDKKDDDDK..",
    "...KDDWWWWDDK...",
    "....KRRRRRRK....",
    "...KDDWWWWDDK...",
    "...KDDDDDDDDK...",
    "..KWWKDDDDKWWK..",
    "..KKK.KDDK.KKK..",
    "......KKKK......",
    "................",
    "................",
    "................",
  ],
  // Wall digging Right (2 frames)
  wallR1: [
    "................",
    "........KK.KK...",
    ".......KDGKGDK..",
    ".......KDDDDDK..",
    "......KDDDWEDDK.",
    "......KDDDDDDKK.",
    "..KK...KRRRWWK..",
    ".KDGKKKKDDDDKKWW",
    "..KDDDDDDDDDK.KK",
    "..KDDDDDDDDDK...",
    "..KDDKKKKDDDK...",
    ".KWWK....KWWK...",
    ".KKK......KKK...",
    "................",
    "................",
    "................",
  ],
  wallR2: [
    "................",
    "........KK.KK...",
    ".......KDGKGDK..",
    ".......KDDDDDK..",
    "......KDDDWEDDK.",
    "......KDDDDDDKK.",
    "..KK...KRRRWWK..",
    ".KDGKKKKDDDDK...",
    "..KDDDDDDDDDKKWW",
    "..KDDDDDDDDDK.KK",
    "..KDDKKKKDDDK...",
    ".KWWK....KWWK...",
    ".KKK......KKK...",
    "................",
    "................",
    "................",
  ],
};

function drawSprite(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  flipX = false
) {
  ctx.clearRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y++) {
    const row = grid[y];
    for (let x = 0; x < 16; x++) {
      const ch = row[x];
      const color = PALETTE[ch];
      if (!color || color === "transparent") continue;
      ctx.fillStyle = color;
      const drawX = flipX ? 15 - x : x;
      ctx.fillRect(drawX, y, 1, 1);
    }
  }
}

export default function NekoPet() {
  const [enabled, setEnabled] = useState(true);
  const [mode, setMode] = useState<BehaviorMode>(0);
  const [statusBubble, setStatusBubble] = useState<string | null>(null);
  const [sleepZzz, setSleepZzz] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLDivElement>(null);

  // Mutable simulation state (integer coordinates like Neko98)
  const sim = useRef({
    x: 120,
    y: 120,
    targetX: 240,
    targetY: 200,
    dx: 0,
    dy: 0,
    state: "STOP" as PetState,
    stateCount: 0,
    tickCount: 0,
    mode: 0 as BehaviorMode,
    ballX: 200,
    ballY: 200,
    ballVx: 6,
    ballVy: 5,
    roamX: 300,
    roamY: 300,
    paceCorner: 0,
    lastLogicTime: 0,
    flipX: false,
    wallSide: "R" as "L" | "R" | "U" | "D",
  });

  // Load saved preference (default visible)
  useEffect(() => {
    const saved = localStorage.getItem("yash_neko_pet_enabled");
    if (saved !== null) {
      setEnabled(saved === "true");
    }

    // Initial position visibly in viewport
    sim.current.x = Math.round(Math.min(window.innerWidth - 96, 140));
    sim.current.y = Math.round(Math.min(window.innerHeight - 96, 140));
    sim.current.targetX = sim.current.x;
    sim.current.targetY = sim.current.y;
  }, []);

  // Mouse & Touch tracking
  useEffect(() => {
    if (!enabled) return;

    const handleMouseMove = (e: MouseEvent) => {
      sim.current.targetX = Math.round(e.clientX);
      sim.current.targetY = Math.round(e.clientY);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        sim.current.targetX = Math.round(e.touches[0].clientX);
        sim.current.targetY = Math.round(e.touches[0].clientY);
      }
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("touchstart", handleTouchStart);
    };
  }, [enabled]);

  // Main Neko98 Loop (120fps render interpolation + 5 ticks/sec logic)
  useEffect(() => {
    if (!enabled) return;

    let rafId: number;
    const PET_SIZE = 44;
    const SPEED = 22; // pixels per logic tick (200ms)
    const IDLE_THRESHOLD = 14;
    const TICK_MS = 180;

    const getBounds = () => ({
      maxX: Math.max(0, document.documentElement.clientWidth - PET_SIZE),
      maxY: Math.max(0, window.innerHeight - PET_SIZE),
    });

    const stepLogic = () => {
      const s = sim.current;
      s.tickCount += 1;
      s.stateCount += 1;

      const { maxX, maxY } = getBounds();

      // Update target based on behavior mode
      let goalX = s.targetX - PET_SIZE / 2;
      let goalY = s.targetY - PET_SIZE / 2;

      if (s.mode === 1) {
        // Playful Dodge: run away when cursor is within 160px
        const distToCursor = Math.hypot(goalX - s.x, goalY - s.y);
        if (distToCursor < 160) {
          goalX = s.x + (s.x - goalX);
          goalY = s.y + (s.y - goalY);
        } else {
          goalX = s.x;
          goalY = s.y;
        }
      } else if (s.mode === 2) {
        // Free Roam
        if (s.tickCount % 18 === 0 || Math.hypot(s.roamX - s.x, s.roamY - s.y) < 20) {
          s.roamX = Math.round(40 + Math.random() * Math.max(40, maxX - 80));
          s.roamY = Math.round(80 + Math.random() * Math.max(40, maxY - 120));
        }
        goalX = s.roamX;
        goalY = s.roamY;
      } else if (s.mode === 3) {
        // Patrol Pace around corners
        const corners = [
          { x: 32, y: 90 },
          { x: maxX - 32, y: 90 },
          { x: maxX - 32, y: maxY - 32 },
          { x: 32, y: maxY - 32 },
        ];
        const corner = corners[s.paceCorner % 4];
        if (Math.hypot(corner.x - s.x, corner.y - s.y) < 24) {
          s.paceCorner = (s.paceCorner + 1) % 4;
        }
        goalX = corners[s.paceCorner].x;
        goalY = corners[s.paceCorner].y;
      } else if (s.mode === 4) {
        // Fetch Ball: bounce ball around viewport
        s.ballX += s.ballVx * 2.5;
        s.ballY += s.ballVy * 2.5;
        if (s.ballX <= 12 || s.ballX >= maxX + 16) {
          s.ballVx *= -1;
          s.ballX = Math.max(12, Math.min(maxX + 16, s.ballX));
        }
        if (s.ballY <= 72 || s.ballY >= maxY + 16) {
          s.ballVy *= -1;
          s.ballY = Math.max(72, Math.min(maxY + 16, s.ballY));
        }
        if (ballRef.current) {
          ballRef.current.style.transform = `translate3d(${Math.round(s.ballX)}px, ${Math.round(s.ballY)}px, 0)`;
        }
        goalX = s.ballX - PET_SIZE / 2;
        goalY = s.ballY - PET_SIZE / 2;
      }

      const diffX = Math.round(goalX - s.x);
      const diffY = Math.round(goalY - s.y);
      const dist = Math.hypot(diffX, diffY);

      const isIdle = dist <= IDLE_THRESHOLD;

      if (!isIdle) {
        // Wake up if sleeping/idle
        if (s.state === "SLEEP" || s.state === "AKUBI" || s.state === "KAKI") {
          s.state = "AWAKE";
          s.stateCount = 0;
          setSleepZzz(false);
          s.dx = 0;
          s.dy = 0;
          return;
        }

        if (s.state === "AWAKE" && s.stateCount < 2) {
          return;
        }

        // Compute integer step deltas (prevents wall flickering)
        const angle = Math.atan2(diffY, diffX);
        const stepX = Math.round(Math.cos(angle) * Math.min(SPEED, dist));
        const stepY = Math.round(Math.sin(angle) * Math.min(SPEED, dist));

        const nextX = s.x + stepX;
        const nextY = s.y + stepY;

        // Check wall collision
        const hitLeft = nextX <= 0 && stepX < 0;
        const hitRight = nextX >= maxX && stepX > 0;
        const hitTop = nextY <= 64 && stepY < 0; // keep below navbar
        const hitBottom = nextY >= maxY && stepY > 0;

        if (hitLeft || hitRight || hitTop || hitBottom) {
          s.x = Math.max(0, Math.min(maxX, nextX));
          s.y = Math.max(64, Math.min(maxY, nextY));
          s.dx = 0;
          s.dy = 0;
          if (s.state !== "WALL") {
            s.state = "WALL";
            s.stateCount = 0;
          }
          if (hitLeft) s.wallSide = "L";
          else if (hitRight) s.wallSide = "R";
          else if (hitTop) s.wallSide = "U";
          else s.wallSide = "D";

          // After digging at wall for a bit, rest
          if (s.stateCount > 10) {
            s.state = "STOP";
            s.stateCount = 0;
          }
          return;
        }

        s.dx = stepX;
        s.dy = stepY;
        s.x = Math.max(0, Math.min(maxX, nextX));
        s.y = Math.max(64, Math.min(maxY, nextY));
        s.state = "MOVE";
        if (Math.abs(stepX) > 2) {
          s.flipX = stepX < 0;
        }
        setSleepZzz(false);
      } else {
        // Idle state machine progression (matching Neko98)
        s.dx = 0;
        s.dy = 0;
        if (s.state === "MOVE" || s.state === "WALL" || s.state === "AWAKE") {
          s.state = "STOP";
          s.stateCount = 0;
        } else if (s.state === "STOP" && s.stateCount >= 8) {
          s.state = "JARE"; // playful wag
          s.stateCount = 0;
        } else if (s.state === "JARE" && s.stateCount >= 10) {
          s.state = "KAKI"; // scratch ear
          s.stateCount = 0;
        } else if (s.state === "KAKI" && s.stateCount >= 8) {
          s.state = "AKUBI"; // yawn
          s.stateCount = 0;
        } else if (s.state === "AKUBI" && s.stateCount >= 6) {
          s.state = "SLEEP"; // curl up & sleep
          s.stateCount = 0;
          setSleepZzz(true);
        }
      }
    };

    const renderFrame = (now: number) => {
      const s = sim.current;
      if (now - s.lastLogicTime >= TICK_MS) {
        s.lastLogicTime = now;
        stepLogic();

        // Draw current sprite frame onto 16x16 pixelated canvas
        const ctx = canvasRef.current?.getContext("2d");
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          const frame = s.tickCount % 2;

          if (s.state === "STOP") {
            drawSprite(ctx, SPRITES.sit, false);
          } else if (s.state === "JARE") {
            drawSprite(ctx, frame === 0 ? SPRITES.wag : SPRITES.sit, false);
          } else if (s.state === "KAKI") {
            drawSprite(ctx, frame === 0 ? SPRITES.scratch1 : SPRITES.scratch2, false);
          } else if (s.state === "AKUBI") {
            drawSprite(ctx, SPRITES.yawn, false);
          } else if (s.state === "SLEEP") {
            drawSprite(ctx, frame === 0 ? SPRITES.sleep1 : SPRITES.sleep2, false);
          } else if (s.state === "AWAKE") {
            drawSprite(ctx, SPRITES.awake, false);
          } else if (s.state === "WALL") {
            if (s.wallSide === "L" || s.wallSide === "R") {
              drawSprite(
                ctx,
                frame === 0 ? SPRITES.wallR1 : SPRITES.wallR2,
                s.wallSide === "L"
              );
            } else if (s.wallSide === "U") {
              drawSprite(ctx, frame === 0 ? SPRITES.runU1 : SPRITES.runU2, false);
            } else {
              drawSprite(ctx, frame === 0 ? SPRITES.runD1 : SPRITES.runD2, false);
            }
          } else if (s.state === "MOVE") {
            if (Math.abs(s.dy) > Math.abs(s.dx) * 1.4) {
              if (s.dy < 0) {
                drawSprite(ctx, frame === 0 ? SPRITES.runU1 : SPRITES.runU2, false);
              } else {
                drawSprite(ctx, frame === 0 ? SPRITES.runD1 : SPRITES.runD2, false);
              }
            } else {
              drawSprite(ctx, frame === 0 ? SPRITES.runR1 : SPRITES.runR2, s.flipX);
            }
          }
        }
      }

      // Smoothly position container
      if (containerRef.current) {
        containerRef.current.style.transform = `translate3d(${s.x}px, ${s.y}px, 0)`;
      }

      // Draw initial sprite immediately so canvas is never blank on mount
    const initCtx = canvasRef.current?.getContext("2d");
    if (initCtx) {
      initCtx.imageSmoothingEnabled = false;
      drawSprite(initCtx, SPRITES.sit, false);
    }

    rafId = requestAnimationFrame(renderFrame);
    };

    // Draw initial sprite immediately so canvas is never blank on mount
    const initCtx = canvasRef.current?.getContext("2d");
    if (initCtx) {
      initCtx.imageSmoothingEnabled = false;
      drawSprite(initCtx, SPRITES.sit, false);
    }

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [enabled]);

  // mousedown handler (fires reliably even while moving, like nekojs!)
  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMode = ((sim.current.mode + 1) % 5) as BehaviorMode;
    sim.current.mode = nextMode;
    setMode(nextMode);
    setSleepZzz(false);
    sim.current.state = "AWAKE";
    sim.current.stateCount = 0;

    setStatusBubble(`Mode: ${MODE_LABELS[nextMode]}`);
    setTimeout(() => {
      setStatusBubble((prev) =>
        prev === `Mode: ${MODE_LABELS[nextMode]}` ? null : prev
      );
    }, 2200);
  };

  const toggleEnabled = () => {
    const next = !enabled;
    setEnabled(next);
    localStorage.setItem("yash_neko_pet_enabled", String(next));
  };

  if (!enabled) {
    return (
      <button
        onClick={toggleEnabled}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border border-zinc-800 bg-obsidian-950/90 px-3 py-1.5 text-[11px] font-mono text-zinc-400 backdrop-blur-md transition hover:border-crimson-600 hover:text-white shadow-lg"
        title="Adopt Pixel Pup"
      >
        <PawPrint className="h-3.5 w-3.5 text-crimson-500" />
        <span>Adopt Pup</span>
      </button>
    );
  }

  return (
    <>
      {/* Crimson Pixel Ball (only visible in Mode 4: Fetch Ball) */}
      {mode === 4 && (
        <div
          ref={ballRef}
          className="pointer-events-none fixed top-0 left-0 z-40 h-3.5 w-3.5 rounded-full bg-crimson-500 border border-white/70 shadow-[0_0_10px_#E50914]"
        />
      )}

      {/* Neko-style Pixel Dog */}
      <div
        ref={containerRef}
        className="pointer-events-none fixed top-0 left-0 z-40 transition-transform duration-150 ease-linear will-change-transform"
      >
        <div className="relative flex flex-col items-center">
          {/* Mode Tooltip Bubble */}
          {statusBubble && (
            <div className="mb-1 whitespace-nowrap rounded-md border border-crimson-600/50 bg-obsidian-950/95 px-2 py-0.5 text-[10px] font-mono text-zinc-200 shadow-lg">
              {statusBubble}
            </div>
          )}

          {/* Sleeping Zzz indicator */}
          {sleepZzz && !statusBubble && (
            <div className="mb-0.5 text-[10px] font-mono font-bold text-crimson-400 animate-bounce">
              Zzz
            </div>
          )}

          {/* Clickable 44x44 Pixel Canvas */}
          <button
            type="button"
            onMouseDown={handleMouseDown}
            className="pointer-events-auto cursor-pointer select-none focus:outline-none group"
            title={`Pixel Pup (${MODE_LABELS[mode]}) — Click to switch mode`}
            aria-label={`Pixel Pup in ${MODE_LABELS[mode]} mode. Click to change behavior.`}
          >
            <canvas
              ref={canvasRef}
              width={16}
              height={16}
              className="h-12 w-12 drop-shadow-[0_0_10px_rgba(229,9,20,0.45)]"
              style={{ imageRendering: "pixelated" }}
            />
          </button>
        </div>
      </div>

      {/* Subtle Hide Pet Toggle */}
      <button
        onClick={toggleEnabled}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-1.5 rounded-full border border-zinc-800/80 bg-obsidian-950/85 px-2.5 py-1 text-[10px] font-mono text-zinc-500 backdrop-blur-md transition hover:border-crimson-600/60 hover:text-zinc-200"
        title="Hide Pixel Pup"
      >
        <EyeOff className="h-3 w-3" />
        <span>Hide Pup</span>
      </button>
    </>
  );
}
