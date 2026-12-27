/**
 * Pure-JS QR Code SVG Renderer (Zero native dependency — 100% Expo Go safe)
 * Encodes UTF-8 Byte Mode payload using QR Version 4-L (33x33, up to 78 bytes,
 * 20 ECC codewords via GF(256) Reed-Solomon, mask 0).
 */
import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(dataBytes, eccLen) {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(dataBytes.length + eccLen);
  res.set(dataBytes, 0);
  for (let i = 0; i < dataBytes.length; i += 1) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return Array.from(res.slice(dataBytes.length));
}

function toUtf8Bytes(str) {
  const bytes = [];
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return bytes;
}

export function encodeQrMatrixV4L(payload) {
  const VERSION_SIZE = 33; // Version 4: 17 + 4*4 = 33
  const DATA_CODEWORDS = 80;
  const ECC_CODEWORDS = 20;

  const rawBytes = toUtf8Bytes(payload).slice(0, 78);
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(rawBytes.length, 8);
  rawBytes.forEach((b) => pushBits(b, 8));
  pushBits(0, Math.min(4, DATA_CODEWORDS * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i + j];
    data.push(b);
  }
  const pad = [0xec, 0x11];
  let pi = 0;
  while (data.length < DATA_CODEWORDS) {
    data.push(pad[pi % 2]);
    pi += 1;
  }

  const ecc = rsComputeEcc(data, ECC_CODEWORDS);
  const codewords = data.concat(ecc);
  const stream = [];
  codewords.forEach((cw) => {
    for (let i = 7; i >= 0; i -= 1) stream.push((cw >> i) & 1);
  });

  const grid = Array.from({ length: VERSION_SIZE }, () => new Array(VERSION_SIZE).fill(null));
  const reserved = Array.from({ length: VERSION_SIZE }, () => new Array(VERSION_SIZE).fill(false));

  const setModule = (r, c, val, lock = true) => {
    if (r < 0 || c < 0 || r >= VERSION_SIZE || c >= VERSION_SIZE) return;
    grid[r][c] = val ? 1 : 0;
    if (lock) reserved[r][c] = true;
  };

  const drawFinder = (top, left) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || cc < 0 || rr >= VERSION_SIZE || cc >= VERSION_SIZE) continue;
        const isDark =
          r >= 0 && r <= 6 && c >= 0 && c <= 6 &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setModule(rr, cc, isDark, true);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, VERSION_SIZE - 7);
  drawFinder(VERSION_SIZE - 7, 0);

  // Alignment pattern for Version 4 at (26, 26)
  const ar = 26;
  const ac = 26;
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
      setModule(ar + dr, ac + dc, dark, true);
    }
  }

  // Timing patterns
  for (let i = 8; i < VERSION_SIZE - 8; i += 1) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }

  // Dark module
  setModule(VERSION_SIZE - 8, 8, true, true);

  // Reserve format info cells
  for (let i = 0; i < 9; i += 1) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][VERSION_SIZE - 1 - i] = true;
    reserved[VERSION_SIZE - 1 - i][8] = true;
  }

  // Place data bits (zigzag right-to-left)
  let bitIdx = 0;
  let upward = true;
  for (let right = VERSION_SIZE - 1; right > 0; right -= 2) {
    if (right === 6) right -= 1;
    for (let step = 0; step < VERSION_SIZE; step += 1) {
      const row = upward ? VERSION_SIZE - 1 - step : step;
      for (let dx = 0; dx < 2; dx += 1) {
        const col = right - dx;
        if (!reserved[row][col]) {
          const bit = bitIdx < stream.length ? stream[bitIdx] : 0;
          bitIdx += 1;
          const masked = (row + col) % 2 === 0 ? bit ^ 1 : bit;
          grid[row][col] = masked;
        }
      }
    }
    upward = !upward;
  }

  // Format info for EC Level L (01) + Mask 0 (000) -> 0b111011111000100
  const FORMAT_L_M0 = 0b111011111000100;
  for (let i = 0; i < 15; i += 1) {
    const bit = ((FORMAT_L_M0 >> i) & 1) === 1;
    if (i < 6) setModule(i, 8, bit, true);
    else if (i < 8) setModule(i + 1, 8, bit, true);
    else setModule(VERSION_SIZE - 15 + i, 8, bit, true);

    if (i < 8) setModule(8, VERSION_SIZE - 1 - i, bit, true);
    else if (i < 9) setModule(8, 15 - i, bit, true);
    else setModule(8, 14 - i, bit, true);
  }

  return grid;
}

export default function PairingQrCode({ value, size = 196, color = '#111827', bg = '#FFFFFF' }) {
  const matrix = useMemo(() => encodeQrMatrixV4L(value), [value]);
  const count = matrix.length;
  const quiet = 2;
  const total = count + quiet * 2;
  const cell = size / total;

  return (
    <View style={{ padding: 10, borderRadius: 18, backgroundColor: bg }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect x="0" y="0" width={size} height={size} fill={bg} />
        {matrix.map((row, r) =>
          row.map((val, c) =>
            val === 1 ? (
              <Rect
                key={`${r}-${c}`}
                x={(c + quiet) * cell}
                y={(r + quiet) * cell}
                width={cell + 0.2}
                height={cell + 0.2}
                fill={color}
              />
            ) : null
          )
        )}
      </Svg>
    </View>
  );
}
