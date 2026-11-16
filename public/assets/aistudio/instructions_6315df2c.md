Build a client-side drag-and-drop UI mockup and wireframing web application specifically for designing native Windows 11 (WinUI 3 / Fluent 2) desktop applications. Do NOT include any AI prompt generation features—focus entirely on a fast, responsive visual UI editor.

### 1. Tech Stack & Strict File Architecture
Use React, TypeScript, Tailwind CSS, and `lucide-react` icons. Organize the codebase cleanly across separate files from the start so components remain modular:
- `src/types/editor.ts`: TypeScript interfaces for `Screen`, `CanvasElement`, `WinUIComponentType`, `WindowPreset`, and `HistoryState`.
- `src/data/componentRegistry.ts`: Metadata, default width/height, and default properties for each WinUI 3 component.
- `src/components/WinUIComponents.tsx`: Pure presentational components styled to look like authentic Windows 11 WinUI 3 controls (Supporting both Light and Dark Mica-inspired themes).
- `src/components/TopToolbar.tsx`: Undo/Redo, Zoom controls (50%–150%), 8px Snap-to-Grid toggle, Window Resolution presets (`1280×800`, `1440×900`, `1024×768`), Canvas Theme toggle (Windows Light / Windows Dark), and Export/Import JSON.
- `src/components/LeftPalette.tsx`: Categorized draggable/clickable component library + Screen manager list.
- `src/components/CanvasWorkspace.tsx`: Interactive zoomable/pannable artboard rendering the Windows 11 window frame, snap grid, selection outlines, and 8-point resize handles.
- `src/components/RightInspector.tsx`: Contextual property editor for the selected element (X, Y, Width, Height, Z-Index/Layer order, Text/Labels, Variant, Accent Color, and Delete/Duplicate actions).
- `src/App.tsx`: Main state container with `localStorage` persistence, undo/redo history stack, and keyboard shortcuts.

### 2. WinUI 3 Visual Aesthetic & Component Library
Style the target application window and its controls using Windows 11 Fluent 2 design language (subtle 1px hairline borders, `rounded-md` / `rounded-lg` corners, layered neutral surface fills `#F3F3F3`/`#FFFFFF` in Light mode and `#202020`/`#2C2C2C` in Dark mode, and Windows `#0067C0` / `#60CDFF` accent highlights).

Include these 12 WinUI 3 components in the palette:
1. **NavigationView**: Left vertical navigation sidebar with header, item list with active vertical pill indicator, and bottom settings item.
2. **CommandBar**: Horizontal desktop toolbar with icon + text action buttons and divider.
3. **ContentCard**: Elevated surface container panel (`rounded-lg`, subtle border) for grouping controls.
4. **TextBlock**: Configurable typography (`TitleLarge`, `Subtitle`, `Body`, `Caption`).
5. **Button**: Supports `Accent` (filled primary) and `Standard` (subtle bordered) styles.
6. **TextBox**: Desktop text input with label, placeholder, and bottom accent border highlight.
7. **SearchBox**: Rounded desktop search input with magnifying glass icon.
8. **ComboBox**: Dropdown selector control with chevron icon and selected value text.
9. **ToggleSwitch**: Authentic WinUI pill toggle with On/Off label.
10. **TabView**: Windows 11 browser-style tab strip with active tab highlight and `+` button.
11. **InfoBar**: Alert/notification banner supporting `Informational`, `Success`, `Warning`, and `Error` states.
12. **ListView**: Structured multi-row list/table block with header row and selectable items.

### 3. Windows 11 Application Frame
Render the active screen inside an authentic Windows 11 window frame:
- Custom 36px Title Bar with an app icon, editable window title, and right-aligned Minimize (`—`), Maximize (`□`), and Close (`✕`) window caption buttons.
- All dropped elements are positioned relative to the window's inner client area below the title bar.

### 4. Canvas Interaction & Coordinate Math (Critical)
- **Drag & Drop:** Allow dragging components from `LeftPalette` onto the Windows 11 canvas (or clicking a component in the palette to insert it at the center of the window).
- **Zoom-Accurate Pointer Math:** Track `zoom` (e.g., `0.5` to `1.5`) and `pan` (`{ x, y }`). When dragging or resizing an element on the canvas, always divide pointer deltas by `zoom` (`deltaX = (e.clientX - startX) / zoom`) so elements never drift from the cursor.
- **8px Grid Snapping:** When Snap-to-Grid is active, snap `x`, `y`, `width`, and `height` to multiples of `8` (`Math.round(val / 8) * 8`).
- **Selection & 8-Point Resizing:** Clicking an element selects it and displays a crisp selection outline with 8 resize handles (`nw, n, ne, e, se, s, sw, w`). Call `e.stopPropagation()` on resize handles so resizing never triggers element movement.
- **Edit Mode Isolation:** Apply `pointer-events-none` to the inner decorative UI controls inside `WinUIComponents.tsx` so clicking a mock `TextBox` or `Button` selects and drags the widget cleanly instead of triggering browser focus or clicks.
- **Keyboard Shortcuts:** Support `Delete`/`Backspace` to delete selected element, `Arrow` keys to nudge by `8px` (`1px` when holding `Shift`), `Ctrl/Cmd + D` to duplicate, and `Ctrl/Cmd + Z` / `Ctrl/Cmd + Y` for Undo/Redo.