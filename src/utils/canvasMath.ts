import { CanvasElement, HistoryState, ResizeHandle, Screen } from '../types/editor';

export const GRID_SIZE = 8;

/**
 * Snap a numeric coordinate or dimension to the nearest grid multiple (8px by default)
 */
export function snapToGrid(value: number, snapEnabled: boolean, gridSize: number = GRID_SIZE): number {
  if (!snapEnabled) {
    return Math.round(value);
  }
  return Math.round(value / gridSize) * gridSize;
}

/**
 * Convert screen/client pointer delta to zoom-accurate canvas delta
 */
export function computeZoomDelta(clientCurrent: number, clientStart: number, zoom: number): number {
  const safeZoom = zoom > 0 ? zoom : 1;
  return (clientCurrent - clientStart) / safeZoom;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Compute new element bounds when dragging a specific 8-point resize handle
 */
export function computeResizedBounds(
  initial: Rect,
  handle: ResizeHandle,
  deltaX: number,
  deltaY: number,
  snapEnabled: boolean,
  minWidth: number = 32,
  minHeight: number = 24,
  gridSize: number = GRID_SIZE
): Rect {
  let { x, y, width, height } = initial;
  const right = initial.x + initial.width;
  const bottom = initial.y + initial.height;

  const effectiveMinW = snapEnabled ? Math.max(gridSize, Math.ceil(minWidth / gridSize) * gridSize) : minWidth;
  const effectiveMinH = snapEnabled ? Math.max(gridSize, Math.ceil(minHeight / gridSize) * gridSize) : minHeight;

  // Horizontal adjustments
  if (handle.includes('e')) {
    const rawWidth = initial.width + deltaX;
    width = Math.max(effectiveMinW, snapToGrid(rawWidth, snapEnabled, gridSize));
  } else if (handle.includes('w')) {
    const rawX = initial.x + deltaX;
    const snappedX = snapToGrid(rawX, snapEnabled, gridSize);
    const maxLeft = right - effectiveMinW;
    x = Math.min(snappedX, maxLeft);
    width = right - x;
  }

  // Vertical adjustments
  if (handle.includes('s')) {
    const rawHeight = initial.height + deltaY;
    height = Math.max(effectiveMinH, snapToGrid(rawHeight, snapEnabled, gridSize));
  } else if (handle.includes('n')) {
    const rawY = initial.y + deltaY;
    const snappedY = snapToGrid(rawY, snapEnabled, gridSize);
    const maxTop = bottom - effectiveMinH;
    y = Math.min(snappedY, maxTop);
    height = bottom - y;
  }

  return { x, y, width, height };
}

/**
 * Compute nudged coordinates for arrow keys (8px default, 1px when holding Shift)
 */
export function computeNudgeOffset(
  key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
  shiftKey: boolean
): { dx: number; dy: number } {
  const step = shiftKey ? 1 : GRID_SIZE;
  switch (key) {
    case 'ArrowUp':
      return { dx: 0, dy: -step };
    case 'ArrowDown':
      return { dx: 0, dy: step };
    case 'ArrowLeft':
      return { dx: -step, dy: 0 };
    case 'ArrowRight':
      return { dx: step, dy: 0 };
  }
}

/**
 * Compute centered insertion position inside the client area (below the 36px title bar)
 */
export function computeCenteredPosition(
  clientWidth: number,
  clientHeight: number,
  elWidth: number,
  elHeight: number,
  snapEnabled: boolean,
  offsetIndex: number = 0
): { x: number; y: number } {
  const cascade = (offsetIndex % 6) * 16;
  const rawX = Math.max(16, (clientWidth - elWidth) / 2 + cascade);
  const rawY = Math.max(16, (clientHeight - elHeight) / 2 + cascade);
  return {
    x: snapToGrid(rawX, snapEnabled),
    y: snapToGrid(rawY, snapEnabled),
  };
}

export interface AlignmentGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
  label?: string;
}

export interface MagneticSnapResult {
  x: number;
  y: number;
  guides: AlignmentGuide[];
}

/**
 * Compute smart magnetic center/edge alignment snapping and guide lines within threshold (4px default)
 */
