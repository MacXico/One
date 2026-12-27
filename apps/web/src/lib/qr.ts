/**
 * Pure TypeScript ISO/IEC 18004 Byte-mode QR Code SVG encoder (Error Correction Level L, Versions 1..20).
 * Zero external runtime dependencies — works completely offline in PWA/Capacitor and Vite builds.
 * Supports up to 858 UTF-8 bytes (Version 20-L), plenty for compressed WebRTC SDP payloads or room invites.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255]!;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j++) {
      next[j] = (next[j] ?? 0) ^ poly[j]!;
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i]! ^ res[0]!;
    for (let j = 0; j < eccLen - 1; j++) {
      res[j] = res[j + 1]!;
    }
    res[eccLen - 1] = 0;
    for (let j = 0; j < eccLen; j++) {
      res[j] = res[j]! ^ gfMul(gen[j + 1]!, factor);
    }
  }
  return res;
}

interface VersionSpec {
  version: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocksG1: number;
  dataG1: number;
  blocksG2: number;
  dataG2: number;
  alignment: number[];
}

// Level L table for Versions 1..20 (ISO/IEC 18004 Table 9 & Annex E)
const VERSION_SPECS_L: readonly VersionSpec[] = [
  { version: 1, dataCodewords: 19, ecPerBlock: 7, blocksG1: 1, dataG1: 19, blocksG2: 0, dataG2: 0, alignment: [] },
  { version: 2, dataCodewords: 34, ecPerBlock: 10, blocksG1: 1, dataG1: 34, blocksG2: 0, dataG2: 0, alignment: [6, 18] },
  { version: 3, dataCodewords: 55, ecPerBlock: 15, blocksG1: 1, dataG1: 55, blocksG2: 0, dataG2: 0, alignment: [6, 22] },
  { version: 4, dataCodewords: 80, ecPerBlock: 20, blocksG1: 1, dataG1: 80, blocksG2: 0, dataG2: 0, alignment: [6, 26] },
  { version: 5, dataCodewords: 108, ecPerBlock: 26, blocksG1: 1, dataG1: 108, blocksG2: 0, dataG2: 0, alignment: [6, 30] },
  { version: 6, dataCodewords: 136, ecPerBlock: 18, blocksG1: 2, dataG1: 68, blocksG2: 0, dataG2: 0, alignment: [6, 34] },
  { version: 7, dataCodewords: 156, ecPerBlock: 20, blocksG1: 2, dataG1: 78, blocksG2: 0, dataG2: 0, alignment: [6, 22, 38] },
  { version: 8, dataCodewords: 194, ecPerBlock: 24, blocksG1: 2, dataG1: 97, blocksG2: 0, dataG2: 0, alignment: [6, 24, 42] },
  { version: 9, dataCodewords: 232, ecPerBlock: 30, blocksG1: 2, dataG1: 116, blocksG2: 0, dataG2: 0, alignment: [6, 26, 46] },
  { version: 10, dataCodewords: 274, ecPerBlock: 18, blocksG1: 2, dataG1: 68, blocksG2: 2, dataG2: 69, alignment: [6, 28, 50] },
  { version: 11, dataCodewords: 324, ecPerBlock: 20, blocksG1: 4, dataG1: 81, blocksG2: 0, dataG2: 0, alignment: [6, 30, 54] },
  { version: 12, dataCodewords: 370, ecPerBlock: 24, blocksG1: 2, dataG1: 92, blocksG2: 2, dataG2: 93, alignment: [6, 32, 58] },
  { version: 13, dataCodewords: 428, ecPerBlock: 26, blocksG1: 4, dataG1: 107, blocksG2: 0, dataG2: 0, alignment: [6, 34, 62] },
  { version: 14, dataCodewords: 461, ecPerBlock: 30, blocksG1: 3, dataG1: 115, blocksG2: 1, dataG2: 116, alignment: [6, 26, 46, 66] },
  { version: 15, dataCodewords: 523, ecPerBlock: 22, blocksG1: 5, dataG1: 87, blocksG2: 1, dataG2: 88, alignment: [6, 26, 48, 70] },
  { version: 16, dataCodewords: 589, ecPerBlock: 24, blocksG1: 5, dataG1: 98, blocksG2: 1, dataG2: 99, alignment: [6, 26, 50, 74] },
  { version: 17, dataCodewords: 647, ecPerBlock: 28, blocksG1: 1, dataG1: 107, blocksG2: 5, dataG2: 108, alignment: [6, 30, 54, 78] },
  { version: 18, dataCodewords: 721, ecPerBlock: 30, blocksG1: 5, dataG1: 120, blocksG2: 1, dataG2: 121, alignment: [6, 30, 56, 82] },
  { version: 19, dataCodewords: 795, ecPerBlock: 28, blocksG1: 3, dataG1: 113, blocksG2: 4, dataG2: 114, alignment: [6, 30, 58, 86] },
  { version: 20, dataCodewords: 861, ecPerBlock: 28, blocksG1: 3, dataG1: 107, blocksG2: 5, dataG2: 108, alignment: [6, 34, 62, 90] },
];

// BCH(15,5) format strings for Level L (01) and masks 0..7
const FORMAT_BITS_L: readonly number[] = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
];

// BCH(18,6) version strings for versions 7..20
const VERSION_BITS: Readonly<Record<number, number>> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
  11: 0x0bbf6,
  12: 0x0c762,
  13: 0x0d847,
  14: 0x0e60d,
  15: 0x0f928,
  16: 0x10b78,
  17: 0x1145d,
  18: 0x12a17,
  19: 0x13532,
  20: 0x149a6,
};

function selectVersion(byteLen: number): VersionSpec {
  for (const spec of VERSION_SPECS_L) {
    const countBits = spec.version <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + byteLen * 8;
    if (neededBits <= spec.dataCodewords * 8) {
      return spec;
    }
  }
  return VERSION_SPECS_L[VERSION_SPECS_L.length - 1]!;
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const countBits = spec.version <= 9 ? 8 : 16;
  const maxBytes = Math.floor((spec.dataCodewords * 8 - 4 - countBits) / 8);
  const clipped = bytes.length > maxBytes ? bytes.subarray(0, maxBytes) : bytes;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(clipped.length, countBits);
  for (let i = 0; i < clipped.length; i++) {
    pushBits(clipped[i]!, 8);
  }

  const totalBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, totalBits - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const out = new Uint8Array(spec.dataCodewords);
  let idx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | (bits[i + j] ?? 0);
    out[idx++] = b;
  }

  const pads = [0xec, 0x11];
  let p = 0;
  while (idx < spec.dataCodewords) {
    out[idx++] = pads[p % 2]!;
    p++;
  }
  return out;
}

function interleaveCodewords(data: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < spec.blocksG1; i++) {
    const block = data.subarray(offset, offset + spec.dataG1);
    offset += spec.dataG1;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEcc(block, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.blocksG2; i++) {
    const block = data.subarray(offset, offset + spec.dataG2);
    offset += spec.dataG2;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEcc(block, spec.ecPerBlock));
  }

  const total = spec.dataCodewords + (spec.blocksG1 + spec.blocksG2) * spec.ecPerBlock;
  const result = new Uint8Array(total);
  let pos = 0;
  const maxData = Math.max(spec.dataG1, spec.dataG2);
  for (let col = 0; col < maxData; col++) {
    for (const block of dataBlocks) {
      if (col < block.length) result[pos++] = block[col]!;
    }
  }
  for (let col = 0; col < spec.ecPerBlock; col++) {
    for (const block of ecBlocks) {
      result[pos++] = block[col]!;
    }
  }
  return result;
}

function placeFinder(grid: number[][], reserved: boolean[][], r0: number, c0: number): void {
  const n = grid.length;
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = r0 + dr;
      const c = c0 + dc;
      if (r < 0 || r >= n || c < 0 || c >= n) continue;
      reserved[r]![c] = true;
      if (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) {
        const dark =
          dr === 0 ||
          dr === 6 ||
          dc === 0 ||
          dc === 6 ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
        grid[r]![c] = dark ? 1 : 0;
      } else {
        grid[r]![c] = 0;
      }
    }
  }
}

function placeAlignment(grid: number[][], reserved: boolean[][], cr: number, cc: number): void {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const r = cr + dr;
      const c = cc + dc;
      reserved[r]![c] = true;
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      grid[r]![c] = dist === 2 || dist === 0 ? 1 : 0;
    }
  }
}

function applyFormatAndVersion(grid: number[][], version: number, mask: number): void {
  const n = grid.length;
  const f = FORMAT_BITS_L[mask]!;
  const bit = (i: number) => (f >>> i) & 1;

  for (let i = 0; i <= 5; i++) grid[8]![i] = bit(14 - i);
  grid[8]![7] = bit(8);
  grid[8]![8] = bit(7);
  grid[7]![8] = bit(6);
  for (let i = 0; i <= 5; i++) grid[5 - i]![8] = bit(5 - i);

  for (let i = 0; i <= 6; i++) grid[n - 1 - i]![8] = bit(14 - i);
  for (let i = 0; i <= 7; i++) grid[8]![n - 8 + i] = bit(7 - i);

  if (version >= 7) {
    const vBits = VERSION_BITS[version] ?? 0;
    for (let i = 0; i < 18; i++) {
      const val = (vBits >>> i) & 1;
      const a = n - 11 + (i % 3);
      const b = Math.floor(i / 3);
      grid[a]![b] = val;
      grid[b]![a] = val;
    }
  }
}

function maskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function scorePenalty(grid: number[][]): number {
  const n = grid.length;
  let penalty = 0;
  // Run length checks
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (grid[r]![c] === grid[r]![c - 1]) {
        run++;
        if (run === 5) penalty += 3;
        else if (run > 5) penalty += 1;
      } else {
        run = 1;
      }
    }
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (grid[r]![c] === grid[r - 1]![c]) {
        run++;
        if (run === 5) penalty += 3;
        else if (run > 5) penalty += 1;
      } else {
        run = 1;
      }
    }
  }
  // 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r]![c];
      if (v === grid[r]![c + 1] && v === grid[r + 1]![c] && v === grid[r + 1]![c + 1]) {
        penalty += 3;
      }
    }
  }
  return penalty;
}

export interface QrMatrixResult {
  size: number;
  version: number;
  modules: boolean[][];
  truncated: boolean;
}

export function encodeQrMatrix(text: string): QrMatrixResult {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(text);
  const spec = selectVersion(bytes.length);
  const countBits = spec.version <= 9 ? 8 : 16;
  const maxBytes = Math.floor((spec.dataCodewords * 8 - 4 - countBits) / 8);
  const truncated = bytes.length > maxBytes;

  const size = spec.version * 4 + 17;
  const baseGrid: number[][] = Array.from({ length: size }, () => Array<number>(size).fill(0));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  placeFinder(baseGrid, reserved, 0, 0);
  placeFinder(baseGrid, reserved, 0, size - 7);
  placeFinder(baseGrid, reserved, size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const val = i % 2 === 0 ? 1 : 0;
    baseGrid[6]![i] = val;
    reserved[6]![i] = true;
    baseGrid[i]![6] = val;
    reserved[i]![6] = true;
  }

  // Alignment patterns
  const pos = spec.alignment;
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      const cr = pos[i]!;
      const cc = pos[j]!;
      if (reserved[cr]![cc]) continue;
      placeAlignment(baseGrid, reserved, cr, cc);
    }
  }

  // Dark module
  baseGrid[4 * spec.version + 9]![8] = 1;
  reserved[4 * spec.version + 9]![8] = true;

  // Reserve format info
  for (let i = 0; i <= 8; i++) {
    if (!reserved[8]![i]) reserved[8]![i] = true;
    if (!reserved[i]![8]) reserved[i]![8] = true;
  }
  for (let i = 0; i <= 7; i++) {
    reserved[size - 1 - i]![8] = true;
    reserved[8]![size - 8 + i] = true;
  }
  if (spec.version >= 7) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        reserved[size - 11 + j]![i] = true;
        reserved[i]![size - 11 + j] = true;
      }
    }
  }

  const data = encodeDataCodewords(bytes, spec);
  const fullStream = interleaveCodewords(data, spec);

  // Place data bits in zig-zag columns
  let bitIdx = 0;
  const totalStreamBits = fullStream.length * 8;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (reserved[r]![c]) continue;
        const bit =
          bitIdx < totalStreamBits
            ? (fullStream[bitIdx >>> 3]! >>> (7 - (bitIdx & 7))) & 1
            : 0;
        baseGrid[r]![c] = bit;
        bitIdx++;
      }
    }
    upward = !upward;
  }

  let bestMask = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestGrid = baseGrid;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseGrid.map((row, r) =>
      row.map((val, c) => (reserved[r]![c] ? val : maskBit(mask, r, c) ? val ^ 1 : val))
    );
    applyFormatAndVersion(candidate, spec.version, mask);
    const sc = scorePenalty(candidate);
    if (sc < bestScore) {
      bestScore = sc;
      bestMask = mask;
      bestGrid = candidate;
    }
  }
  void bestMask;

  return {
    size,
    version: spec.version,
    truncated,
    modules: bestGrid.map((row) => row.map((v) => v === 1)),
  };
}

export function buildQrSvgPath(text: string, margin = 2): {
  viewBox: string;
  path: string;
  version: number;
  truncated: boolean;
} {
  const { size, version, modules, truncated } = encodeQrMatrix(text);
  const parts: string[] = [];
  for (let r = 0; r < size; r++) {
    const row = modules[r]!;
    for (let c = 0; c < size; c++) {
      if (row[c]) {
        parts.push(`M${c + margin},${r + margin}h1v1h-1z`);
      }
    }
  }
  const total = size + margin * 2;
  return {
    viewBox: `0 0 ${total} ${total}`,
    path: parts.join(''),
    version,
    truncated,
  };
}
