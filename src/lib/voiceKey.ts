/** The file name of a recorded line: a hash of its exact text (64-bit FNV-1a, base 36). Shared by the game and the recorder. */
export function voiceKey(text: string): string {
  const s = text.trim().replace(/\s+/g, ' ');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x01000193 ^ 0x2f) >>> 0;
  }
  return h1.toString(36).padStart(7, '0') + h2.toString(36).padStart(7, '0');
}
