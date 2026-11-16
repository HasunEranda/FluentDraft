import test from 'node:test';
import assert from 'node:assert/strict';
import {
  snapToGrid,
  computeZoomDelta,
  computeResizedBounds,
  computeNudgeOffset,
  duplicateElement,
  validateProjectImport,
  pushHistoryState,
  resolveNavigationTarget,
  computeMagneticAlignment,
  resolveActiveNavIndex,
  getContainedChildElementIds,
  pasteElementToScreen,
  syncShellPinnedElements,
  syncAndCreateScreensForNavItems,
  resolveScreenFlowPosition,
  computeFlowPortsForScreen,
  computeCubicBezierWire,
  computeFlowWires,
  applyFlowWireLink,
} from './canvasMath';
import { CanvasElement, Screen } from '../types/editor';

test('snapToGrid snaps to nearest multiple of 8 when enabled', () => {
  assert.equal(snapToGrid(11, true), 8);
  assert.equal(snapToGrid(13, true), 16);
  assert.equal(snapToGrid(24, true), 24);
  assert.equal(snapToGrid(13.4, false), 13);
});

test('computeZoomDelta divides pointer delta by zoom factor accurately', () => {
  assert.equal(computeZoomDelta(250, 100, 1.5), 100);
  assert.equal(computeZoomDelta(150, 100, 0.5), 100);
  assert.equal(computeZoomDelta(180, 100, 1.0), 80);
});

test('computeResizedBounds handles all 8 resize directions with 8px grid snapping and minimum clamping', () => {
  const initial = { x: 80, y: 80, width: 160, height: 96 };

  // East handle expands width
  const east = computeResizedBounds(initial, 'e', 30, 0, true, 48, 32);
  assert.deepEqual(east, { x: 80, y: 80, width: 192, height: 96 });

  // North-West handle shifts x/y and adjusts width/height while keeping right/bottom anchored
  const nw = computeResizedBounds(initial, 'nw', -16, -24, true, 48, 32);
  assert.deepEqual(nw, { x: 64, y: 56, width: 176, height: 120 });

  // South-East handle respects minimum width/height
  const clamped = computeResizedBounds(initial, 'se', -500, -500, true, 64, 40);
  assert.deepEqual(clamped, { x: 80, y: 80, width: 64, height: 40 });
});

test('computeNudgeOffset returns 8px by default and 1px with Shift held', () => {
  assert.deepEqual(computeNudgeOffset('ArrowRight', false), { dx: 8, dy: 0 });
  assert.deepEqual(computeNudgeOffset('ArrowUp', false), { dx: 0, dy: -8 });
  assert.deepEqual(computeNudgeOffset('ArrowLeft', true), { dx: -1, dy: 0 });
  assert.deepEqual(computeNudgeOffset('ArrowDown', true), { dx: 0, dy: 1 });
});

test('duplicateElement clones deep properties, offsets by 16px, and increments zIndex', () => {
  const el: CanvasElement = {
    id: 'el-1',
    type: 'Button',
    name: 'Primary Button',
    x: 64,
    y: 64,
    width: 120,
    height: 36,
    zIndex: 3,
    props: { text: 'Save Changes', variant: 'Accent', items: ['A', 'B'] },
  };
  const copy = duplicateElement(el, [el], 'el-2');
  assert.equal(copy.id, 'el-2');
  assert.equal(copy.x, 80);
  assert.equal(copy.y, 80);
  assert.equal(copy.zIndex, 4);
  assert.deepEqual(copy.props.items, ['A', 'B']);
});

test('validateProjectImport validates and normalizes project JSON', () => {
  const bad = validateProjectImport({ foo: 'bar' });
  assert.equal(bad.valid, false);

  const good = validateProjectImport({
    screens: [{ id: 's1', name: 'Main Window', windowTitle: 'App', elements: [] }],
    activeScreenId: 's1',
  });
  assert.equal(good.valid, true);
  assert.equal(good.activeScreenId, 's1');
});