export function computeMagneticAlignment(
  rawRect: Rect,
  otherRects: Rect[],
  clientWidth: number,
  clientHeight: number,
  snapEnabled: boolean,
  threshold: number = 4
): MagneticSnapResult {
  const guides: AlignmentGuide[] = [];

  // 1. X-axis (Vertical guide lines: left, centerX, right)
  const xAnchors = [
    { offset: 0, name: 'left' },
    { offset: rawRect.width / 2, name: 'center' },
    { offset: rawRect.width, name: 'right' },
  ];

  interface CandidateLine {
    targetPos: number;
    start: number;
    end: number;
    label?: string;
  }

  const verticalCandidates: CandidateLine[] = [
    {
      targetPos: Math.round(clientWidth / 2),
      start: 0,
      end: clientHeight,
      label: 'Window Center X',
    },
  ];

  for (const other of otherRects) {
    const segStart = Math.min(rawRect.y, other.y);
    const segEnd = Math.max(rawRect.y + rawRect.height, other.y + other.height);
    verticalCandidates.push(
      { targetPos: other.x, start: segStart, end: segEnd },
      { targetPos: Math.round(other.x + other.width / 2), start: segStart, end: segEnd },
      { targetPos: other.x + other.width, start: segStart, end: segEnd }
    );
  }

  let bestXDiff = threshold + 1;
  let snappedX: number | null = null;
  let matchedXGuide: AlignmentGuide | null = null;

  for (const anchor of xAnchors) {
    const currentPos = rawRect.x + anchor.offset;
    for (const cand of verticalCandidates) {
      const diff = Math.abs(currentPos - cand.targetPos);
      if (diff <= threshold && diff < bestXDiff) {
        bestXDiff = diff;
        snappedX = Math.round(cand.targetPos - anchor.offset);
        matchedXGuide = {
          orientation: 'vertical',
          position: cand.targetPos,
          start: cand.start,
          end: cand.end,
          label: cand.label,
        };
      }
    }
  }

  const finalX = snappedX !== null ? snappedX : snapToGrid(rawRect.x, snapEnabled);
  if (matchedXGuide) {
    guides.push(matchedXGuide);
  }

  // 2. Y-axis (Horizontal guide lines: top, centerY, bottom)
  const yAnchors = [
    { offset: 0, name: 'top' },
    { offset: rawRect.height / 2, name: 'center' },
    { offset: rawRect.height, name: 'bottom' },
  ];

  const horizontalCandidates: CandidateLine[] = [
    {
      targetPos: Math.round(clientHeight / 2),
      start: 0,
      end: clientWidth,
      label: 'Window Center Y',
    },
  ];

  for (const other of otherRects) {
    const segStart = Math.min(finalX, other.x);
    const segEnd = Math.max(finalX + rawRect.width, other.x + other.width);
    horizontalCandidates.push(
      { targetPos: other.y, start: segStart, end: segEnd },
      { targetPos: Math.round(other.y + other.height / 2), start: segStart, end: segEnd },
      { targetPos: other.y + other.height, start: segStart, end: segEnd }
    );
  }

  let bestYDiff = threshold + 1;
  let snappedY: number | null = null;
  let matchedYGuide: AlignmentGuide | null = null;

  for (const anchor of yAnchors) {
    const currentPos = rawRect.y + anchor.offset;
    for (const cand of horizontalCandidates) {
      const diff = Math.abs(currentPos - cand.targetPos);
      if (diff <= threshold && diff < bestYDiff) {
        bestYDiff = diff;
        snappedY = Math.round(cand.targetPos - anchor.offset);
        matchedYGuide = {
          orientation: 'horizontal',
          position: cand.targetPos,
          start: cand.start,
          end: cand.end,
          label: cand.label,
        };
      }
    }
  }

  const finalY = snappedY !== null ? snappedY : snapToGrid(rawRect.y, snapEnabled);
  if (matchedYGuide) {
    guides.push(matchedYGuide);
  }

  return {
    x: finalX,
    y: finalY,
    guides,
  };
}

/**
 * Duplicate a CanvasElement with an 8px-aligned offset and highest zIndex
 */
