import { CanvasElement, CanvasTheme, Screen, WindowPreset } from '../types/editor';
import { WINUI_ACCENT_COLORS } from '../data/componentRegistry';
import { resolveActiveNavIndex } from './canvasMath';

const TITLE_BAR_HEIGHT = 36;
const FONT_FAMILY = '"Segoe UI Variable Text", "Segoe UI", "Plus Jakarta Sans", system-ui, sans-serif';
const MONO_FAMILY = '"JetBrains Mono", monospace';

function resolveAccent(rawAccent: string | undefined, theme: CanvasTheme): string {
  const base = rawAccent || '#0067C0';
  if (theme === 'light') return base;
  const match = WINUI_ACCENT_COLORS.find((c) => c.value.toLowerCase() === base.toLowerCase());
  return match ? match.darkValue : '#60CDFF';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillAndStrokeRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fillStyle?: string,
  strokeStyle?: string,
  lineWidth: number = 1
) {
  drawRoundedRect(ctx, x, y, w, h, r);
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  if (!text || maxWidth <= 0) return;
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let truncated = text;
  while (truncated.length > 0 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  ctx.fillText(`${truncated}…`, x, y);
}

function renderElementToCanvas(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement,
  theme: CanvasTheme,
  screen: Screen
) {
  const isDark = theme === 'dark';
  const accent = resolveAccent(el.props.accentColor, theme);
  const textPrimary = isDark ? '#FFFFFF' : '#1A1A1A';
  const textSecondary = isDark ? '#C5C5C5' : '#5C5C5C';
  const borderSubtle = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';

  const x = el.x;
  const y = el.y + TITLE_BAR_HEIGHT;
  const w = el.width;
  const h = el.height;
  const { props } = el;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 0);
  ctx.clip();

  switch (el.type) {
    case 'NavigationView': {
      ctx.fillStyle = isDark ? '#202020' : '#F3F3F3';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = borderSubtle;
      ctx.beginPath();
      ctx.moveTo(x + w - 0.5, y);
      ctx.lineTo(x + w - 0.5, y + h);
      ctx.stroke();

      // Header
      ctx.fillStyle = textPrimary;
      ctx.font = `600 12px ${FONT_FAMILY}`;
      ctx.textBaseline = 'middle';
      drawTruncatedText(ctx, props.text || 'Navigation Pane', x + 36, y + 24, w - 48);

      const items =
        props.items && props.items.length > 0
          ? props.items
          : ['Home', 'System & Storage', 'Network & Devices', 'Security Policies', 'Diagnostics'];
      const activeIdx = resolveActiveNavIndex(el, screen.id, screen.name);

      items.forEach((item, idx) => {
        const itemY = y + 48 + idx * 36;
        const isActive = idx === activeIdx;
        if (isActive) {
          fillAndStrokeRoundedRect(
            ctx,
            x + 8,
            itemY,
            w - 16,
            32,
            6,
            isDark ? '#2C2C2C' : '#FFFFFF',
            borderSubtle
          );
          fillAndStrokeRoundedRect(ctx, x + 12, itemY + 8, 3, 16, 1.5, accent);
        }
        ctx.fillStyle = isActive ? textPrimary : textSecondary;
        ctx.font = `${isActive ? '600' : '400'} 12px ${FONT_FAMILY}`;
        drawTruncatedText(ctx, item, x + 28, itemY + 16, w - 40);
      });

      // Footer Settings
      ctx.strokeStyle = borderSubtle;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + h - 44);
      ctx.lineTo(x + w - 8, y + h - 44);
      ctx.stroke();
      ctx.fillStyle = textSecondary;
      ctx.font = `400 12px ${FONT_FAMILY}`;
      drawTruncatedText(ctx, 'Settings', x + 28, y + h - 22, w - 40);
      break;
    }

    case 'CommandBar': {
      fillAndStrokeRoundedRect(
        ctx,
        x,
        y,
        w,
        h,
        8,
        isDark ? '#2C2C2C' : '#FFFFFF',
        borderSubtle
      );
      const actions =
        props.items && props.items.length > 0
          ? props.items
          : ['New Profile', 'Sync Now', 'Export Report', 'Properties'];
      let cursorX = x + 16;
      ctx.textBaseline = 'middle';
      actions.forEach((action, idx) => {
        const isPrimary = idx === (props.activeIndex ?? 0);
        ctx.fillStyle = isPrimary ? accent : textSecondary;
        ctx.beginPath();
        ctx.arc(cursorX + 4, y + h / 2, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isPrimary ? textPrimary : textSecondary;
        ctx.font = `${isPrimary ? '600' : '400'} 12px ${FONT_FAMILY}`;
        ctx.fillText(action, cursorX + 14, y + h / 2);
        cursorX += ctx.measureText(action).width + 38;
      });
      break;
    }

    case 'ContentCard': {
      const fill =
        props.variant === 'Subtle'
          ? isDark
            ? '#252525'
            : '#F8F8F8'
          : isDark
          ? '#2C2C2C'
          : '#FFFFFF';
      fillAndStrokeRoundedRect(ctx, x, y, w, h, 8, fill, borderSubtle);
      if (props.showHeader !== false) {
        ctx.fillStyle = textPrimary;
        ctx.font = `600 14px ${FONT_FAMILY}`;
        ctx.textBaseline = 'top';
        drawTruncatedText(ctx, props.text || 'Card Header', x + 16, y + 16, w - 32);
        if (props.subtitle) {
          ctx.fillStyle = textSecondary;
          ctx.font = `400 12px ${FONT_FAMILY}`;
          drawTruncatedText(ctx, props.subtitle, x + 16, y + 38, w - 32);
        }
      }
      break;
    }

    case 'TextBlock': {
      const variant = props.variant || 'Body';
      ctx.fillStyle = variant === 'Caption' ? textSecondary : textPrimary;
      ctx.font =
        variant === 'TitleLarge'
          ? `600 24px ${FONT_FAMILY}`
          : variant === 'Subtitle'
          ? `600 16px ${FONT_FAMILY}`
          : variant === 'Caption'
          ? `400 11px ${FONT_FAMILY}`
          : `400 12px ${FONT_FAMILY}`;
      ctx.textBaseline = 'middle';
      drawTruncatedText(ctx, props.text || 'TextBlock', x, y + h / 2, w);
      break;
    }

    case 'Button': {
      const isAccent = (props.variant || 'Accent') === 'Accent';
      fillAndStrokeRoundedRect(
        ctx,
        x,
        y,
        w,
        h,
        6,
        isAccent ? accent : isDark ? '#2D2D2D' : '#FBFBFB',
        borderSubtle
      );
      ctx.fillStyle = isAccent ? (isDark ? '#101010' : '#FFFFFF') : textPrimary;
      ctx.font = `600 12px ${FONT_FAMILY}`;
      ctx.textBaseline = 'middle';
      const label = props.text || 'Button';
      const textW = ctx.measureText(label).width;
      drawTruncatedText(ctx, label, x + Math.max(8, (w - textW) / 2), y + h / 2, w - 16);
      break;
    }

    case 'TextBox': {
      if (props.text) {
        ctx.fillStyle = textPrimary;
        ctx.font = `400 12px ${FONT_FAMILY}`;
        ctx.textBaseline = 'top';
        drawTruncatedText(ctx, props.text, x, y + 2, w);
      }
      const boxY = y + h - 36;
      fillAndStrokeRoundedRect(
        ctx,
        x,
        boxY,
        w,
        36,
        6,
        isDark ? '#262626' : '#FFFFFF',
        borderSubtle
      );
      // Bottom accent highlight
      ctx.fillStyle = (props.variant || 'Focused') === 'Focused' ? accent : borderSubtle;
      ctx.fillRect(x + 2, boxY + 34, w - 4, 2);

      ctx.fillStyle = textSecondary;
      ctx.font = `400 12px ${FONT_FAMILY}`;
      ctx.textBaseline = 'middle';
      drawTruncatedText(ctx, props.placeholder || 'Enter value...', x + 12, boxY + 18, w - 24);
      break;
    }

    case 'SearchBox': {
      fillAndStrokeRoundedRect(
        ctx,
        x,
        y,
        w,
        h,
        6,
        isDark ? '#2C2C2C' : '#FFFFFF',
        borderSubtle
      );
      ctx.fillStyle = props.text ? textPrimary : textSecondary;
      ctx.font = `400 12px ${FONT_FAMILY}`;
      ctx.textBaseline = 'middle';
      drawTruncatedText(
        ctx,
        props.text || props.placeholder || 'Search...',
        x + 12,
        y + h / 2,
        w - 36
      );
      break;
    }

    case 'ComboBox': {
      if ((props.variant || 'WithHeader') === 'WithHeader' && props.text) {
        ctx.fillStyle = textPrimary;
        ctx.font = `400 12px ${FONT_FAMILY}`;
        ctx.textBaseline = 'top';
        drawTruncatedText(ctx, props.text, x, y + 2, w);
      }
      const boxY = y + h - 36;
      fillAndStrokeRoundedRect(
        ctx,
        x,
        boxY,
        w,
        36,
        6,
        isDark ? '#2C2C2C' : '#FBFBFB',
        borderSubtle
      );
      const selected =
        props.subtitle ||
        (props.items && props.items[props.activeIndex ?? 0]) ||
        'Select an option';
      ctx.fillStyle = textPrimary;
      ctx.font = `400 12px ${FONT_FAMILY}`;
      ctx.textBaseline = 'middle';
      drawTruncatedText(ctx, selected, x + 12, boxY + 18, w - 32);
      break;
    }

    case 'ToggleSwitch': {
      const isOn = props.variant ? props.variant === 'On' : props.checked !== false;
      if (props.text) {
        ctx.fillStyle = textPrimary;
        ctx.font = `400 12px ${FONT_FAMILY}`;
        ctx.textBaseline = 'top';
        drawTruncatedText(ctx, props.text, x, y + 2, w);
      }
      const pillY = y + h - 24;
      fillAndStrokeRoundedRect(
        ctx,
        x,
        pillY,
        40,
        20,
        10,
        isOn ? accent : isDark ? '#262626' : '#F3F3F3',
        isOn ? accent : textSecondary
      );
      ctx.fillStyle = isOn ? (isDark ? '#101010' : '#FFFFFF') : textSecondary;
      ctx.beginPath();
      ctx.arc(isOn ? x + 29 : x + 11, pillY + 10, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = textPrimary;
      ctx.font = `400 12px ${FONT_FAMILY}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(isOn ? 'On' : 'Off', x + 50, pillY + 10);
      break;
    }

    case 'TabView': {
      fillAndStrokeRoundedRect(ctx, x, y, w, h, 6, isDark ? '#1B1B1B' : '#E8E8E8');
      const tabs =
        props.items && props.items.length > 0
          ? props.items
          : ['Overview.xaml', 'StorageMetrics.cs', 'AppManifest.json'];
      const activeIdx = typeof props.activeIndex === 'number' ? props.activeIndex : 0;
      let tabX = x + 8;
      tabs.forEach((tab, idx) => {
        const isActive = idx === activeIdx;
        const tabW = Math.min(180, Math.max(110, ctx.measureText(tab).width + 44));
        if (isActive) {
          fillAndStrokeRoundedRect(
            ctx,
            tabX,
            y + 5,
            tabW,
            h - 5,
            6,
            isDark ? '#2C2C2C' : '#FFFFFF',
            borderSubtle
          );
        }
        ctx.fillStyle = isActive ? textPrimary : textSecondary;
        ctx.font = `${isActive ? '600' : '400'} 12px ${FONT_FAMILY}`;
        ctx.textBaseline = 'middle';
        drawTruncatedText(ctx, tab, tabX + 12, y + h / 2 + 2, tabW - 24);
        tabX += tabW + 4;
      });
      break;
    }

    case 'InfoBar': {
      const variant = props.variant || 'Informational';
      const bgMap: Record<string, { light: string; dark: string; accent: string }> = {
        Informational: { light: '#F5F9FF', dark: '#1E2A38', accent: '#0067C0' },
        Success: { light: '#EFFAF1', dark: '#1D3022', accent: '#0F7B0F' },
        Warning: { light: '#FFF9EB', dark: '#332B17', accent: '#9D5D00' },
        Error: { light: '#FDF3F4', dark: '#381F21', accent: '#C42B1C' },
      };
      const tone = bgMap[variant] || bgMap.Informational;
      fillAndStrokeRoundedRect(
        ctx,
        x,
        y,
        w,
        h,
        8,
        isDark ? tone.dark : tone.light,
        borderSubtle
      );
      ctx.fillStyle = tone.accent;
      ctx.beginPath();
      ctx.arc(x + 20, y + h / 2, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = textPrimary;
      ctx.font = `600 12px ${FONT_FAMILY}`;
      ctx.textBaseline = 'middle';
      const title = props.text || 'Status Notification';
      ctx.fillText(title, x + 34, y + h / 2);
      const titleW = ctx.measureText(title).width;
      if (props.subtitle) {
        ctx.fillStyle = textSecondary;
        ctx.font = `400 12px ${FONT_FAMILY}`;
        drawTruncatedText(
          ctx,
          props.subtitle,
          x + 44 + titleW,
          y + h / 2,
          w - (56 + titleW)
        );
      }
      break;
    }

    case 'ListView': {
      fillAndStrokeRoundedRect(
        ctx,
        x,
        y,
        w,
        h,
        8,
        isDark ? '#272727' : '#FFFFFF',
        borderSubtle
      );
      let curY = y;
      if (props.text) {
        ctx.fillStyle = textPrimary;
        ctx.font = `600 12px ${FONT_FAMILY}`;
        ctx.textBaseline = 'middle';
        drawTruncatedText(ctx, props.text, x + 16, curY + 18, w - 90);
        curY += 36;
      }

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
            ];

      ctx.fillStyle = isDark ? '#222222' : '#F9F9F9';
      ctx.fillRect(x + 1, curY, w - 2, 28);
      const colW = (w - 32) / cols.length;
      ctx.fillStyle = textSecondary;
      ctx.font = `500 11px ${FONT_FAMILY}`;
      cols.forEach((col, cIdx) => {
        drawTruncatedText(ctx, col, x + 16 + cIdx * colW, curY + 14, colW - 8);
      });
      curY += 28;

      const activeIdx = typeof props.activeIndex === 'number' ? props.activeIndex : 0;
      rows.forEach((row, rIdx) => {
        const rowY = curY + rIdx * 34;
        if (rowY + 34 > y + h) return;
        const isSelected = rIdx === activeIdx;
        if (isSelected) {
          ctx.fillStyle = isDark ? '#333333' : '#F0F6FF';
          ctx.fillRect(x + 1, rowY, w - 2, 34);
          fillAndStrokeRoundedRect(ctx, x + 4, rowY + 6, 3, 22, 1.5, accent);
        }
        cols.forEach((_, cIdx) => {
          ctx.fillStyle = cIdx === 0 || isSelected ? textPrimary : textSecondary;
          ctx.font = `${cIdx === 0 ? '500' : '400'} 12px ${cIdx >= 3 ? MONO_FAMILY : FONT_FAMILY}`;
          drawTruncatedText(
            ctx,
            row[cIdx] ?? '—',
            x + 16 + cIdx * colW,
            rowY + 17,
            colW - 8
          );
        });
      });
      break;
    }
  }

  ctx.restore();
}

/**
 * Render a clean 2x retina PNG screenshot of the current Windows 11 window frame and trigger file download
 */
export function exportWindowFrameAsPng(
  screen: Screen,
  windowPreset: WindowPreset,
  canvasTheme: CanvasTheme
): string {
  const scale = 2;
  const width = windowPreset.width;
  const height = windowPreset.height;
  const isDark = canvasTheme === 'dark';

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.scale(scale, scale);

  // 1. Window Client Area Surface
  fillAndStrokeRoundedRect(
    ctx,
    0,
    0,
    width,
    height,
    12,
    isDark ? '#202020' : '#F3F3F3',
    isDark ? '#3A3A3A' : '#CCCCCC',
    1
  );

  // 2. Custom 36px Windows 11 Title Bar
  ctx.save();
  drawRoundedRect(ctx, 0, 0, width, height, 12);
  ctx.clip();

  ctx.fillStyle = isDark ? '#1C1C1C' : '#E9ECF1';
  ctx.fillRect(0, 0, width, TITLE_BAR_HEIGHT);
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
  ctx.beginPath();
  ctx.moveTo(0, TITLE_BAR_HEIGHT - 0.5);
  ctx.lineTo(width, TITLE_BAR_HEIGHT - 0.5);
  ctx.stroke();

  // Windows 11 App Icon (4-pane square)
  fillAndStrokeRoundedRect(ctx, 12, 10, 16, 16, 3, '#0067C0');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(14.5, 12.5, 4.5, 4.5);
  ctx.fillRect(21, 12.5, 4.5, 4.5);
  ctx.fillRect(14.5, 19, 4.5, 4.5);
  ctx.fillRect(21, 19, 4.5, 4.5);

  // Window Title Text
  ctx.fillStyle = isDark ? '#E5E5E5' : '#1A1A1A';
  ctx.font = `400 12px ${FONT_FAMILY}`;
  ctx.textBaseline = 'middle';
  drawTruncatedText(ctx, screen.windowTitle, 36, TITLE_BAR_HEIGHT / 2, width - 180);

  // Window Caption Buttons (Minimize —, Maximize □, Close ✕)
  ctx.strokeStyle = isDark ? '#D4D4D4' : '#404040';
  ctx.lineWidth = 1.25;
  // Minimize
  ctx.beginPath();
  ctx.moveTo(width - 115, 18);
  ctx.lineTo(width - 105, 18);
  ctx.stroke();
  // Maximize
  ctx.strokeRect(width - 71, 13, 10, 10);
  // Close
  ctx.beginPath();
  ctx.moveTo(width - 27, 13);
  ctx.lineTo(width - 17, 23);
  ctx.moveTo(width - 17, 13);
  ctx.lineTo(width - 27, 23);
  ctx.stroke();

  // 3. Render Sorted WinUI 3 Elements inside the Client Area (skip hidden elements)
  const sortedElements = [...screen.elements]
    .filter((el) => !el.hidden)
    .sort((a, b) => a.zIndex - b.zIndex);
  for (const el of sortedElements) {
    renderElementToCanvas(ctx, el, canvasTheme, screen);
  }

  ctx.restore();

  const dataUrl = canvas.toDataURL('image/png');
  const filename = `fluentdraft-${screen.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}.png`;

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  return filename;
}
