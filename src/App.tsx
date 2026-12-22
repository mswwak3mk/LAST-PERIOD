/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { EndingScreen } from './components/EndingScreen';
import { HudOverlay } from './components/HudOverlay';
import { InventoryModal, InventoryTab } from './components/InventoryModal';
import { PauseMenu } from './components/PauseMenu';
import { PuzzleModal } from './components/PuzzleModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { DEFAULT_SETTINGS } from './game/content';
import { SchoolGameEngine } from './game/SchoolGameEngine';
import { EndingId, GameScreen, GameSettings, HudSnapshot } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SchoolGameEngine | null>(null);

  const [screen, setScreen] = useState<GameScreen>('title');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryTab, setInventoryTab] = useState<InventoryTab>('items');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedRecId, setSelectedRecId] = useState<string | null>(null);
  const [activePuzzleId, setActivePuzzleId] = useState<string | null>(null);
  const [endingId, setEndingId] = useState<EndingId | null>(null);
  const [muted, setMuted] = useState(false);
  const [hasSave, setHasSave] = useState(false);

  const modalOpenRef = useRef(false);
  modalOpenRef.current = settingsOpen || inventoryOpen || Boolean(activePuzzleId);

  useEffect(() => {
    engineRef.current?.setModalOpen(modalOpenRef.current);
  }, [settingsOpen, inventoryOpen, activePuzzleId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (settingsOpen) {
        e.preventDefault();
        setSettingsOpen(false);
      } else if (activePuzzleId) {
        e.preventDefault();
        setActivePuzzleId(null);
      } else if (inventoryOpen) {
        e.preventDefault();
        setInventoryOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, inventoryOpen, activePuzzleId]);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new SchoolGameEngine(mountRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onOpenPuzzle: (puzzleId) => setActivePuzzleId(puzzleId),
      onOpenDocument: (docId) => {
        engineRef.current?.notifyDocumentRead(docId);
        setSelectedDocId(docId);
        setInventoryTab('docs');
        setInventoryOpen(true);
      },
      onOpenRecording: (recId) => {
        engineRef.current?.notifyRecordingHeard(recId);
        setSelectedRecId(recId);
        setInventoryTab('tapes');
        setInventoryOpen(true);
      },
      onToggleInventory: () => {
        setSelectedDocId(null);
        setSelectedRecId(null);
        setInventoryTab('items');
        setInventoryOpen((open) => !open);
      },
      onPauseRequest: () => engineRef.current?.pauseGame(),
      onStateChange: (nextScreen) => {
        setScreen(nextScreen);
        if (engineRef.current) {
          setHasSave(engineRef.current.hasSaveFile());
        }
      },
      onEnding: (endId) => setEndingId(endId),
    });

    engineRef.current = engine;
    const initialSettings = engine.getSettings();
    setSettings(initialSettings);
    setHasSave(engine.hasSaveFile());
    document.documentElement.lang = initialSettings.language;
    document.documentElement.dir = initialSettings.language === 'ar' ? 'rtl' : 'ltr';

    // ?autostart=1 support for seamless automated verification
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const chParam = Math.min(5, Math.max(1, Number(params.get('chapter')) || 1));
      engine.startNewGame(chParam, false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const handleToggleLanguage = () => {
    handleSettingsChange({
      ...settings,
      language: settings.language === 'ar' ? 'en' : 'ar',
    });
  };

  const engine = engineRef.current;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e100f]">
      {/* Isolated WebGL canvas container — React state never tears down the scene */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {/* Title Screen */}
      {screen === 'title' && (
        <TitleScreen
          lang={settings.language}
          hasSave={hasSave}
          highestChapter={engine?.getProgress().highestChapterUnlocked ?? 1}
          unlockedEndings={engine?.getUnlockedEndings() ?? []}
          onNewGame={(ch) => engine?.startNewGame(ch ?? 1)}
          onContinue={() => engine?.continueGame()}
          onOpenSettings={() => setSettingsOpen(true)}
          onToggleLanguage={handleToggleLanguage}
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'playing' && hud && (
        <HudOverlay
          hud={hud}
          lang={settings.language}
          subtitlesEnabled={settings.subtitles}
          muted={muted}
          onToggleMute={() => {
            setMuted((m) => !m);
            engine?.toggleMute();
          }}
          onPause={() => engine?.pauseGame()}
          onOpenInventory={() => {
            setSelectedDocId(null);
            setSelectedRecId(null);
            setInventoryTab('items');
            setInventoryOpen(true);
          }}
          onToggleFlashlight={() => engine?.toggleFlashlight()}
          onInteract={() => engine?.tryInteract()}
          onTouchMove={(x, z) => engine?.setTouchMove(x, z)}
        />
      )}

      {/* Inventory / Documents / Recordings / Quests Modal */}
      {inventoryOpen && engine && (
        <InventoryModal
          lang={settings.language}
          progress={engine.getProgress()}
          initialTab={inventoryTab}
          selectedDocId={selectedDocId}
          selectedRecId={selectedRecId}
          onUseBattery={() => {
            engine.useBatteryItem();
            setInventoryOpen(true);
          }}
          onPlayRecording={(recId) => engine.notifyRecordingHeard(recId)}
          onClose={() => setInventoryOpen(false)}
        />
      )}

      {/* Puzzle Modal */}
      {activePuzzleId && engine && (
        <PuzzleModal
          puzzleId={activePuzzleId}
          lang={settings.language}
          onSolved={(puzzleId) => {
            engine.notifyPuzzleSolved(puzzleId);
            setActivePuzzleId(null);
          }}
          onClose={() => setActivePuzzleId(null)}
        />
      )}

      {/* Pause Menu */}
      {screen === 'paused' && (
        <PauseMenu
          lang={settings.language}
          hasSave={hasSave}
          onResume={() => engine?.resumeGame()}
          onSaveNow={() => engine?.saveCheckpoint()}
          onReloadSave={() => engine?.reloadLastSave()}
          onOpenSettings={() => setSettingsOpen(true)}
          onReturnTitle={() => engine?.returnToTitle()}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Ending Screen */}
      {screen === 'ending' && endingId && hud && (
        <EndingScreen
          endingId={endingId}
          lang={settings.language}
          playTimeSec={hud.playTimeSec}
          secretsFound={hud.secretsFound}
          totalSecrets={hud.totalSecrets}
          puzzlesSolved={hud.puzzlesSolvedCount}
          totalPuzzles={hud.totalPuzzles}
          onPlayAgain={() => engine?.startNewGame(1)}
          onReturnTitle={() => engine?.returnToTitle()}
        />
      )}
    </div>
  );
}
