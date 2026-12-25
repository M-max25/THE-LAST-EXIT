import React, { useEffect, useRef, useState } from 'react';
import type { HudSnapshot } from '../game/types';

interface PlayingHudProps {
  hud: HudSnapshot;
  crtEnabled: boolean;
  onToggleInventory: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onSkipCinematic: () => void;
  onRequestLook: () => void;
}

export const PlayingHud: React.FC<PlayingHudProps> = ({
  hud,
  crtEnabled,
  onToggleInventory,
  onToggleMute,
  onPause,
  onSkipCinematic,
  onRequestLook,
}) => {
  const [showControlGuide, setShowControlGuide] = useState(true);
  const [ghostHealth, setGhostHealth] = useState(hud.health);
  const prevHealthRef = useRef(hud.health);

  // Trailing damage ghost bar
  useEffect(() => {
    if (hud.health < prevHealthRef.current) {
      const timer = window.setTimeout(() => setGhostHealth(hud.health), 420);
      prevHealthRef.current = hud.health;
      return () => window.clearTimeout(timer);
    }
    setGhostHealth(hud.health);
    prevHealthRef.current = hud.health;
  }, [hud.health]);

  // Auto-collapse initial control guide after 18s of exploration
  useEffect(() => {
    if (hud.phase === 'explore' && hud.elapsedSeconds >= 18) {
      setShowControlGuide(false);
    }
  }, [hud.phase, hud.elapsedSeconds]);

  const stealthLabel =
    hud.stealthState === 'hidden'
      ? 'HIDDEN'
      : hud.stealthState === 'hunted'
        ? 'SPOTTED'
        : hud.stealthState === 'quiet'
          ? 'CONCEALED'
          : 'VISIBLE';

  const stealthColor =
    hud.stealthState === 'hunted'
      ? 'text-[#ef4444]'
      : hud.stealthState === 'hidden'
        ? 'text-[#86efac]'
        : hud.stealthState === 'quiet'
          ? 'text-[#93c5fd]'
          : 'text-[#a8aba4]';

  // Cinematic Opening Overlay
  if (hud.phase === 'cinematic') {
    const showBlackTitleCard = hud.cinematicStep >= 3;
    const caption =
      hud.cinematicStep === 0
        ? 'Cold tile beneath your shoulders. A fluorescent tube buzzes overhead.'
        : hud.cinematicStep === 1
          ? 'The ward door is shut. Someone is standing on the other side.'
          : hud.cinematicStep === 2
            ? 'Knock... Knock... Knock... The handle turns downward.'
            : '';

    return (
      <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-8">
        {showBlackTitleCard && (
          <div className="fixed inset-0 bg-[#040506] flex flex-col items-center justify-center text-center px-6 z-30">
            <h1 className="font-display text-5xl md:text-7xl tracking-[0.22em] font-bold text-[#ebe5d8] mb-3">
              THE LAST EXIT
            </h1>
            <p className="font-mono text-sm md:text-base tracking-[0.22em] text-[#a63434] italic">
              You were never supposed to wake up.
            </p>
          </div>
        )}

        <div className="relative z-40 flex justify-end">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onSkipCinematic();
            }}
            className="pointer-events-auto px-3.5 py-1.5 text-xs font-mono tracking-widest bg-[#0d1013]/85 hover:bg-[#191f24] text-[#c7c3b8] border border-[#3e4542] cursor-pointer whitespace-nowrap"
          >
            SKIP INTRO [SPACE]
          </button>
        </div>

        {!showBlackTitleCard && caption && (
          <div className="relative z-40 mx-auto max-w-xl text-center bg-[#07090b]/85 border border-[#2c312e] px-5 py-3 text-sm text-[#ddd7c9]">
            {caption}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Retro CRT Scanline & Vignette Overlay */}
      {crtEnabled && <div className="fixed inset-0 crt-scanlines opacity-55" />}
      <div className="fixed inset-0 crt-vignette" />

      {/* Proximity Dread Distortion & Damage Blood Vignette */}
      {(hud.threatIntensity > 0.15 || hud.damageFlash > 0.02 || hud.health <= 30) && (
        <div
          className="fixed inset-0 transition-opacity duration-150"
          style={{
            opacity: Math.min(
              0.92,
              hud.damageFlash * 0.85 + hud.threatIntensity * 0.55 + (hud.health <= 30 ? 0.3 : 0)
            ),
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0) 42%, rgba(125, 14, 14, 0.58) 84%, rgba(65, 5, 5, 0.92) 100%)',
          }}
        />
      )}

      {/* Hiding Locker Slats Overlay */}
      {hud.hiding && (
        <div
          className="fixed inset-0"
          style={{
            background:
              'repeating-linear-gradient(to bottom, rgba(4,5,6,0.92) 0px, rgba(4,5,6,0.92) 38px, rgba(4,5,6,0.12) 38px, rgba(4,5,6,0.12) 66px)',
          }}
        />
      )}

      {/* Top-Left Cluster: Zone & Objective Counter */}
      <div className="fixed top-5 left-6 flex flex-col gap-1">
        <div className="flex items-baseline gap-3">
          <span
            className="font-display text-2xl tracking-[0.12em] font-semibold text-[#ece6d8]"
            style={{ textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}
          >
            {hud.zoneName}
          </span>
          <span className={`font-mono text-xs tracking-[0.18em] ${stealthColor}`}>
            {stealthLabel}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono text-[#b3b6ae] tabular-nums">
          <span>
            EXIT COMPONENTS {hud.componentsInstalled}/{hud.totalComponents}
          </span>
          <span aria-hidden="true">·</span>
          <span>TAPES {hud.recordingsFound}/3</span>
          {hud.powerRestored && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#86efac]">POWER ONLINE</span>
            </>
          )}
        </div>
      </div>

      {/* Top-Right Compact Utility Icon Controls */}
      <div className="fixed top-5 right-6 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Open Inventory (I)"
          title="Inventory & Notes [I]"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleInventory();
          }}
          className="h-9 px-3 flex items-center gap-1.5 bg-[#0c0f12]/88 hover:bg-[#192026] text-[#d8d3c6] border border-[#3a413e] text-xs font-mono tracking-wider cursor-pointer whitespace-nowrap"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current fill-none" strokeWidth="1.8">
            <rect x="4" y="6" width="16" height="14" />
            <path d="M9 6V4h6v2" />
            <path d="M9 12h6" />
          </svg>
          <span>[I]</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={hud.muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
          title="Toggle Audio [M]"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="h-9 w-9 flex items-center justify-center bg-[#0c0f12]/88 hover:bg-[#192026] text-[#d8d3c6] border border-[#3a413e] cursor-pointer"
        >
          {hud.muted ? (
            <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current fill-none" strokeWidth="1.8">
              <path d="M11 5L6 9H3v6h3l5 4V5z" />
              <path d="M22 9l-6 6M16 9l6 6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current fill-none" strokeWidth="1.8">
              <path d="M11 5L6 9H3v6h3l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 010 7" />
              <path d="M18.5 5.5a9 9 0 010 13" />
            </svg>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause Menu (Esc)"
          title="Pause [Esc]"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="h-9 w-9 flex items-center justify-center bg-[#0c0f12]/88 hover:bg-[#192026] text-[#d8d3c6] border border-[#3a413e] cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 stroke-current fill-none" strokeWidth="2">
            <line x1="8" y1="5" x2="8" y2="19" />
            <line x1="16" y1="5" x2="16" y2="19" />
          </svg>
        </button>
      </div>

      {/* Center Crosshair & Contextual [E] Prompt */}
      {hud.phase === 'explore' && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <div
            className={`transition-transform duration-150 ${
              hud.promptText ? 'scale-125' : 'scale-100'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5">
              <circle
                cx="12"
                cy="12"
                r={hud.promptText ? '4.5' : '2'}
                fill={hud.promptText ? 'none' : 'rgba(235, 229, 216, 0.78)'}
                stroke={hud.promptText ? '#f59e0b' : 'rgba(0,0,0,0.65)'}
                strokeWidth={hud.promptText ? '1.8' : '1'}
              />
            </svg>
          </div>

          {hud.promptText && (
            <div className="mt-3 px-3.5 py-1.5 bg-[#0a0c0e]/92 border border-[#4a4f4b] text-xs font-mono tracking-wider text-[#f0eadc] whitespace-nowrap shadow-md">
              {hud.promptText}
            </div>
          )}
        </div>
      )}

      {/* Subtle Toast & Psychological Subtitle Band */}
      <div className="fixed bottom-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 max-w-xl w-full px-4">
        {hud.subtitle && (
          <div className="px-4 py-2 bg-[#080a0c]/92 border border-[#5c2626] text-sm text-[#e8d9d2] text-center tracking-wide">
            {hud.subtitle}
          </div>
        )}
        {hud.toast && (
          <div className="px-4 py-1.5 bg-[#0c0f12]/90 border border-[#3e4642] text-xs font-mono text-[#d8d4c8] text-center tracking-wider">
            {hud.toast}
          </div>
        )}
      </div>

      {/* Bottom-Left Survival Meters (Health, Stamina, Flashlight Battery) */}
      <div className="fixed bottom-5 left-6 flex flex-col gap-2.5 w-60">
        {/* Health */}
        <div>
          <div className="flex justify-between text-[11px] font-mono tracking-widest text-[#b6b8b0] mb-1 tabular-nums">
            <span>HEALTH</span>
            <span>{hud.health}%</span>
          </div>
          <div className="relative h-2 bg-[#14171a] border border-[#343a38] overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#f59e0b]/70 transition-all duration-300"
              style={{ width: `${ghostHealth}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-[#b91c1c] transition-all duration-150"
              style={{ width: `${hud.health}%` }}
            />
          </div>
        </div>

        {/* Stamina & Flashlight Row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex justify-between text-[10px] font-mono tracking-widest text-[#9aa09a] mb-1 tabular-nums">
              <span>STAMINA</span>
              <span>{hud.stamina}</span>
            </div>
            <div className="h-1.5 bg-[#14171a] border border-[#2f3533] overflow-hidden">
              <div
                className="h-full bg-[#b6b19e] transition-all duration-100"
                style={{ width: `${hud.stamina}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[10px] font-mono tracking-widest text-[#9aa09a] mb-1 tabular-nums">
              <span>LIGHT [F]</span>
              <span className={hud.battery < 20 ? 'text-[#f87171]' : ''}>
                {hud.flashlightOn ? `${hud.battery}%` : 'OFF'}
              </span>
            </div>
            <div className="h-1.5 bg-[#14171a] border border-[#2f3533] overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.flashlightOn ? 'bg-[#eab308]' : 'bg-[#4b514d]'
                }`}
                style={{ width: `${hud.battery}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Right Small Control Guide & Look Prompt */}
      <div className="fixed bottom-5 right-6 flex flex-col items-end gap-2">
        {!hud.pointerLocked && hud.phase === 'explore' && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRequestLook();
            }}
            className="pointer-events-auto px-3 py-1 bg-[#0b0e11]/88 hover:bg-[#171d22] border border-[#3a413e] text-[11px] font-mono tracking-wider text-[#c9c5b8] cursor-pointer whitespace-nowrap"
          >
            Click scene to lock mouse look (or drag)
          </button>
        )}

        {showControlGuide ? (
          <div className="pointer-events-auto bg-[#0a0c0e]/90 border border-[#323836] px-3.5 py-2.5 text-[11px] font-mono text-[#a9aea7] max-w-xs">
            <div className="flex items-center justify-between gap-4 mb-1.5 text-[#ded9cb]">
              <span className="tracking-widest">CONTROLS</span>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowControlGuide(false);
                }}
                className="text-[#8a9089] hover:text-[#ece6d8] cursor-pointer"
              >
                Hide
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[10px]">
              <span>Arrows / WASD</span>
              <span className="text-[#d6d2c6]">Move</span>
              <span>Mouse</span>
              <span className="text-[#d6d2c6]">Look Around</span>
              <span>E</span>
              <span className="text-[#d6d2c6]">Interact / Hide</span>
              <span>F / C / Shift</span>
              <span className="text-[#d6d2c6]">Light / Crouch / Run</span>
              <span>I / Esc</span>
              <span className="text-[#d6d2c6]">Inventory / Pause</span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowControlGuide(true);
            }}
            className="pointer-events-auto px-2.5 py-1 bg-[#0b0e11]/80 hover:bg-[#171d22] border border-[#313735] text-[10px] font-mono tracking-widest text-[#9aa09a] cursor-pointer"
          >
            CONTROLS
          </button>
        )}
      </div>
    </div>
  );
};