export function duplicateElement(
  source: CanvasElement,
  existingElements: CanvasElement[],
  newId: string
): CanvasElement {
  const maxZ = existingElements.reduce((max, el) => Math.max(max, el.zIndex), 0);
  return {
    ...source,
    id: newId,
    name: `${source.name} Copy`,
    x: source.x + 16,
    y: source.y + 16,
    zIndex: maxZ + 1,
    props: {
      ...source.props,
      items: source.props.items ? [...source.props.items] : undefined,
      columns: source.props.columns ? [...source.props.columns] : undefined,
      rows: source.props.rows ? source.props.rows.map((r) => [...r]) : undefined,
      itemTargetScreens: source.props.itemTargetScreens
        ? { ...source.props.itemTargetScreens }
        : undefined,
    },
  };
}

/**
 * Resolve target screen ID when clicking a Button, NavigationView item, or TabView tab in Preview Mode
 */
export function resolveNavigationTarget(
  element: CanvasElement,
  validScreenIds: string[],
  itemIndex?: number
): string | null {
  if (
    element.type !== 'Button' &&
    element.type !== 'NavigationView' &&
    element.type !== 'TabView'
  ) {
    return null;
  }

  const candidateId =
    typeof itemIndex === 'number' && element.props.itemTargetScreens?.[itemIndex]
      ? element.props.itemTargetScreens[itemIndex]
      : element.props.targetScreenId;

  if (!candidateId) return null;
  return validScreenIds.includes(candidateId) ? candidateId : null;
}

/**
 * Resolve which NavigationView item index should be highlighted as active based on current screen id/name
 */
export function resolveActiveNavIndex(
  element: CanvasElement,
  currentScreenId?: string,
  currentScreenName?: string
): number {
  const items =
    element.props.items && element.props.items.length > 0
      ? element.props.items
      : ['Home', 'System & Storage', 'Network & Devices', 'Security Policies', 'Diagnostics'];

  if (currentScreenId && element.props.itemTargetScreens) {
    for (let i = 0; i < items.length; i++) {
      if (element.props.itemTargetScreens[i] === currentScreenId) {
        return i;
      }
    }
  }

  if (currentScreenName) {
    const normalizedScreen = currentScreenName.trim().toLowerCase();
    const matchIdx = items.findIndex((item) => item.trim().toLowerCase() === normalizedScreen);
    if (matchIdx !== -1) {
      return matchIdx;
    }
  }

  return typeof element.props.activeIndex === 'number' ? element.props.activeIndex : 1;
}

/**
 * Find all non-locked, non-hidden child element IDs whose bounds sit completely inside a container Rect
 */
export function getContainedChildElementIds(
  container: Rect,
  elements: CanvasElement[],
  containerId: string
): string[] {
  const cRight = container.x + container.width;
  const cBottom = container.y + container.height;

  return elements
    .filter((el) => {
      if (el.id === containerId || el.locked || el.hidden) return false;
      const elRight = el.x + el.width;
      const elBottom = el.y + el.height;
      return (
        el.x >= container.x &&
        el.y >= container.y &&
        elRight <= cRight &&
        elBottom <= cBottom
      );
    })
    .map((el) => el.id);
}

/**
 * Paste a copied CanvasElement onto a target screen's element list
 * Places at exact coordinates if unoccupied on target screen, or offsets by +16px if occupied
 */
export function pasteElementToScreen(
  clipboard: CanvasElement,
  targetElements: CanvasElement[],
  newId: string
): CanvasElement {
  const maxZ = targetElements.reduce((max, el) => Math.max(max, el.zIndex), 0);
  const isSpotOccupied = targetElements.some(
    (el) => el.x === clipboard.x && el.y === clipboard.y
  );

  return {
    ...JSON.parse(JSON.stringify(clipboard)),
    id: newId,
    name: isSpotOccupied ? `${clipboard.name} Copy` : clipboard.name,
    x: isSpotOccupied ? clipboard.x + 16 : clipboard.x,
    y: isSpotOccupied ? clipboard.y + 16 : clipboard.y,
    zIndex: maxZ + 1,
    isShellPinned: false,
  };
}

/**
 * Synchronize all elements marked `isShellPinned: true` from sourceScreen across all screens in the project
 */
