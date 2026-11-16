import React from 'react';
import {
  Home,
  HardDrive,
  Shield,
  Activity,
  Settings,
  Plus,
  RefreshCw,
  Download,
  Sliders,
  Search,
  ChevronDown,
  X,
  Info,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Folder,
  Menu,
  MoreHorizontal,
} from 'lucide-react';
import { CanvasElement, CanvasElementProps, CanvasTheme } from '../types/editor';
import { WINUI_ACCENT_COLORS } from '../data/componentRegistry';
import { resolveActiveNavIndex, resolveNavigationTarget } from '../utils/canvasMath';

interface WinUIRendererProps {
  element: CanvasElement;
  theme: CanvasTheme;
  isPreviewMode?: boolean;
  currentScreenId?: string;
  currentScreenName?: string;
  validScreenIds?: string[];
  onNavigateScreen?: (screenId: string) => void;
  onUpdateProps?: (patch: Partial<CanvasElementProps>) => void;
  onToggleNavCollapse?: () => void;
}

/**
 * Resolve Windows 11 Light/Dark adaptive accent color
 */
function resolveAccentColor(rawAccent: string | undefined, theme: CanvasTheme): string {
  const base = rawAccent || '#0067C0';
  if (theme === 'light') return base;
  const match = WINUI_ACCENT_COLORS.find((c) => c.value.toLowerCase() === base.toLowerCase());
  return match ? match.darkValue : '#60CDFF';
}

