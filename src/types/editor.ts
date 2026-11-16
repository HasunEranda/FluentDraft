export type WinUIComponentType =
  | 'NavigationView'
  | 'CommandBar'
  | 'ContentCard'
  | 'TextBlock'
  | 'Button'
  | 'TextBox'
  | 'SearchBox'
  | 'ComboBox'
  | 'ToggleSwitch'
  | 'TabView'
  | 'InfoBar'
  | 'ListView';

export type ComponentCategory =
  | 'Navigation & Bars'
  | 'Layout & Text'
  | 'Basic Inputs'
  | 'Status & Data';

export type CanvasTheme = 'light' | 'dark';

export type WorkspaceMode = 'design' | 'flow' | 'preview';

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface WindowPreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

export interface CanvasElementProps {
  text?: string;
  subtitle?: string;
  placeholder?: string;
  variant?: string;
  accentColor?: string;
  checked?: boolean;
  items?: string[];
  activeIndex?: number;
  columns?: string[];
  rows?: string[][];
  showHeader?: boolean;
  targetScreenId?: string;
  itemTargetScreens?: Record<number, string>;
}

export type ScreenTemplateId =
  | 'blank'
  | 'nav-dashboard'
  | 'master-detail'
  | 'settings-expander';

export interface CanvasElement {
  id: string;
  type: WinUIComponentType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  isShellPinned?: boolean;
  locked?: boolean;
  hidden?: boolean;
  props: CanvasElementProps;
}

export interface Screen {
  id: string;
  name: string;
  windowTitle: string;
  flowX?: number;
  flowY?: number;
  elements: CanvasElement[];
}

export interface HistoryState {
  screens: Screen[];
  activeScreenId: string;
}

export interface ComponentDefinition {
  type: WinUIComponentType;
  label: string;
  category: ComponentCategory;
  description: string;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  variants?: string[];
  defaultProps: CanvasElementProps;
}
