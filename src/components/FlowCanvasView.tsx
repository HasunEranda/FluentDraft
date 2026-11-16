import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Plus,
  X,
  Minus,
  Square,
  GitBranch,
  LayoutGrid,
  MousePointerClick,
  Sparkles,
  ArrowRight,
  Pencil,
} from 'lucide-react';
import {
  CanvasTheme,
  Screen,
  WindowPreset,
} from '../types/editor';
import {
  computeCubicBezierWire,
  computeFlowPortsForScreen,
  computeFlowWires,
  FLOW_FRAME_SCALE,
  FlowPortDescriptor,
  FlowWire,
  resolveScreenFlowPosition,
} from '../utils/canvasMath';
import { WinUIComponentRenderer } from './WinUIComponents';

interface FlowCanvasViewProps {
  screens: Screen[];
  activeScreenId: string;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  pan: { x: number; y: number };
  onPanChange: (nextPan: { x: number; y: number }) => void;
  windowPreset: WindowPreset;
  canvasTheme: CanvasTheme;
  onSelectScreen: (screenId: string) => void;
  onOpenScreenInDesign: (screenId: string) => void;
  onPlayFlowFromScreen: (screenId: string) => void;
  onLinkPortToScreen: (
    sourceScreenId: string,
    elementId: string,
    itemIndex: number | undefined,
    targetScreenId: string | null
  ) => void;
  onUpdateScreenFlowPositionTransient: (
    screenId: string,
    flowX: number,
    flowY: number
  ) => void;
  onCommitScreenFlowPosition: (
    screenId: string,
    flowX: number,
    flowY: number
  ) => void;
  onAutoArrangeScreens: () => void;
}

const TITLE_BAR_HEIGHT = 36;

