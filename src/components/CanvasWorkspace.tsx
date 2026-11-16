import React, { useState, useRef, useEffect } from 'react';
import { Hand, MousePointer, Minus, Square, X, LayoutGrid, Lock, Pin } from 'lucide-react';
import {
  CanvasElement,
  CanvasElementProps,
  CanvasTheme,
  ResizeHandle,
  Screen,
  WinUIComponentType,
  WindowPreset,
} from '../types/editor';
import { COMPONENT_REGISTRY } from '../data/componentRegistry';
import {
  AlignmentGuide,
  computeMagneticAlignment,
  computeResizedBounds,
  computeZoomDelta,
  getContainedChildElementIds,
  GRID_SIZE,
  Rect,
  snapToGrid,
} from '../utils/canvasMath';
import { WinUIComponentRenderer } from './WinUIComponents';

interface CanvasWorkspaceProps {
  screen: Screen;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  pan: { x: number; y: number };
  onPanChange: (nextPan: { x: number; y: number }) => void;
  snapToGridEnabled: boolean;
  smartContainerDragEnabled: boolean;
  windowPreset: WindowPreset;
  canvasTheme: CanvasTheme;
  isPreviewMode: boolean;
  validScreenIds: string[];
  onNavigateScreen: (screenId: string) => void;
  onUpdateElementProps: (id: string, propPatch: Partial<CanvasElementProps>) => void;
  onUpdateElementTransient: (id: string, patch: Partial<CanvasElement>) => void;
  onUpdateBatchElementsTransient: (patches: Record<string, Partial<CanvasElement>>) => void;
  onCommitElementUpdate: (id: string, patch: Partial<CanvasElement>) => void;
  onCommitBatchElementUpdates: (patches: Record<string, Partial<CanvasElement>>) => void;
  onDropNewComponent: (type: WinUIComponentType, x: number, y: number) => void;
  onUpdateWindowTitle: (newTitle: string) => void;
}