export function syncShellPinnedElements(
  screens: Screen[],
  sourceScreenId: string
): Screen[] {
  const sourceScreen = screens.find((s) => s.id === sourceScreenId);
  if (!sourceScreen) return screens;

  const pinnedMap = new Map<string, CanvasElement>();
  const unpinnedIds = new Set<string>();

  for (const el of sourceScreen.elements) {
    if (el.isShellPinned) {
      pinnedMap.set(el.id, JSON.parse(JSON.stringify(el)));
    } else {
      unpinnedIds.add(el.id);
    }
  }

  const sourceElementIds = new Set(sourceScreen.elements.map((el) => el.id));

  return screens.map((screen) => {
    if (screen.id === sourceScreenId) {
      return screen;
    }

    // Filter out elements that were previously shell-pinned but were unpinned or deleted on sourceScreen
    const retained = screen.elements.filter((el) => {
      if (pinnedMap.has(el.id)) return true;
      if (el.isShellPinned && (!sourceElementIds.has(el.id) || unpinnedIds.has(el.id))) {
        return false;
      }
      return true;
    });

    // Update existing pinned elements in place and append any newly pinned elements
    const updatedIds = new Set<string>();
    const updatedElements = retained.map((el) => {
      const pinned = pinnedMap.get(el.id);
      if (pinned) {
        updatedIds.add(el.id);
        return JSON.parse(JSON.stringify(pinned));
      }
      return el;
    });

    for (const [id, pinnedEl] of pinnedMap.entries()) {
      if (!updatedIds.has(id)) {
        updatedElements.push(JSON.parse(JSON.stringify(pinnedEl)));
      }
    }

    return {
      ...screen,
      elements: updatedElements,
    };
  });
}

/**
 * Create missing screens for each NavigationView item, pre-populate right-hand content pane, and link itemTargetScreens
 */
export function syncAndCreateScreensForNavItems(
  screens: Screen[],
  activeScreenId: string,
  navElementId: string
): {
  screens: Screen[];
  createdCount: number;
  itemTargetScreens: Record<number, string>;
} {
  const activeScreen = screens.find((s) => s.id === activeScreenId) || screens[0];
  const navEl = activeScreen?.elements.find(
    (el) => el.id === navElementId && el.type === 'NavigationView'
  );

  if (!activeScreen || !navEl) {
    return { screens, createdCount: 0, itemTargetScreens: {} };
  }

  const items =
    navEl.props.items && navEl.props.items.length > 0
      ? navEl.props.items
      : ['Home', 'System & Storage', 'Network & Devices', 'Security Policies', 'Diagnostics'];

  const nextTargetMap: Record<number, string> = {
    ...(navEl.props.itemTargetScreens || {}),
  };

  const nextScreens: Screen[] = JSON.parse(JSON.stringify(screens));
  let createdCount = 0;

  const contentX = Math.max(280, snapToGrid(navEl.x + navEl.width + 32, true));
  const accentColor = navEl.props.accentColor || '#0067C0';
  const appPrefix = activeScreen.windowTitle.split('—')[0].trim() || 'WinUI 3 App';

  items.forEach((rawLabel, idx) => {
    const label = rawLabel.trim();
    if (!label) return;

    // 1. Check if already linked to a valid screen
    const existingLinkedId = nextTargetMap[idx];
    if (existingLinkedId && nextScreens.some((s) => s.id === existingLinkedId)) {
      return;
    }

    // 2. Check if a screen with matching name already exists
    const byName = nextScreens.find(
      (s) => s.name.trim().toLowerCase() === label.toLowerCase()
    );
    if (byName) {
      nextTargetMap[idx] = byName.id;
      return;
    }

    // 3. Create a new screen pre-populated in the right-hand content pane
    createdCount += 1;
    const newScreenId = `screen-nav-${idx}-${Date.now()}-${createdCount}`;
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const newScreen: Screen = {
      id: newScreenId,
      name: label,
      windowTitle: `${appPrefix} — ${label}`,
      elements: [
        {
          id: `el-${slug}-title-${createdCount}`,
          type: 'TextBlock',
          name: `${label} Header`,
          x: contentX,
          y: 24,
          width: 520,
          height: 40,
          zIndex: 2,
          props: {
            text: label,
            variant: 'TitleLarge',
            accentColor,
          },
        },
        {
          id: `el-${slug}-cmd-${createdCount}`,
          type: 'CommandBar',
          name: `${label} CommandBar`,
          x: contentX,
          y: 72,
          width: 952,
          height: 48,
          zIndex: 3,
          props: {
            text: `${label} Actions`,
            variant: 'Default',
            accentColor,
            items: [`New ${label} Rule`, 'Refresh Status', 'Export Report', 'Settings'],
            activeIndex: 0,
          },
        },
        {
          id: `el-${slug}-card-1-${createdCount}`,
          type: 'ContentCard',
          name: `${label} Summary Card`,
          x: contentX,
          y: 136,
          width: 464,
          height: 216,
          zIndex: 4,
          props: {
            text: `${label} Overview`,
            subtitle: `Monitor real-time ${label.toLowerCase()} metrics, active policies, and Windows 11 system health.`,
            variant: 'Elevated',
            accentColor,
            showHeader: true,
          },
        },
        {
          id: `el-${slug}-toggle-${createdCount}`,
          type: 'ToggleSwitch',
          name: `${label} Policy Toggle`,
          x: contentX + 24,
          y: 232,
          width: 224,
          height: 56,
          zIndex: 5,
          props: {
            text: `Enable ${label} Enforcement`,
            variant: 'On',
            checked: true,
            accentColor,
          },
        },
        {
          id: `el-${slug}-card-2-${createdCount}`,
          type: 'ContentCard',
          name: `${label} Diagnostics Card`,
          x: contentX + 488,
          y: 136,
          width: 464,
          height: 216,
          zIndex: 6,
          props: {
            text: `${label} Quick Actions`,
            subtitle: `Run automated diagnostics or apply recommended baseline templates for ${label.toLowerCase()}.`,
            variant: 'Elevated',
            accentColor,
            showHeader: true,
          },
        },
        {
          id: `el-${slug}-btn-${createdCount}`,
          type: 'Button',
          name: `${label} Action Button`,
          x: contentX + 512,
          y: 288,
          width: 152,
          height: 36,
          zIndex: 7,
          props: {
            text: 'Run Diagnostics',
            variant: 'Accent',
            accentColor,
          },
        },
      ],
    };

    nextScreens.push(newScreen);
    nextTargetMap[idx] = newScreenId;
  });

  // Update the NavigationView on activeScreen to be shell-pinned and hold the complete itemTargetScreens map
  const updatedWithNav = nextScreens.map((s) =>
    s.id === activeScreen.id
      ? {
          ...s,
          elements: s.elements.map((el) =>
            el.id === navElementId
              ? {
                  ...el,
                  isShellPinned: true,
                  props: {
                    ...el.props,
                    itemTargetScreens: nextTargetMap,
                  },
                }
              : el
          ),
        }
      : s
  );

  const syncedScreens = syncShellPinnedElements(updatedWithNav, activeScreen.id);
  return {
    screens: syncedScreens,
    createdCount,
    itemTargetScreens: nextTargetMap,
  };
}

