/**
 * A screenshot as its pixels, for the specs that read what a page paints (theme.spec.ts, cards.spec.ts).
 */
import { inflateSync } from 'node:zlib';

export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly channels: number;
  readonly data: Buffer;
}

/** A PNG as its pixels: eight bits a channel, with or without transparency, not interlaced, as a browser saves a screenshot. */
export function pixelsOf(file: Buffer): Picture {
  let width = 0;
  let height = 0;
  let channels = 0;
  const packed: Buffer[] = [];
  for (let at = 8; at < file.length; ) {
    const length = file.readUInt32BE(at);
    const name = file.toString('latin1', at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + length);
    if (name === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      channels = body[9] === 6 ? 4 : body[9] === 2 ? 3 : 0;
      if (body[8] !== 8 || channels === 0 || body[12] !== 0) throw new Error(`a PNG of a kind this test does not read: depth ${body[8]}, colour type ${body[9]}, interlace ${body[12]}`);
    } else if (name === 'IDAT') packed.push(body);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(packed));
  const stride = width * channels;
  const data = Buffer.alloc(stride * height);
  for (let row = 0; row < height; row += 1) {
    const filter = raw[row * (stride + 1)]!;
    const from = row * (stride + 1) + 1;
    const to = row * stride;
    for (let at = 0; at < stride; at += 1) {
      const left = at >= channels ? data[to + at - channels]! : 0;
      const up = row > 0 ? data[to + at - stride]! : 0;
      const upLeft = row > 0 && at >= channels ? data[to + at - stride - channels]! : 0;
      let value = raw[from + at]!;
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) {
        const guess = left + up - upLeft;
        const [byLeft, byUp, byUpLeft] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - upLeft)];
        value += byLeft <= byUp && byLeft <= byUpLeft ? left : byUp <= byUpLeft ? up : upLeft;
      }
      data[to + at] = value & 255;
    }
  }
  return { width, height, channels, data };
}