test('pushHistoryState truncates redo branch and appends snapshot', () => {
  const s1 = { screens: [{ id: 's1', name: 'One', windowTitle: 'App', elements: [] }], activeScreenId: 's1' };
  const s2 = { screens: [{ id: 's1', name: 'Two', windowTitle: 'App', elements: [] }], activeScreenId: 's1' };
  const s3 = { screens: [{ id: 's1', name: 'Three', windowTitle: 'App', elements: [] }], activeScreenId: 's1' };

  const res = pushHistoryState([s1, s2], 0, s3);
  assert.equal(res.history.length, 2);
  assert.equal(res.index, 1);
  assert.equal(res.history[1].screens[0].name, 'Three');
});

test('resolveNavigationTarget resolves valid targetScreenId and itemTargetScreens for interactive controls', () => {
  const validScreens = ['screen-settings', 'screen-tab-inspector'];

  const btn: CanvasElement = {
    id: 'btn-1',
    type: 'Button',
    name: 'Navigate Button',
    x: 0,
    y: 0,
    width: 120,
    height: 36,
    zIndex: 1,
    props: { text: 'Open Inspector', targetScreenId: 'screen-tab-inspector' },
  };
  assert.equal(resolveNavigationTarget(btn, validScreens), 'screen-tab-inspector');
  assert.equal(resolveNavigationTarget(btn, ['other-screen']), null);

  const nav: CanvasElement = {
    id: 'nav-1',
    type: 'NavigationView',
    name: 'Main Nav',
    x: 0,
    y: 0,
    width: 248,
    height: 760,
    zIndex: 1,
    props: {
      items: ['Overview', 'Packages'],
      targetScreenId: 'screen-settings',
      itemTargetScreens: { 1: 'screen-tab-inspector' },
    },
  };
  assert.equal(resolveNavigationTarget(nav, validScreens, 1), 'screen-tab-inspector');
  assert.equal(resolveNavigationTarget(nav, validScreens, 0), 'screen-settings');
});

test('computeMagneticAlignment snaps within 4px of window center and other element edges', () => {
  const other = [{ x: 280, y: 100, width: 200, height: 40 }];

  // Dragging element with left=283 (within 4px of other.x=280) and top=97 (within 4px of other.y=100)
  const snapEdge = computeMagneticAlignment(
    { x: 283, y: 97, width: 120, height: 36 },
    other,
    1280,
    764,
    true,
    4
  );
  assert.equal(snapEdge.x, 280);
  assert.equal(snapEdge.y, 100);
  assert.equal(snapEdge.guides.length, 2);

  // Dragging element whose center (538 + 100 = 638) is within 4px of window center X (640)
  const snapCenter = computeMagneticAlignment(
    { x: 538, y: 300, width: 200, height: 40 },
    [],
    1280,
    764,
    true,
    4
  );
  assert.equal(snapCenter.x, 540);
  assert.equal(snapCenter.guides[0]?.position, 640);
  assert.equal(snapCenter.guides[0]?.orientation, 'vertical');
});

test('resolveActiveNavIndex highlights nav item matching current screen ID or screen name', () => {
  const nav: CanvasElement = {
    id: 'nav-1',
    type: 'NavigationView',
    name: 'Main Nav',
    x: 0,
    y: 0,
    width: 240,
    height: 760,
    zIndex: 1,
    props: {
      items: ['Overview', 'System & Storage', 'Package Inspector', 'Telemetry'],
      activeIndex: 0,
      itemTargetScreens: {
        2: 'screen-tab-inspector',
      },
    },
  };

  // Matches by targetScreenId
  assert.equal(resolveActiveNavIndex(nav, 'screen-tab-inspector', 'Some Other Name'), 2);
  // Matches by screen.name
  assert.equal(resolveActiveNavIndex(nav, 'unlinked-id', 'Telemetry'), 3);
  // Falls back to activeIndex
  assert.equal(resolveActiveNavIndex(nav, 'unlinked-id', 'Unmatched'), 0);
});

