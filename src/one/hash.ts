// Shared SHA-256 helpers (Web Crypto, browser- and Worker-safe). Output: lowercase hexadecimal.

/** Bytes → lowercase hexadecimal ("0a1b…"). */
export const toHex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');

/** SHA-256 of a UTF-8 string or of raw bytes, as 64 lowercase hex characters. */
export const sha256Hex = async (input: string | Uint8Array) =>
  toHex(await crypto.subtle.digest('SHA-256', (typeof input === 'string' ? new TextEncoder().encode(input) : input) as BufferSource));