/**
 * Validate imported JSON payload for project restoration
 */
export function validateProjectImport(data: unknown): {
  valid: boolean;
  screens?: Screen[];
  activeScreenId?: string;
  error?: string;
} {
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Invalid JSON root object.' };
  }
  const obj = data as Record<string, unknown>;
  if (!Array.isArray(obj.screens) || obj.screens.length === 0) {
    return { valid: false, error: 'Project file must contain a non-empty "screens" array.' };
  }

  for (const s of obj.screens) {
    if (!s || typeof s !== 'object') {
      return { valid: false, error: 'Each screen must be a valid object.' };
    }
    const screen = s as Record<string, unknown>;
    if (typeof screen.id !== 'string' || typeof screen.name !== 'string' || !Array.isArray(screen.elements)) {
      return { valid: false, error: 'Screen is missing required id, name, or elements array.' };
    }
  }

  const screens = obj.screens as Screen[];
  const activeScreenId =
    typeof obj.activeScreenId === 'string' && screens.some((s) => s.id === obj.activeScreenId)
      ? obj.activeScreenId
      : screens[0].id;

  return { valid: true, screens, activeScreenId };
}

/**
 * Push a new HistoryState onto a bounded undo stack
 */
export function pushHistoryState(
  history: HistoryState[],
  currentIndex: number,
  nextState: HistoryState,
  maxDepth: number = 50
): { history: HistoryState[]; index: number } {
  const sliced = history.slice(0, currentIndex + 1);
  const cloned: HistoryState = JSON.parse(JSON.stringify(nextState));
  const updated = [...sliced, cloned];
  if (updated.length > maxDepth) {
    updated.shift();
  }
  return {
    history: updated,
    index: updated.length - 1,
  };
}

