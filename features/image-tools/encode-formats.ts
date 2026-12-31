function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function writeCode(bytes: number[], code: number, size: number, bitState: { value: number; count: number }) {
  bitState.value |= code << bitState.count;
  bitState.count += size;
  while (bitState.count >= 8) {
    bytes.push(bitState.value & 0xff);
    bitState.value >>>= 8;
    bitState.count -= 8;
  }
}

export function encodeGif(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  quality: number
): Blob {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 65_535 || height > 65_535) {
    throw new Error("GIF dimensions must be between 1 and 65,535 pixels.");
  }
  if (pixels.length !== width * height * 4) throw new Error("The GIF pixel data does not match its dimensions.");

  const colorBits = clamp(Math.round(4 + clamp(quality, 10, 100) / 100 * 4), 4, 8);
  const paletteSize = 1 << colorBits;
  const redBits = Math.ceil(colorBits / 3);
  const greenBits = Math.ceil((colorBits - redBits) / 2);
  const blueBits = colorBits - redBits - greenBits;
  const redLevels = 1 << redBits;
  const greenLevels = 1 << greenBits;
  const blueLevels = 1 << blueBits;
  const colorMax = paletteSize - 2;
  const palette = new Uint8Array(paletteSize * 3);
  const colors = Math.max(1, paletteSize - 2);

  for (let index = 1; index < paletteSize; index += 1) {
    const packed = Math.round((index - 1) * (paletteSize - 1) / colors);
    const blue = packed & (blueLevels - 1);
    const green = (packed >> blueBits) & (greenLevels - 1);
    const red = packed >> (blueBits + greenBits);
    const offset = index * 3;
    palette[offset] = Math.round(red / (redLevels - 1) * 255);
    palette[offset + 1] = Math.round(green / (greenLevels - 1) * 255);
    palette[offset + 2] = Math.round(blue / (blueLevels - 1) * 255);
  }

  const hasTransparency = pixels.some((_, index) => index % 4 === 3 && pixels[index] < 128);
  const indices = new Uint8Array(width * height);
  for (let pixel = 0; pixel < indices.length; pixel += 1) {
    const offset = pixel * 4;
    if (pixels[offset + 3] < 128) {
      indices[pixel] = 0;
      continue;
    }
    const red = Math.round(pixels[offset] / 255 * (redLevels - 1));
    const green = Math.round(pixels[offset + 1] / 255 * (greenLevels - 1));
    const blue = Math.round(pixels[offset + 2] / 255 * (blueLevels - 1));
    const packed = (red << (greenBits + blueBits)) | (green << blueBits) | blue;
    indices[pixel] = clamp(1 + Math.round(packed / (paletteSize - 1) * colorMax), 1, paletteSize - 1);
  }

  const minCodeSize = Math.max(2, colorBits);
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  const dictionary = new Map<number, number>();
  const lzw: number[] = [];
  const bitState = { value: 0, count: 0 };
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  let prefix = indices[0];
  writeCode(lzw, clearCode, codeSize, bitState);

  for (let index = 1; index < indices.length; index += 1) {
    const next = indices[index];
    const key = (prefix << 8) | next;
    const existing = dictionary.get(key);
    if (existing !== undefined) {
      prefix = existing;
      continue;
    }

    writeCode(lzw, prefix, codeSize, bitState);
    if (nextCode < 4096) {
      dictionary.set(key, nextCode);
      nextCode += 1;
      if (nextCode > 1 << codeSize && codeSize < 12) codeSize += 1;
    } else {
      writeCode(lzw, clearCode, codeSize, bitState);
      dictionary.clear();
      codeSize = minCodeSize + 1;
      nextCode = endCode + 1;
    }
    prefix = next;
  }
  writeCode(lzw, prefix, codeSize, bitState);
  writeCode(lzw, endCode, codeSize, bitState);
  if (bitState.count > 0) lzw.push(bitState.value & 0xff);

  const output = new Uint8Array(13 + palette.length + 8 + 10 + 1 + lzw.length + Math.ceil(lzw.length / 255) + 2);
  let cursor = 0;
  const writeByte = (value: number) => { output[cursor++] = value; };
  const writeWord = (value: number) => { writeByte(value & 0xff); writeByte(value >> 8); };
  for (const char of "GIF89a") writeByte(char.charCodeAt(0));
  writeWord(width);
  writeWord(height);
  writeByte(0x80 | (7 << 4) | (colorBits - 1));
  writeByte(0);
  writeByte(0);
  output.set(palette, cursor);
  cursor += palette.length;
  writeByte(0x21);
  writeByte(0xf9);
  writeByte(4);
  writeByte(hasTransparency ? 1 : 0);
  writeWord(0);
  writeByte(0);
  writeByte(0);
  writeByte(0x2c);
  writeWord(0);
  writeWord(0);
  writeWord(width);
  writeWord(height);
  writeByte(0);
  writeByte(minCodeSize);
  for (let index = 0; index < lzw.length; index += 255) {
    const count = Math.min(255, lzw.length - index);
    writeByte(count);
    output.set(lzw.slice(index, index + count), cursor);
    cursor += count;
  }
  writeByte(0);
  writeByte(0x3b);

  return new Blob([output.subarray(0, cursor)], { type: "image/gif" });
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The SVG image data could not be encoded."));
    reader.onload = () => {
      if (typeof reader.result !== "string") reject(new Error("The SVG image data could not be encoded."));
      else resolve(reader.result);
    };
    reader.readAsDataURL(blob);
  });
}

export function createSvgImage(dataUrl: string, width: number, height: number): Blob {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image width="${width}" height="${height}" href="${dataUrl}"/></svg>`;
  return new Blob([svg], { type: "image/svg+xml" });
}
