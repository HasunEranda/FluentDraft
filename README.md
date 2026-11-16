# FluentDraft Studio — WinUI 3 Desktop Wireframe & UI Flow Studio

**FluentDraft Studio** is a desktop-first UI wireframe, layout, and interactive prototyping studio purpose-built for **Windows 11 / WinUI 3 (Fluent Design System v2)** desktop applications. It enables product designers and Windows engineers to compose authentic Windows 11 desktop interfaces on an 8px grid, synchronize persistent `NavigationView` app shells across screens, wire multi-screen navigation visually on a Figma-style **UI Flow** whiteboard, and test interactive prototypes in real time.

---

## 1. Project Overview & Key Capabilities

- **Authentic Windows 11 Window Frame & Fluent v2 Surfaces**:
  - Switch between **Windows Light** (`#F3F3F3` Mica base with `#FFFFFF` elevated cards) and **Windows Dark** (`#202020` Mica base with `#2C2C2C` elevated surfaces) themes at any time.
  - Built-in desktop window resolution presets (`1280×800`, `1440×900`, `1024×768`) with an editable 36px native Windows 11 title bar and caption controls.
- **12 Authentic WinUI 3 Controls**:
  - **Navigation & Bars**: `NavigationView`, `CommandBar`, `TabView`
  - **Layout & Text**: `ContentCard`, `TextBlock` (`TitleLarge`, `Subtitle`, `Body`, `Caption`)
  - **Basic Inputs**: `Button` (`Accent` & `Standard`), `TextBox`, `SearchBox`, `ComboBox`, `ToggleSwitch`
  - **Status & Data**: `InfoBar` (`Informational`, `Success`, `Warning`, `Error`), `ListView` (multi-column data grid)
- **3-Way Workspace Mode (`Design` · `UI Flow` · `Preview`)**:
  - **Design Mode**: Single-screen WYSIWYG layout editor with 8px grid snapping, smart magnetic center/edge alignment guides (`4px` threshold), 8-point resize handles, **Smart Container Dragging** (`Card Group`), and per-layer Lock/Visibility controls.
  - **UI Flow Mode**: Figma-style multi-screen node-and-wire whiteboard rendering all project screens simultaneously with curved SVG Bezier connection wires, interactive `+` output ports for drag-to-link wiring, one-click wire unlinking, and **Play Flow from Here**.
  - **Preview Mode**: Interactive prototype runner where controls respond to user input, `NavigationView` panes collapse/expand between `240px` and `56px`, and linked buttons, nav items, or tabs navigate between screens.
- **Persistent Native App Shell (`isShellPinned`)**:
  - Pin any element (such as the left `NavigationView` rail) to the **App Shell** so its geometry, items, and prototype links stay automatically synchronized across every screen in the project.
  - One-click **Sync & Create Screens for All Nav Items** generates missing screens pre-populated in the right-hand content pane and links every navigation item automatically.

---

## 2. Visuals & Demo

### Design Mode — WinUI 3 Layout & Property Studio
Compose Windows 11 desktop screens using drag-and-drop WinUI 3 components, magnetic alignment guides, Smart Container Dragging, and the Right Property Inspector.

![FluentDraft Studio — Design Mode](public/docs/design-mode.png)

### UI Flow Mode — Multi-Screen Node & Wire Prototype Whiteboard
Visualize all screens side-by-side on a pannable, zoomable dot-grid board. Drag wires from any blue `+` output port on a `Button`, `NavigationView` item, or `TabView` tab onto another screen frame to create curved SVG Bezier navigation links.

![FluentDraft Studio — UI Flow Mode](public/docs/ui-flow-mode.png)

### Preview Mode — Interactive Windows 11 Prototype Runner
Test live screen-to-screen navigation, collapsible `NavigationView` rails (`240px` Expanded ↔ `56px` Compact), interactive `ToggleSwitch` and `ComboBox` controls, and editable `TextBox`/`SearchBox` inputs inside a centered Windows 11 window frame.

![FluentDraft Studio — Preview Mode](public/docs/preview-mode.png)

### Workspace Architecture Overview

```text
┌──────────────────────────────────────────────────────────────────────────────────┐
│ TopToolbar: Undo/Redo · Zoom · 8px Grid · Card Group · Presets · Theme ·         │
│             [ Design | UI Flow | Preview ] · Reset · Import/Export JSON & PNG    │
├────────────────────┬────────────────────────────────────────┬────────────────────┤
│ LeftPalette        │ Center Workspace                       │ RightInspector     │
│ (Design Mode)      │                                        │ (Design Mode)      │
│                    │ • Design Mode: CanvasWorkspace.tsx     │                    │
│ • Screen Manager   │   Single-screen 8px grid artboard,     │ • Selected Control │
│   + Starter        │   magnetic guides & 8-pt resize        │   Geometry & Props │
│   Templates        │                                        │ • Pin to App Shell │
│ • Duplicate/Rename │ • UI Flow Mode: FlowCanvasView.tsx     │ • Prototype Link   │
│ • 12 WinUI 3       │   Multi-screen whiteboard, SVG Bezier  │   Target Dropdowns │
│   Draggable        │   prototype wires & '+' output ports   │ • One-Click Nav    │
│   Components       │                                        │   Screen Generator │
│                    │ • Preview Mode: Interactive Runner     │ • Layer Stack with │
│                    │   Live navigation & collapsible shell  │   Lock & Hide      │
└────────────────────┴────────────────────────────────────────┴────────────────────┘
```

