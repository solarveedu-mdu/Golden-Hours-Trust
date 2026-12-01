import { randomBytes } from 'node:crypto';

// Crockford-style alphabet without ambiguous characters (0/O, 1/I/L).
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** Cryptographically random, unguessable code (≈ 49 bits for length 10). */
export function randomCode(length = 10): string {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i]! % ALPHABET.length];
  return out;
}

export type ReferenceKind = 'DON' | 'VOL' | 'EVT' | 'ENQ';

/** Public reference IDs, e.g. GHT-DON-7K3M9Q2XWP */
export const referenceId = (kind: ReferenceKind) => `GHT-${kind}-${randomCode(10)}`;

export const token = (bytes = 24) => randomBytes(bytes).toString('hex');
