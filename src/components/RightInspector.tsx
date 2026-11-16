import React from 'react';
import {
  Copy,
  Trash2,
  ArrowUpToLine,
  ArrowDownToLine,
  ChevronUp,
  ChevronDown,
  Layers,
  Sliders,
  Palette,
  Type,
  Keyboard,
  Link2,
  Pin,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import { CanvasElement, CanvasElementProps, Screen } from '../types/editor';
import { COMPONENT_REGISTRY, WINUI_ACCENT_COLORS } from '../data/componentRegistry';

interface RightInspectorProps {
  screens: Screen[];
  screen: Screen;
  selectedElement: CanvasElement | null;
  onSelectElement: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<CanvasElement>) => void;
  onUpdateElementProps: (id: string, propPatch: Partial<CanvasElementProps>) => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onBringToFront: (id: string) => void;
  onSendToBack: (id: string) => void;
  onStepLayer: (id: string, delta: number) => void;
  onUpdateScreenMeta: (patch: Partial<Pick<Screen, 'name' | 'windowTitle'>>) => void;
  onSyncAndCreateNavScreens: (navElementId: string) => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  screens,
  screen,
  selectedElement,
  onSelectElement,
  onUpdateElement,
  onUpdateElementProps,
  onDuplicateElement,
  onDeleteElement,
  onBringToFront,
  onSendToBack,
  onStepLayer,
  onUpdateScreenMeta,
  onSyncAndCreateNavScreens,
}) => {
  const sortedByZDesc = [...screen.elements].sort((a, b) => b.zIndex - a.zIndex);

  const renderLayerStack = () => (
    <div className="space-y-2 border-t border-neutral-800 pt-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 tracking-tight">
          <Layers className="w-3.5 h-3.5" />
          <span>Canvas Layer Stack (Top to Bottom)</span>
        </div>
      </div>

      {sortedByZDesc.length === 0 ? (
        <div className="rounded-md border border-neutral-800/80 bg-neutral-900/40 p-4 text-center">
          <p className="text-xs text-neutral-400">
            No controls on this screen yet. Click or drag a component from the left palette.
          </p>
        </div>
      ) : (
        <div className="space-y-1 max-h-60 overflow-y-auto pr-0.5">
          {sortedByZDesc.map((el) => {
            const isSelected = selectedElement?.id === el.id;
            return (
              <div
                key={el.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectElement(el.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectElement(el.id);
                  }
                }}
                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-md border text-xs text-left cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#0067C0]/20 border-[#0067C0]/70 text-white'
                    : 'bg-neutral-900/60 hover:bg-neutral-800 border-neutral-800/80 hover:border-neutral-700 text-neutral-200'
                } ${el.hidden ? 'opacity-50' : ''}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 font-medium truncate">
                    {el.isShellPinned && (
                      <Pin
                        className="w-3 h-3 text-[#60CDFF] shrink-0"
                        aria-label="Pinned to App Shell"
                      />
                    )}
                    <span className="truncate">{el.name}</span>
                  </div>
                  <div className="text-[10px] text-neutral-500 font-mono tabular-nums truncate">
                    {el.type} · ({el.x}, {el.y}) · z:{el.zIndex}
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    data-testid={`layer-lock-${el.id}`}
                    aria-label={el.locked ? `Unlock ${el.name}` : `Lock ${el.name}`}
                    title={el.locked ? 'Unlock layer' : 'Lock layer (prevent drag/resize)'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateElement(el.id, { locked: !el.locked });
                    }}
                    className={`p-1 rounded transition-colors ${
                      el.locked
                        ? 'text-amber-400 bg-amber-500/15 hover:bg-amber-500/25'
                        : 'text-neutral-500 hover:text-neutral-200 hover:bg-neutral-700'
                    }`}
                  >
                    {el.locked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid={`layer-visibility-${el.id}`}
                    aria-label={el.hidden ? `Show ${el.name}` : `Hide ${el.name}`}
                    title={el.hidden ? 'Show layer on canvas' : 'Hide layer on canvas'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateElement(el.id, { hidden: !el.hidden });
                    }}
                    className={`p-1 rounded transition-colors ${
                      el.hidden
                        ? 'text-rose-400 bg-rose-500/15 hover:bg-rose-500/25'
                        : 'text-neutral-500 hover:text-neutral-200 hover:bg-neutral-700'
                    }`}
                  >
                    {el.hidden ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  if (!selectedElement) {
    return (
      <aside className="w-72 shrink-0 bg-[#14171F] border-l border-neutral-800 flex flex-col h-full select-none text-neutral-200 z-20">
        {/* Screen Inspector Header */}
        <div className="p-3.5 border-b border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-[#60CDFF]" />
            <span className="text-xs font-semibold text-white tracking-tight">
              Screen & Window Inspector
            </span>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-neutral-400">
            {screen.elements.length} layers
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
          {/* Window Metadata */}
          <div className="space-y-3">
            <div className="text-[11px] font-semibold text-neutral-400 tracking-tight">
              Windows 11 Frame Properties
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inspector-screen-name"
                className="block text-xs text-neutral-300 font-medium"
              >
                Screen Name
              </label>
              <input
                id="inspector-screen-name"
                type="text"
                value={screen.name}
                onChange={(e) => onUpdateScreenMeta({ name: e.target.value })}
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inspector-window-title"
                className="block text-xs text-neutral-300 font-medium"
              >
                Window Title Bar Caption
              </label>
              <input
                id="inspector-window-title"
                type="text"
                value={screen.windowTitle}
                onChange={(e) => onUpdateScreenMeta({ windowTitle: e.target.value })}
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Layer Hierarchy List */}
          {renderLayerStack()}

          {/* Keyboard Shortcuts Reference */}
          <div className="space-y-2 border-t border-neutral-800 pt-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 tracking-tight">
              <Keyboard className="w-3.5 h-3.5" />
              <span>Keyboard Shortcuts</span>
            </div>
            <div className="space-y-1.5 text-xs text-neutral-400 bg-neutral-900/50 border border-neutral-800/80 rounded-md p-2.5">
              <div className="flex items-center justify-between">
                <span>Copy / Paste element</span>
                <kbd className="font-mono text-[11px] text-neutral-300">Ctrl+C / Ctrl+V</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Nudge by 8px grid</span>
                <kbd className="font-mono text-[11px] text-neutral-300">Arrow Keys</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Fine nudge by 1px</span>
                <kbd className="font-mono text-[11px] text-neutral-300">Shift + Arrows</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Duplicate element</span>
                <kbd className="font-mono text-[11px] text-neutral-300">Ctrl/Cmd + D</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Delete element</span>
                <kbd className="font-mono text-[11px] text-neutral-300">Delete / Backspace</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Undo / Redo</span>
                <kbd className="font-mono text-[11px] text-neutral-300">Ctrl+Z / Ctrl+Y</kbd>
              </div>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  const def = COMPONENT_REGISTRY[selectedElement.type];
  const { props } = selectedElement;
  const hasSubtitleSupport =
    selectedElement.type === 'ContentCard' ||
    selectedElement.type === 'InfoBar' ||
    selectedElement.type === 'ComboBox';
  const hasPlaceholderSupport =
    selectedElement.type === 'TextBox' || selectedElement.type === 'SearchBox';
  const hasItemsSupport =
    selectedElement.type === 'NavigationView' ||
    selectedElement.type === 'CommandBar' ||
    selectedElement.type === 'TabView' ||
    selectedElement.type === 'ComboBox';

  return (
    <aside className="w-72 shrink-0 bg-[#14171F] border-l border-neutral-800 flex flex-col h-full select-none text-neutral-200 z-20">
      {/* Selected Component Header */}
      <div className="p-3.5 border-b border-neutral-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">{def.label}</div>
          <div className="text-[11px] font-mono tabular-nums text-neutral-400 truncate">
            ID: {selectedElement.id}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="selected-lock-btn"
            onClick={() =>
              onUpdateElement(selectedElement.id, { locked: !selectedElement.locked })
            }
            aria-label={selectedElement.locked ? 'Unlock element' : 'Lock element'}
            title={selectedElement.locked ? 'Unlock element' : 'Lock element'}
            className={`p-1.5 rounded border transition-colors ${
              selectedElement.locked
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-800 text-neutral-300'
            }`}
          >
            {selectedElement.locked ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            data-testid="selected-visibility-btn"
            onClick={() =>
              onUpdateElement(selectedElement.id, { hidden: !selectedElement.hidden })
            }
            aria-label={selectedElement.hidden ? 'Show element' : 'Hide element'}
            title={selectedElement.hidden ? 'Show element' : 'Hide element'}
            className={`p-1.5 rounded border transition-colors ${
              selectedElement.hidden
                ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-800 text-neutral-300'
            }`}
          >
            {selectedElement.hidden ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onDuplicateElement(selectedElement.id)}
            aria-label="Duplicate element"
            title="Duplicate (Ctrl+D)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border border-neutral-800 transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>
          <button
            type="button"
            onClick={() => onDeleteElement(selectedElement.id)}
            aria-label="Delete element"
            title="Delete (Del)"
            className="p-1.5 rounded bg-rose-950/50 hover:bg-rose-900/70 text-rose-300 border border-rose-800/50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Property Sections */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {/* Element Layer Name & App Shell Pinning */}
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <label
              htmlFor="inspector-element-name"
              className="block text-[11px] font-semibold text-neutral-400"
            >
              Layer Label
            </label>
            <input
              id="inspector-element-name"
              type="text"
              value={selectedElement.name}
              onChange={(e) => onUpdateElement(selectedElement.id, { name: e.target.value })}
              className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
          </div>

          {/* Pin to App Shell (Show on all screens) Toggle */}
          <button
            type="button"
            data-testid="toggle-shell-pin"
            aria-pressed={Boolean(selectedElement.isShellPinned)}
            onClick={() =>
              onUpdateElement(selectedElement.id, {
                isShellPinned: !selectedElement.isShellPinned,
              })
            }
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border text-xs font-medium transition-colors text-left ${
              selectedElement.isShellPinned
                ? 'bg-[#0067C0]/20 border-[#0067C0]/70 text-[#60CDFF]'
                : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Pin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Pin to App Shell (Show on all screens)</span>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                selectedElement.isShellPinned
                  ? 'bg-[#0067C0] text-white'
                  : 'bg-neutral-800 text-neutral-400'
              }`}
            >
              {selectedElement.isShellPinned ? 'Pinned' : 'Off'}
            </span>
          </button>
        </div>

        {/* Geometry & Coordinates (X, Y, Width, Height) */}
        <div className="space-y-2 border-t border-neutral-800 pt-4">
          <div className="text-[11px] font-semibold text-neutral-400 tracking-tight">
            Geometry & Coordinates (px)
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="inspector-x"
                className="block text-[11px] text-neutral-400 mb-1 font-mono"
              >
                X Position
              </label>
              <input
                id="inspector-x"
                type="number"
                value={selectedElement.x}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, {
                    x: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs font-mono tabular-nums text-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="inspector-y"
                className="block text-[11px] text-neutral-400 mb-1 font-mono"
              >
                Y Position
              </label>
              <input
                id="inspector-y"
                type="number"
                value={selectedElement.y}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, {
                    y: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs font-mono tabular-nums text-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="inspector-width"
                className="block text-[11px] text-neutral-400 mb-1 font-mono"
              >
                Width
              </label>
              <input
                id="inspector-width"
                type="number"
                min={def.minWidth}
                value={selectedElement.width}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, {
                    width: Math.max(def.minWidth, Number(e.target.value) || def.minWidth),
                  })
                }
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs font-mono tabular-nums text-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="inspector-height"
                className="block text-[11px] text-neutral-400 mb-1 font-mono"
              >
                Height
              </label>
              <input
                id="inspector-height"
                type="number"
                min={def.minHeight}
                value={selectedElement.height}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, {
                    height: Math.max(def.minHeight, Number(e.target.value) || def.minHeight),
                  })
                }
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs font-mono tabular-nums text-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Z-Index & Layer Ordering */}
        <div className="space-y-2 border-t border-neutral-800 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-neutral-400 tracking-tight">
              Z-Index / Layer Order
            </span>
            <span className="text-xs font-mono tabular-nums text-[#60CDFF]">
              z-index: {selectedElement.zIndex}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => onBringToFront(selectedElement.id)}
              title="Bring to Front"
              className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 hover:text-white transition-colors"
            >
              <ArrowUpToLine className="w-3.5 h-3.5" />
              <span>Front</span>
            </button>
            <button
              type="button"
              onClick={() => onStepLayer(selectedElement.id, 1)}
              title="Step Forward (+1)"
              className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 hover:text-white transition-colors"
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>+1</span>
            </button>
            <button
              type="button"
              onClick={() => onStepLayer(selectedElement.id, -1)}
              title="Step Backward (-1)"
              className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 hover:text-white transition-colors"
            >
              <ChevronDown className="w-3.5 h-3.5" />
              <span>-1</span>
            </button>
            <button
              type="button"
              onClick={() => onSendToBack(selectedElement.id)}
              title="Send to Back"
              className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 hover:text-white transition-colors"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          </div>
        </div>

        {/* WinUI 3 Variant Selector */}
        {def.variants && def.variants.length > 0 && (
          <div className="space-y-2 border-t border-neutral-800 pt-4">
            <label
              htmlFor="inspector-variant"
              className="block text-[11px] font-semibold text-neutral-400 tracking-tight"
            >
              WinUI 3 Control Variant
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {def.variants.map((v) => {
                const isCurrent = (props.variant || def.variants?.[0]) === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      const patch: Partial<CanvasElementProps> = { variant: v };
                      if (selectedElement.type === 'ToggleSwitch') {
                        patch.checked = v === 'On';
                      }
                      onUpdateElementProps(selectedElement.id, patch);
                    }}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors text-center truncate ${
                      isCurrent
                        ? 'bg-[#0067C0]/25 border-[#0067C0] text-white'
                        : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    {v}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Text, Labels & Content Properties */}
        <div className="space-y-3 border-t border-neutral-800 pt-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 tracking-tight">
            <Type className="w-3.5 h-3.5" />
            <span>Content & Labels</span>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="inspector-primary-text"
              className="block text-xs text-neutral-300 font-medium"
            >
              Primary Text / Header Label
            </label>
            <input
              id="inspector-primary-text"
              type="text"
              value={props.text ?? ''}
              onChange={(e) =>
                onUpdateElementProps(selectedElement.id, { text: e.target.value })
              }
              placeholder="Enter text or label..."
              className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
          </div>

          {hasSubtitleSupport && (
            <div className="space-y-1.5">
              <label
                htmlFor="inspector-subtitle"
                className="block text-xs text-neutral-300 font-medium"
              >
                {selectedElement.type === 'ComboBox'
                  ? 'Selected Option Text'
                  : 'Secondary Message / Subtitle'}
              </label>
              <input
                id="inspector-subtitle"
                type="text"
                value={props.subtitle ?? ''}
                onChange={(e) =>
                  onUpdateElementProps(selectedElement.id, { subtitle: e.target.value })
                }
                placeholder="Secondary description..."
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none"
              />
            </div>
          )}

          {hasPlaceholderSupport && (
            <div className="space-y-1.5">
              <label
                htmlFor="inspector-placeholder"
                className="block text-xs text-neutral-300 font-medium"
              >
                Placeholder Text
              </label>
              <input
                id="inspector-placeholder"
                type="text"
                value={props.placeholder ?? ''}
                onChange={(e) =>
                  onUpdateElementProps(selectedElement.id, { placeholder: e.target.value })
                }
                placeholder="Placeholder value..."
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none"
              />
            </div>
          )}

          {hasItemsSupport && (
            <div className="space-y-2">
              <label
                htmlFor="inspector-items-list"
                className="block text-xs text-neutral-300 font-medium"
              >
                Items List (Comma-separated)
              </label>
              <input
                id="inspector-items-list"
                type="text"
                value={(props.items || []).join(', ')}
                onChange={(e) => {
                  const nextItems = e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  onUpdateElementProps(selectedElement.id, { items: nextItems });
                }}
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none"
              />

              {props.items && props.items.length > 0 && (
                <div className="space-y-1 pt-1">
                  <span className="block text-[11px] text-neutral-400">
                    Active Selected Item
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {props.items.map((item, idx) => {
                      const active = (props.activeIndex ?? 0) === idx;
                      return (
                        <button
                          key={`${item}-${idx}`}
                          type="button"
                          onClick={() =>
                            onUpdateElementProps(selectedElement.id, {
                              activeIndex: idx,
                              ...(selectedElement.type === 'ComboBox' ? { subtitle: item } : {}),
                            })
                          }
                          className={`px-2 py-1 rounded text-[11px] border transition-colors truncate max-w-[140px] ${
                            active
                              ? 'bg-[#0067C0]/25 border-[#0067C0] text-white font-medium'
                              : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Interactive Prototype Navigation (targetScreenId) for Button, NavigationView, and TabView */}
        {(selectedElement.type === 'Button' ||
          selectedElement.type === 'NavigationView' ||
          selectedElement.type === 'TabView') && (
          <div className="space-y-3 border-t border-neutral-800 pt-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 tracking-tight">
              <Link2 className="w-3.5 h-3.5 text-[#60CDFF]" />
              <span>Prototype Navigation (Preview Mode)</span>
            </div>

            {selectedElement.type === 'NavigationView' && (
              <button
                type="button"
                data-testid="sync-create-nav-screens-btn"
                onClick={() => onSyncAndCreateNavScreens(selectedElement.id)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-semibold bg-[#0067C0] hover:bg-[#005BA8] text-white shadow-xs transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Sync & Create Screens for All Nav Items</span>
              </button>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="inspector-target-screen"
                className="block text-xs text-neutral-300 font-medium"
              >
                {selectedElement.type === 'Button'
                  ? 'Target Screen (targetScreenId)'
                  : 'Default Target Screen (targetScreenId)'}
              </label>
              <select
                id="inspector-target-screen"
                aria-label="Target Screen"
                value={props.targetScreenId ?? ''}
                onChange={(e) =>
                  onUpdateElementProps(selectedElement.id, {
                    targetScreenId: e.target.value || undefined,
                  })
                }
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md px-2.5 py-1.5 text-xs text-white focus:outline-none"
              >
                <option value="">None (No screen switch)</option>
                {screens.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id === screen.id ? 'Current' : 'Screen'})
                  </option>
                ))}
              </select>
            </div>

            {(selectedElement.type === 'NavigationView' ||
              selectedElement.type === 'TabView') &&
              props.items &&
              props.items.length > 0 && (
                <div className="space-y-2 pt-1">
                  <span className="block text-[11px] text-neutral-400">
                    {selectedElement.type === 'NavigationView'
                      ? 'Per-Item Navigation Links'
                      : 'Per-Tab Navigation Links'}
                  </span>
                  <div className="space-y-1.5">
                    {props.items.map((item, idx) => (
                      <div
                        key={`target-${item}-${idx}`}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-neutral-300 truncate flex-1" title={item}>
                          {item}
                        </span>
                        <select
                          aria-label={`Target screen for ${item}`}
                          value={props.itemTargetScreens?.[idx] ?? ''}
                          onChange={(e) => {
                            const nextMap = { ...(props.itemTargetScreens || {}) };
                            if (e.target.value) {
                              nextMap[idx] = e.target.value;
                            } else {
                              delete nextMap[idx];
                            }
                            onUpdateElementProps(selectedElement.id, {
                              itemTargetScreens: nextMap,
                            });
                          }}
                          className="w-36 bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded px-2 py-1 text-[11px] text-neutral-200 focus:outline-none shrink-0"
                        >
                          <option value="">Use Default</option>
                          {screens.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}

        {/* WinUI 3 Accent Color Swatches */}
        <div className="space-y-2.5 border-t border-neutral-800 pt-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 tracking-tight">
            <Palette className="w-3.5 h-3.5" />
            <span>Fluent 2 Accent Color</span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {WINUI_ACCENT_COLORS.map((swatch) => {
              const isSelected =
                (props.accentColor || '#0067C0').toLowerCase() === swatch.value.toLowerCase();
              return (
                <button
                  key={swatch.value}
                  type="button"
                  onClick={() =>
                    onUpdateElementProps(selectedElement.id, { accentColor: swatch.value })
                  }
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-md border text-[11px] transition-colors ${
                    isSelected
                      ? 'bg-neutral-800 border-white text-white font-medium'
                      : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                    style={{ backgroundColor: swatch.value }}
                  />
                  <span className="truncate">{swatch.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Always-Accessible Canvas Layer Stack (Lock & Visibility Toggles) */}
        {renderLayerStack()}
      </div>
    </aside>
  );
};
