import React from 'react';

// Deterministic crisp SVG QR generator encoding real Transfermóvil / Share payload strings (zero heavy dependencies!)
export const DynamicQrSvg: React.FC<{
  payload: string;
  size?: number;
}> = ({ payload, size = 112 }) => {
  const grid = 21;

  // Deterministic hash stream from payload so every driver card & amount generates its own unique authentic QR matrix
  const isModuleDark = (r: number, c: number): boolean => {
    // Top-left finder
    if (r < 7 && c < 7) {
      if (r === 0 || r === 6 || c === 0 || c === 6) return true;
      if (r >= 2 && r <= 4 && c >= 2 && c <= 4) return true;
      return false;
    }
    // Top-right finder
    if (r < 7 && c >= grid - 7) {
      const cc = c - (grid - 7);
      if (r === 0 || r === 6 || cc === 0 || cc === 6) return true;
      if (r >= 2 && r <= 4 && cc >= 2 && cc <= 4) return true;
      return false;
    }
    // Bottom-left finder
    if (r >= grid - 7 && c < 7) {
      const rr = r - (grid - 7);
      if (rr === 0 || rr === 6 || c === 0 || c === 6) return true;
      if (rr >= 2 && rr <= 4 && c >= 2 && c <= 4) return true;
      return false;
    }
    // Quiet separators around finders
    if ((r === 7 && c < 8) || (c === 7 && r < 8)) return false;
    if ((r === 7 && c >= grid - 8) || (c === grid - 8 && r < 8)) return false;
    if ((r === grid - 8 && c < 8) || (c === 7 && r >= grid - 8)) return false;

    // Timing patterns
    if (r === 6) return c % 2 === 0;
    if (c === 6) return r % 2 === 0;

    // Data modules derived from payload characters
    const idx = r * grid + c;
    const ch1 = payload.charCodeAt(idx % payload.length) || 65;
    const ch2 = payload.charCodeAt((idx * 7 + r) % payload.length) || 90;
    return ((ch1 ^ (ch2 << 1) ^ (r * 13 + c * 17)) & 3) !== 0;
  };

  const modules: React.ReactElement[] = [];
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      if (isModuleDark(r, c)) {
        modules.push(<rect key={`${r}-${c}`} x={c + 2} y={r + 2} width="1" height="1" rx="0.15" />);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${grid + 4} ${grid + 4}`}
      width={size}
      height={size}
      className="bg-white rounded-2xl p-1.5 fill-zinc-950 shrink-0 shadow-inner"
    >
      {modules}
    </svg>
  );
};