test('getContainedChildElementIds returns non-locked, non-hidden elements completely inside a ContentCard', () => {
  const card = { x: 280, y: 208, width: 464, height: 232 };
  const elements: CanvasElement[] = [
    {
      id: 'card-1',
      type: 'ContentCard',
      name: 'Card',
      ...card,
      zIndex: 1,
      props: {},
    },
    {
      id: 'inside-unlocked',
      type: 'ToggleSwitch',
      name: 'Toggle',
      x: 304,
      y: 296,
      width: 208,
      height: 56,
      zIndex: 2,
      props: {},
    },
    {
      id: 'inside-locked',
      type: 'Button',
      name: 'Locked Button',
      x: 304,
      y: 360,
      width: 120,
      height: 36,
      zIndex: 3,
      locked: true,
      props: {},
    },
    {
      id: 'outside-el',
      type: 'TextBlock',
      name: 'Outside Title',
      x: 280,
      y: 24,
      width: 400,
      height: 40,
      zIndex: 4,
      props: {},
    },
  ];

  const childIds = getContainedChildElementIds(card, elements, 'card-1');
  assert.deepEqual(childIds, ['inside-unlocked']);
});

test('syncShellPinnedElements propagates pinned elements across all screens and removes when unpinned', () => {
  const pinnedNav: CanvasElement = {
    id: 'nav-shell',
    type: 'NavigationView',
    name: 'App Shell',
    x: 0,
    y: 0,
    width: 240,
    height: 760,
    zIndex: 1,
    isShellPinned: true,
    props: { text: 'Hub' },
  };

  const screens: Screen[] = [
    { id: 's1', name: 'Screen 1', windowTitle: 'App', elements: [pinnedNav] },
    { id: 's2', name: 'Screen 2', windowTitle: 'App', elements: [] },
  ];

  const synced = syncShellPinnedElements(screens, 's1');
  assert.equal(synced[1].elements.length, 1);
  assert.equal(synced[1].elements[0].id, 'nav-shell');

  // Unpin on s1 removes from s2
  const unpinnedScreens: Screen[] = [
    {
      id: 's1',
      name: 'Screen 1',
      windowTitle: 'App',
      elements: [{ ...pinnedNav, isShellPinned: false }],
    },
    synced[1],
  ];
  const afterUnpin = syncShellPinnedElements(unpinnedScreens, 's1');
  assert.equal(afterUnpin[1].elements.length, 0);
});

test('syncAndCreateScreensForNavItems creates missing screens and links itemTargetScreens', () => {
  const nav: CanvasElement = {
    id: 'nav-1',
    type: 'NavigationView',
    name: 'Shell Nav',
    x: 0,
    y: 0,
    width: 240,
    height: 760,
    zIndex: 1,
    isShellPinned: true,
    props: {
      items: ['System & Storage', 'Telemetry', 'Diagnostics'],
      activeIndex: 0,
    },
  };

  const initialScreens: Screen[] = [
    {
      id: 's-storage',
      name: 'System & Storage',
      windowTitle: 'Contoso — System & Storage',
      elements: [nav],
    },
  ];

  const res = syncAndCreateScreensForNavItems(initialScreens, 's-storage', 'nav-1');
  assert.equal(res.createdCount, 2);
  assert.equal(res.screens.length, 3);
  assert.equal(res.itemTargetScreens[0], 's-storage');
  assert.ok(res.itemTargetScreens[1]);
  assert.ok(res.itemTargetScreens[2]);
  // Every generated screen also includes the shell-pinned NavigationView
  for (const s of res.screens) {
    assert.ok(s.elements.some((el) => el.id === 'nav-1' && el.isShellPinned));
  }
});

test('pasteElementToScreen offsets when spot is occupied and preserves position on empty screen', () => {
  const clip: CanvasElement = {
    id: 'el-orig',
    type: 'Button',
    name: 'Action',
    x: 320,
    y: 120,
    width: 136,
    height: 36,
    zIndex: 2,
    isShellPinned: true,
    props: { text: 'Apply' },
  };

  const pastedSameScreen = pasteElementToScreen(clip, [clip], 'el-new-1');
  assert.equal(pastedSameScreen.x, 336);
  assert.equal(pastedSameScreen.y, 136);
  assert.equal(pastedSameScreen.isShellPinned, false);

  const pastedOtherScreen = pasteElementToScreen(clip, [], 'el-new-2');
  assert.equal(pastedOtherScreen.x, 320);
  assert.equal(pastedOtherScreen.y, 120);
});