export const FlowCanvasView: React.FC<FlowCanvasViewProps> = ({
  screens,
  activeScreenId,
  zoom,
  onZoomChange,
  pan,
  onPanChange,
  windowPreset,
  canvasTheme,
  onSelectScreen,
  onOpenScreenInDesign,
  onPlayFlowFromScreen,
  onLinkPortToScreen,
  onUpdateScreenFlowPositionTransient,
  onCommitScreenFlowPosition,
  onAutoArrangeScreens,
}) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [hoveredWireId, setHoveredWireId] = useState<string | null>(null);
  const [hoveredPortId, setHoveredPortId] = useState<string | null>(null);
  const [dropTargetScreenId, setDropTargetScreenId] = useState<string | null>(null);

  // Active wire-dragging state when pulling a connection from a '+' output port
  const [draggingWire, setDraggingWire] = useState<{
    port: FlowPortDescriptor;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);

  const interactionRef = useRef<
    | {
        mode: 'pan';
        startClientX: number;
        startClientY: number;
        initialPan: { x: number; y: number };
      }
    | {
        mode: 'drag-screen';
        screenId: string;
        startClientX: number;
        startClientY: number;
        initialX: number;
        initialY: number;
        currentX: number;
        currentY: number;
        hasMoved: boolean;
      }
    | {
        mode: 'drag-wire';
        port: FlowPortDescriptor;
        startX: number;
        startY: number;
      }
    | null
  >(null);

  const scaledW = Math.round(windowPreset.width * FLOW_FRAME_SCALE);
  const scaledH = Math.round(windowPreset.height * FLOW_FRAME_SCALE);
  const validScreenIds = screens.map((s) => s.id);

  // Compute screen positions map
  const screenPositions = screens.map((s, idx) => ({
    screen: s,
    ...resolveScreenFlowPosition(
      s,
      idx,
      windowPreset.width,
      windowPreset.height,
      FLOW_FRAME_SCALE
    ),
  }));

  // Compute all active prototype connection wires
  const wires = computeFlowWires(
    screens,
    windowPreset.width,
    windowPreset.height,
    FLOW_FRAME_SCALE
  );

  // Convert client pointer coordinates to inner board coordinates
  const clientToBoardCoords = (clientX: number, clientY: number) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.round((clientX - rect.left - pan.x) / zoom),
      y: Math.round((clientY - rect.top - pan.y) / zoom),
    };
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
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

      if (state.mode === 'drag-screen') {
        const dx = (e.clientX - state.startClientX) / zoom;
        const dy = (e.clientY - state.startClientY) / zoom;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && !state.hasMoved) return;
        state.hasMoved = true;
        const nextX = Math.max(24, Math.round((state.initialX + dx) / 8) * 8);
        const nextY = Math.max(24, Math.round((state.initialY + dy) / 8) * 8);
        state.currentX = nextX;
        state.currentY = nextY;
        onUpdateScreenFlowPositionTransient(state.screenId, nextX, nextY);
        return;
      }

      if (state.mode === 'drag-wire') {
        const pt = clientToBoardCoords(e.clientX, e.clientY);
        setDraggingWire({
          port: state.port,
          startX: state.startX,
          startY: state.startY,
          currentX: pt.x,
          currentY: pt.y,
        });

        // Hit-test if pointer is inside any other screen frame (including its header)
        let matchedTargetId: string | null = null;
        for (let i = 0; i < screens.length; i++) {
          const s = screens[i];
          if (s.id === state.port.screenId) continue;
          const pos = resolveScreenFlowPosition(
            s,
            i,
            windowPreset.width,
            windowPreset.height,
            FLOW_FRAME_SCALE
          );
          if (
            pt.x >= pos.x - 16 &&
            pt.x <= pos.x + scaledW + 16 &&
            pt.y >= pos.y - 44 &&
            pt.y <= pos.y + scaledH + 16
          ) {
            matchedTargetId = s.id;
            break;
          }
        }
        setDropTargetScreenId(matchedTargetId);
      }
    };

    const handleWindowMouseUp = () => {
      const state = interactionRef.current;
      if (!state) return;
      interactionRef.current = null;

      if (state.mode === 'drag-screen' && state.hasMoved) {
        onCommitScreenFlowPosition(
          state.screenId,
          state.currentX,
          state.currentY
        );
      } else if (state.mode === 'drag-wire') {
        if (dropTargetScreenId && dropTargetScreenId !== state.port.screenId) {
          onLinkPortToScreen(
            state.port.screenId,
            state.port.elementId,
            state.port.itemIndex,
            dropTargetScreenId
          );
        }
        setDraggingWire(null);
        setDropTargetScreenId(null);
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  });

  const handleBoardMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 0 || e.button === 1) {
      interactionRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialPan: { ...pan },
      };
    }
  };

  const handleScreenDragStart = (
    e: React.MouseEvent<HTMLDivElement>,
    screenId: string,
    posX: number,
    posY: number
  ) => {
    e.stopPropagation();
    if (e.button === 1 || spacePressed) {
      interactionRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialPan: { ...pan },
      };
      return;
    }
    if (e.button !== 0) return;

    onSelectScreen(screenId);
    interactionRef.current = {
      mode: 'drag-screen',
      screenId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialX: posX,
      initialY: posY,
      currentX: posX,
      currentY: posY,
      hasMoved: false,
    };
  };

  const handlePortMouseDown = (
    e: React.MouseEvent<HTMLButtonElement>,
    port: FlowPortDescriptor,
    screenX: number,
    screenY: number
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (e.button !== 0) return;

    const startX = Math.round(screenX + port.localX * FLOW_FRAME_SCALE);
    const startY = Math.round(screenY + port.localY * FLOW_FRAME_SCALE);

    interactionRef.current = {
      mode: 'drag-wire',
      port,
      startX,
      startY,
    };
    setDraggingWire({
      port,
      startX,
      startY,
      currentX: startX + 24,
      currentY: startY,
    });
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

  const isDark = canvasTheme === 'dark';

  return (
    <main
      ref={boardRef}
      onMouseDown={handleBoardMouseDown}
      onWheel={handleWheel}
      data-testid="flow-canvas-view"
      className="relative flex-1 h-full overflow-hidden bg-[#0B0D13] select-none cursor-grab active:cursor-grabbing"
      style={{
        backgroundImage:
          'radial-gradient(circle, rgba(96, 205, 255, 0.11) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    >
      {/* Pannable & Zoomable Multi-Screen Whiteboard Stage */}
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
        className="absolute inset-0 pointer-events-none"
      >
        {/* 1. Screen Nodes Layer */}
        {screenPositions.map(({ screen, x, y }, screenIdx) => {
          const isActive = screen.id === activeScreenId;
          const isDropTarget = dropTargetScreenId === screen.id;
          const ports = computeFlowPortsForScreen(screen, validScreenIds);
          const outgoingCount = wires.filter(
            (w) => w.sourceScreenId === screen.id
          ).length;
          const incomingCount = wires.filter(
            (w) => w.targetScreenId === screen.id
          ).length;

          const sortedElements = [...screen.elements]
            .filter((el) => !el.hidden)
            .sort((a, b) => a.zIndex - b.zIndex);

          return (
            <div
              key={screen.id}
              data-testid={`flow-screen-node-${screen.id}`}
              style={{
                left: `${x}px`,
                top: `${y}px`,
                width: `${scaledW}px`,
                height: `${scaledH}px`,
              }}
              onMouseDown={(e) => handleScreenDragStart(e, screen.id, x, y)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onOpenScreenInDesign(screen.id);
              }}
              className="absolute pointer-events-auto group"
            >
              {/* Floating Figma-Style Screen Header Bar */}
              <div
                className={`absolute -top-10 left-0 right-0 h-8 px-2.5 rounded-lg border flex items-center justify-between gap-2 transition-colors cursor-move shadow-md ${
                  isDropTarget
                    ? 'bg-[#0067C0] border-[#60CDFF] text-white'
                    : isActive
                    ? 'bg-[#171C28] border-[#3B82F6] text-white'
                    : 'bg-[#131720]/95 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-5 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-[#3B82F6] text-white'
                        : 'bg-neutral-800 text-neutral-400'
                    }`}
                  >
                    {screenIdx + 1}
                  </span>
                  <span className="text-xs font-semibold truncate">
                    {screen.name}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400 tabular-nums shrink-0">
                    ({outgoingCount} out · {incomingCount} in)
                  </span>
                </div>

                <div
                  className="flex items-center gap-1 shrink-0"
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    data-testid={`flow-edit-screen-${screen.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenScreenInDesign(screen.id);
                    }}
                    title="Edit this screen in Design mode (or double-click frame)"
                    className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-2.5 h-2.5" />
                    <span>Design</span>
                  </button>
                  <button
                    type="button"
                    data-testid={`flow-play-from-${screen.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayFlowFromScreen(screen.id);
                    }}
                    title={`Launch interactive Preview starting at "${screen.name}"`}
                    className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer shadow-xs"
                  >
                    <Play className="w-2.5 h-2.5 fill-current" />
                    <span>Play Flow from Here</span>
                  </button>
                </div>
              </div>

              {/* Drop Target Highlight Banner */}
              {isDropTarget && (
                <div className="absolute inset-0 rounded-xl ring-4 ring-[#60CDFF] bg-[#0067C0]/15 z-40 flex items-center justify-center pointer-events-none">
                  <div className="px-3 py-1.5 rounded-full bg-[#0067C0] text-white text-xs font-semibold shadow-lg flex items-center gap-1.5 border border-[#60CDFF]">
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>Connect Wire to "{screen.name}"</span>
                  </div>
                </div>
              )}

              {/* Left-Edge Incoming Target Connector Pill */}
              <div
                className={`absolute -left-2 top-[42%] -translate-y-1/2 w-3.5 h-7 rounded-full border-2 z-20 flex items-center justify-center transition-colors pointer-events-none ${
                  isDropTarget
                    ? 'bg-[#60CDFF] border-white scale-125'
                    : incomingCount > 0
                    ? 'bg-[#14171F] border-[#60CDFF]'
                    : 'bg-[#14171F] border-neutral-700'
                }`}
              >
                <div
                  className={`w-1.5 h-1.5 rounded-full ${
                    incomingCount > 0 || isDropTarget
                      ? 'bg-[#60CDFF]'
                      : 'bg-neutral-600'
                  }`}
                />
              </div>

              {/* Scaled Windows 11 Desktop Frame */}
              <div
                className={`w-full h-full rounded-xl overflow-hidden border transition-all relative ${
                  isDropTarget
                    ? 'border-[#60CDFF] shadow-[0_0_30px_rgba(96,205,255,0.4)]'
                    : isActive
                    ? 'border-[#3B82F6] ring-2 ring-[#3B82F6]/40 shadow-[0_20px_50px_rgba(0,0,0,0.75)]'
                    : 'border-neutral-700/80 hover:border-[#60CDFF]/60 shadow-[0_18px_42px_rgba(0,0,0,0.65)]'
                }`}
              >
                <div
                  style={{
                    width: `${windowPreset.width}px`,
                    height: `${windowPreset.height}px`,
                    transform: `scale(${FLOW_FRAME_SCALE})`,
                    transformOrigin: '0 0',
                  }}
                  className={`flex flex-col pointer-events-none select-none ${
                    isDark ? 'bg-[#202020]' : 'bg-[#F3F3F3]'
                  }`}
                >
                  {/* 36px Windows 11 Title Bar */}
                  <div
                    style={{ height: `${TITLE_BAR_HEIGHT}px` }}
                    className={`w-full shrink-0 flex items-center justify-between pl-3 pr-0 border-b winui-font ${
                      isDark
                        ? 'bg-[#1C1C1C] border-white/8 text-neutral-200'
                        : 'bg-[#E9ECF1] border-black/8 text-[#1A1A1A]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-4 h-4 rounded-xs bg-[#0067C0] grid grid-cols-2 gap-[1.5px] p-[2.5px] shrink-0">
                        <span className="bg-white/95 rounded-[0.5px]" />
                        <span className="bg-white/95 rounded-[0.5px]" />
                        <span className="bg-white/95 rounded-[0.5px]" />
                        <span className="bg-white/95 rounded-[0.5px]" />
                      </div>
                      <span className="text-xs font-normal tracking-tight truncate">
                        {screen.windowTitle}
                      </span>
                    </div>
                    <div className="flex items-center h-full shrink-0">
                      <div className="w-11 h-full flex items-center justify-center opacity-70">
                        <Minus className="w-3.5 h-3.5 stroke-[1.5]" />
                      </div>
                      <div className="w-11 h-full flex items-center justify-center opacity-70">
                        <Square className="w-3 h-3 stroke-[1.5]" />
                      </div>
                      <div className="w-11 h-full flex items-center justify-center opacity-70">
                        <X className="w-3.5 h-3.5 stroke-[1.5]" />
                      </div>
                    </div>
                  </div>

                  {/* Client Area */}
                  <div
                    style={{
                      width: `${windowPreset.width}px`,
                      height: `${windowPreset.height - TITLE_BAR_HEIGHT}px`,
                    }}
                    className={`relative overflow-hidden ${
                      isDark ? 'bg-[#202020]' : 'bg-[#F3F3F3]'
                    }`}
                  >
                    {sortedElements.map((el) => (
                      <div
                        key={el.id}
                        style={{
                          left: `${el.x}px`,
                          top: `${el.y}px`,
                          width: `${el.width}px`,
                          height: `${el.height}px`,
                          zIndex: el.zIndex,
                        }}
                        className="absolute"
                      >
                        <WinUIComponentRenderer
                          element={el}
                          theme={canvasTheme}
                          isPreviewMode={false}
                          currentScreenId={screen.id}
                          currentScreenName={screen.name}
                          validScreenIds={validScreenIds}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Interactive Output Wiring Ports (+) on Buttons, NavigationView Items, and TabView Tabs */}
              {ports.map((port) => {
                const portX = Math.round(port.localX * FLOW_FRAME_SCALE);
                const portY = Math.round(port.localY * FLOW_FRAME_SCALE);
                const isLinkedCrossScreen =
                  Boolean(port.targetScreenId) &&
                  port.targetScreenId !== screen.id;
                const isHovered = hoveredPortId === port.portId;
                const targetScreenObj = screens.find(
                  (s) => s.id === port.targetScreenId
                );

                return (
                  <div
                    key={port.portId}
                    style={{
                      left: `${portX}px`,
                      top: `${portY}px`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-30"
                  >
                    <button
                      type="button"
                      data-testid={`flow-port-${port.portId}`}
                      aria-label={`Drag wire from ${port.label} on ${screen.name}`}
                      title={
                        isLinkedCrossScreen && targetScreenObj
                          ? `${port.label} → ${targetScreenObj.name} (Drag to relink)`
                          : `Drag from "+" to connect "${port.label}" to another screen`
                      }
                      onMouseEnter={() => setHoveredPortId(port.portId)}
                      onMouseLeave={() =>
                        setHoveredPortId((prev) =>
                          prev === port.portId ? null : prev
                        )
                      }
                      onMouseDown={(e) => handlePortMouseDown(e, port, x, y)}
                      className={`w-4 h-4 rounded-full flex items-center justify-center transition-transform cursor-crosshair shadow-md ${
                        isLinkedCrossScreen
                          ? 'bg-[#0067C0] text-white border-2 border-[#60CDFF] scale-110 hover:scale-125'
                          : 'bg-[#14171F] text-[#60CDFF] border border-[#3B82F6] hover:bg-[#0067C0] hover:text-white hover:scale-125'
                      }`}
                    >
                      <Plus className="w-2.5 h-2.5 stroke-[2.5]" />
                    </button>

                    {isHovered && (
                      <div className="absolute left-5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-[#0D0F14]/95 border border-[#3B82F6]/60 text-[10px] font-medium text-white whitespace-nowrap pointer-events-none shadow-lg z-50">
                        {port.label}
                        {isLinkedCrossScreen && targetScreenObj
                          ? ` → ${targetScreenObj.name}`
                          : ' (Drag to link)'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}

        {/* 2. SVG Prototype Connection Wires Layer */}
        <svg
          data-testid="flow-wires-svg"
          className="absolute inset-0 overflow-visible pointer-events-none z-25"
          width="4000"
          height="3000"
        >
          <defs>
            <marker
              id="flow-arrowhead"
              markerWidth="10"
              markerHeight="8"
              refX="8"
              refY="4"
              orient="auto"
            >
              <path d="M 0 0 L 10 4 L 0 8 z" fill="#60CDFF" />
            </marker>
            <marker
              id="flow-arrowhead-active"
              markerWidth="10"
              markerHeight="8"
              refX="8"
              refY="4"
              orient="auto"
            >
              <path d="M 0 0 L 10 4 L 0 8 z" fill="#F43F5E" />
            </marker>
          </defs>

          {wires.map((wire: FlowWire) => {
            const isHovered = hoveredWireId === wire.id;
            return (
              <g key={wire.id}>
                {/* Subtle Outer Glow */}
                <path
                  d={wire.pathD}
                  fill="none"
                  stroke={isHovered ? 'rgba(244,63,94,0.35)' : 'rgba(59,130,246,0.28)'}
                  strokeWidth={isHovered ? 7 : 5}
                  strokeLinecap="round"
                />

                {/* Visible Bezier Wire */}
                <path
                  data-testid={`flow-wire-path-${wire.id}`}
                  d={wire.pathD}
                  fill="none"
                  stroke={isHovered ? '#F43F5E' : '#60CDFF'}
                  strokeWidth={2.25}
                  strokeLinecap="round"
                  markerEnd={
                    isHovered
                      ? 'url(#flow-arrowhead-active)'
                      : 'url(#flow-arrowhead)'
                  }
                />

                {/* Wide Clickable Hit Path to Unlink/Delete Wire */}
                <path
                  data-testid={`flow-wire-hit-${wire.id}`}
                  d={wire.pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  className="pointer-events-auto cursor-pointer"
                  onMouseEnter={() => setHoveredWireId(wire.id)}
                  onMouseLeave={() =>
                    setHoveredWireId((prev) => (prev === wire.id ? null : prev))
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    onLinkPortToScreen(
                      wire.sourceScreenId,
                      wire.elementId,
                      wire.itemIndex,
                      null
                    );
                  }}
                >
                  <title>{`${wire.sourceLabel} (${wire.sourceScreenName}) → ${wire.targetScreenName} — Click to unlink wire`}</title>
                </path>

                {/* Source Anchor Dot */}
                <circle
                  cx={wire.startX}
                  cy={wire.startY}
                  r={4}
                  fill={isHovered ? '#F43F5E' : '#3B82F6'}
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
              </g>
            );
          })}

          {/* Live Dragging Wire Preview */}
          {draggingWire && (
            <g>
              <path
                data-testid="flow-dragging-wire"
                d={
                  computeCubicBezierWire(
                    draggingWire.startX,
                    draggingWire.startY,
                    draggingWire.currentX,
                    draggingWire.currentY
                  ).pathD
                }
                fill="none"
                stroke="#60CDFF"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                markerEnd="url(#flow-arrowhead)"
              />
              <circle
                cx={draggingWire.startX}
                cy={draggingWire.startY}
                r={5}
                fill="#60CDFF"
              />
            </g>
          )}
        </svg>

        {/* 3. Wire Source Control Badges & One-Click Unlink Buttons */}
        {wires.map((wire) => {
          const isHovered = hoveredWireId === wire.id;
          return (
            <div
              key={`badge-${wire.id}`}
              style={{
                left: `${wire.midX}px`,
                top: `${wire.midY}px`,
              }}
              onMouseEnter={() => setHoveredWireId(wire.id)}
              onMouseLeave={() =>
                setHoveredWireId((prev) => (prev === wire.id ? null : prev))
              }
              onMouseDown={(e) => e.stopPropagation()}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto z-35"
            >
              <button
                type="button"
                data-testid={`flow-wire-badge-${wire.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onLinkPortToScreen(
                    wire.sourceScreenId,
                    wire.elementId,
                    wire.itemIndex,
                    null
                  );
                }}
                title={`Click to unlink "${wire.sourceLabel}" from "${wire.targetScreenName}"`}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium border shadow-md transition-all cursor-pointer ${
                  isHovered
                    ? 'bg-rose-600 text-white border-rose-400 scale-105'
                    : 'bg-[#121621]/95 text-[#60CDFF] border-[#3B82F6]/60 hover:border-rose-400 hover:text-white'
                }`}
              >
                <span className="truncate max-w-[140px]">
                  {wire.sourceLabel}
                </span>
                <X className="w-2.5 h-2.5 shrink-0 opacity-85" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom-Left UI Flow Whiteboard HUD & Quick Legend */}
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="absolute bottom-4 left-4 flex items-center gap-2 bg-[#14171F]/95 border border-neutral-800 rounded-lg px-3 py-1.5 shadow-lg text-xs text-neutral-300 z-30"
      >
        <div className="flex items-center gap-1.5 text-[#60CDFF] font-semibold">
          <GitBranch className="w-3.5 h-3.5" />
          <span>UI Flow Map</span>
        </div>
        <div className="h-4 w-[1px] bg-neutral-800" />
        <span className="text-[11px] font-mono tabular-nums text-neutral-400">
          {screens.length} screens · {wires.length} prototype wires
        </span>
        <div className="h-4 w-[1px] bg-neutral-800" />
        <button
          type="button"
          data-testid="flow-auto-arrange-btn"
          onClick={onAutoArrangeScreens}
          title="Snap all screen frames back to a clean horizontal grid"
          className="flex items-center gap-1 px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px] font-medium transition-colors cursor-pointer"
        >
          <LayoutGrid className="w-3 h-3 text-[#60CDFF]" />
          <span>Auto-Arrange Grid</span>
        </button>
      </div>

      {/* Bottom-Right Interactive Wiring Hint Pill */}
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="absolute bottom-4 right-4 hidden lg:flex items-center gap-3 bg-[#14171F]/95 border border-neutral-800 rounded-lg px-3 py-1.5 shadow-lg text-[11px] text-neutral-400 z-30"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#60CDFF]" />
          <span>
            Drag any blue <strong className="text-white">+</strong> port onto a
            screen to wire navigation
          </span>
        </span>
        <span>·</span>
        <span className="flex items-center gap-1">
          <MousePointerClick className="w-3.5 h-3.5 text-neutral-400" />
          <span>
            Click wire badge to unlink · Double-click screen to edit
          </span>
        </span>
      </div>
    </main>
  );
};