---

## 3. Installation and Prerequisites

### Prerequisites
- **Node.js**: `v18.18+` or `v20+` (recommended)
- **Package Manager**: `npm` (included with Node.js) or `bun`

### Installation Steps

1. **Clone the repository and navigate to the project directory**:
   ```bash
   git clone <repository-url>
   cd fluentdraft-studio
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the local development server (runs on port `3000`)**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

4. **Run the unit test suite**:
   Pure layout, snapping, App Shell synchronization, and UI Flow Bezier wire calculations are unit-tested in `src/utils/canvasMath.test.ts`:
   ```bash
   npx --yes tsx --test src/utils/canvasMath.test.ts
   ```

5. **Type-check and build for production**:
   ```bash
   npm run lint
   npm run build
   ```

---

## 4. Usage Examples

### Example 1: Creating a New Screen from a Starter Template & Adding Controls
1. In **Design** mode, click **+ Add Screen** at the top of the **Left Palette**.
2. Choose one of the 4 built-in Windows 11 starter templates:
   - **Blank Window**: Clean Windows 11 frame with a header `TextBlock`.
   - **Nav Shell + Dashboard**: Pinned `NavigationView` shell paired with KPI `ContentCard`s and a `ListView`.
   - **Master-Detail Split View**: Left-hand filterable `ListView` paired with a right-hand detail inspector pane.
   - **Settings Expander Page**: Stacked option cards with `ToggleSwitch` and `ComboBox` controls.
3. Drag any control from **WinUI 3 Controls (12)** onto the Windows 11 client area, or click a control card to insert it at the center of the active window.
4. Drag a `ContentCard` while **Card Group** is active in the top toolbar to automatically move all non-locked child controls nested inside the card together (hold `Alt` while dragging to move the card alone).

### Example 2: Building a Persistent App Shell & Auto-Generating Nav Screens
1. Select the `NavigationView` on the canvas to open its properties in the **Right Inspector**.
2. Ensure **Pin to App Shell (Show on all screens)** is enabled so the navigation rail is shared across all screens.
3. Edit the **Navigation Items** list (one item per line, e.g., `Overview`, `System & Storage`, `Package Inspector`, `Security & BitLocker`, `Telemetry`).
4. Click **Sync & Create Screens for All Nav Items** in the Right Inspector. FluentDraft Studio will automatically create any missing screens, populate their right-hand content pane with a matching `TitleLarge` header, `CommandBar`, and summary `ContentCard`s, and wire every navigation item's `targetScreenId` to its corresponding screen.

### Example 3: Visual Drag-to-Link Wiring in `UI Flow` Mode
1. Click **UI Flow** in the top toolbar's 3-way Workspace Mode control (`Design | UI Flow | Preview`).
2. Locate any interactive control (`Button`, `NavigationView` item, or `TabView` tab) on a screen card—each displays a circular blue **`+`** output port.
3. Click and drag from a **`+`** output port across the whiteboard and drop it onto any target screen frame. A curved SVG Bezier wire with a source control label badge will immediately connect the control to the left edge of the destination screen.
4. To remove a prototype link, click directly on the SVG wire or click the **`×`** button on the wire's midpoint badge.
5. Click **Play Flow from Here** on any screen card header to launch **Preview** mode starting at that screen, or **double-click** any screen frame to jump back into **Design** mode with that screen active.

### Example 4: Exporting Clean 2× PNG Screenshots & Project JSON
- **Export 2× PNG**: Click **Export PNG** in the top-right toolbar to render and download a clean, high-DPI (`2×`) PNG screenshot of the active Windows 11 window frame without editor grid dots or selection handles.
- **Save / Restore Project JSON**: Click **Export JSON** to download the complete multi-screen project schema (`fluentdraft-winui3-*.json`), and click **Import JSON** at any time to restore a saved project.

### Keyboard Shortcuts Reference

| Shortcut | Action |
| :--- | :--- |
| `Ctrl/Cmd + Z` | Undo last canvas or flow action |
| `Ctrl/Cmd + Y` or `Ctrl/Cmd + Shift + Z` | Redo action |
| `Ctrl/Cmd + C` / `Ctrl/Cmd + V` | Copy selected element / Paste onto active screen |
| `Ctrl/Cmd + D` | Duplicate selected element (`+16px` offset) |
| `Delete` or `Backspace` | Delete selected unlocked element |
| `Arrow Keys` | Nudge selected element by `8px` grid increment |
| `Shift + Arrow Keys` | Fine-nudge selected element by `1px` |
| `Space + Drag` (or Middle Mouse) | Pan canvas / whiteboard viewport |
| `Ctrl/Cmd + Mouse Wheel` | Zoom canvas in or out (`50%` – `150%`) |
| `Alt + Drag` (on `ContentCard`) | Move `ContentCard` independently without moving nested child elements |
