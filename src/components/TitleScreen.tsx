import React from 'react';

interface TitleScreenProps {
  hasCheckpoint: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasCheckpoint,
  onNewGame,
  onContinue,
  onOpenSettings,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-14 pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(5, 7, 9, 0.86) 0%, rgba(5, 7, 9, 0.42) 38%, rgba(5, 7, 9, 0.04) 72%, rgba(5, 7, 9, 0.12) 100%)',
      }}
    >
      {/* Top quiet institutional coordinate */}
      <div className="flex items-center justify-between text-xs tracking-[0.22em] text-[#8f948e] font-mono">
        <span>BLACKWOOD INSTITUTE · WARD B</span>
        <span>CLOSED 1994</span>
      </div>

      {/* Main Left-Third Title Emblem & Primary Actions */}
      <div className="max-w-lg pointer-events-auto">
        {/* Custom Inline SVG Industrial Plaque Emblem */}
        <svg
          viewBox="0 0 460 140"
          className="w-full max-w-[440px] h-auto mb-4"
          role="img"
          aria-label="The Last Exit — Blackwood Institute"
        >
          {/* Institutional metal hairline frame */}
          <rect
            x="2"
            y="8"
            width="456"
            height="124"
            fill="rgba(8, 10, 12, 0.62)"
            stroke="#5c615b"
            strokeWidth="1.5"
          />
          <rect
            x="8"
            y="14"
            width="444"
            height="112"
            fill="none"
            stroke="#2f3532"
            strokeWidth="1"
          />
          {/* Corner rivets */}
          <circle cx="15" cy="21" r="2.5" fill="#6f756e" />
          <circle cx="445" cy="21" r="2.5" fill="#6f756e" />
          <circle cx="15" cy="119" r="2.5" fill="#6f756e" />
          <circle cx="445" cy="119" r="2.5" fill="#6f756e" />

          {/* Emergency exit chevron icon */}
          <rect x="26" y="34" width="38" height="58" fill="#7f1d1d" stroke="#dc2626" strokeWidth="1.5" />
          <path d="M38 48 L52 63 L38 78" fill="none" stroke="#ece6d8" strokeWidth="3" strokeLinecap="square" />

          {/* Title Typography */}
          <text
            x="80"
            y="72"
            fill="#ebe5d8"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize="52"
            letterSpacing="4"
          >
            THE LAST EXIT
          </text>
          <line x1="80" y1="84" x2="430" y2="84" stroke="#8a2424" strokeWidth="1.5" />
          <text
            x="80"
            y="107"
            fill="#a7aba4"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="12.5"
            letterSpacing="2.8"
          >
            YOU WERE NEVER SUPPOSED TO WAKE UP
          </text>
        </svg>

        <p className="text-sm text-[#a6a8a0] max-w-md mb-8 leading-relaxed">
          Five missing components seal the Reception exit. Something inside the corridors listens
          when you run, when you open metal doors, and when the lights fail.
        </p>

        {/* Primary Menu Buttons (<= 3 actions) */}
        <nav aria-label="Main Menu" className="flex flex-col items-start gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onNewGame();
            }}
            className="w-64 px-5 py-3 text-left font-display text-xl tracking-[0.14em] font-semibold bg-[#8f1d1d] hover:bg-[#a82424] active:bg-[#751616] text-[#f4efe4] border border-[#c24141]/50 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#e5dfd0]"
          >
            NEW GAME
          </button>

          <button
            type="button"
            disabled={!hasCheckpoint}
            onClick={(e) => {
              e.currentTarget.blur();
              onContinue();
            }}
            className={`w-64 px-5 py-2.5 text-left font-display text-lg tracking-[0.14em] font-medium border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#e5dfd0] ${
              hasCheckpoint
                ? 'bg-[#121619]/90 hover:bg-[#1c2227] text-[#e5e0d4] border-[#4b524e] cursor-pointer'
                : 'bg-[#0b0d0f]/70 text-[#555a56] border-[#262a28] cursor-not-allowed'
            }`}
          >
            CONTINUE
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="w-64 px-5 py-2.5 text-left font-display text-lg tracking-[0.14em] font-medium bg-[#121619]/90 hover:bg-[#1c2227] text-[#d4cfc2] border border-[#3a403d] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#e5dfd0]"
          >
            SETTINGS
          </button>
        </nav>
      </div>

      {/* Single Flat Borderless Control Hint */}
      <div className="text-xs font-mono tracking-wider text-[#8c918b]">
        Arrows / WASD Move · Mouse Look · E Interact · F Flashlight · C Crouch · Shift Run · I Inventory · Esc Pause
      </div>
    </div>
  );
};
