import { useEffect, useRef } from 'react';
import type { ELDLog } from '../types/trip';

interface Props {
  log: ELDLog;
  driverName?: string;
  carrierName?: string;
}

const STATUS_ROW: Record<string, number> = {
  OFF_DUTY: 0,
  SLEEPER_BERTH: 1,
  DRIVING: 2,
  ON_DUTY_NOT_DRIVING: 3,
};

const ROW_LABELS = ['1. Off Duty', '2. Sleeper Berth', '3. Driving', '4. On Duty\nNot Driving'];

const STATUS_COLORS: Record<string, string> = {
  OFF_DUTY: '#94a3b8',
  SLEEPER_BERTH: '#7c3aed',
  DRIVING: '#2563eb',
  ON_DUTY_NOT_DRIVING: '#16a34a',
};

const CANVAS_W = 1060;
const HEADER_H = 130;
const LEFT_W = 140;
const RIGHT_W = 80;
const GRID_W = CANVAS_W - LEFT_W - RIGHT_W;
const HOUR_W = GRID_W / 24;
const ROW_H = 52;
const GRID_H = ROW_H * 4;
const FOOTER_H = 140;
const CANVAS_H = HEADER_H + GRID_H + FOOTER_H;

function px(hour: number) {
  return LEFT_W + hour * HOUR_W;
}

