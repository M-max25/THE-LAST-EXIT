import { useEffect, useRef, useState } from 'react';
import {
  BreakerModal,
  CctvOverlay,
  EndingModal,
  InventoryModal,
  NoteReaderModal,
  PauseModal,
  SettingsModal,
} from './components/GameModals';
import { PlayingHud } from './components/PlayingHud';
import { TitleScreen } from './components/TitleScreen';
import { HospitalEngine } from './game/HospitalEngine';
import { loadCheckpoint, loadSettings, saveSettings } from './game/storage';
import type { GameSettings, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  phase: 'explore',
  zone: 'reception',
  zoneName: 'Reception Lobby',
  health: 100,
  maxHealth: 100,
  stamina: 100,
  battery: 100,
  flashlightOn: true,
  crouching: false,
  hiding: false,
  running: false,
  stealthState: 'exposed',
  componentsInstalled: 0,
  componentsCollected: 0,
  totalComponents: 5,
  recordingsFound: 0,
  documentsFound: 0,
  powerRestored: false,
  archiveUnlocked: false,
  secretUnlocked: false,
  emergencyLighting: false,
  promptText: null,
  subtitle: null,
  toast: null,
  threatIntensity: 0,
  damageFlash: 0,
  cinematicStep: 0,
  cinematicProgress: 0,
  elapsedSeconds: 0,
  pointerLocked: false,
  caretakerMode: 'patrol',
  activeNoteId: null,
  ending: null,
  breakerSwitches: [false, true, false, false],
  inventory: [],
  installedComponents: [],
  discoveredDocuments: [],
  discoveredRecordings: [],
  hasCheckpoint: false,
  muted: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HospitalEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    hasCheckpoint: loadCheckpoint() !== null,
  }));
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Mount Three.js engine ONCE in isolated ref container so React HUD re-renders never tear down WebGL
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    document.body.dataset.state = 'title';
    const initialSettings = loadSettings();
    const engine = new HospitalEngine(
      mount,
      (snapshot) => {
        setHud(snapshot);
      },
      initialSettings
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewGame(true, false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const cctvStatus = engineRef.current?.getCctvStatus() ?? {
    index: 0,
    signalLost: false,
    anomalyActive: false,
    archiveUnlocked: hud.archiveUnlocked,
    powerRestored: hud.powerRestored,
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#060709]">
      {/* Dedicated isolated WebGL canvas host */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* Title Screen */}
      {hud.screen === 'title' && (
        <TitleScreen
          hasCheckpoint={hud.hasCheckpoint}
          onNewGame={() => engineRef.current?.startNewGame(false)}
          onContinue={() => engineRef.current?.continueFromCheckpoint()}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {/* Active Playing HUD */}
      {hud.screen === 'playing' && hud.phase !== 'cctv' && (
        <PlayingHud
          hud={hud}
          crtEnabled={settings.crtEffect}
          onToggleInventory={() => engineRef.current?.toggleInventory()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.setPaused(true)}
          onSkipCinematic={() => engineRef.current?.skipCinematic()}
          onRequestLook={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {/* Live CCTV Security Camera Feed Overlay */}
      {hud.screen === 'playing' && hud.phase === 'cctv' && (
        <CctvOverlay
          activeCamIndex={cctvStatus.index}
          signalLost={cctvStatus.signalLost}
          anomalyActive={cctvStatus.anomalyActive}
          powerRestored={hud.powerRestored}
          archiveUnlocked={hud.archiveUnlocked}
          elapsedSeconds={hud.elapsedSeconds}
          onSelectCamera={(idx) => engineRef.current?.selectCctvCamera(idx)}
          onUnlockArchive={() => engineRef.current?.triggerArchiveRemoteUnlock()}
          onClose={() => engineRef.current?.closeSubModal()}
        />
      )}

      {/* Basement Circuit Breaker Puzzle Modal */}
      {hud.screen === 'playing' && hud.phase === 'breaker' && (
        <BreakerModal
          switches={hud.breakerSwitches}
          hasFuse={hud.inventory.includes('breaker_fuse')}
          powerRestored={hud.powerRestored}
          onToggleSwitch={(idx) => engineRef.current?.toggleBreakerSwitch(idx)}
          onClose={() => engineRef.current?.closeSubModal()}
        />
      )}

      {/* Inventory & Clinical Dossier Modal */}
      {hud.screen === 'playing' && hud.phase === 'inventory' && (
        <InventoryModal
          hud={hud}
          onUseConsumable={(itemId) => engineRef.current?.useConsumable(itemId)}
          onInspectNote={(noteId) => engineRef.current?.playRecording(noteId)}
          onClose={() => engineRef.current?.closeSubModal()}
        />
      )}

      {/* Document / Audio Tape Reader */}
      {hud.screen === 'playing' && hud.phase === 'note' && hud.activeNoteId && (
        <NoteReaderModal
          noteId={hud.activeNoteId}
          onClose={() => engineRef.current?.closeSubModal()}
        />
      )}

      {/* Pause Modal */}
      {hud.screen === 'paused' && !settingsOpen && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.setPaused(false)}
          onSaveCheckpoint={() => engineRef.current?.saveCurrentCheckpoint()}
          onLoadCheckpoint={() => engineRef.current?.continueFromCheckpoint()}
          onOpenSettings={() => setSettingsOpen(true)}
          onRestart={() => engineRef.current?.startNewGame(true)}
          onMainMenu={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Settings Modal (accessible from Title or Pause) */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Endings & Caught Modal */}
      {hud.screen === 'gameover' && (
        <EndingModal
          hud={hud}
          difficulty={settings.difficulty}
          onPlayAgain={() => engineRef.current?.startNewGame(false)}
          onLoadCheckpoint={() => engineRef.current?.continueFromCheckpoint()}
          onMainMenu={() => engineRef.current?.returnToTitle()}
        />
      )}
    </main>
  );
}