const RESIZE_HANDLES: {
  handle: ResizeHandle;
  className: string;
  cursor: string;
}[] = [
  { handle: 'nw', className: '-top-1.5 -left-1.5', cursor: 'nwse-resize' },
  { handle: 'n', className: '-top-1.5 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { handle: 'ne', className: '-top-1.5 -right-1.5', cursor: 'nesw-resize' },
  { handle: 'e', className: 'top-1/2 -translate-y-1/2 -right-1.5', cursor: 'ew-resize' },
  { handle: 'se', className: '-bottom-1.5 -right-1.5', cursor: 'nwse-resize' },
  { handle: 's', className: '-bottom-1.5 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { handle: 'sw', className: '-bottom-1.5 -left-1.5', cursor: 'nesw-resize' },
  { handle: 'w', className: 'top-1/2 -translate-y-1/2 -left-1.5', cursor: 'ew-resize' },
];

const TITLE_BAR_HEIGHT = 36;

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  screen,
  selectedElementId,
  onSelectElement,
  zoom,
  onZoomChange,
  pan,
  onPanChange,
  snapToGridEnabled,
  smartContainerDragEnabled,
  windowPreset,
  canvasTheme,
  isPreviewMode,
  validScreenIds,
  onNavigateScreen,
  onUpdateElementProps,
  onUpdateElementTransient,
  onUpdateBatchElementsTransient,
  onCommitElementUpdate,
  onCommitBatchElementUpdates,
  onDropNewComponent,
  onUpdateWindowTitle,
}) => {
  const clientAreaRef = useRef<HTMLDivElement>(null);
  const [panToolActive, setPanToolActive] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(screen.windowTitle);
  const [activeGuides, setActiveGuides] = useState<AlignmentGuide[]>([]);

  useEffect(() => {
    setTitleDraft(screen.windowTitle);
  }, [screen.windowTitle, screen.id]);

  // Active pointer interaction state
  const interactionRef = useRef<
    | {
        mode: 'pan';
        startClientX: number;
        startClientY: number;
        initialPan: { x: number; y: number };
      }
    | {
        mode: 'move';
        elementId: string;
        elementType: WinUIComponentType;
        startClientX: number;
        startClientY: number;
        initialRect: Rect;
        currentRect: Rect;
        childInitialPositions: Record<string, { x: number; y: number }>;
        currentPatches: Record<string, Partial<CanvasElement>>;
        hasMoved: boolean;
      }
    | {
        mode: 'resize';
        elementId: string;
        handle: ResizeHandle;
        startClientX: number;
        startClientY: number;
        initialRect: Rect;
        currentRect: Rect;
        minWidth: number;
        minHeight: number;
        hasMoved: boolean;
      }
    | null
  >(null);

  // Track Spacebar for quick canvas panning
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        setSpacePressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Global mousemove / mouseup listeners for smooth drag & resize outside element bounds
  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      const state = interactionRef.current;
      if (!state) return;

      if (state.mode === 'pan') {
        const dx = e.clientX - state.startClientX;
        const dy = e.clientY - state.startClientY;
        onPanChange({
          x: Math.round(state.initialPan.x + dx),
          y: Math.round(state.initialPan.y + dy),
        });
        return;
      }

      if (state.mode === 'move') {
        const deltaX = computeZoomDelta(e.clientX, state.startClientX, zoom);
        const deltaY = computeZoomDelta(e.clientY, state.startClientY, zoom);
        if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1 && !state.hasMoved) return;

        state.hasMoved = true;
        const rawRect: Rect = {
          x: state.initialRect.x + deltaX,
          y: state.initialRect.y + deltaY,
          width: state.initialRect.width,
          height: state.initialRect.height,
        };

        const moveChildrenTogether =
          state.elementType === 'ContentCard' &&
          smartContainerDragEnabled &&
          !e.altKey &&
          Object.keys(state.childInitialPositions).length > 0;

        const excludedIds = new Set<string>([
          state.elementId,
          ...(moveChildrenTogether ? Object.keys(state.childInitialPositions) : []),
        ]);

        const otherRects: Rect[] = screen.elements
          .filter((el) => !excludedIds.has(el.id) && !el.hidden)
          .map((el) => ({
            x: el.x,
            y: el.y,
            width: el.width,
            height: el.height,
          }));

        const magnetic = computeMagneticAlignment(
          rawRect,
          otherRects,
          windowPreset.width,
          windowPreset.height - TITLE_BAR_HEIGHT,
          snapToGridEnabled,
          4
        );

        state.currentRect = {
          ...state.initialRect,
          x: magnetic.x,
          y: magnetic.y,
        };
        setActiveGuides(magnetic.guides);

        const actualDx = magnetic.x - state.initialRect.x;
        const actualDy = magnetic.y - state.initialRect.y;

        const patches: Record<string, Partial<CanvasElement>> = {
          [state.elementId]: { x: magnetic.x, y: magnetic.y },
        };

        for (const [childId, initPos] of Object.entries(state.childInitialPositions)) {
          patches[childId] = moveChildrenTogether
            ? { x: Math.max(0, initPos.x + actualDx), y: Math.max(0, initPos.y + actualDy) }
            : { x: initPos.x, y: initPos.y };
        }

        state.currentPatches = patches;
        onUpdateBatchElementsTransient(patches);
        return;
      }

      if (state.mode === 'resize') {
        const deltaX = computeZoomDelta(e.clientX, state.startClientX, zoom);
        const deltaY = computeZoomDelta(e.clientY, state.startClientY, zoom);
        state.hasMoved = true;

        const nextBounds = computeResizedBounds(
          state.initialRect,
          state.handle,
          deltaX,
          deltaY,
          snapToGridEnabled,
          state.minWidth,
          state.minHeight
        );
        state.currentRect = nextBounds;
        onUpdateElementTransient(state.elementId, nextBounds);
      }
    };

    const handleWindowMouseUp = () => {
      const state = interactionRef.current;
      if (!state) return;
      interactionRef.current = null;
      setActiveGuides([]);

      if (state.mode === 'move' && state.hasMoved) {
        onCommitBatchElementUpdates(state.currentPatches);
      } else if (state.mode === 'resize' && state.hasMoved) {
        onCommitElementUpdate(state.elementId, state.currentRect);
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [
    zoom,
    snapToGridEnabled,
    smartContainerDragEnabled,
    screen.elements,
    windowPreset.width,
    windowPreset.height,
    onPanChange,
    onUpdateElementTransient,
    onUpdateBatchElementsTransient,
    onCommitElementUpdate,
    onCommitBatchElementUpdates,
  ]);

  const handleWorkspaceMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Middle mouse button or Space/Pan mode pans the canvas
    if (e.button === 1 || panToolActive || spacePressed) {
      e.preventDefault();
      interactionRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialPan: { ...pan },
      };
      return;
    }

    // Left-clicking background deselects active element
    if (e.button === 0) {
      onSelectElement(null);
    }
  };

  const handleElementMouseDown = (e: React.MouseEvent<HTMLDivElement>, element: CanvasElement) => {
    if (isPreviewMode) {
      return;
    }
    e.stopPropagation();
    if (e.button === 1 || panToolActive || spacePressed) {
      interactionRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialPan: { ...pan },
      };
      return;
    }

    if (e.button !== 0) return;
    onSelectElement(element.id);

    // Locked elements can be selected for inspection, but cannot be dragged on the canvas
    if (element.locked) {
      return;
    }

    const rect: Rect = {
      x: element.x,
      y: element.y,
      width: element.width,
      height: element.height,
    };

    const childInitialPositions: Record<string, { x: number; y: number }> = {};
    if (element.type === 'ContentCard') {
      const childIds = getContainedChildElementIds(rect, screen.elements, element.id);
      for (const cid of childIds) {
        const childEl = screen.elements.find((el) => el.id === cid);
        if (childEl) {
          childInitialPositions[cid] = { x: childEl.x, y: childEl.y };
        }
      }
    }

    interactionRef.current = {
      mode: 'move',
      elementId: element.id,
      elementType: element.type,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialRect: rect,
      currentRect: rect,
      childInitialPositions,
      currentPatches: { [element.id]: { x: rect.x, y: rect.y } },
      hasMoved: false,
    };
  };

  const handleResizeMouseDown = (
    e: React.MouseEvent<HTMLDivElement>,
    element: CanvasElement,
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (e.button !== 0 || element.locked) return;

    const def = COMPONENT_REGISTRY[element.type];
    const rect: Rect = {
      x: element.x,
      y: element.y,
      width: element.width,
      height: element.height,
    };

    interactionRef.current = {
      mode: 'resize',
      elementId: element.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialRect: rect,
      currentRect: rect,
      minWidth: def?.minWidth ?? 32,
      minHeight: def?.minHeight ?? 24,
      hasMoved: false,
    };
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      const nextZoom = Math.min(1.5, Math.max(0.5, Number((zoom + delta).toFixed(2))));
      onZoomChange(nextZoom);
    } else {
      onPanChange({
        x: Math.round(pan.x - e.deltaX * 0.6),
        y: Math.round(pan.y - e.deltaY * 0.6),
      });
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const rawType =
      e.dataTransfer.getData('application/winui-component') ||
      e.dataTransfer.getData('text/plain');
    if (!rawType || !(rawType in COMPONENT_REGISTRY)) return;

    const type = rawType as WinUIComponentType;
    const def = COMPONENT_REGISTRY[type];
    const clientRect = clientAreaRef.current?.getBoundingClientRect();

    if (!clientRect) {
      onDropNewComponent(type, 64, 64);
      return;
    }

    // Divide pointer offset by zoom so drop coordinates match the zoomed artboard
    const rawX = (e.clientX - clientRect.left) / zoom - def.defaultWidth / 2;
    const rawY = (e.clientY - clientRect.top) / zoom - def.defaultHeight / 2;

    const snappedX = Math.max(0, snapToGrid(rawX, snapToGridEnabled));
    const snappedY = Math.max(0, snapToGrid(rawY, snapToGridEnabled));

    onDropNewComponent(type, snappedX, snappedY);
  };

  const sortedElements = [...screen.elements]
    .filter((el) => !el.hidden)
    .sort((a, b) => a.zIndex - b.zIndex);
  const isDark = canvasTheme === 'dark';
  const clientHeight = windowPreset.height - TITLE_BAR_HEIGHT;

  return (
    <main
      onMouseDown={handleWorkspaceMouseDown}
      onWheel={handleWheel}
      data-testid="canvas-workspace"
      className={`relative flex-1 h-full overflow-hidden bg-[#0D0F14] flex items-center justify-center select-none ${
        panToolActive || spacePressed ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Zoomable & Pannable Transform Stage */}
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
        className="transition-transform duration-75 ease-out"
      >
        {/* Authentic Windows 11 Desktop Window Frame */}
        <div
          style={{
            width: `${windowPreset.width}px`,
            height: `${windowPreset.height}px`,
          }}
          className={`rounded-xl overflow-hidden flex flex-col border transition-colors ${
            isDark
              ? 'bg-[#202020] border-[#3A3A3A] shadow-[0_28px_70px_rgba(0,0,0,0.75)]'
              : 'bg-[#F3F3F3] border-[#CCCCCC] shadow-[0_28px_70px_rgba(0,0,0,0.55)]'
          }`}
        >
          {/* Custom 36px Windows 11 Title Bar */}
          <div
            style={{ height: `${TITLE_BAR_HEIGHT}px` }}
            onMouseDown={(e) => e.stopPropagation()}
            className={`w-full shrink-0 flex items-center justify-between pl-3 pr-0 border-b winui-font ${
              isDark
                ? 'bg-[#1C1C1C] border-white/8 text-neutral-200'
                : 'bg-[#E9ECF1] border-black/8 text-[#1A1A1A]'
            }`}
          >
            {/* Left: App Icon + Editable Window Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-4 h-4 rounded-xs bg-[#0067C0] grid grid-cols-2 gap-[1.5px] p-[2.5px] shrink-0">
                <span className="bg-white/95 rounded-[0.5px]" />
                <span className="bg-white/95 rounded-[0.5px]" />
                <span className="bg-white/95 rounded-[0.5px]" />
                <span className="bg-white/95 rounded-[0.5px]" />
              </div>

              {editingTitle ? (
                <input
                  type="text"
                  value={titleDraft}
                  autoFocus
                  aria-label="Window title"
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onUpdateWindowTitle(titleDraft.trim() || 'Windows 11 Application');
                      setEditingTitle(false);
                    }
                    if (e.key === 'Escape') {
                      setTitleDraft(screen.windowTitle);
                      setEditingTitle(false);
                    }
                  }}
                  onBlur={() => {
                    onUpdateWindowTitle(titleDraft.trim() || 'Windows 11 Application');
                    setEditingTitle(false);
                  }}
                  className={`text-xs px-1.5 py-0.5 rounded border border-[#0067C0] focus:outline-none ${
                    isDark ? 'bg-[#2C2C2C] text-white' : 'bg-white text-[#1A1A1A]'
                  }`}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingTitle(true)}
                  title="Click to edit Windows 11 window title"
                  className="text-xs font-normal tracking-tight truncate hover:underline text-left"
                >
                  {screen.windowTitle}
                </button>
              )}
            </div>

            {/* Right: Authentic Windows 11 Caption Buttons (Minimize —, Maximize □, Close ✕) */}
            <div className="flex items-center h-full shrink-0">
              <div
                aria-label="Minimize window"
                className={`w-11 h-full flex items-center justify-center transition-colors ${
                  isDark ? 'hover:bg-white/8 text-neutral-300' : 'hover:bg-black/6 text-neutral-700'
                }`}
              >
                <Minus className="w-3.5 h-3.5 stroke-[1.5]" />
              </div>
              <div
                aria-label="Maximize window"
                className={`w-11 h-full flex items-center justify-center transition-colors ${
                  isDark ? 'hover:bg-white/8 text-neutral-300' : 'hover:bg-black/6 text-neutral-700'
                }`}
              >
                <Square className="w-3 h-3 stroke-[1.5]" />
              </div>
              <div
                aria-label="Close window"
                className={`w-11 h-full flex items-center justify-center hover:bg-[#C42B1C] hover:text-white transition-colors ${
                  isDark ? 'text-neutral-300' : 'text-neutral-700'
                }`}
              >
                <X className="w-3.5 h-3.5 stroke-[1.5]" />
              </div>
            </div>
          </div>

          {/* Inner Client Area (Relative Coordinate Origin 0,0 below 36px Title Bar) */}
          <div
            ref={clientAreaRef}
            data-testid="win11-client-area"
            onDragOver={isPreviewMode ? undefined : handleDragOver}
            onDragLeave={isPreviewMode ? undefined : handleDragLeave}
            onDrop={isPreviewMode ? undefined : handleDrop}
            style={{
              width: `${windowPreset.width}px`,
              height: `${clientHeight}px`,
              backgroundImage:
                snapToGridEnabled && !isPreviewMode
                  ? isDark
                    ? `radial-gradient(circle, rgba(255,255,255,0.12) 1px, transparent 1px)`
                    : `radial-gradient(circle, rgba(0,0,0,0.12) 1px, transparent 1px)`
                  : undefined,
              backgroundSize:
                snapToGridEnabled && !isPreviewMode
                  ? `${GRID_SIZE}px ${GRID_SIZE}px`
                  : undefined,
            }}
            className={`relative w-full overflow-hidden transition-colors ${
              isDark ? 'bg-[#202020]' : 'bg-[#F3F3F3]'
            } ${isDragOver && !isPreviewMode ? 'ring-2 ring-inset ring-[#0067C0]' : ''}`}
          >
            {/* Empty Canvas Helper State */}
            {sortedElements.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-6 text-center">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 border ${
                    isDark
                      ? 'bg-[#2C2C2C] border-white/10 text-[#60CDFF]'
                      : 'bg-white border-black/10 text-[#0067C0]'
                  }`}
                >
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <p
                  className={`text-sm font-semibold ${
                    isDark ? 'text-neutral-200' : 'text-neutral-800'
                  }`}
                >
                  Empty Windows 11 Client Area
                </p>
                <p
                  className={`text-xs mt-1 max-w-sm ${
                    isDark ? 'text-neutral-400' : 'text-neutral-500'
                  }`}
                >
                  Drag any WinUI 3 component from the left palette onto this window, or click a
                  control in the palette to insert it at the center.
                </p>
              </div>
            )}

            {/* Rendered WinUI 3 Elements */}
            {sortedElements.map((el) => {
              const isSelected = !isPreviewMode && el.id === selectedElementId;
              return (
                <div
                  key={el.id}
                  data-testid={`canvas-element-${el.id}`}
                  onMouseDown={(e) => handleElementMouseDown(e, el)}
                  style={{
                    left: `${el.x}px`,
                    top: `${el.y}px`,
                    width: `${el.width}px`,
                    height: `${el.height}px`,
                    zIndex: el.zIndex,
                  }}
                  className={`group absolute transition-[box-shadow,width] duration-200 ${
                    isPreviewMode
                      ? 'cursor-default'
                      : panToolActive || spacePressed
                      ? 'cursor-grab'
                      : el.locked
                      ? 'cursor-not-allowed'
                      : 'cursor-move'
                  } ${
                    isPreviewMode
                      ? ''
                      : isSelected
                      ? el.locked
                        ? 'ring-2 ring-amber-500'
                        : 'ring-2 ring-[#0067C0] dark:ring-[#60CDFF]'
                      : 'hover:ring-1 hover:ring-[#0067C0]/60'
                  }`}
                >
                  {/* Presentational / Interactive WinUI 3 Component */}
                  <WinUIComponentRenderer
                    element={el}
                    theme={canvasTheme}
                    isPreviewMode={isPreviewMode}
                    currentScreenId={screen.id}
                    currentScreenName={screen.name}
                    validScreenIds={validScreenIds}
                    onNavigateScreen={onNavigateScreen}
                    onUpdateProps={(patch) => onUpdateElementProps(el.id, patch)}
                    onToggleNavCollapse={() => {
                      const isCurrentlyCompact = el.props.variant === 'Compact' || el.width <= 72;
                      onCommitElementUpdate(el.id, {
                        width: isCurrentlyCompact ? 240 : 56,
                        props: {
                          ...el.props,
                          variant: isCurrentlyCompact ? 'Expanded' : 'Compact',
                        },
                      });
                    }}
                  />

                  {/* Selection Coordinate Badge & 8-Point Resize Handles (Hidden in Preview Mode) */}
                  {isSelected && (
                    <>
                      <div
                        className={`absolute -top-6 left-0 px-1.5 py-0.5 rounded text-white text-[10px] font-mono tabular-nums whitespace-nowrap pointer-events-none shadow-xs z-30 flex items-center gap-1 ${
                          el.locked ? 'bg-amber-600' : 'bg-[#0067C0]'
                        }`}
                      >
                        {el.isShellPinned && <Pin className="w-2.5 h-2.5 shrink-0" />}
                        {el.locked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                        <span>
                          {el.type} · {el.x}, {el.y} · {el.width}×{el.height}
                          {el.isShellPinned ? ' · App Shell' : ''}
                          {el.locked ? ' · Locked' : ''}
                        </span>
                      </div>

                      {!el.locked &&
                        RESIZE_HANDLES.map((h) => (
                          <div
                            key={h.handle}
                            data-testid={`resize-handle-${h.handle}`}
                            onMouseDown={(e) => handleResizeMouseDown(e, el, h.handle)}
                            style={{ cursor: h.cursor }}
                            className={`absolute w-2.5 h-2.5 rounded-xs bg-white border-2 border-[#0067C0] shadow-xs z-30 ${h.className}`}
                          />
                        ))}
                    </>
                  )}
                </div>
              );
            })}

            {/* Smart Magnetic Center & Edge Alignment Guide Lines */}
            {!isPreviewMode &&
              activeGuides.map((guide, idx) =>
                guide.orientation === 'vertical' ? (
                  <div
                    key={`guide-v-${idx}-${guide.position}`}
                    data-testid="alignment-guide-vertical"
                    style={{
                      left: `${guide.position}px`,
                      top: `${guide.start}px`,
                      height: `${Math.max(1, guide.end - guide.start)}px`,
                    }}
                    className="absolute w-[1.5px] bg-[#EC4899] pointer-events-none z-40 shadow-[0_0_4px_rgba(236,72,153,0.7)]"
                  />
                ) : (
                  <div
                    key={`guide-h-${idx}-${guide.position}`}
                    data-testid="alignment-guide-horizontal"
                    style={{
                      top: `${guide.position}px`,
                      left: `${guide.start}px`,
                      width: `${Math.max(1, guide.end - guide.start)}px`,
                    }}
                    className="absolute h-[1.5px] bg-[#EC4899] pointer-events-none z-40 shadow-[0_0_4px_rgba(236,72,153,0.7)]"
                  />
                )
              )}
          </div>
        </div>
      </div>

      {/* Floating Bottom-Left Canvas Mode & Telemetry Pill (Hidden in Preview Mode) */}
      {!isPreviewMode && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute bottom-4 left-4 flex items-center gap-1.5 bg-[#14171F]/95 border border-neutral-800 rounded-lg p-1 shadow-lg text-xs text-neutral-300 z-20"
        >
          <button
            type="button"
            onClick={() => setPanToolActive(false)}
            aria-pressed={!panToolActive}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              !panToolActive
                ? 'bg-[#0067C0] text-white'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <MousePointer className="w-3.5 h-3.5" />
            <span>Select & Move</span>
          </button>
          <button
            type="button"
            onClick={() => setPanToolActive(true)}
            aria-pressed={panToolActive}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              panToolActive
                ? 'bg-[#0067C0] text-white'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span>Pan Canvas</span>
          </button>
          <div className="h-4 w-[1px] bg-neutral-800 mx-1" />
          <span className="px-2 text-[11px] font-mono tabular-nums text-neutral-400">
            {windowPreset.width}×{windowPreset.height} · {screen.elements.length} controls
          </span>
        </div>
      )}
    </main>
  );
};