function drawELD(canvas: HTMLCanvasElement, log: ELDLog, driverName: string, carrierName: string) {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // ── Background ─────────────────────────────────────────────────────────────
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // ── Header ─────────────────────────────────────────────────────────────────
  // Header background
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, 0, CANVAS_W, 40);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'center';
  ctx.fillText("DRIVER'S DAILY LOG  —  ELD RECORD OF DUTY STATUS", CANVAS_W / 2, 26);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 40, CANVAS_W, HEADER_H - 40);

  // Header info
  ctx.fillStyle = '#1e293b';
  ctx.textAlign = 'left';

  const col1 = 16, col2 = 380, col3 = 680;

  function headerField(label: string, value: string, x: number, y: number) {
    ctx.font = '10px Arial';
    ctx.fillStyle = '#64748b';
    ctx.fillText(label.toUpperCase(), x, y);
    ctx.font = 'bold 13px Arial';
    ctx.fillStyle = '#0f172a';
    ctx.fillText(value || '—', x, y + 16);
    // underline
    ctx.beginPath();
    ctx.moveTo(x, y + 20);
    ctx.lineTo(x + 220, y + 20);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }

  const dateObj = new Date(log.date + 'T12:00:00');
  const dateStr = dateObj.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  headerField('Date', dateStr, col1, 58);
  headerField('Driver Name', driverName || 'Driver', col2, 58);
  headerField('Carrier', carrierName || 'Carrier Name', col3, 58);

  headerField('Total Miles Driven Today', `${log.miles_driven} miles`, col1, 94);
  headerField('Vehicle License / Unit #', 'TRK-001', col2, 94);
  headerField('Co-Driver', 'None', col3, 94);

  // ── Hour labels ─────────────────────────────────────────────────────────────
  const gridTop = HEADER_H;
  const hourLabelY = gridTop - 6;

  // Hour header row background
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(LEFT_W, gridTop - 22, GRID_W, 22);
  ctx.fillRect(0, gridTop - 22, LEFT_W, 22);
  ctx.fillRect(LEFT_W + GRID_W, gridTop - 22, RIGHT_W, 22);

  ctx.font = 'bold 9px Arial';
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'center';

  const hourNames: Record<number, string> = {
    0: 'M', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6',
    7: '7', 8: '8', 9: '9', 10: '10', 11: '11', 12: 'N',
    13: '1', 14: '2', 15: '3', 16: '4', 17: '5', 18: '6',
    19: '7', 20: '8', 21: '9', 22: '10', 23: '11', 24: 'M'
  };

  for (let h = 0; h <= 24; h++) {
    const x = px(h);
    ctx.fillText(hourNames[h] || String(h), x, hourLabelY);
  }

  // "Midnight" / "Noon" labels
  ctx.font = '8px Arial';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText('Midnight', px(0), hourLabelY - 10);
  ctx.fillText('Noon', px(12), hourLabelY - 10);
  ctx.fillText('Midnight', px(24), hourLabelY - 10);

  // ── Grid rows ───────────────────────────────────────────────────────────────
  for (let row = 0; row < 4; row++) {
    const y = gridTop + row * ROW_H;
    const isShaded = row % 2 === 1;

    // Row background
    ctx.fillStyle = isShaded ? '#f8fafc' : '#ffffff';
    ctx.fillRect(LEFT_W, y, GRID_W, ROW_H);

    // Row label background
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, y, LEFT_W, ROW_H);

    // Row label text
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center';
    const lines = ROW_LABELS[row].split('\n');
    if (lines.length === 1) {
      ctx.fillText(lines[0], LEFT_W / 2, y + ROW_H / 2 + 4);
    } else {
      ctx.fillText(lines[0], LEFT_W / 2, y + ROW_H / 2 - 4);
      ctx.fillText(lines[1], LEFT_W / 2, y + ROW_H / 2 + 10);
    }

    // Quarter-hour tick marks
    for (let h = 0; h < 24; h++) {
      for (let q = 0; q < 4; q++) {
        const tickX = px(h + q * 0.25);
        const tickLen = q === 0 ? ROW_H : q === 2 ? 8 : 4;
        ctx.beginPath();
        ctx.moveTo(tickX, y);
        ctx.lineTo(tickX, y + tickLen);
        ctx.strokeStyle = q === 0 ? '#94a3b8' : '#cbd5e1';
        ctx.lineWidth = q === 0 ? 1 : 0.5;
        ctx.stroke();
      }
    }

    // Hour total column
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(LEFT_W + GRID_W, y, RIGHT_W, ROW_H);
  }

  // Outer border
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0, gridTop - 22, CANVAS_W, GRID_H + 22);

  // ── Draw status entries ────────────────────────────────────────────────────
  const sortedEntries = [...log.entries].sort((a, b) => a.start_hour - b.start_hour);

  // Draw filled blocks and connecting lines
  for (let i = 0; i < sortedEntries.length; i++) {
    const entry = sortedEntries[i];
    const row = STATUS_ROW[entry.status];
    if (row === undefined) continue;

    const startX = px(entry.start_hour);
    const endX = px(entry.end_hour);
    const midY = gridTop + row * ROW_H + ROW_H / 2;
    const color = STATUS_COLORS[entry.status] || '#64748b';

    // Horizontal line (thick status line)
    ctx.beginPath();
    ctx.moveTo(startX, midY);
    ctx.lineTo(endX, midY);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Shaded band above/below the line (fills the row)
    ctx.fillStyle = color + '18';
    ctx.fillRect(startX, gridTop + row * ROW_H + 1, endX - startX, ROW_H - 2);

    // Vertical connector from previous status to this one
    if (i > 0) {
      const prev = sortedEntries[i - 1];
      const prevRow = STATUS_ROW[prev.status];
      if (prevRow !== undefined && prevRow !== row) {
        const prevMidY = gridTop + prevRow * ROW_H + ROW_H / 2;
        ctx.beginPath();
        ctx.moveTo(startX, prevMidY);
        ctx.lineTo(startX, midY);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Start-of-entry tick
    ctx.beginPath();
    ctx.moveTo(startX, gridTop + row * ROW_H + 4);
    ctx.lineTo(startX, gridTop + row * ROW_H + ROW_H - 4);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ── Hour totals column ─────────────────────────────────────────────────────
  const statusOrder = ['OFF_DUTY', 'SLEEPER_BERTH', 'DRIVING', 'ON_DUTY_NOT_DRIVING'] as const;
  const totals = log.totals;

  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'center';
  statusOrder.forEach((s, row) => {
    const val = totals[s] || 0;
    const y = gridTop + row * ROW_H;
    ctx.fillStyle = STATUS_COLORS[s] || '#64748b';
    ctx.fillText(val.toFixed(1) + 'h', LEFT_W + GRID_W + RIGHT_W / 2, y + ROW_H / 2 + 5);
  });

  // "Hours" header
  ctx.font = 'bold 9px Arial';
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'center';
  ctx.fillText('HOURS', LEFT_W + GRID_W + RIGHT_W / 2, gridTop - 8);

  // ── Footer ─────────────────────────────────────────────────────────────────
  const footerY = HEADER_H + GRID_H + 12;

  // Summary boxes
  const boxes = [
    { label: 'Total Off Duty', value: `${totals.OFF_DUTY.toFixed(1)}h`, color: '#94a3b8' },
    { label: 'Total Sleeper', value: `${totals.SLEEPER_BERTH.toFixed(1)}h`, color: '#7c3aed' },
    { label: 'Total Driving', value: `${totals.DRIVING.toFixed(1)}h`, color: '#2563eb' },
    { label: 'On Duty (Not Driving)', value: `${totals.ON_DUTY_NOT_DRIVING.toFixed(1)}h`, color: '#16a34a' },
    { label: 'Miles Driven', value: `${log.miles_driven}`, color: '#0f172a' },
  ];

  const boxW = (CANVAS_W - 32) / boxes.length;
  boxes.forEach((box, i) => {
    const bx = 16 + i * boxW;
    ctx.fillStyle = box.color + '15';
    roundRect(ctx, bx, footerY, boxW - 8, 52, 6);
    ctx.fill();
    ctx.strokeStyle = box.color + '40';
    ctx.lineWidth = 1;
    roundRect(ctx, bx, footerY, boxW - 8, 52, 6);
    ctx.stroke();

    ctx.fillStyle = box.color;
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(box.value, bx + (boxW - 8) / 2, footerY + 28);

    ctx.fillStyle = '#64748b';
    ctx.font = '9px Arial';
    ctx.fillText(box.label.toUpperCase(), bx + (boxW - 8) / 2, footerY + 44);
  });

  // Remarks section
  const remarksY = footerY + 62;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(16, remarksY, CANVAS_W - 32, FOOTER_H - 74);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.strokeRect(16, remarksY, CANVAS_W - 32, FOOTER_H - 74);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 9px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('REMARKS / CHANGES IN DUTY STATUS', 24, remarksY + 14);

  ctx.font = '10px Arial';
  ctx.fillStyle = '#1e293b';
  let remarkX = 24;
  let remarkLine = remarksY + 28;
  const maxRemarksPerRow = 3;
  const remarkColW = (CANVAS_W - 48) / maxRemarksPerRow;

  log.remarks.forEach((r, i) => {
    const col = i % maxRemarksPerRow;
    const row = Math.floor(i / maxRemarksPerRow);
    const rx = remarkX + col * remarkColW;
    const ry = remarkLine + row * 22;

    if (ry + 22 > remarksY + FOOTER_H - 74) return;

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 9px Arial';
    ctx.fillText(r.time, rx, ry);

    ctx.fillStyle = '#1e293b';
    ctx.font = '10px Arial';
    const noteText = r.location ? `${r.note} — ${r.location}` : r.note;
    ctx.fillText(noteText.substring(0, 52), rx + 32, ry);
  });

  // ── Bottom border ───────────────────────────────────────────────────────────
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, CANVAS_H - 3);
  ctx.lineTo(CANVAS_W, CANVAS_H - 3);
  ctx.stroke();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export default function ELDLogSheet({ log, driverName, carrierName }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      drawELD(canvasRef.current, log, driverName || 'Driver', carrierName || 'Carrier');
    }
  }, [log, driverName, carrierName]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `ELD-Log-${log.date}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const dateObj = new Date(log.date + 'T12:00:00');
  const dateStr = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-semibold text-slate-800">{dateStr}</div>
          <div className="text-sm text-slate-500">
            {log.totals.DRIVING.toFixed(1)}h driving · {log.miles_driven} miles
          </div>
        </div>
        <button
          onClick={handleDownload}
          className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          Download PNG
        </button>
      </div>
      <div className="eld-canvas-wrapper">
        <canvas ref={canvasRef} style={{ display: 'block', maxWidth: '100%' }} />
      </div>
    </div>
  );
}