test('resolveScreenFlowPosition respects explicit flowX/flowY and falls back to neat horizontal grid', () => {
  const s1: Screen = { id: 's1', name: 'One', windowTitle: 'One', elements: [] };
  const s2: Screen = { id: 's2', name: 'Two', windowTitle: 'Two', flowX: 920, flowY: 160, elements: [] };

  const p1 = resolveScreenFlowPosition(s1, 0, 1280, 800, 0.38);
  assert.equal(p1.x, 96);
  assert.equal(p1.y, 88);

  const p2 = resolveScreenFlowPosition(s2, 1, 1280, 800, 0.38);
  assert.equal(p2.x, 920);
  assert.equal(p2.y, 160);
});

test('computeFlowPortsForScreen and computeFlowWires generate ports and curved Bezier wires across screens', () => {
  const screens: Screen[] = [
    {
      id: 'screen-a',
      name: 'Screen A',
      windowTitle: 'App — A',
      elements: [
        {
          id: 'btn-go',
          type: 'Button',
          name: 'Go Button',
          x: 400,
          y: 200,
          width: 120,
          height: 36,
          zIndex: 1,
          props: { text: 'Open B', targetScreenId: 'screen-b' },
        },
      ],
    },
    {
      id: 'screen-b',
      name: 'Screen B',
      windowTitle: 'App — B',
      elements: [
        {
          id: 'tabs-b',
          type: 'TabView',
          name: 'Tabs',
          x: 280,
          y: 16,
          width: 600,
          height: 40,
          zIndex: 1,
          props: {
            items: ['Tab 1', 'Tab 2'],
            itemTargetScreens: { 1: 'screen-a' },
          },
        },
      ],
    },
  ];

  const portsA = computeFlowPortsForScreen(screens[0], ['screen-a', 'screen-b']);
  assert.equal(portsA.length, 1);
  assert.equal(portsA[0].targetScreenId, 'screen-b');
  assert.equal(portsA[0].localX, 520);
  assert.equal(portsA[0].localY, 36 + 200 + 18);

  const wires = computeFlowWires(screens, 1280, 800, 0.38);
  assert.equal(wires.length, 2);
  assert.equal(wires[0].sourceScreenId, 'screen-a');
  assert.equal(wires[0].targetScreenId, 'screen-b');
  assert.ok(wires[0].pathD.startsWith('M '));

  const curve = computeCubicBezierWire(200, 200, 600, 240);
  assert.ok(curve.pathD.includes('C '));
  assert.equal(curve.midX, 400);
});

test('applyFlowWireLink links and unlinks Button and NavigationView item ports across shell-pinned elements', () => {
  const screens: Screen[] = [
    {
      id: 's1',
      name: 'Main',
      windowTitle: 'Main',
      elements: [
        {
          id: 'nav-1',
          type: 'NavigationView',
          name: 'Nav',
          x: 0,
          y: 0,
          width: 240,
          height: 760,
          zIndex: 1,
          isShellPinned: true,
          props: { items: ['Home', 'Details'] },
        },
        {
          id: 'btn-1',
          type: 'Button',
          name: 'CTA',
          x: 300,
          y: 100,
          width: 120,
          height: 36,
          zIndex: 2,
          props: { text: 'Next' },
        },
      ],
    },
    {
      id: 's2',
      name: 'Details',
      windowTitle: 'Details',
      elements: [
        {
          id: 'nav-1',
          type: 'NavigationView',
          name: 'Nav',
          x: 0,
          y: 0,
          width: 240,
          height: 760,
          zIndex: 1,
          isShellPinned: true,
          props: { items: ['Home', 'Details'] },
        },
      ],
    },
  ];

  // Link nav item 1 -> s2 (and verify it syncs to s2's shell-pinned nav-1)
  const linkedNav = applyFlowWireLink(screens, 's1', 'nav-1', 1, 's2');
  assert.equal(linkedNav[0].elements[0].props.itemTargetScreens?.[1], 's2');
  assert.equal(linkedNav[1].elements[0].props.itemTargetScreens?.[1], 's2');

  // Link button -> s2
  const linkedBtn = applyFlowWireLink(linkedNav, 's1', 'btn-1', undefined, 's2');
  assert.equal(linkedBtn[0].elements[1].props.targetScreenId, 's2');

  // Unlink button
  const unlinkedBtn = applyFlowWireLink(linkedBtn, 's1', 'btn-1', undefined, null);
  assert.equal(unlinkedBtn[0].elements[1].props.targetScreenId, undefined);
});