export const WinUIComponentRenderer: React.FC<WinUIRendererProps> = ({
  element,
  theme,
  isPreviewMode = false,
  currentScreenId,
  currentScreenName,
  validScreenIds = [],
  onNavigateScreen,
  onUpdateProps,
  onToggleNavCollapse,
}) => {
  const { type, props } = element;
  const isDark = theme === 'dark';
  const accent = resolveAccentColor(props.accentColor, theme);
  const textPrimary = isDark ? 'text-[#FFFFFF]' : 'text-[#1A1A1A]';
  const textSecondary = isDark ? 'text-[#C5C5C5]' : 'text-[#5C5C5C]';
  const borderSubtle = isDark ? 'border-white/10' : 'border-black/8';
  const pointerClass = isPreviewMode ? 'pointer-events-auto' : 'pointer-events-none select-none';

  switch (type) {
    case 'NavigationView': {
      const items =
        props.items && props.items.length > 0
          ? props.items
          : ['Home', 'System & Storage', 'Network & Devices', 'Security Policies', 'Diagnostics'];
      const activeIdx = resolveActiveNavIndex(element, currentScreenId, currentScreenName);
      const isCompact = props.variant === 'Compact' || element.width <= 72;
      const navIcons = [Home, HardDrive, Folder, Shield, Activity];

      return (
        <div
          className={`w-full h-full flex flex-col justify-between winui-font ${pointerClass} border-r ${borderSubtle} ${
            isDark ? 'bg-[#202020]' : 'bg-[#F3F3F3]'
          } p-2 transition-all duration-200`}
        >
          <div className="space-y-1">
            {/* Hamburger & Pane Header */}
            <div className={`flex items-center ${isCompact ? 'justify-center' : 'gap-2.5 px-2.5'} py-1.5`}>
              {isPreviewMode ? (
                <button
                  type="button"
                  data-testid="nav-hamburger-toggle"
                  aria-label="Toggle Navigation Pane"
                  title={isCompact ? 'Expand NavigationView (240px)' : 'Collapse NavigationView (56px)'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleNavCollapse?.();
                  }}
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    isDark ? 'hover:bg-white/10' : 'hover:bg-black/6'
                  }`}
                >
                  <Menu className={`w-4 h-4 shrink-0 ${textPrimary}`} />
                </button>
              ) : (
                <Menu className={`w-4 h-4 shrink-0 ${textPrimary}`} />
              )}
              {!isCompact && (
                <span className={`text-xs font-semibold tracking-tight truncate ${textPrimary}`}>
                  {props.text || 'Navigation Pane'}
                </span>
              )}
            </div>

            {/* Navigation Items */}
            <div className="space-y-0.5 pt-1">
              {items.map((item, idx) => {
                const isActive = idx === activeIdx;
                const IconComp = navIcons[idx % navIcons.length];
                const linkedScreenId = resolveNavigationTarget(element, validScreenIds, idx);

                if (isPreviewMode) {
                  return (
                    <button
                      key={`${item}-${idx}`}
                      type="button"
                      title={item}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateProps?.({ activeIndex: idx });
                        if (linkedScreenId && onNavigateScreen) {
                          onNavigateScreen(linkedScreenId);
                        }
                      }}
                      className={`w-full relative flex items-center ${
                        isCompact ? 'justify-center px-1.5' : 'gap-3 px-2.5'
                      } py-2 rounded-md text-xs text-left cursor-pointer transition-colors ${
                        isActive
                          ? isDark
                            ? 'bg-[#2C2C2C] font-semibold text-white'
                            : 'bg-white font-semibold text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                          : `${textSecondary} ${isDark ? 'hover:bg-white/5' : 'hover:bg-black/5'}`
                      }`}
                    >
                      {isActive && (
                        <span
                          data-testid={`nav-active-pill-${idx}`}
                          className={`w-[3px] h-4 rounded-full shrink-0 ${
                            isCompact ? 'absolute left-1' : ''
                          }`}
                          style={{ backgroundColor: accent }}
                        />
                      )}
                      <IconComp className="w-4 h-4 shrink-0 opacity-85" />
                      {!isCompact && <span className="truncate">{item}</span>}
                    </button>
                  );
                }

                return (
                  <div
                    key={`${item}-${idx}`}
                    title={item}
                    className={`relative flex items-center ${
                      isCompact ? 'justify-center px-1.5' : 'gap-3 px-2.5'
                    } py-2 rounded-md text-xs transition-colors ${
                      isActive
                        ? isDark
                          ? 'bg-[#2C2C2C] font-semibold text-white'
                          : 'bg-white font-semibold text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                        : `${textSecondary}`
                    }`}
                  >
                    {isActive && (
                      <span
                        data-testid={`nav-active-pill-${idx}`}
                        className={`w-[3px] h-4 rounded-full shrink-0 ${
                          isCompact ? 'absolute left-1' : ''
                        }`}
                        style={{ backgroundColor: accent }}
                      />
                    )}
                    <IconComp className="w-4 h-4 shrink-0 opacity-85" />
                    {!isCompact && <span className="truncate">{item}</span>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Settings Footer */}
          <div className={`pt-2 border-t ${borderSubtle}`}>
            <div
              className={`flex items-center ${
                isCompact ? 'justify-center px-1.5' : 'gap-3 px-2.5'
              } py-2 rounded-md text-xs ${textSecondary}`}
            >
              <Settings className="w-4 h-4 shrink-0 opacity-85" />
              {!isCompact && <span className="truncate">Settings</span>}
            </div>
          </div>
        </div>
      );
    }

    case 'CommandBar': {
      const actions =
        props.items && props.items.length > 0
          ? props.items
          : ['New Profile', 'Sync Now', 'Export Report', 'Properties'];
      const cmdIcons = [Plus, RefreshCw, Download, Sliders];
      const isCompact = props.variant === 'Compact';

      return (
        <div
          className={`w-full h-full flex items-center justify-between px-3 rounded-lg border ${borderSubtle} winui-font ${pointerClass} ${
            isDark ? 'bg-[#2C2C2C]' : 'bg-[#FFFFFF]'
          } shadow-[0_1px_2px_rgba(0,0,0,0.03)]`}
        >
          <div className="flex items-center gap-1 overflow-hidden">
            {actions.map((label, idx) => {
              const IconComp = cmdIcons[idx % cmdIcons.length];
              const isPrimary = idx === (props.activeIndex ?? 0);
              return (
                <React.Fragment key={`${label}-${idx}`}>
                  {idx === actions.length - 1 && actions.length > 2 && (
                    <div className={`h-5 w-[1px] mx-1 ${isDark ? 'bg-white/10' : 'bg-black/10'}`} />
                  )}
                  <button
                    type="button"
                    onClick={
                      isPreviewMode
                        ? (e) => {
                            e.stopPropagation();
                            onUpdateProps?.({ activeIndex: idx });
                          }
                        : undefined
                    }
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs whitespace-nowrap transition-colors ${
                      isPreviewMode
                        ? isDark
                          ? 'hover:bg-white/8 cursor-pointer'
                          : 'hover:bg-black/5 cursor-pointer'
                        : ''
                    } ${isPrimary ? `font-medium ${textPrimary}` : textSecondary}`}
                  >
                    <IconComp
                      className="w-3.5 h-3.5 shrink-0"
                      style={isPrimary ? { color: accent } : undefined}
                    />
                    {!isCompact && <span>{label}</span>}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
          <div className={`px-2 py-1 rounded-md ${textSecondary}`}>
            <MoreHorizontal className="w-4 h-4" />
          </div>
        </div>
      );
    }

    case 'ContentCard': {
      const variant = props.variant || 'Elevated';
      const surfaceClass =
        variant === 'Subtle'
          ? isDark
            ? 'bg-[#252525] border-white/5'
            : 'bg-[#F8F8F8] border-black/5'
          : variant === 'Outlined'
          ? isDark
            ? 'bg-transparent border-white/15'
            : 'bg-transparent border-black/15'
          : isDark
          ? 'bg-[#2C2C2C] border-white/10 shadow-[0_2px_6px_rgba(0,0,0,0.28)]'
          : 'bg-[#FFFFFF] border-black/8 shadow-[0_2px_4px_rgba(0,0,0,0.04)]';

      return (
        <div
          className={`w-full h-full rounded-lg border p-4 flex flex-col justify-between winui-font pointer-events-none select-none ${surfaceClass}`}
        >
          {props.showHeader !== false && (
            <div className="space-y-1">
              <div className={`text-sm font-semibold tracking-tight ${textPrimary}`}>
                {props.text || 'Card Section Header'}
              </div>
              {props.subtitle && (
                <div className={`text-xs leading-relaxed ${textSecondary}`}>{props.subtitle}</div>
              )}
            </div>
          )}
        </div>
      );
    }

    case 'TextBlock': {
      const variant = props.variant || 'Body';
      const styleMap: Record<string, string> = {
        TitleLarge: 'text-2xl font-semibold tracking-tight leading-tight',
        Subtitle: 'text-base font-semibold tracking-tight leading-snug',
        Body: 'text-xs font-normal leading-relaxed',
        Caption: `text-[11px] font-normal leading-normal ${textSecondary}`,
      };

      return (
        <div
          className={`w-full h-full flex items-center winui-font pointer-events-none select-none overflow-hidden ${
            variant === 'Caption' ? textSecondary : textPrimary
          } ${styleMap[variant] || styleMap.Body}`}
        >
          <span className="truncate">{props.text || 'TextBlock Label'}</span>
        </div>
      );
    }

    case 'Button': {
      const isAccent = (props.variant || 'Accent') === 'Accent';
      const linkedScreenId = resolveNavigationTarget(element, validScreenIds);

      if (isPreviewMode) {
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (linkedScreenId && onNavigateScreen) {
                onNavigateScreen(linkedScreenId);
              }
            }}
            className={`w-full h-full rounded-md flex items-center justify-center px-3 text-xs font-medium winui-font pointer-events-auto cursor-pointer transition-all active:scale-[0.98] ${
              isAccent
                ? isDark
                  ? 'text-[#101010] border border-white/15 shadow-xs hover:brightness-105'
                  : 'text-white border border-black/10 shadow-xs hover:brightness-95'
                : isDark
                ? 'bg-[#2D2D2D] hover:bg-[#383838] text-white border border-white/12 border-b-white/6'
                : 'bg-[#FBFBFB] hover:bg-[#F3F3F3] text-[#1A1A1A] border border-black/10 border-b-black/20 shadow-[0_1px_1px_rgba(0,0,0,0.03)]'
            }`}
            style={isAccent ? { backgroundColor: accent } : undefined}
          >
            <span className="truncate">{props.text || 'Button'}</span>
          </button>
        );
      }

      return (
        <div
          className={`w-full h-full rounded-md flex items-center justify-center px-3 text-xs font-medium winui-font pointer-events-none select-none transition-colors ${
            isAccent
              ? isDark
                ? 'text-[#101010] border border-white/15 shadow-xs'
                : 'text-white border border-black/10 shadow-xs'
              : isDark
              ? 'bg-[#2D2D2D] text-white border border-white/12 border-b-white/6'
              : 'bg-[#FBFBFB] text-[#1A1A1A] border border-black/10 border-b-black/20 shadow-[0_1px_1px_rgba(0,0,0,0.03)]'
          }`}
          style={isAccent ? { backgroundColor: accent } : undefined}
        >
          <span className="truncate">{props.text || 'Button'}</span>
        </div>
      );
    }

    case 'TextBox': {
      const isFocused = (props.variant || 'Focused') === 'Focused';
      const hasLabel = Boolean(props.text && props.text.trim().length > 0);
      return (
        <div className={`w-full h-full flex flex-col justify-end gap-1.5 winui-font ${pointerClass}`}>
          {hasLabel && (
            <span className={`text-xs font-normal truncate ${textPrimary}`}>{props.text}</span>
          )}
          {isPreviewMode ? (
            <input
              type="text"
              value={props.placeholder ?? ''}
              aria-label={props.text || 'TextBox input'}
              onChange={(e) => onUpdateProps?.({ placeholder: e.target.value })}
              className={`w-full h-9 rounded-md px-3 flex items-center text-xs border focus:outline-none ${
                isDark
                  ? 'bg-[#262626] border-white/12 text-white'
                  : 'bg-[#FFFFFF] border-black/12 text-[#1A1A1A]'
              }`}
              style={{
                borderBottomWidth: '2px',
                borderBottomColor: accent,
              }}
            />
          ) : (
            <div
              className={`w-full h-9 rounded-md px-3 flex items-center text-xs border ${
                isDark
                  ? 'bg-[#262626] border-white/12 text-white'
                  : 'bg-[#FFFFFF] border-black/12 text-[#1A1A1A]'
              }`}
              style={{
                borderBottomWidth: isFocused ? '2px' : '1px',
                borderBottomColor: isFocused
                  ? accent
                  : isDark
                  ? 'rgba(255,255,255,0.35)'
                  : 'rgba(0,0,0,0.38)',
              }}
            >
              <span className={`truncate ${props.placeholder ? textSecondary : textPrimary}`}>
                {props.placeholder || 'Enter value...'}
              </span>
            </div>
          )}
        </div>
      );
    }

    case 'SearchBox': {
      const isFocused = props.variant === 'Focused';
      return (
        <div
          className={`w-full h-full rounded-md px-3 flex items-center justify-between gap-2 text-xs border winui-font ${pointerClass} ${
            isDark
              ? 'bg-[#2C2C2C] border-white/12 text-white'
              : 'bg-[#FFFFFF] border-black/12 text-[#1A1A1A]'
          }`}
          style={{
            borderBottomWidth: isFocused ? '2px' : '1px',
            borderBottomColor: isFocused
              ? accent
              : isDark
              ? 'rgba(255,255,255,0.32)'
              : 'rgba(0,0,0,0.35)',
          }}
        >
          {isPreviewMode ? (
            <input
              type="text"
              value={props.text ?? ''}
              placeholder={props.placeholder || 'Search...'}
              aria-label={props.placeholder || 'SearchBox input'}
              onChange={(e) => onUpdateProps?.({ text: e.target.value })}
              className={`w-full bg-transparent focus:outline-none text-xs ${textPrimary}`}
            />
          ) : (
            <span className={`truncate ${props.text ? textPrimary : textSecondary}`}>
              {props.text || props.placeholder || 'Search...'}
            </span>
          )}
          <Search className={`w-3.5 h-3.5 shrink-0 ${textSecondary}`} />
        </div>
      );
    }

    case 'ComboBox': {
      const showHeader = (props.variant || 'WithHeader') === 'WithHeader' && Boolean(props.text);
      const selectedValue =
        props.subtitle ||
        (props.items && props.items[props.activeIndex ?? 0]) ||
        'Select an option';

      return (
        <div className={`w-full h-full flex flex-col justify-end gap-1.5 winui-font ${pointerClass}`}>
          {showHeader && (
            <span className={`text-xs font-normal truncate ${textPrimary}`}>{props.text}</span>
          )}
          <div
            onClick={
              isPreviewMode && props.items && props.items.length > 0
                ? (e) => {
                    e.stopPropagation();
                    const nextIdx = ((props.activeIndex ?? 0) + 1) % props.items!.length;
                    onUpdateProps?.({
                      activeIndex: nextIdx,
                      subtitle: props.items![nextIdx],
                    });
                  }
                : undefined
            }
            className={`w-full h-9 rounded-md px-3 flex items-center justify-between gap-2 text-xs border ${
              isPreviewMode ? 'cursor-pointer' : ''
            } ${
              isDark
                ? 'bg-[#2C2C2C] border-white/12 border-b-white/25 text-white'
                : 'bg-[#FBFBFB] border-black/10 border-b-black/20 text-[#1A1A1A]'
            }`}
          >
            <span className="truncate">{selectedValue}</span>
            <ChevronDown className={`w-3.5 h-3.5 shrink-0 ${textSecondary}`} />
          </div>
        </div>
      );
    }

    case 'ToggleSwitch': {
      const isOn = props.variant ? props.variant === 'On' : props.checked !== false;
      return (
        <div className={`w-full h-full flex flex-col justify-center gap-1.5 winui-font ${pointerClass}`}>
          {props.text && (
            <span className={`text-xs font-normal truncate ${textPrimary}`}>{props.text}</span>
          )}
          <button
            type="button"
            onClick={
              isPreviewMode
                ? (e) => {
                    e.stopPropagation();
                    const nextOn = !isOn;
                    onUpdateProps?.({
                      checked: nextOn,
                      variant: nextOn ? 'On' : 'Off',
                    });
                  }
                : undefined
            }
            className={`flex items-center gap-2.5 text-left ${
              isPreviewMode ? 'cursor-pointer' : ''
            }`}
          >
            <div
              className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors ${
                isOn
                  ? ''
                  : isDark
                  ? 'bg-[#262626] border border-white/45'
                  : 'bg-[#F3F3F3] border border-black/45'
              }`}
              style={isOn ? { backgroundColor: accent } : undefined}
            >
              <div
                className={`w-3.5 h-3.5 rounded-full transition-transform ${
                  isOn
                    ? isDark
                      ? 'translate-x-5 bg-[#101010]'
                      : 'translate-x-5 bg-white'
                    : isDark
                    ? 'translate-x-0.5 bg-white/80'
                    : 'translate-x-0.5 bg-black/70'
                }`}
              />
            </div>
            <span className={`text-xs ${textPrimary}`}>{isOn ? 'On' : 'Off'}</span>
          </button>
        </div>
      );
    }

    case 'TabView': {
      const tabs =
        props.items && props.items.length > 0
          ? props.items
          : ['Overview.xaml', 'StorageMetrics.cs', 'AppManifest.json'];
      const activeIdx = typeof props.activeIndex === 'number' ? props.activeIndex : 0;

      return (
        <div
          className={`w-full h-full flex items-end px-2 pt-1.5 gap-1 rounded-t-lg winui-font ${pointerClass} overflow-hidden ${
            isDark ? 'bg-[#1B1B1B]' : 'bg-[#E8E8E8]'
          }`}
        >
          {tabs.map((tab, idx) => {
            const isActive = idx === activeIdx;
            const linkedScreenId = resolveNavigationTarget(element, validScreenIds, idx);

            if (isPreviewMode) {
              return (
                <button
                  key={`${tab}-${idx}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateProps?.({ activeIndex: idx });
                    if (linkedScreenId && onNavigateScreen) {
                      onNavigateScreen(linkedScreenId);
                    }
                  }}
                  className={`h-full px-3 rounded-t-md flex items-center justify-between gap-3 text-xs max-w-[200px] cursor-pointer transition-colors ${
                    props.variant === 'Equal' ? 'flex-1' : ''
                  } ${
                    isActive
                      ? isDark
                        ? 'bg-[#2C2C2C] text-white font-semibold border-t border-x border-white/10'
                        : 'bg-[#FFFFFF] text-[#1A1A1A] font-semibold border-t border-x border-black/8 shadow-[0_-1px_2px_rgba(0,0,0,0.03)]'
                      : `${textSecondary} ${isDark ? 'hover:bg-white/5' : 'hover:bg-black/5'}`
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: isActive ? accent : 'transparent' }}
                    />
                    <span className="truncate">{tab}</span>
                  </div>
                  <X className="w-3 h-3 shrink-0 opacity-60" />
                </button>
              );
            }

            return (
              <div
                key={`${tab}-${idx}`}
                className={`h-full px-3 rounded-t-md flex items-center justify-between gap-3 text-xs max-w-[200px] ${
                  props.variant === 'Equal' ? 'flex-1' : ''
                } ${
                  isActive
                    ? isDark
                      ? 'bg-[#2C2C2C] text-white font-semibold border-t border-x border-white/10'
                      : 'bg-[#FFFFFF] text-[#1A1A1A] font-semibold border-t border-x border-black/8 shadow-[0_-1px_2px_rgba(0,0,0,0.03)]'
                    : `${textSecondary}`
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: isActive ? accent : 'transparent' }}
                  />
                  <span className="truncate">{tab}</span>
                </div>
                <X className="w-3 h-3 shrink-0 opacity-60" />
              </div>
            );
          })}
          <div className={`h-7 w-7 mb-0.5 rounded-md flex items-center justify-center ${textSecondary}`}>
            <Plus className="w-3.5 h-3.5" />
          </div>
        </div>
      );
    }

    case 'InfoBar': {
      const variant = props.variant || 'Informational';
      const toneMap: Record<
        string,
        {
          lightBg: string;
          darkBg: string;
          lightBorder: string;
          darkBorder: string;
          iconColor: string;
          Icon: React.FC<{ className?: string }>;
        }
      > = {
        Informational: {
          lightBg: 'bg-[#F5F9FF]',
          darkBg: 'bg-[#1E2A38]',
          lightBorder: 'border-[#B8D8FF]',
          darkBorder: 'border-[#35557A]',
          iconColor: 'text-[#0067C0] dark:text-[#60CDFF]',
          Icon: Info,
        },
        Success: {
          lightBg: 'bg-[#EFFAF1]',
          darkBg: 'bg-[#1D3022]',
          lightBorder: 'border-[#A7E3B4]',
          darkBorder: 'border-[#2E5738]',
          iconColor: 'text-[#0F7B0F] dark:text-[#6CCB5F]',
          Icon: CheckCircle2,
        },
        Warning: {
          lightBg: 'bg-[#FFF9EB]',
          darkBg: 'bg-[#332B17]',
          lightBorder: 'border-[#F7D78C]',
          darkBorder: 'border-[#665222]',
          iconColor: 'text-[#9D5D00] dark:text-[#FCE100]',
          Icon: AlertTriangle,
        },
        Error: {
          lightBg: 'bg-[#FDF3F4]',
          darkBg: 'bg-[#381F21]',
          lightBorder: 'border-[#F1B6BC]',
          darkBorder: 'border-[#6E3035]',
          iconColor: 'text-[#C42B1C] dark:text-[#FF99A4]',
          Icon: AlertOctagon,
        },
      };

      const cfg = toneMap[variant] || toneMap.Informational;
      const IconComp = cfg.Icon;

      return (
        <div
          className={`w-full h-full rounded-lg border px-3.5 flex items-center justify-between gap-3 winui-font pointer-events-none select-none ${
            isDark ? `${cfg.darkBg} ${cfg.darkBorder}` : `${cfg.lightBg} ${cfg.lightBorder}`
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <IconComp className={`w-4 h-4 shrink-0 ${cfg.iconColor}`} />
            <div className="flex items-center gap-2 min-w-0 text-xs">
              <span className={`font-semibold whitespace-nowrap ${textPrimary}`}>
                {props.text || 'Status Notification'}
              </span>
              {props.subtitle && (
                <span className={`truncate ${textSecondary}`}>{props.subtitle}</span>
              )}
            </div>
          </div>
          <X className={`w-3.5 h-3.5 shrink-0 ${textSecondary}`} />
        </div>
      );
    }

    case 'ListView': {
      const cols =
        props.columns && props.columns.length > 0
          ? props.columns
          : ['Item Name', 'Category', 'Path', 'Capacity', 'Status'];
      const rows =
        props.rows && props.rows.length > 0
          ? props.rows
          : [
              ['OS Primary (C:)', 'NTFS · BitLocker', 'C:\\', '412 GB / 512 GB', 'Healthy'],
              ['Dev Cache NVMe (D:)', 'ReFS · DevDrive', 'D:\\BuildCache', '684 GB / 1 TB', 'Optimal'],
              ['Archive Pool (E:)', 'NTFS · Mirrored', 'E:\\Snapshots', '1.4 TB / 2 TB', 'Synced'],
            ];
      const activeIdx = typeof props.activeIndex === 'number' ? props.activeIndex : 0;

      return (
        <div
          className={`w-full h-full rounded-lg border ${borderSubtle} flex flex-col overflow-hidden winui-font pointer-events-none select-none ${
            isDark ? 'bg-[#272727]' : 'bg-[#FFFFFF]'
          }`}
        >
          {/* Optional Title Bar */}
          {props.text && (
            <div
              className={`px-4 py-2.5 border-b ${borderSubtle} flex items-center justify-between text-xs font-semibold ${textPrimary}`}
            >
              <span className="truncate">{props.text}</span>
              <span className={`font-mono text-[11px] font-normal tabular-nums ${textSecondary}`}>
                {rows.length} items
              </span>
            </div>
          )}

          {/* Column Header Row */}
          <div
            className={`grid px-4 py-2 border-b ${borderSubtle} text-[11px] font-medium ${textSecondary} ${
              isDark ? 'bg-[#222222]' : 'bg-[#F9F9F9]'
            }`}
            style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}
          >
            {cols.map((col, idx) => (
              <span key={`${col}-${idx}`} className="truncate pr-2">
                {col}
              </span>
            ))}
          </div>

          {/* Data Rows */}
          <div className="flex-1 divide-y divide-black/5 dark:divide-white/5 overflow-hidden">
            {rows.map((row, rIdx) => {
              const isSelected = rIdx === activeIdx;
              return (
                <div
                  key={`row-${rIdx}`}
                  className={`relative grid items-center px-4 py-2.5 text-xs ${
                    isSelected
                      ? isDark
                        ? 'bg-[#333333] text-white font-medium'
                        : 'bg-[#F0F6FF] text-[#1A1A1A] font-medium'
                      : textPrimary
                  }`}
                  style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}
                >
                  {isSelected && (
                    <span
                      className="absolute left-1 top-2 bottom-2 w-[3px] rounded-full"
                      style={{ backgroundColor: accent }}
                    />
                  )}
                  {cols.map((_, cIdx) => (
                    <span
                      key={`cell-${rIdx}-${cIdx}`}
                      className={`truncate pr-2 tabular-nums ${
                        cIdx === 0 ? 'font-medium' : cIdx > 1 ? textSecondary : ''
                      }`}
                    >
                      {row[cIdx] ?? '—'}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    default:
      return null;
  }
};
