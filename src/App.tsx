import React, { useState, useEffect, useCallback } from 'react';
import {
  CanvasElement,
  CanvasElementProps,
  CanvasTheme,
  HistoryState,
  Screen,
  ScreenTemplateId,
  WinUIComponentType,
  WindowPreset,
  WorkspaceMode,
} from './types/editor';
import {
  COMPONENT_REGISTRY,
  createScreenFromTemplate,
  INITIAL_SCREENS,
  WINDOW_PRESETS,
} from './data/componentRegistry';
import {
  applyFlowWireLink,
  computeCenteredPosition,
  computeNudgeOffset,
  duplicateElement,
  pasteElementToScreen,
  pushHistoryState,
  syncAndCreateScreensForNavItems,
  syncShellPinnedElements,
  validateProjectImport,
} from './utils/canvasMath';
import { exportWindowFrameAsPng } from './utils/exportPng';
import { TopToolbar } from './components/TopToolbar';
import { LeftPalette } from './components/LeftPalette';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { FlowCanvasView } from './components/FlowCanvasView';
import { RightInspector } from './components/RightInspector';

const STORAGE_KEY = 'fluentdraft_winui3_project_v2';

function loadInitialState(): HistoryState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const validated = validateProjectImport(parsed);
      if (validated.valid && validated.screens && validated.activeScreenId) {
        return {
          screens: validated.screens,
          activeScreenId: validated.activeScreenId,
        };
      }
    }
  } catch {
    // Fallback to initial seed screens
  }
  return {
    screens: JSON.parse(JSON.stringify(INITIAL_SCREENS)),
    activeScreenId: INITIAL_SCREENS[0].id,
  };
}