export const FLOW_FRAME_SCALE = 0.38;

export interface FlowPortDescriptor {
  portId: string;
  screenId: string;
  elementId: string;
  elementType: 'Button' | 'NavigationView' | 'TabView';
  itemIndex?: number;
  label: string;
  /** X coordinate inside the unscaled Windows 11 window frame */
  localX: number;
  /** Y coordinate inside the unscaled Windows 11 window frame (including 36px title bar) */
  localY: number;
  targetScreenId: string | null;
}

export interface FlowWire {
  id: string;
  portId: string;
  sourceScreenId: string;
  sourceScreenName: string;
  targetScreenId: string;
  targetScreenName: string;
  elementId: string;
  elementType: 'Button' | 'NavigationView' | 'TabView';
  itemIndex?: number;
  sourceLabel: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  pathD: string;
  midX: number;
  midY: number;
}

/**
 * Resolve the whiteboard (flowX, flowY) position for a screen frame, falling back to a neat 2-column horizontal grid
 */
export function resolveScreenFlowPosition(
  screen: Screen,
  index: number,
  windowWidth: number,
  windowHeight: number,
  scale: number = FLOW_FRAME_SCALE
): { x: number; y: number } {
  if (typeof screen.flowX === 'number' && typeof screen.flowY === 'number') {
    return { x: Math.round(screen.flowX), y: Math.round(screen.flowY) };
  }
  const scaledW = Math.round(windowWidth * scale);
  const scaledH = Math.round(windowHeight * scale);
  const cols = 2;
  const col = index % cols;
  const row = Math.floor(index / cols);
  const gapX = 220;
  const gapY = 148;
  return {
    x: 96 + col * (scaledW + gapX),
    y: 88 + row * (scaledH + gapY),
  };
}

/**
 * Extract all clickable output ports (Buttons, NavigationView items, TabView tabs) for a screen
 */
export function computeFlowPortsForScreen(
  screen: Screen,
  validScreenIds: string[]
): FlowPortDescriptor[] {
  const ports: FlowPortDescriptor[] = [];
  const TITLE_BAR_OFFSET = 36;

  for (const el of screen.elements) {
    if (el.hidden) continue;

    if (el.type === 'Button') {
      const rawTarget = el.props.targetScreenId;
      const targetScreenId =
        rawTarget && validScreenIds.includes(rawTarget) ? rawTarget : null;

      ports.push({
        portId: `${screen.id}::${el.id}::btn`,
        screenId: screen.id,
        elementId: el.id,
        elementType: 'Button',
        label: el.props.text || el.name || 'Button',
        localX: el.x + el.width,
        localY: TITLE_BAR_OFFSET + el.y + Math.round(el.height / 2),
        targetScreenId,
      });
    } else if (el.type === 'NavigationView') {
      const items =
        el.props.items && el.props.items.length > 0
          ? el.props.items
          : ['Home', 'System & Storage', 'Network & Devices', 'Security Policies', 'Diagnostics'];

      const hasItemMap =
        Boolean(el.props.itemTargetScreens) &&
        Object.keys(el.props.itemTargetScreens || {}).length > 0;

      items.forEach((itemLabel, idx) => {
        const explicitTarget = el.props.itemTargetScreens?.[idx];
        const fallbackTarget =
          !hasItemMap && idx === (el.props.activeIndex ?? 0)
            ? el.props.targetScreenId
            : undefined;
        const rawTarget = explicitTarget ?? fallbackTarget;
        const targetScreenId =
          rawTarget && validScreenIds.includes(rawTarget) ? rawTarget : null;

        ports.push({
          portId: `${screen.id}::${el.id}::nav-${idx}`,
          screenId: screen.id,
          elementId: el.id,
          elementType: 'NavigationView',
          itemIndex: idx,
          label: `Nav: ${itemLabel}`,
          localX: el.x + el.width - 4,
          localY: TITLE_BAR_OFFSET + el.y + Math.min(el.height - 20, 60 + idx * 34),
          targetScreenId,
        });
      });
    } else if (el.type === 'TabView') {
      const tabs =
        el.props.items && el.props.items.length > 0
          ? el.props.items
          : ['Overview.xaml', 'StorageMetrics.cs', 'AppManifest.json'];

      const hasItemMap =
        Boolean(el.props.itemTargetScreens) &&
        Object.keys(el.props.itemTargetScreens || {}).length > 0;

      const tabWidth = Math.min(
        180,
        Math.max(96, Math.floor((el.width - 48) / Math.max(1, tabs.length)))
      );

      tabs.forEach((tabLabel, idx) => {
        const explicitTarget = el.props.itemTargetScreens?.[idx];
        const fallbackTarget =
          !hasItemMap && idx === (el.props.activeIndex ?? 0)
            ? el.props.targetScreenId
            : undefined;
        const rawTarget = explicitTarget ?? fallbackTarget;
        const targetScreenId =
          rawTarget && validScreenIds.includes(rawTarget) ? rawTarget : null;

        ports.push({
          portId: `${screen.id}::${el.id}::tab-${idx}`,
          screenId: screen.id,
          elementId: el.id,
          elementType: 'TabView',
          itemIndex: idx,
          label: `Tab: ${tabLabel}`,
          localX: el.x + 8 + idx * (tabWidth + 4) + tabWidth - 8,
          localY: TITLE_BAR_OFFSET + el.y + Math.round(el.height / 2),
          targetScreenId,
        });
      });
    }
  }

  return ports;
}

