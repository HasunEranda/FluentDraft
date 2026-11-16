import React, { useState } from 'react';
import {
  Plus,
  Copy,
  Trash2,
  Search,
  PanelLeft,
  Wrench,
  Square,
  Type,
  MousePointerClick,
  FormInput,
  ChevronDown,
  ToggleRight,
  AppWindow,
  Bell,
  Table2,
  Monitor,
  Check,
  Edit3,
  Eraser,
} from 'lucide-react';
import {
  ComponentCategory,
  ComponentDefinition,
  Screen,
  ScreenTemplateId,
  WinUIComponentType,
} from '../types/editor';
import { COMPONENT_LIST, SCREEN_STARTER_TEMPLATES } from '../data/componentRegistry';

interface LeftPaletteProps {
  screens: Screen[];
  activeScreenId: string;
  onSelectScreen: (id: string) => void;
  onAddScreen: (templateId?: ScreenTemplateId) => void;
  onDuplicateScreen: (id: string) => void;
  onDeleteScreen: (id: string) => void;
  onRenameScreen: (id: string, newName: string) => void;
  onClearScreen: () => void;
  onInsertComponent: (type: WinUIComponentType) => void;
}

const CATEGORY_ORDER: ComponentCategory[] = [
  'Navigation & Bars',
  'Layout & Text',
  'Basic Inputs',
  'Status & Data',
];

const COMPONENT_ICON_MAP: Record<WinUIComponentType, React.FC<{ className?: string }>> = {
  NavigationView: PanelLeft,
  CommandBar: Wrench,
  ContentCard: Square,
  TextBlock: Type,
  Button: MousePointerClick,
  TextBox: FormInput,
  SearchBox: Search,
  ComboBox: ChevronDown,
  ToggleSwitch: ToggleRight,
  TabView: AppWindow,
  InfoBar: Bell,
  ListView: Table2,
};

