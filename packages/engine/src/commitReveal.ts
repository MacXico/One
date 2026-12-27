import type { BowlInput, FieldPresetId, FielderCoord } from './types.js';

export interface BowlCommitPayload {
  commitHash: string; // 64-char lowercase hex SHA-256
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
}

export interface BowlRevealPayload {
  bowl: BowlInput;
  nonce: string; // >= 16 hex chars
}

function round6(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('BowlInput contains non-finite numeric value');
  }
  const rounded = Number(value.toFixed(6));
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Canonicalizes a BowlInput with keys in exact fixed order and rounded finite numbers.
 * Matches docs/CTO_ARCHITECTURE.md §5 verbatim.
 */
export function canonicalizeBowlInput(bowl: BowlInput): BowlInput {
  const base: BowlInput = {
    deliveryType: bowl.deliveryType,
    pitchX: round6(bowl.pitchX),
    pitchY: round6(bowl.pitchY),
    seamOrRevDial: round6(bowl.seamOrRevDial),
    paceEffort: round6(bowl.paceEffort),
    releaseTiming: round6(bowl.releaseTiming),
    aftertouchX: round6(bowl.aftertouchX),
    fieldPreset: bowl.fieldPreset,
  };

  if (bowl.customField !== undefined) {
    base.customField = bowl.customField
      .map((f) => ({
        id: f.id,
        label: f.label,
        x: round6(f.x),
        y: round6(f.y),
      }))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }

  return base;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += (bytes[i] as number).toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Generates a cryptographically strong hex nonce using Web Crypto API (browser + Node 20+).
 */
export function generateNonce(byteLength = 16): string {
  const safeLen = Math.max(8, Math.floor(byteLength));
  const bytes = new Uint8Array(safeLen);
  if (typeof globalThis.crypto?.getRandomValues !== 'function') {
    throw new Error('Web Crypto getRandomValues is unavailable in this runtime');
  }
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Computes lowercase 64-char SHA-256 hex digest using globalThis.crypto.subtle (zero node:* imports).
 */
export async function sha256Hex(message: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest !== 'function') {
    throw new Error('Web Crypto subtle.digest is unavailable in this runtime');
  }
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function isValidCommitHash(hash: string): boolean {
  return typeof hash === 'string' && /^[0-9a-f]{64}$/.test(hash);
}

function buildPreimage(bowl: BowlInput, nonce: string): string {
  return `pitchcraft-v1|${nonce}|${JSON.stringify(canonicalizeBowlInput(bowl))}`;
}

export async function createBowlCommit(
  bowl: BowlInput,
  nonce?: string
): Promise<{
  commit: BowlCommitPayload;
  reveal: BowlRevealPayload;
}> {
  const canonicalBowl = canonicalizeBowlInput(bowl);
  const finalNonce = nonce ?? generateNonce(16);
  if (typeof finalNonce !== 'string' || finalNonce.length < 16) {
    throw new Error('Commit nonce must be at least 16 characters');
  }
  const commitHash = await sha256Hex(buildPreimage(canonicalBowl, finalNonce));

  const commit: BowlCommitPayload = {
    commitHash,
    fieldPreset: canonicalBowl.fieldPreset,
    ...(canonicalBowl.customField ? { customField: canonicalBowl.customField } : {}),
  };

  const reveal: BowlRevealPayload = {
    bowl: canonicalBowl,
    nonce: finalNonce,
  };

  return { commit, reveal };
}

export async function verifyBowlReveal(
  commitHash: string,
  reveal: BowlRevealPayload
): Promise<boolean> {
  if (!isValidCommitHash(commitHash)) return false;
  if (!reveal || typeof reveal.nonce !== 'string' || reveal.nonce.length < 16) return false;
  try {
    const computed = await sha256Hex(buildPreimage(reveal.bowl, reveal.nonce));
    if (computed.length !== commitHash.length) return false;
    // Constant-time comparison
    let diff = 0;
    for (let i = 0; i < computed.length; i++) {
      diff |= computed.charCodeAt(i) ^ commitHash.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}