/**
 * Evaluate a 1D cubic Bezier at parameter t in [0, 1]
 */
function evalCubicBezier1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * t * p1 +
    3 * mt * t * t * p2 +
    t * t * t * p3
  );
}

/**
 * Compute SVG cubic Bezier path and optimal badge point on the curve
 */
export function computeCubicBezierWire(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  arcOffset: number = 0,
  preferredBadgeX?: number,
  underArchBaseY?: number
): { pathD: string; midX: number; midY: number } {
  const isForward = endX >= startX + 16;
  let c1x: number;
  let c1y: number;
  let c2x: number;
  let c2y: number;

  if (isForward) {
    const pull = Math.max(72, Math.min(240, Math.abs(endX - startX) * 0.45));
    c1x = Math.round(startX + pull);
    c1y = Math.round(startY + arcOffset * 0.25);
    c2x = Math.round(endX - pull);
    c2y = Math.round(endY + arcOffset * 0.25);
  } else {
    // Reverse/back-link curve that sweeps cleanly underneath the screen frames
    const archY =
      typeof underArchBaseY === 'number'
        ? underArchBaseY + 125 + Math.abs(arcOffset) * 1.35
        : Math.max(startY, endY) + 180 + Math.abs(arcOffset);
    c1x = Math.round(startX - 40);
    c1y = Math.round(archY);
    c2x = Math.round(endX - 110);
    c2y = Math.round(archY);
  }

  const pathD = `M ${startX} ${startY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${endX} ${endY}`;

  // Choose parameter t along the curve so the badge sits in the open corridor between frames
  let bestT = 0.5;
  if (isForward && typeof preferredBadgeX === 'number') {
    let minDiff = Infinity;
    for (let step = 25; step <= 85; step += 2) {
      const candidateT = step / 100;
      const bx = evalCubicBezier1D(startX, c1x, c2x, endX, candidateT);
      const diff = Math.abs(bx - preferredBadgeX);
      if (diff < minDiff) {
        minDiff = diff;
        bestT = candidateT;
      }
    }
  }

  const midX = Math.round(evalCubicBezier1D(startX, c1x, c2x, endX, bestT));
  const midY = Math.round(evalCubicBezier1D(startY, c1y, c2y, endY, bestT));

  return { pathD, midX, midY };
}

/**
 * Compute all cross-screen prototype wires across the project
 */
