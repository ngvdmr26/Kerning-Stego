export function bytesToBits(bytes: Uint8Array | number[]): number[] {
  const bits: number[] = [];
  for (const byte of bytes) {
    for (let i = 7; i >= 0; i--) bits.push((byte >> i) & 1);
  }
  return bits;
}

export function bitsToBytes(bits: number[], start = 0, count = bits.length - start): Uint8Array {
  const out = new Uint8Array(Math.ceil(count / 8));
  for (let i = 0; i < count; i++) {
    if (bits[start + i]) out[i >> 3] |= 0x80 >> (i & 7);
  }
  return out;
}

export function bitsToNumber(bits: number[], start: number, count: number): number {
  let value = 0;
  for (let i = 0; i < count; i++) {
    value = ((value << 1) | (bits[start + i] ? 1 : 0)) >>> 0;
  }
  return value >>> 0;
}

export function numberToBits(value: number, count: number): number[] {
  const out: number[] = new Array(count);
  for (let i = 0; i < count; i++) out[count - 1 - i] = (value >> i) & 1;
  return out;
}
