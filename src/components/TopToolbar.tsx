import React, { useRef } from 'react';
import {
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Grid,
  Sun,
  Moon,
  Download,
  Upload,
  RotateCcw,
  Monitor,
  Maximize2,
  Play,
  Camera,
  Boxes,
  GitBranch,
  PenTool,
} from 'lucide-react';
import { CanvasTheme, WindowPreset, WorkspaceMode } from '../types/editor';
import { WINDOW_PRESETS } from '../data/componentRegistry';

interface TopToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  onResetView: () => void;
  snapToGrid: boolean;
  onToggleSnap: () => void;
  smartContainerDrag: boolean;
  onToggleSmartContainerDrag: () => void;
  windowPreset: WindowPreset;
  onSelectPreset: (preset: WindowPreset) => void;
  canvasTheme: CanvasTheme;
  onToggleCanvasTheme: () => void;
  workspaceMode: WorkspaceMode;
  onSelectWorkspaceMode: (mode: WorkspaceMode) => void;
  onExportPNG: () => void;
  onExportJSON: () => void;
  onImportJSON: (file: File) => void;
  onResetDemo: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  onZoomChange,
  onResetView,
  snapToGrid,
  onToggleSnap,
  smartContainerDrag,
  onToggleSmartContainerDrag,
  windowPreset,
  onSelectPreset,
  canvasTheme,
  onToggleCanvasTheme,
  workspaceMode,
  onSelectWorkspaceMode,
  onExportPNG,
  onExportJSON,
  onImportJSON,
  onResetDemo,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJSON(file);
      e.target.value = '';
    }
  };

  return (
    <header className="h-12 shrink-0 bg-[#14171F] border-b border-neutral-800 px-2 flex items-center justify-between gap-1 text-neutral-200 select-none z-30">
      {/* Zone 1: Brand Wordmark */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="w-6 h-6 rounded-md bg-[#0067C0] flex items-center justify-center text-white font-bold text-xs shadow-xs">
          W3
        </div>
        <span className="text-sm font-bold tracking-tight text-white whitespace-nowrap">
          FluentDraft
        </span>
      </div>

      {/* Zone 2: Studio Canvas & WinUI 3 Controls */}
      <div className="flex items-center gap-1 py-1 shrink-0">
        {/* Undo / Redo */}
        <div className="flex items-center bg-neutral-900 border border-neutral-800 rounded-md p-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="p-1 rounded text-neutral-300 hover:text-white hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            className="p-1 rounded text-neutral-300 hover:text-white hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Zoom Controls (50% - 150%) */}
        <div className="flex items-center bg-neutral-900 border border-neutral-800 rounded-md p-0.5">
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.1).toFixed(2))))}
            disabled={zoom <= 0.5}
            aria-label="Zoom out"
            title="Zoom Out"
            className="p-1 rounded text-neutral-300 hover:text-white hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetView}
            aria-label="Reset zoom and pan"
            title="Click to reset zoom and recenter canvas"
            className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums text-neutral-200 hover:text-white hover:bg-neutral-800 rounded transition-colors whitespace-nowrap"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(1.5, Number((zoom + 0.1).toFixed(2))))}
            disabled={zoom >= 1.5}
            aria-label="Zoom in"
            title="Zoom In"
            className="p-1 rounded text-neutral-300 hover:text-white hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetView}
            aria-label="Center artboard"
            title="Center Window Frame"
            className="p-1 rounded text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 8px Snap-to-Grid Toggle */}
        <button
          type="button"
          onClick={onToggleSnap}
          aria-pressed={snapToGrid}
          className={`flex items-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
            snapToGrid
              ? 'bg-[#0067C0]/20 text-[#60CDFF] border-[#0067C0]/60'
              : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-neutral-200'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          <span>8px Grid</span>
        </button>

        {/* Smart Container Drag Toggle */}
        <button
          type="button"
          data-testid="toggle-smart-container-drag"
          onClick={onToggleSmartContainerDrag}
          aria-pressed={smartContainerDrag}
          title="Smart Container Drag: Move child controls inside a ContentCard together (Hold Alt to move card alone)"
          className={`flex items-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
            smartContainerDrag
              ? 'bg-[#0067C0]/20 text-[#60CDFF] border-[#0067C0]/60'
              : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-neutral-200'
          }`}
        >
          <Boxes className="w-3.5 h-3.5" />
          <span>Card Group</span>
        </button>

        {/* Window Resolution Presets */}
        <div
          className="flex items-center bg-neutral-900 border border-neutral-800 rounded-md p-0.5"
          role="group"
          aria-label="Window resolution presets"
        >
          <span className="pl-1.5 pr-1 text-neutral-400 flex items-center">
            <Monitor className="w-3.5 h-3.5" />
          </span>
          {WINDOW_PRESETS.map((preset) => {
            const active = preset.id === windowPreset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-neutral-700 text-white font-semibold'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Canvas Theme Toggle (Windows Light / Windows Dark) */}
        <button
          type="button"
          onClick={onToggleCanvasTheme}
          className="flex items-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-medium bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-neutral-200 transition-colors whitespace-nowrap shrink-0"
          title="Switch target Windows 11 application theme between Light and Dark Mica"
        >
          {canvasTheme === 'light' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span>Win Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-[#60CDFF]" />
              <span>Win Dark</span>
            </>
          )}
        </button>

        {/* 3-Way Workspace Mode Segmented Control: Design | UI Flow | Preview */}
        <div
          role="group"
          aria-label="Workspace mode"
          className="flex items-center bg-neutral-900 border border-neutral-800 rounded-md p-0.5 shrink-0"
        >
          <button
            type="button"
            data-testid="workspace-mode-design"
            aria-pressed={workspaceMode === 'design'}
            onClick={() => onSelectWorkspaceMode('design')}
            title="Design Mode — Single-screen WinUI 3 layout editor"
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
              workspaceMode === 'design'
                ? 'bg-[#0067C0] text-white shadow-xs'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <PenTool className="w-3 h-3" />
            <span>Design</span>
          </button>

          <button
            type="button"
            data-testid="workspace-mode-flow"
            aria-pressed={workspaceMode === 'flow'}
            onClick={() => onSelectWorkspaceMode('flow')}
            title="UI Flow Mode — Multi-screen node-and-wire prototype whiteboard"
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
              workspaceMode === 'flow'
                ? 'bg-[#0067C0] text-white shadow-xs'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <GitBranch className="w-3 h-3" />
            <span>UI Flow</span>
          </button>

          <button
            type="button"
            data-testid="workspace-mode-preview"
            aria-pressed={workspaceMode === 'preview'}
            onClick={() => onSelectWorkspaceMode('preview')}
            title="Preview Mode — Interactive Windows 11 prototype runner"
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
              workspaceMode === 'preview'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Zone 3: Project Import / Export / Reset */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onResetDemo}
          title="Restore default WinUI 3 template screens"
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-neutral-300 hover:text-white bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset Demo</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Import JSON project file"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-neutral-200 hover:text-white bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 transition-colors whitespace-nowrap"
        >
          <Upload className="w-3 h-3" />
          <span>Import JSON</span>
        </button>

        <button
          type="button"
          onClick={onExportPNG}
          title="Download a clean 2x PNG screenshot of the current Windows 11 frame"
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-neutral-200 hover:text-white bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 transition-colors whitespace-nowrap"
        >
          <Camera className="w-3 h-3 text-[#60CDFF]" />
          <span>Export PNG</span>
        </button>

        <button
          type="button"
          onClick={onExportJSON}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-white bg-[#0067C0] hover:bg-[#005BA8] transition-colors whitespace-nowrap shadow-xs"
        >
          <Download className="w-3 h-3" />
          <span>Export JSON</span>
        </button>
      </div>
    </header>
  );
};
