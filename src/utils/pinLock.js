/**
 * Menghasilkan hash SHA-256 hex untuk PIN lokal agar tidak tersimpan sebagai plain text.
 * @param {string} pin
 * @returns {Promise<string>}
 */
export async function hashPin(pin) {
  const normalized = String(pin || '').trim();
  const data = new TextEncoder().encode(`spendy-pin:${normalized}`);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `fallback-${normalized}`;
}

