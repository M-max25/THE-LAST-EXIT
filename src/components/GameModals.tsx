import React from 'react';
import { CCTV_CAMERAS } from '../game/hospitalMap';
import { ESCAPE_COMPONENT_IDS, ITEM_DEFS, isBreakerSolved } from '../game/itemsAndLore';
import type { Difficulty, GameSettings, HudSnapshot } from '../game/types';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* ---------------- SETTINGS MODAL ---------------- */
interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  const difficulties: Array<{ id: Difficulty; label: string; desc: string }> = [
    { id: 'story', label: 'Story', desc: 'Slower Caretaker, longer battery life, softer damage.' },
    { id: 'standard', label: 'Standard', desc: 'Balanced survival horror tension and pursuit.' },
    { id: 'nightmare', label: 'Nightmare', desc: 'Relentless hearing, rapid battery drain, lethal strikes.' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040506]/88 p-4">
      <div
        role="dialog"
        aria-label="Game Settings"
        className="w-full max-w-lg bg-[#0d1013] border border-[#3c433f] p-6 text-[#e2ddd0]"
      >
        <div className="flex items-center justify-between border-b border-[#272c2a] pb-3 mb-5">
          <h2 className="font-display text-2xl tracking-[0.15em] font-semibold">SETTINGS</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 text-xs font-mono border border-[#3a403d] hover:bg-[#1a2024] cursor-pointer"
          >
            CLOSE
          </button>
        </div>

        <div className="space-y-5">
          <div>
            <span className="block text-xs font-mono tracking-widest text-[#9aa09a] mb-2">
              DIFFICULTY
            </span>
            <div className="grid grid-cols-3 gap-2">
              {difficulties.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onChange({ ...settings, difficulty: d.id })}
                  className={`py-2 px-3 text-xs font-mono tracking-wider border cursor-pointer transition-colors ${
                    settings.difficulty === d.id
                      ? 'bg-[#7f1d1d] border-[#dc2626] text-[#f5f0e4]'
                      : 'bg-[#121619] border-[#2e3432] text-[#a6aba4] hover:border-[#4e5652]'
                  }`}
                >
                  {d.label.toUpperCase()}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[#8d938c]">
              {difficulties.find((d) => d.id === settings.difficulty)?.desc}
            </p>
          </div>

          <label className="block">
            <div className="flex justify-between text-xs font-mono text-[#aeb3ac] mb-1 tabular-nums">
              <span>MOUSE SENSITIVITY</span>
              <span>{settings.sensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0.4"
              max="2.0"
              step="0.1"
              value={settings.sensitivity}
              onChange={(e) => onChange({ ...settings, sensitivity: parseFloat(e.target.value) })}
              className="w-full accent-[#b91c1c]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs font-mono text-[#aeb3ac] mb-1 tabular-nums">
              <span>MASTER AUDIO VOLUME</span>
              <span>{Math.round(settings.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.volume}
              onChange={(e) => onChange({ ...settings, volume: parseFloat(e.target.value) })}
              className="w-full accent-[#b91c1c]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs font-mono text-[#aeb3ac] mb-1 tabular-nums">
              <span>EXPOSURE / BRIGHTNESS</span>
              <span>{Math.round(settings.brightness * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.8"
              max="1.4"
              step="0.05"
              value={settings.brightness}
              onChange={(e) => onChange({ ...settings, brightness: parseFloat(e.target.value) })}
              className="w-full accent-[#b91c1c]"
            />
          </label>

          <label className="flex items-center justify-between pt-1 cursor-pointer">
            <span className="text-xs font-mono tracking-wider text-[#c7c3b7]">
              RETRO PS1 CRT SCANLINES
            </span>
            <input
              type="checkbox"
              checked={settings.crtEffect}
              onChange={(e) => onChange({ ...settings, crtEffect: e.target.checked })}
              className="w-4 h-4 accent-[#b91c1c]"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

/* ---------------- PAUSE MODAL ---------------- */
interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onSaveCheckpoint: () => void;
  onLoadCheckpoint: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onSaveCheckpoint,
  onLoadCheckpoint,
  onOpenSettings,
  onRestart,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#040506]/86 p-4">
      <div
        role="dialog"
        aria-label="Pause Menu"
        className="w-full max-w-md bg-[#0d1013] border border-[#3d4440] p-7 text-[#e5e0d4]"
      >
        <div className="border-b border-[#272c2a] pb-3 mb-5">
          <h2 className="font-display text-3xl tracking-[0.18em] font-semibold">PAUSED</h2>
          <p className="text-xs font-mono text-[#8e948d] mt-1 tabular-nums">
            {hud.zoneName} · {formatTime(hud.elapsedSeconds)} · {hud.componentsInstalled}/5 Components
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 text-left font-display text-lg tracking-[0.14em] bg-[#8f1d1d] hover:bg-[#a82424] text-[#f5f0e5] border border-[#c24141]/50 cursor-pointer"
          >
            RESUME
          </button>
          <button
            type="button"
            onClick={onSaveCheckpoint}
            className="w-full py-2.5 px-4 text-left font-display text-lg tracking-[0.14em] bg-[#14191d] hover:bg-[#1d242a] border border-[#353d3a] cursor-pointer"
          >
            SAVE CHECKPOINT
          </button>
          <button
            type="button"
            disabled={!hud.hasCheckpoint}
            onClick={onLoadCheckpoint}
            className={`w-full py-2.5 px-4 text-left font-display text-lg tracking-[0.14em] border ${
              hud.hasCheckpoint
                ? 'bg-[#14191d] hover:bg-[#1d242a] border-[#353d3a] cursor-pointer'
                : 'bg-[#0b0e10] text-[#555a56] border-[#232725] cursor-not-allowed'
            }`}
          >
            LOAD CHECKPOINT
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 px-4 text-left font-display text-lg tracking-[0.14em] bg-[#14191d] hover:bg-[#1d242a] border border-[#353d3a] cursor-pointer"
          >
            SETTINGS
          </button>
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={onRestart}
              className="py-2 px-3 text-center text-xs font-mono tracking-widest bg-[#111518] hover:bg-[#1a2025] border border-[#313735] cursor-pointer"
            >
              RESTART
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="py-2 px-3 text-center text-xs font-mono tracking-widest bg-[#111518] hover:bg-[#1a2025] border border-[#313735] cursor-pointer"
            >
              MAIN MENU
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- INVENTORY & DOSSIER MODAL ---------------- */
interface InventoryModalProps {
  hud: HudSnapshot;
  onUseConsumable: (itemId: string) => void;
  onInspectNote: (noteId: string) => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  hud,
  onUseConsumable,
  onInspectNote,
  onClose,
}) => {
  // Count carried items
  const counts = new Map<string, number>();
  for (const id of hud.inventory) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const carriedEntries = Array.from(counts.entries());

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#040506]/86 p-4">
      <div
        role="dialog"
        aria-label="Inventory and Field Notes"
        className="w-full max-w-3xl max-h-[86vh] overflow-y-auto bg-[#0d1013] border border-[#3e4542] p-6 text-[#e4dfd2]"
      >
        <div className="flex items-center justify-between border-b border-[#272c2a] pb-3 mb-5">
          <div>
            <h2 className="font-display text-2xl tracking-[0.16em] font-semibold">
              INVENTORY &amp; CLINICAL DOSSIER
            </h2>
            <p className="text-xs font-mono text-[#8f958e] mt-0.5">
              Install all 5 escape components at the Reception Main Exit Console.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-mono border border-[#3e4542] hover:bg-[#1a2025] cursor-pointer"
          >
            CLOSE [I]
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: Escape Component Status + Carried Gear */}
          <div className="space-y-5">
            <div>
              <h3 className="text-xs font-mono tracking-widest text-[#9aa09a] mb-2">
                MAIN EXIT COMPONENTS ({hud.componentsInstalled}/5 INSTALLED)
              </h3>
              <div className="space-y-1.5">
                {ESCAPE_COMPONENT_IDS.map((cid) => {
                  const def = ITEM_DEFS[cid];
                  const installed = hud.installedComponents.includes(cid);
                  const carried = hud.inventory.includes(cid);
                  return (
                    <div
                      key={cid}
                      className="flex items-center justify-between px-3 py-2 bg-[#121619] border border-[#2a302d] text-xs"
                    >
                      <span className={installed || carried ? 'text-[#ece6d8]' : 'text-[#6c716c]'}>
                        {def.name}
                      </span>
                      <span
                        className={`font-mono text-[11px] ${
                          installed
                            ? 'text-[#86efac]'
                            : carried
                              ? 'text-[#facc15]'
                              : 'text-[#636863]'
                        }`}
                      >
                        {installed ? 'INSTALLED' : carried ? 'CARRIED' : 'MISSING'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-mono tracking-widest text-[#9aa09a] mb-2">
                CARRIED ITEMS &amp; SUPPLIES
              </h3>
              {carriedEntries.length === 0 ? (
                <p className="text-xs text-[#6f746f] py-3">
                  Your pockets are empty. Search desks, operating trays, and archive cabinets.
                </p>
              ) : (
                <div className="space-y-2">
                  {carriedEntries.map(([id, qty]) => {
                    const def = ITEM_DEFS[id];
                    if (!def) return null;
                    const isConsumable = def.category === 'consumable';
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[#121619] border border-[#2c3330]"
                      >
                        <div>
                          <div className="text-sm font-medium text-[#ece6d8]">
                            {def.name} {qty > 1 ? `×${qty}` : ''}
                          </div>
                          <div className="text-[11px] text-[#929790]">{def.description}</div>
                        </div>
                        {isConsumable && (
                          <button
                            type="button"
                            onClick={() => onUseConsumable(id)}
                            className="px-3 py-1 text-xs font-mono bg-[#7f1d1d] hover:bg-[#991b1b] text-[#f4efe4] cursor-pointer shrink-0"
                          >
                            USE
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Discovered Documents & Hidden Recordings */}
          <div className="space-y-5">
            <div>
              <h3 className="text-xs font-mono tracking-widest text-[#9aa09a] mb-2">
                AUDIO RECORDINGS ({hud.discoveredRecordings.length}/3)
              </h3>
              {hud.discoveredRecordings.length === 0 ? (
                <p className="text-xs text-[#6f746f] py-2">
                  No microcassettes recovered yet. Uncover all 3 to learn Blackwood’s true history.
                </p>
              ) : (
                <div className="space-y-2">
                  {hud.discoveredRecordings.map((rid) => {
                    const def = ITEM_DEFS[rid];
                    return (
                      <button
                        key={rid}
                        type="button"
                        onClick={() => onInspectNote(rid)}
                        className="w-full text-left px-3 py-2.5 bg-[#161214] hover:bg-[#22191c] border border-[#4a2626] flex items-center justify-between cursor-pointer"
                      >
                        <span className="text-xs font-medium text-[#f0deda]">{def.name}</span>
                        <span className="text-[11px] font-mono text-[#ef4444]">PLAY</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-mono tracking-widest text-[#9aa09a] mb-2">
                CLINICAL DOCUMENTS ({hud.discoveredDocuments.length}/4)
              </h3>
              {hud.discoveredDocuments.length === 0 ? (
                <p className="text-xs text-[#6f746f] py-2">No hospital documents recovered yet.</p>
              ) : (
                <div className="space-y-2">
                  {hud.discoveredDocuments.map((did) => {
                    const def = ITEM_DEFS[did];
                    return (
                      <button
                        key={did}
                        type="button"
                        onClick={() => onInspectNote(did)}
                        className="w-full text-left px-3 py-2.5 bg-[#121619] hover:bg-[#1a2024] border border-[#2c3330] flex items-center justify-between cursor-pointer"
                      >
                        <span className="text-xs font-medium text-[#e4dfd2]">{def.name}</span>
                        <span className="text-[11px] font-mono text-[#a3a8a1]">READ</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- DOCUMENT / RECORDING READER ---------------- */
interface NoteReaderModalProps {
  noteId: string;
  onClose: () => void;
}

export const NoteReaderModal: React.FC<NoteReaderModalProps> = ({ noteId, onClose }) => {
  const def = ITEM_DEFS[noteId];
  if (!def) return null;
  const isTape = def.category === 'recording';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#040506]/86 p-4">
      <div
        role="dialog"
        aria-label={def.name}
        className={`w-full max-w-lg p-7 border ${
          isTape
            ? 'bg-[#100d0e] border-[#5c2626] text-[#ece2de]'
            : 'bg-[#1b1a16] border-[#4b4638] text-[#ebe3cf]'
        }`}
      >
        <div className="text-[11px] font-mono tracking-[0.2em] text-[#a59f8f] mb-1">
          {isTape ? 'MICROCASSETTE PLAYBACK' : 'BLACKWOOD INSTITUTE ARCHIVE FILE'}
        </div>
        <h2 className="font-display text-2xl tracking-[0.12em] font-semibold mb-4">{def.name}</h2>

        {def.clueText && <p className="text-sm leading-relaxed text-[#dbd3bf] mb-6">{def.clueText}</p>}

        {def.transcript && (
          <div className="space-y-2.5 mb-6 font-mono text-xs leading-relaxed text-[#e6d5d0]">
            {def.transcript.map((line, idx) => (
              <p key={idx}>{line}</p>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-mono tracking-widest bg-[#7f1d1d] hover:bg-[#991b1b] text-[#f5f0e5] cursor-pointer"
        >
          CONTINUE [ESC]
        </button>
      </div>
    </div>
  );
};

/* ---------------- LIVE CCTV SECURITY CONSOLE OVERLAY ---------------- */
interface CctvOverlayProps {
  activeCamIndex: number;
  signalLost: boolean;
  anomalyActive: boolean;
  powerRestored: boolean;
  archiveUnlocked: boolean;
  elapsedSeconds: number;
  onSelectCamera: (idx: number) => void;
  onUnlockArchive: () => void;
  onClose: () => void;
}

export const CctvOverlay: React.FC<CctvOverlayProps> = ({
  activeCamIndex,
  signalLost,
  anomalyActive,
  powerRestored,
  archiveUnlocked,
  elapsedSeconds,
  onSelectCamera,
  onUnlockArchive,
  onClose,
}) => {
  const cam = CCTV_CAMERAS[activeCamIndex] ?? CCTV_CAMERAS[0];

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-6">
      {/* Authentic green-tinted CRT surveillance frame over the live 3D camera */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: signalLost
            ? '#080b0a'
            : 'radial-gradient(ellipse at center, rgba(16, 48, 32, 0.08) 45%, rgba(4, 14, 10, 0.65) 100%)',
        }}
      />

      {signalLost && (
        <div className="fixed inset-0 flex flex-col items-center justify-center font-mono text-[#9ca3af] z-10">
          <div className="text-2xl tracking-[0.3em] mb-2">NO SIGNAL</div>
          <div className="text-xs tracking-widest text-[#6b7280]">
            INTERFERENCE DETECTED ON {cam.code} — REACQUIRING FEED...
          </div>
        </div>
      )}

      {/* Top Surveillance Telemetry Bar */}
      <div className="relative z-20 flex items-center justify-between bg-[#070b09]/88 border border-[#2a4236] px-4 py-2.5 font-mono text-xs text-[#9ee0b8]">
        <div className="flex items-center gap-4">
          <span className="font-semibold tracking-widest">
            {cam.code} — {cam.label}
          </span>
          <span className="text-[#699e7e] tabular-nums">
            1994-11-19 03:{formatTime(elapsedSeconds)}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto px-3 py-1 bg-[#14221b] hover:bg-[#1e3329] border border-[#3a5c4b] text-[#d3f5df] cursor-pointer"
        >
          EXIT TERMINAL [ESC]
        </button>
      </div>

      {/* Anomaly Alert Caption */}
      {anomalyActive && !signalLost && (
        <div className="relative z-20 self-center px-4 py-1.5 bg-[#1a0909]/88 border border-[#7f1d1d] font-mono text-xs tracking-widest text-[#fca5a5]">
          MOTION ANOMALY DETECTED IN SECTOR — CHECK CORRIDOR SHADOWS
        </div>
      )}

      {/* Bottom Camera Switcher & Archive Blast Door Control */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 bg-[#070b09]/92 border border-[#2a4236] p-3.5 pointer-events-auto">
        <div className="flex flex-wrap items-center gap-2">
          {CCTV_CAMERAS.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCamera(idx)}
              className={`px-3 py-1.5 text-xs font-mono tracking-wider border cursor-pointer whitespace-nowrap ${
                idx === activeCamIndex
                  ? 'bg-[#19402d] border-[#4ade80] text-[#ecfdf5]'
                  : 'bg-[#0d1411] border-[#273d32] text-[#83ad94] hover:border-[#416b55]'
              }`}
            >
              {c.code}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={archiveUnlocked}
          onClick={onUnlockArchive}
          className={`px-4 py-1.5 text-xs font-mono tracking-widest border whitespace-nowrap ${
            archiveUnlocked
              ? 'bg-[#12261b] border-[#22c55e] text-[#86efac] cursor-default'
              : powerRestored
                ? 'bg-[#8f1d1d] hover:bg-[#a82424] border-[#dc2626] text-[#f5f0e5] cursor-pointer'
                : 'bg-[#181a1c] border-[#3a3f42] text-[#8d9399] cursor-pointer'
          }`}
        >
          {archiveUnlocked
            ? 'ARCHIVE BLAST DOOR: UNLOCKED'
            : powerRestored
              ? 'UNLOCK ARCHIVE BLAST DOOR'
              : 'ARCHIVE LOCKED (RESTORE BASEMENT POWER)'}
        </button>
      </div>
    </div>
  );
};

/* ---------------- CIRCUIT BREAKER PUZZLE MODAL ---------------- */
interface BreakerModalProps {
  switches: boolean[];
  hasFuse: boolean;
  powerRestored: boolean;
  onToggleSwitch: (index: number) => void;
  onClose: () => void;
}

export const BreakerModal: React.FC<BreakerModalProps> = ({
  switches,
  hasFuse,
  powerRestored,
  onToggleSwitch,
  onClose,
}) => {
  const weights = [40, 30, 50, 30];
  const voltage = switches.reduce((sum, on, i) => sum + (on ? weights[i] : 0), 0);
  const solved = isBreakerSolved(switches);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#040506]/86 p-4">
      <div
        role="dialog"
        aria-label="Basement Circuit Breaker Panel"
        className="w-full max-w-md bg-[#111315] border border-[#4a3b31] p-6 text-[#e4dfd2]"
      >
        <div className="flex items-center justify-between border-b border-[#2b2a27] pb-3 mb-4">
          <h2 className="font-display text-2xl tracking-[0.14em] font-semibold">
            SUBSTATION BREAKER PANEL
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 text-xs font-mono border border-[#3e4542] hover:bg-[#1c2126] cursor-pointer"
          >
            CLOSE
          </button>
        </div>

        <p className="text-xs text-[#a5a8a0] mb-4 leading-relaxed">
          Match target substation output of <strong className="text-[#facc15]">120V</strong> (Relay
          Pattern: <span className="font-mono text-[#e5e0d4]">ON · OFF · ON · ON</span>) to restore
          hospital lighting and bring Security Archive controls online.
        </p>

        {!hasFuse && !powerRestored && (
          <div className="mb-4 px-3 py-2 bg-[#2b1010] border border-[#7f1d1d] text-xs font-mono text-[#fca5a5]">
            MISSING SUBSTATION RELAY FUSE — Search the Basement Tunnels first.
          </div>
        )}

        <div className="flex items-center justify-between bg-[#0a0c0e] border border-[#2c312e] px-4 py-3 mb-5 font-mono tabular-nums">
          <span className="text-xs text-[#9aa09a]">OUTPUT VOLTAGE</span>
          <span
            className={`text-xl font-semibold ${
              solved || powerRestored ? 'text-[#4ade80]' : 'text-[#f59e0b]'
            }`}
          >
            {powerRestored ? '120V · ONLINE' : `${voltage}V / 120V`}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-3 mb-4">
          {switches.map((on, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onToggleSwitch(idx)}
              className={`py-4 flex flex-col items-center gap-2 border font-mono text-xs cursor-pointer transition-colors ${
                on
                  ? 'bg-[#193322] border-[#22c55e] text-[#dcfce7]'
                  : 'bg-[#181b1e] border-[#383e42] text-[#8d9398]'
              }`}
            >
              <span className="text-[10px]">R-0{idx + 1}</span>
              <span className="text-sm font-semibold">{on ? 'ON' : 'OFF'}</span>
              <span className="text-[10px] text-[#a5aaa3]">{weights[idx]}V</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------------- ENDINGS & GAME OVER MODAL ---------------- */
interface EndingModalProps {
  hud: HudSnapshot;
  difficulty: Difficulty;
  onPlayAgain: () => void;
  onLoadCheckpoint: () => void;
  onMainMenu: () => void;
}

export const EndingModal: React.FC<EndingModalProps> = ({
  hud,
  difficulty,
  onPlayAgain,
  onLoadCheckpoint,
  onMainMenu,
}) => {
  const copyMap = {
    escape: {
      kicker: 'ENDING I OF III',
      title: 'THE ESCAPE',
      body: 'The hydraulic bolts slam open. Cold night air rushes across your face as you stumble down the rain-slicked steps of Blackwood Institute. Behind you, the fluorescent lights inside Reception blink out one by one—yet you never learned why you woke up on that floor.',
      accent: 'text-[#86efac]',
    },
    truth: {
      kicker: 'ENDING II OF III · SECRET ENDING',
      title: 'THE TRUTH',
      body: 'You burst through the Main Exit clutching Dr. Vance’s three microcassettes. Subject 09. Orderly #04. The isolation trials that warped the corridors and erased every patient who tried to leave. This time, Blackwood Institute will not bury what happened behind its doors.',
      accent: 'text-[#facc15]',
    },
    loop: {
      kicker: 'ENDING III OF III · HIDDEN CHAMBER ENDING',
      title: 'THE LOOP',
      body: 'As your hand presses the Observation Chamber 0 Reset Terminal, every lock in the hospital clicks shut in unison. The fluorescent hum swells. Your vision narrows—and when you open your eyes, cold Reception tile lies beneath your shoulders. Three slow knocks echo at the door.',
      accent: 'text-[#c084fc]',
    },
    caught: {
      kicker: 'CONTAINMENT RESTORED',
      title: 'THE CARETAKER FOUND YOU',
      body: 'Long, pale fingers close around your shoulder in the dark. The fluorescent tube sputters out. When you wake again on the Reception floor, the corridors will have shifted once more.',
      accent: 'text-[#ef4444]',
    },
  };

  const info = copyMap[hud.ending ?? 'caught'];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040506]/94 p-6">
      <div
        role="dialog"
        aria-label={info.title}
        className="w-full max-w-xl bg-[#0c0f12] border border-[#3d4440] p-8 text-[#e7e2d5]"
      >
        <div className={`text-xs font-mono tracking-[0.24em] mb-2 ${info.accent}`}>
          {info.kicker}
        </div>
        <h2 className="font-display text-4xl md:text-5xl tracking-[0.15em] font-bold mb-4">
          {info.title}
        </h2>
        <p className="text-sm leading-relaxed text-[#b9bdb5] mb-6">{info.body}</p>

        {/* Mastery / Progress Metrics */}
        <div className="grid grid-cols-3 gap-3 border-y border-[#262b29] py-4 mb-6 font-mono tabular-nums">
          <div>
            <div className="text-[10px] text-[#838882] tracking-widest">TIME</div>
            <div className="text-lg text-[#ece6d8]">{formatTime(hud.elapsedSeconds)}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#838882] tracking-widest">COMPONENTS</div>
            <div className="text-lg text-[#ece6d8]">
              {hud.componentsInstalled}/{hud.totalComponents}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#838882] tracking-widest">TAPES · MODE</div>
            <div className="text-lg text-[#ece6d8]">
              {hud.recordingsFound}/3 · {difficulty.toUpperCase()}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="px-5 py-2.5 font-display text-lg tracking-[0.14em] bg-[#8f1d1d] hover:bg-[#a82424] text-[#f5f0e5] border border-[#c24141]/50 cursor-pointer"
          >
            PLAY AGAIN
          </button>
          {hud.hasCheckpoint && (
            <button
              type="button"
              onClick={onLoadCheckpoint}
              className="px-5 py-2.5 font-display text-lg tracking-[0.14em] bg-[#14191d] hover:bg-[#1d242a] border border-[#3a413e] cursor-pointer"
            >
              LOAD CHECKPOINT
            </button>
          )}
          <button
            type="button"
            onClick={onMainMenu}
            className="px-5 py-2.5 font-display text-lg tracking-[0.14em] bg-[#14191d] hover:bg-[#1d242a] border border-[#3a413e] cursor-pointer"
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};