export default function App() {
  const [initialState] = useState<HistoryState>(loadInitialState);
  const [screens, setScreens] = useState<Screen[]>(initialState.screens);
  const [activeScreenId, setActiveScreenId] = useState<string>(initialState.activeScreenId);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    initialState.screens[0]?.elements[1]?.id ?? null
  );
  const [clipboardElement, setClipboardElement] = useState<CanvasElement | null>(null);

  // Undo / Redo History Stack
  const [history, setHistory] = useState<HistoryState[]>([initialState]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Viewport & Canvas Settings
  const [zoom, setZoom] = useState<number>(0.65);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [smartContainerDrag, setSmartContainerDrag] = useState<boolean>(true);
  const [windowPreset, setWindowPreset] = useState<WindowPreset>(WINDOW_PRESETS[0]);
  const [canvasTheme, setCanvasTheme] = useState<CanvasTheme>('light');
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('design');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const isPreviewMode = workspaceMode === 'preview';
  const isFlowMode = workspaceMode === 'flow';

  const handleSelectWorkspaceMode = useCallback((nextMode: WorkspaceMode) => {
    setWorkspaceMode(nextMode);
    setPan({ x: 0, y: 0 });
    setZoom(nextMode === 'flow' ? 1.0 : nextMode === 'preview' ? 0.9 : 0.65);
  }, []);

  const activeScreen =
    screens.find((s) => s.id === activeScreenId) || screens[0];

  const selectedElement =
    activeScreen.elements.find((el) => el.id === selectedElementId) || null;

  // Persist to localStorage whenever screens or activeScreenId changes
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ screens, activeScreenId })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [screens, activeScreenId]);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Commit state change to history stack
  const commitState = useCallback(
    (nextScreens: Screen[], nextActiveScreenId: string = activeScreenId) => {
      setScreens(nextScreens);
      setActiveScreenId(nextActiveScreenId);
      setHistory((prevHistory) => {
        const res = pushHistoryState(prevHistory, historyIndex, {
          screens: nextScreens,
          activeScreenId: nextActiveScreenId,
        });
        setHistoryIndex(res.index);
        return res.history;
      });
    },
    [activeScreenId, historyIndex]
  );

  // Undo & Redo handlers
  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const prevIdx = historyIndex - 1;
    const snapshot = JSON.parse(JSON.stringify(history[prevIdx])) as HistoryState;
    setScreens(snapshot.screens);
    setActiveScreenId(snapshot.activeScreenId);
    setHistoryIndex(prevIdx);
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const snapshot = JSON.parse(JSON.stringify(history[nextIdx])) as HistoryState;
    setScreens(snapshot.screens);
    setActiveScreenId(snapshot.activeScreenId);
    setHistoryIndex(nextIdx);
  }, [history, historyIndex]);

  // Transient element update during drag/resize (does not push history on every frame)
  const handleUpdateElementTransient = useCallback(
    (elementId: string, patch: Partial<CanvasElement>) => {
      setScreens((prev) =>
        prev.map((s) =>
          s.id === activeScreen.id
            ? {
                ...s,
                elements: s.elements.map((el) =>
                  el.id === elementId ? { ...el, ...patch } : el
                ),
              }
            : s
        )
      );
    },
    [activeScreen.id]
  );

  const handleUpdateBatchElementsTransient = useCallback(
    (patches: Record<string, Partial<CanvasElement>>) => {
      setScreens((prev) =>
        prev.map((s) =>
          s.id === activeScreen.id
            ? {
                ...s,
                elements: s.elements.map((el) =>
                  patches[el.id] ? { ...el, ...patches[el.id] } : el
                ),
              }
            : s
        )
      );
    },
    [activeScreen.id]
  );

  // Committed element update (syncs shell-pinned elements & pushes onto undo history stack)
  const handleCommitElementUpdate = useCallback(
    (elementId: string, patch: Partial<CanvasElement>) => {
      const updated = screens.map((s) =>
        s.id === activeScreen.id
          ? {
              ...s,
              elements: s.elements.map((el) =>
                el.id === elementId ? { ...el, ...patch } : el
              ),
            }
          : s
      );
      const synced = syncShellPinnedElements(updated, activeScreen.id);
      commitState(synced);
    },
    [screens, activeScreen.id, commitState]
  );

  const handleCommitBatchElementUpdates = useCallback(
    (patches: Record<string, Partial<CanvasElement>>) => {
      const updated = screens.map((s) =>
        s.id === activeScreen.id
          ? {
              ...s,
              elements: s.elements.map((el) =>
                patches[el.id] ? { ...el, ...patches[el.id] } : el
              ),
            }
          : s
      );
      const synced = syncShellPinnedElements(updated, activeScreen.id);
      commitState(synced);
    },
    [screens, activeScreen.id, commitState]
  );

  const handleUpdateElementProps = useCallback(
    (elementId: string, propPatch: Partial<CanvasElementProps>) => {
      const updated = screens.map((s) =>
        s.id === activeScreen.id
          ? {
              ...s,
              elements: s.elements.map((el) =>
                el.id === elementId
                  ? { ...el, props: { ...el.props, ...propPatch } }
                  : el
              ),
            }
          : s
      );
      const synced = syncShellPinnedElements(updated, activeScreen.id);
      commitState(synced);
    },
    [screens, activeScreen.id, commitState]
  );

  // One-click Sync & Create Screens for All Nav Items
  const handleSyncAndCreateNavScreens = useCallback(
    (navElementId: string) => {
      const res = syncAndCreateScreensForNavItems(screens, activeScreen.id, navElementId);
      commitState(res.screens, activeScreen.id);
      if (res.createdCount > 0) {
        showNotice(
          `Created ${res.createdCount} screen(s) and linked all NavigationView items.`
        );
      } else {
        showNotice('Synced all NavigationView items to existing screens.');
      }
    },
    [screens, activeScreen.id, commitState, showNotice]
  );

  // Insert a component at specific coordinates or centered on active screen
  const handleInsertComponentAt = useCallback(
    (type: WinUIComponentType, x?: number, y?: number) => {
      const def = COMPONENT_REGISTRY[type];
      const maxZ = activeScreen.elements.reduce((max, el) => Math.max(max, el.zIndex), 0);
      const clientHeight = windowPreset.height - 36;

      const pos =
        typeof x === 'number' && typeof y === 'number'
          ? { x, y }
          : computeCenteredPosition(
              windowPreset.width,
              clientHeight,
              def.defaultWidth,
              def.defaultHeight,
              snapToGrid,
              activeScreen.elements.length
            );

      const newElement: CanvasElement = {
        id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type,
        name: `${def.label} ${activeScreen.elements.length + 1}`,
        x: pos.x,
        y: pos.y,
        width: def.defaultWidth,
        height: def.defaultHeight,
        zIndex: maxZ + 1,
        isShellPinned: type === 'NavigationView' ? true : undefined,
        props: JSON.parse(JSON.stringify(def.defaultProps)),
      };

      const updated = screens.map((s) =>
        s.id === activeScreen.id
          ? { ...s, elements: [...s.elements, newElement] }
          : s
      );
      const synced = syncShellPinnedElements(updated, activeScreen.id);
      commitState(synced);
      setSelectedElementId(newElement.id);
    },
    [activeScreen, windowPreset, snapToGrid, screens, commitState]
  );

  // Duplicate element
  const handleDuplicateElement = useCallback(
    (elementId: string) => {
      const target = activeScreen.elements.find((el) => el.id === elementId);
      if (!target) return;
      const newId = `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const cloned: CanvasElement = {
        ...duplicateElement(target, activeScreen.elements, newId),
        isShellPinned: false,
      };

      const nextScreens = screens.map((s) =>
        s.id === activeScreen.id
          ? { ...s, elements: [...s.elements, cloned] }
          : s
      );
      commitState(nextScreens);
      setSelectedElementId(cloned.id);
    },
    [activeScreen, screens, commitState]
  );

  // Delete element
  const handleDeleteElement = useCallback(
    (elementId: string) => {
      const updated = screens.map((s) =>
        s.id === activeScreen.id
          ? { ...s, elements: s.elements.filter((el) => el.id !== elementId) }
          : s
      );
      const synced = syncShellPinnedElements(updated, activeScreen.id);
      commitState(synced);
      if (selectedElementId === elementId) {
        setSelectedElementId(null);
      }
    },
    [activeScreen.id, screens, selectedElementId, commitState]
  );

  // Layer ordering helpers
  const handleBringToFront = useCallback(
    (elementId: string) => {
      const maxZ = activeScreen.elements.reduce((max, el) => Math.max(max, el.zIndex), 0);
      handleCommitElementUpdate(elementId, { zIndex: maxZ + 1 });
    },
    [activeScreen.elements, handleCommitElementUpdate]
  );

  const handleSendToBack = useCallback(
    (elementId: string) => {
      const minZ = activeScreen.elements.reduce((min, el) => Math.min(min, el.zIndex), 1);
      handleCommitElementUpdate(elementId, { zIndex: Math.max(0, minZ - 1) });
    },
    [activeScreen.elements, handleCommitElementUpdate]
  );

  const handleStepLayer = useCallback(
    (elementId: string, delta: number) => {
      const target = activeScreen.elements.find((el) => el.id === elementId);
      if (!target) return;
      handleCommitElementUpdate(elementId, {
        zIndex: Math.max(0, target.zIndex + delta),
      });
    },
    [activeScreen.elements, handleCommitElementUpdate]
  );

  // Screen Manager Actions (Supports 4 Starter Presets)
  const handleAddScreen = useCallback(
    (templateId: ScreenTemplateId = 'blank') => {
      const nextIdx = screens.length + 1;
      const newScreen = createScreenFromTemplate(templateId, nextIdx, screens);
      const updated = [...screens, newScreen];
      const synced = syncShellPinnedElements(updated, newScreen.id);
      commitState(synced, newScreen.id);
      const firstNonPinned = newScreen.elements.find((el) => !el.isShellPinned);
      setSelectedElementId(firstNonPinned?.id ?? newScreen.elements[0]?.id ?? null);
      showNotice(`Added screen "${newScreen.name}".`);
    },
    [screens, commitState, showNotice]
  );

  const handleDuplicateScreen = useCallback(
    (screenId: string) => {
      const source = screens.find((s) => s.id === screenId);
      if (!source) return;
      const copy: Screen = {
        id: `screen-${Date.now()}`,
        name: `${source.name} Copy`,
        windowTitle: source.windowTitle,
        elements: JSON.parse(JSON.stringify(source.elements)),
      };
      const nextScreens = [...screens, copy];
      commitState(nextScreens, copy.id);
      setSelectedElementId(null);
      showNotice(`Duplicated screen "${source.name}".`);
    },
    [screens, commitState, showNotice]
  );

  const handleDeleteScreen = useCallback(
    (screenId: string) => {
      if (screens.length <= 1) return;
      const filtered = screens.filter((s) => s.id !== screenId);
      const nextActiveId =
        screenId === activeScreen.id ? filtered[0].id : activeScreen.id;
      commitState(filtered, nextActiveId);
      setSelectedElementId(null);
    },
    [screens, activeScreen.id, commitState]
  );

  const handleRenameScreen = useCallback(
    (screenId: string, newName: string) => {
      const nextScreens = screens.map((s) =>
        s.id === screenId ? { ...s, name: newName } : s
      );
      commitState(nextScreens);
    },
    [screens, commitState]
  );

  const handleClearScreen = useCallback(() => {
    const nextScreens = screens.map((s) =>
      s.id === activeScreen.id
        ? { ...s, elements: s.elements.filter((el) => el.isShellPinned) }
        : s
    );
    commitState(nextScreens);
    setSelectedElementId(null);
  }, [screens, activeScreen.id, commitState]);

  const handleUpdateScreenMeta = useCallback(
    (patch: Partial<Pick<Screen, 'name' | 'windowTitle'>>) => {
      const nextScreens = screens.map((s) =>
        s.id === activeScreen.id ? { ...s, ...patch } : s
      );
      commitState(nextScreens);
    },
    [screens, activeScreen.id, commitState]
  );

  // UI Flow Whiteboard Handlers
  const handleLinkPortToScreen = useCallback(
    (
      sourceScreenId: string,
      elementId: string,
      itemIndex: number | undefined,
      targetScreenId: string | null
    ) => {
      const nextScreens = applyFlowWireLink(
        screens,
        sourceScreenId,
        elementId,
        itemIndex,
        targetScreenId
      );
      commitState(nextScreens, activeScreen.id);
      if (targetScreenId) {
        const targetScreen = screens.find((s) => s.id === targetScreenId);
        showNotice(
          `Connected prototype wire to "${targetScreen?.name || targetScreenId}".`
        );
      } else {
        showNotice('Unlinked prototype wire.');
      }
    },
    [screens, activeScreen.id, commitState, showNotice]
  );

  const handleUpdateScreenFlowPositionTransient = useCallback(
    (screenId: string, flowX: number, flowY: number) => {
      setScreens((prev) =>
        prev.map((s) => (s.id === screenId ? { ...s, flowX, flowY } : s))
      );
    },
    []
  );

  const handleCommitScreenFlowPosition = useCallback(
    (screenId: string, flowX: number, flowY: number) => {
      const nextScreens = screens.map((s) =>
        s.id === screenId ? { ...s, flowX, flowY } : s
      );
      commitState(nextScreens, activeScreen.id);
    },
    [screens, activeScreen.id, commitState]
  );

  const handleAutoArrangeScreens = useCallback(() => {
    const nextScreens = screens.map((s) => ({
      ...s,
      flowX: undefined,
      flowY: undefined,
    }));
    commitState(nextScreens, activeScreen.id);
    setPan({ x: 0, y: 0 });
    setZoom(1.0);
    showNotice('Arranged screens into horizontal UI Flow grid.');
  }, [screens, activeScreen.id, commitState, showNotice]);

  // Export & Import JSON
  const handleExportJSON = useCallback(() => {
    const payload = JSON.stringify(
      {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        windowPreset,
        canvasTheme,
        activeScreenId,
        screens,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fluentdraft-winui3-${activeScreen.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotice('Exported WinUI 3 project JSON.');
  }, [windowPreset, canvasTheme, activeScreenId, screens, activeScreen.name, showNotice]);

  const handleImportJSON = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const validated = validateProjectImport(parsed);
          if (!validated.valid || !validated.screens || !validated.activeScreenId) {
            showNotice(validated.error || 'Invalid JSON project file.');
            return;
          }
          commitState(validated.screens, validated.activeScreenId);
          setSelectedElementId(null);
          showNotice(`Imported ${validated.screens.length} screen(s) successfully.`);
        } catch {
          showNotice('Could not parse JSON file.');
        }
      };
      reader.readAsText(file);
    },
    [commitState, showNotice]
  );

  const handleExportPNG = useCallback(() => {
    const filename = exportWindowFrameAsPng(activeScreen, windowPreset, canvasTheme);
    if (filename) {
      showNotice(`Exported clean PNG screenshot (${filename}).`);
    }
  }, [activeScreen, windowPreset, canvasTheme, showNotice]);

  const handleResetDemo = useCallback(() => {
    const freshScreens: Screen[] = JSON.parse(JSON.stringify(INITIAL_SCREENS));
    commitState(freshScreens, freshScreens[0].id);
    setSelectedElementId(freshScreens[0].elements[1]?.id ?? null);
    showNotice('Restored default WinUI 3 demo screens.');
  }, [commitState, showNotice]);

  // Global Keyboard Shortcuts (Copy/Paste, Delete/Backspace, Arrow Nudge, Ctrl+D, Ctrl+Z / Ctrl+Y)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const isMod = e.ctrlKey || e.metaKey;

      // Undo: Ctrl/Cmd + Z
      if (isMod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      // Redo: Ctrl/Cmd + Y or Ctrl/Cmd + Shift + Z
      if (
        (isMod && e.key.toLowerCase() === 'y') ||
        (isMod && e.key.toLowerCase() === 'z' && e.shiftKey)
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      // Copy: Ctrl/Cmd + C
      if (isMod && e.key.toLowerCase() === 'c') {
        if (selectedElement) {
          e.preventDefault();
          setClipboardElement(JSON.parse(JSON.stringify(selectedElement)));
          showNotice(`Copied "${selectedElement.name}" to clipboard.`);
        }
        return;
      }

      // Paste: Ctrl/Cmd + V
      if (isMod && e.key.toLowerCase() === 'v') {
        if (clipboardElement) {
          e.preventDefault();
          const newId = `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const pasted = pasteElementToScreen(
            clipboardElement,
            activeScreen.elements,
            newId
          );
          const nextScreens = screens.map((s) =>
            s.id === activeScreen.id
              ? { ...s, elements: [...s.elements, pasted] }
              : s
          );
          commitState(nextScreens);
          setSelectedElementId(pasted.id);
          showNotice(`Pasted "${pasted.name}" onto ${activeScreen.name}.`);
        }
        return;
      }

      // Duplicate: Ctrl/Cmd + D
      if (isMod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedElementId) {
          handleDuplicateElement(selectedElementId);
        }
        return;
      }

      // Delete / Backspace (ignore if locked)
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId) {
        if (selectedElement?.locked) {
          showNotice('Cannot delete a locked layer.');
          return;
        }
        e.preventDefault();
        handleDeleteElement(selectedElementId);
        return;
      }

      // Arrow Keys Nudge (8px default, 1px when Shift is held; ignore if locked)
      if (
        selectedElement &&
        !selectedElement.locked &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const { dx, dy } = computeNudgeOffset(e.key, e.shiftKey);
        handleCommitElementUpdate(selectedElement.id, {
          x: Math.max(0, selectedElement.x + dx),
          y: Math.max(0, selectedElement.y + dy),
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedElementId,
    selectedElement,
    clipboardElement,
    activeScreen,
    screens,
    commitState,
    showNotice,
    handleUndo,
    handleRedo,
    handleDuplicateElement,
    handleDeleteElement,
    handleCommitElementUpdate,
  ]);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0D0F14] text-neutral-100">
      <TopToolbar
        canUndo={historyIndex > 0 && !isPreviewMode}
        canRedo={historyIndex < history.length - 1 && !isPreviewMode}
        onUndo={handleUndo}
        onRedo={handleRedo}
        zoom={zoom}
        onZoomChange={setZoom}
        onResetView={() => {
          setZoom(isFlowMode ? 1.0 : isPreviewMode ? 0.9 : 0.65);
          setPan({ x: 0, y: 0 });
        }}
        snapToGrid={snapToGrid}
        onToggleSnap={() => setSnapToGrid((prev) => !prev)}
        smartContainerDrag={smartContainerDrag}
        onToggleSmartContainerDrag={() => setSmartContainerDrag((prev) => !prev)}
        windowPreset={windowPreset}
        onSelectPreset={setWindowPreset}
        canvasTheme={canvasTheme}
        onToggleCanvasTheme={() =>
          setCanvasTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
        }
        workspaceMode={workspaceMode}
        onSelectWorkspaceMode={handleSelectWorkspaceMode}
        onExportPNG={handleExportPNG}
        onExportJSON={handleExportJSON}
        onImportJSON={handleImportJSON}
        onResetDemo={handleResetDemo}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {workspaceMode === 'design' && (
          <LeftPalette
            screens={screens}
            activeScreenId={activeScreen.id}
            onSelectScreen={(id) => {
              setActiveScreenId(id);
              setSelectedElementId(null);
            }}
            onAddScreen={handleAddScreen}
            onDuplicateScreen={handleDuplicateScreen}
            onDeleteScreen={handleDeleteScreen}
            onRenameScreen={handleRenameScreen}
            onClearScreen={handleClearScreen}
            onInsertComponent={(type) => handleInsertComponentAt(type)}
          />
        )}

        {isFlowMode ? (
          <FlowCanvasView
            screens={screens}
            activeScreenId={activeScreen.id}
            zoom={zoom}
            onZoomChange={setZoom}
            pan={pan}
            onPanChange={setPan}
            windowPreset={windowPreset}
            canvasTheme={canvasTheme}
            onSelectScreen={(screenId) => {
              setActiveScreenId(screenId);
              setSelectedElementId(null);
            }}
            onOpenScreenInDesign={(screenId) => {
              setActiveScreenId(screenId);
              setSelectedElementId(null);
              handleSelectWorkspaceMode('design');
            }}
            onPlayFlowFromScreen={(screenId) => {
              setActiveScreenId(screenId);
              setSelectedElementId(null);
              handleSelectWorkspaceMode('preview');
            }}
            onLinkPortToScreen={handleLinkPortToScreen}
            onUpdateScreenFlowPositionTransient={handleUpdateScreenFlowPositionTransient}
            onCommitScreenFlowPosition={handleCommitScreenFlowPosition}
            onAutoArrangeScreens={handleAutoArrangeScreens}
          />
        ) : (
          <CanvasWorkspace
            screen={activeScreen}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            zoom={zoom}
            onZoomChange={setZoom}
            pan={pan}
            onPanChange={setPan}
            snapToGridEnabled={snapToGrid}
            smartContainerDragEnabled={smartContainerDrag}
            windowPreset={windowPreset}
            canvasTheme={canvasTheme}
            isPreviewMode={isPreviewMode}
            validScreenIds={screens.map((s) => s.id)}
            onNavigateScreen={(targetScreenId) => {
              if (screens.some((s) => s.id === targetScreenId)) {
                setActiveScreenId(targetScreenId);
                setSelectedElementId(null);
              }
            }}
            onUpdateElementProps={handleUpdateElementProps}
            onUpdateElementTransient={handleUpdateElementTransient}
            onUpdateBatchElementsTransient={handleUpdateBatchElementsTransient}
            onCommitElementUpdate={handleCommitElementUpdate}
            onCommitBatchElementUpdates={handleCommitBatchElementUpdates}
            onDropNewComponent={(type, x, y) => handleInsertComponentAt(type, x, y)}
            onUpdateWindowTitle={(windowTitle) => handleUpdateScreenMeta({ windowTitle })}
          />
        )}

        {workspaceMode === 'design' && (
          <RightInspector
            screens={screens}
            screen={activeScreen}
            selectedElement={selectedElement}
            onSelectElement={setSelectedElementId}
            onUpdateElement={handleCommitElementUpdate}
            onUpdateElementProps={handleUpdateElementProps}
            onDuplicateElement={handleDuplicateElement}
            onDeleteElement={handleDeleteElement}
            onBringToFront={handleBringToFront}
            onSendToBack={handleSendToBack}
            onStepLayer={handleStepLayer}
            onUpdateScreenMeta={handleUpdateScreenMeta}
            onSyncAndCreateNavScreens={handleSyncAndCreateNavScreens}
          />
        )}

        {statusNotice && (
          <div
            role="status"
            className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-md bg-[#0067C0] text-white text-xs font-medium shadow-lg z-40"
          >
            {statusNotice}
          </div>
        )}
      </div>
    </div>
  );
}