export function computeFlowWires(
  screens: Screen[],
  windowWidth: number,
  windowHeight: number,
  scale: number = FLOW_FRAME_SCALE
): FlowWire[] {
  const validScreenIds = screens.map((s) => s.id);
  const screenPositions = new Map<string, { x: number; y: number; screen: Screen }>();

  screens.forEach((s, idx) => {
    const pos = resolveScreenFlowPosition(s, idx, windowWidth, windowHeight, scale);
    screenPositions.set(s.id, { x: pos.x, y: pos.y, screen: s });
  });

  const scaledW = Math.round(windowWidth * scale);
  const scaledH = Math.round(windowHeight * scale);
  const incomingForwardCounts = new Map<string, number>();
  const incomingReverseCounts = new Map<string, number>();
  const wires: FlowWire[] = [];

  screens.forEach((screen) => {
    const sourceEntry = screenPositions.get(screen.id);
    if (!sourceEntry) return;

    const ports = computeFlowPortsForScreen(screen, validScreenIds);
    for (const port of ports) {
      if (!port.targetScreenId || port.targetScreenId === screen.id) {
        continue;
      }
      const targetEntry = screenPositions.get(port.targetScreenId);
      if (!targetEntry) continue;

      const startX = Math.round(sourceEntry.x + port.localX * scale);
      const startY = Math.round(sourceEntry.y + port.localY * scale);
      const endX = Math.round(targetEntry.x);
      const isForward = endX >= startX + 16;

      let endY: number;
      let stepOffset: number;
      let preferredBadgeX: number | undefined;
      let underArchBaseY: number | undefined;

      if (isForward) {
        const incomingIdx = incomingForwardCounts.get(port.targetScreenId) || 0;
        incomingForwardCounts.set(port.targetScreenId, incomingIdx + 1);
        stepOffset =
          incomingIdx === 0
            ? 0
            : (incomingIdx % 2 === 1 ? 1 : -1) * Math.ceil(incomingIdx / 2) * 34;
        const rawEndY = Math.round(targetEntry.y + scaledH * 0.42 + stepOffset);
        endY = Math.max(
          targetEntry.y + 32,
          Math.min(targetEntry.y + scaledH - 32, rawEndY)
        );
        const sourceRightEdge = sourceEntry.x + scaledW;
        if (endX > sourceRightEdge + 24) {
          preferredBadgeX = Math.round((sourceRightEdge + endX) / 2);
        }
      } else {
        const revIdx = incomingReverseCounts.get(port.targetScreenId) || 0;
        incomingReverseCounts.set(port.targetScreenId, revIdx + 1);
        stepOffset = revIdx * 34;
        endY = Math.max(
          targetEntry.y + 48,
          Math.min(
            targetEntry.y + scaledH - 28,
            Math.round(targetEntry.y + scaledH - 44 - revIdx * 26)
          )
        );
        underArchBaseY = Math.max(sourceEntry.y + scaledH, targetEntry.y + scaledH);
      }

      const { pathD, midX, midY } = computeCubicBezierWire(
        startX,
        startY,
        endX,
        endY,
        stepOffset,
        preferredBadgeX,
        underArchBaseY
      );

      wires.push({
        id: `wire-${port.portId}->${port.targetScreenId}`,
        portId: port.portId,
        sourceScreenId: screen.id,
        sourceScreenName: screen.name,
        targetScreenId: port.targetScreenId,
        targetScreenName: targetEntry.screen.name,
        elementId: port.elementId,
        elementType: port.elementType,
        itemIndex: port.itemIndex,
        sourceLabel: port.label,
        startX,
        startY,
        endX,
        endY,
        pathD,
        midX,
        midY,
      });
    }
  });

  return wires;
}

/**
 * Link or unlink a control/item output port to a target screen and synchronize shell-pinned elements
 */
export function applyFlowWireLink(
  screens: Screen[],
  sourceScreenId: string,
  elementId: string,
  itemIndex: number | undefined,
  targetScreenId: string | null
): Screen[] {
  const updated = screens.map((screen) => {
    if (screen.id !== sourceScreenId) return screen;
    return {
      ...screen,
      elements: screen.elements.map((el) => {
        if (el.id !== elementId) return el;

        if (typeof itemIndex === 'number') {
          const nextMap: Record<number, string> = {
            ...(el.props.itemTargetScreens || {}),
          };
          if (targetScreenId) {
            nextMap[itemIndex] = targetScreenId;
          } else {
            delete nextMap[itemIndex];
          }
          return {
            ...el,
            props: {
              ...el.props,
              itemTargetScreens: nextMap,
              // Clear legacy top-level targetScreenId on multi-item controls when unlinking so it doesn't shadow
              targetScreenId: targetScreenId === null ? undefined : el.props.targetScreenId,
            },
          };
        }

        return {
          ...el,
          props: {
            ...el.props,
            targetScreenId: targetScreenId || undefined,
          },
        };
      }),
    };
  });

  return syncShellPinnedElements(updated, sourceScreenId);
}

