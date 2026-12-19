// Check the GIF block structure before asking the browser to decode any frames.
export function validAvatarGif(bytes: Uint8Array) {
  if (
    bytes.length < 14 ||
    bytes.length > 3145728 ||
    !/^GIF8[79]a$/.test(String.fromCharCode(...bytes.subarray(0, 6)))
  )
    return false;
  const word = (i: number) => Number(bytes[i]) + 256 * Number(bytes[i + 1]);
  const table = (flags = 0) => (flags & 128 ? 6 << (flags & 7) : 0);
  const width = word(6),
    height = word(8);
  if (!width || !height || Math.max(width, height) > 512) return false;
  let pos = 13 + table(bytes[10]),
    frames = 0;
  while (pos < bytes.length) {
    const kind = bytes[pos++];
    if (kind === 59) return frames > 0 && pos === bytes.length;
    if (kind === 33) pos++;
    else if (kind === 44) {
      if (
        ++frames > 120 ||
        !word(pos + 4) ||
        !word(pos + 6) ||
        word(pos) + word(pos + 4) > width ||
        word(pos + 2) + word(pos + 6) > height
      )
        return false;
      pos += 9 + table(bytes[pos + 8]);
      const bits = bytes[pos++];
      if (!bits || bits < 2 || bits > 8) return false;
    } else return false;
    while (pos < bytes.length) {
      const length = bytes[pos++];
      if (!length) break;
      pos += length;
    }
  }
  return false;
}
