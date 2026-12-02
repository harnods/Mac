// Client-side image compression. Resizes to a max dimension and re-encodes as
// JPEG so profile photos stay small and don't burden storage/bandwidth.
export async function compressImage(
  file: File,
  maxDim = 512,
  quality = 0.82,
  square = false,
): Promise<Blob> {
  // Read the intrinsic size first, then decode straight to the target size:
  // passing resizeWidth/resizeHeight (plus a crop rect for `square`) lets the
  // decoder downscale instead of materialising a full-resolution bitmap. A
  // 12MP phone photo is ~48MB of RGBA that way, which is enough to get the tab
  // killed on a mid-range Android ("This page couldn't load") before the form
  // is ever submitted.
  const { width: srcWidth, height: srcHeight } = await readImageSize(file);
  // For a square crop, first drop plain margins (a portrait pasted on a flat
  // background, letterbox bars) so the square is cut from the photo itself.
  const box = square ? await contentBox(file, srcWidth, srcHeight) : { x: 0, y: 0, w: srcWidth, h: srcHeight };
  const side = Math.min(box.w, box.h);
  const cropX = square ? box.x + Math.round((box.w - side) / 2) : 0;
  // Portraits: keep the top (the face) rather than the middle.
  const cropY = square ? box.y + (box.h > box.w ? Math.round((box.h - side) * 0.15) : Math.round((box.h - side) / 2)) : 0;
  const cropWidth = square ? side : srcWidth;
  const cropHeight = square ? side : srcHeight;

  const scale = Math.min(1, maxDim / Math.max(cropWidth, cropHeight));
  const width = Math.max(1, Math.round(cropWidth * scale));
  const height = Math.max(1, Math.round(cropHeight * scale));

  const bitmap = await createImageBitmap(file, cropX, cropY, cropWidth, cropHeight, {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: "high",
  });

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close?.();
    throw new Error("Canvas is not supported");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
  // Free the backing store right away instead of waiting for GC.
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error("Could not compress the image");
  return blob;
}

/** Intrinsic dimensions, without keeping a decoded copy of the image around. */
function readImageSize(file: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (!img.naturalWidth || !img.naturalHeight) reject(new Error("Could not read the image"));
      else resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the image"));
    };
    img.src = url;
  });
}

/**
 * The part of the image that isn't a plain margin: rows and columns at the
 * edges whose pixels nearly all match the corner colour are trimmed. Read
 * from a small copy, so it's cheap even for a phone photo.
 */
async function contentBox(file: Blob, srcWidth: number, srcHeight: number) {
  const full = { x: 0, y: 0, w: srcWidth, h: srcHeight };
  try {
    const scale = Math.min(1, 160 / Math.max(srcWidth, srcHeight));
    const w = Math.max(1, Math.round(srcWidth * scale));
    const h = Math.max(1, Math.round(srcHeight * scale));
    const bmp = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: "low" });
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return full;
    ctx.drawImage(bmp, 0, 0);
    bmp.close?.();
    const { data } = ctx.getImageData(0, 0, w, h);
    canvas.width = 0;
    canvas.height = 0;
    const px = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      return [data[i], data[i + 1], data[i + 2]];
    };
    const bg = px(0, 0);
    const isBg = (x: number, y: number) => {
      const [r, g, b] = px(x, y);
      return Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]) < 36;
    };
    // A line is margin when at least 97% of its pixels match the background.
    const rowPlain = (y: number) => {
      let n = 0;
      for (let x = 0; x < w; x++) if (isBg(x, y)) n++;
      return n / w >= 0.97;
    };
    const colPlain = (x: number) => {
      let n = 0;
      for (let y = 0; y < h; y++) if (isBg(x, y)) n++;
      return n / h >= 0.97;
    };
    let top = 0, bottom = h - 1, left = 0, right = w - 1;
    while (top < bottom && rowPlain(top)) top++;
    while (bottom > top && rowPlain(bottom)) bottom--;
    while (left < right && colPlain(left)) left++;
    while (right > left && colPlain(right)) right--;
    // Nothing (or almost nothing) left: keep the whole image.
    if (right - left < w * 0.2 || bottom - top < h * 0.2) return full;
    const k = 1 / scale;
    const x = Math.floor(left * k);
    const y = Math.floor(top * k);
    return {
      x,
      y,
      w: Math.min(srcWidth - x, Math.ceil((right - left + 1) * k)),
      h: Math.min(srcHeight - y, Math.ceil((bottom - top + 1) * k)),
    };
  } catch {
    return full;
  }
}

