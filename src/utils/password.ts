// Local offline password hashing helper using Web Crypto SHA-256 with random salt.
// Keeps zero plaintext passwords in localStorage or exported JSON backups.

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return toHex(bytes);
}

// Pure JS fallback hash (used only if SubtleCrypto is unavailable on insecure HTTP LAN URLs)
function fallbackDigest(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb:${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPasswordWithSalt(
  password: string,
  salt: string,
): Promise<string> {
  const payload = `${salt}:${password}`;
  if (
    typeof crypto !== 'undefined' &&
    crypto.subtle &&
    typeof crypto.subtle.digest === 'function'
  ) {
    const encoded = new TextEncoder().encode(payload);
    const buf = await crypto.subtle.digest('SHA-256', encoded);
    return `sha256:${toHex(new Uint8Array(buf))}`;
  }
  return fallbackDigest(payload);
}

export async function createPasswordRecord(
  password: string,
): Promise<{hash: string; salt: string}> {
  const salt = generateSalt();
  const hash = await hashPasswordWithSalt(password, salt);
  return {hash, salt};
}

export async function verifyPasswordRecord(
  password: string,
  salt?: string,
  expectedHash?: string,
): Promise<boolean> {
  if (!salt || !expectedHash) return false;
  const actual = await hashPasswordWithSalt(password, salt);
  return actual === expectedHash;
}