export const LeftPalette: React.FC<LeftPaletteProps> = ({
  screens,
  activeScreenId,
  onSelectScreen,
  onAddScreen,
  onDuplicateScreen,
  onDeleteScreen,
  onRenameScreen,
  onClearScreen,
  onInsertComponent,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingScreenId, setEditingScreenId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);

  const filteredComponents = COMPONENT_LIST.filter((comp) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      comp.label.toLowerCase().includes(q) ||
      comp.description.toLowerCase().includes(q) ||
      comp.category.toLowerCase().includes(q)
    );
  });

  const handleStartRename = (screen: Screen, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingScreenId(screen.id);
    setEditingName(screen.name);
  };

  const handleCommitRename = (id: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenameScreen(id, trimmed);
    }
    setEditingScreenId(null);
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, comp: ComponentDefinition) => {
    e.dataTransfer.setData('application/winui-component', comp.type);
    e.dataTransfer.setData('text/plain', comp.type);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="w-64 shrink-0 bg-[#14171F] border-r border-neutral-800 flex flex-col h-full select-none text-neutral-200 z-20">
      {/* Section 1: Screen Manager */}
      <div className="p-3 border-b border-neutral-800 space-y-2.5 relative">
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-semibold text-neutral-300 tracking-tight whitespace-nowrap shrink-0">
            Screens ({screens.length})
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onClearScreen}
              title="Clear all elements on active screen"
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Eraser className="w-3 h-3 shrink-0" />
              <span>Clear</span>
            </button>
            <button
              type="button"
              data-testid="add-screen-btn"
              aria-expanded={showTemplateMenu}
              onClick={() => setShowTemplateMenu((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-[#0067C0]/20 text-[#60CDFF] hover:bg-[#0067C0]/30 border border-[#0067C0]/40 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3 shrink-0" />
              <span>Add Screen</span>
              <ChevronDown className="w-3 h-3 shrink-0 opacity-80" />
            </button>
          </div>
        </div>

        {/* Starter Templates Popover Menu */}
        {showTemplateMenu && (
          <div
            data-testid="screen-template-menu"
            className="rounded-md bg-[#1B1F2A] border border-neutral-700 p-1.5 shadow-xl space-y-1 z-30"
          >
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
              Choose Screen Starter Preset
            </div>
            {SCREEN_STARTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                data-testid={`add-screen-template-${tpl.id}`}
                onClick={() => {
                  onAddScreen(tpl.id);
                  setShowTemplateMenu(false);
                }}
                className="w-full text-left px-2 py-1.5 rounded hover:bg-[#0067C0]/25 border border-transparent hover:border-[#0067C0]/50 transition-colors"
              >
                <div className="text-xs font-medium text-white">{tpl.label}</div>
                <div className="text-[10px] text-neutral-400 line-clamp-1">{tpl.description}</div>
              </button>
            ))}
          </div>
        )}

        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
          {screens.map((screen) => {
            const isActive = screen.id === activeScreenId;
            const isEditing = editingScreenId === screen.id;

            return (
              <div
                key={screen.id}
                role="button"
                tabIndex={0}
                aria-label={`Select screen ${screen.name}`}
                onClick={() => onSelectScreen(screen.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectScreen(screen.id);
                  }
                }}
                className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs cursor-pointer border transition-colors ${
                  isActive
                    ? 'bg-neutral-800/90 border-neutral-700 text-white font-medium'
                    : 'bg-neutral-900/40 border-transparent text-neutral-400 hover:bg-neutral-800/40 hover:text-neutral-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Monitor
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-[#60CDFF]' : 'text-neutral-500'
                    }`}
                  />
                  {isEditing ? (
                    <input
                      type="text"
                      value={editingName}
                      autoFocus
                      aria-label="Screen name"
                      onChange={(e) => setEditingName(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitRename(screen.id);
                        if (e.key === 'Escape') setEditingScreenId(null);
                      }}
                      onBlur={() => handleCommitRename(screen.id)}
                      className="w-full bg-neutral-950 border border-[#0067C0] rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
                    />
                  ) : (
                    <span className="truncate">{screen.name}</span>
                  )}
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <span className="text-[11px] font-mono tabular-nums text-neutral-500 px-1">
                    {screen.elements.length}
                  </span>
                  {isEditing ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCommitRename(screen.id);
                      }}
                      aria-label="Save screen name"
                      className="p-1 rounded hover:bg-neutral-700 text-emerald-400"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => handleStartRename(screen, e)}
                      aria-label={`Rename ${screen.name}`}
                      title="Rename screen"
                      className="p-1 rounded opacity-70 group-hover:opacity-100 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-opacity"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid={`duplicate-screen-${screen.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateScreen(screen.id);
                    }}
                    aria-label={`Duplicate ${screen.name}`}
                    title="Duplicate screen"
                    className="p-1 rounded opacity-80 group-hover:opacity-100 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-opacity"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  {screens.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteScreen(screen.id);
                      }}
                      aria-label={`Delete ${screen.name}`}
                      title="Delete screen"
                      className="p-1 rounded opacity-70 group-hover:opacity-100 hover:bg-neutral-700 text-neutral-400 hover:text-rose-400 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: WinUI 3 Component Library */}
      <div className="p-3.5 border-b border-neutral-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-neutral-300 tracking-tight">
            WinUI 3 Controls (12)
          </span>
          <span className="text-[11px] text-neutral-400">Drag or Click</span>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter WinUI 3 controls..."
            aria-label="Filter WinUI 3 controls"
            className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#0067C0] rounded-md pl-8 pr-3 py-1.5 text-xs text-neutral-200 placeholder:text-neutral-500 focus:outline-none transition-colors"
          />
        </div>
      </div>

      {/* Scrollable Categorized Component Cards */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {CATEGORY_ORDER.map((category) => {
          const items = filteredComponents.filter((c) => c.category === category);
          if (items.length === 0) return null;

          return (
            <div key={category} className="space-y-2">
              <div className="text-[11px] font-semibold text-neutral-400 tracking-tight px-0.5">
                {category}
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {items.map((comp) => {
                  const IconComp = COMPONENT_ICON_MAP[comp.type];
                  return (
                    <div
                      key={comp.type}
                      draggable
                      onDragStart={(e) => handleDragStart(e, comp)}
                      onClick={() => onInsertComponent(comp.type)}
                      role="button"
                      tabIndex={0}
                      aria-label={`Insert ${comp.label}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onInsertComponent(comp.type);
                        }
                      }}
                      className="group flex items-start gap-2.5 p-2.5 rounded-md bg-neutral-900/70 hover:bg-neutral-800/90 border border-neutral-800/90 hover:border-[#0067C0]/60 cursor-grab active:cursor-grabbing transition-all text-left"
                    >
                      <div className="w-7 h-7 rounded-md bg-neutral-800 group-hover:bg-[#0067C0]/20 border border-neutral-700 group-hover:border-[#0067C0]/50 flex items-center justify-center shrink-0 mt-0.5 transition-colors">
                        <IconComp className="w-3.5 h-3.5 text-neutral-300 group-hover:text-[#60CDFF]" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-neutral-200 group-hover:text-white truncate">
                            {comp.label}
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-neutral-500 shrink-0">
                            {comp.defaultWidth}×{comp.defaultHeight}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-400 line-clamp-1 mt-0.5">
                          {comp.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {filteredComponents.length === 0 && (
          <div className="text-center py-8 px-3 space-y-2">
            <p className="text-xs text-neutral-400">
              No WinUI 3 controls match "{searchQuery}".
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs text-[#60CDFF] hover:underline"
            >
              Clear filter
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
