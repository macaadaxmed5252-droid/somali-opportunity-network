// Profile photos: open a chosen image, let the visitor place it in a circle, and store the
// result as a small square JPEG (a data: address, which the profile rules accept).
//
// The page's Content-Security-Policy allows images only from this site and from data:
// addresses, so a blob: address (URL.createObjectURL) cannot be loaded. Images are opened
// with createImageBitmap, which needs no address at all, or through a data: address.

export const PHOTO_SIZE = 256;
export const MAX_ZOOM = 4;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const MAX_DATA_LENGTH = 65536; // the profile store's limit for a photo
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

async function decodeImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

const sizeOf = (image) => ({
  width: image.naturalWidth ?? image.width,
  height: image.naturalHeight ?? image.height,
});

/** Opens a chosen file. Resolves to something a canvas can draw, with its size. */
export async function openPhoto(file) {
  // Some phones give no type for a photo: let the browser try it.
  if (file.type && !TYPES.includes(file.type))
    throw new Error("Choose a photo: JPEG, PNG, WebP, GIF or AVIF.");
  if (file.size > MAX_FILE_BYTES) throw new Error("Choose a photo smaller than 8 MB.");
  let image = null;
  if (typeof createImageBitmap === "function") {
    image = await createImageBitmap(file).catch(() => null);
  }
  if (!image) {
    image = await readAsDataUrl(file)
      .then(decodeImage)
      .catch(() => null);
  }
  if (!image) throw new Error("This photo could not be opened. Try a JPEG or PNG photo.");
  const { width, height } = sizeOf(image);
  if (!width || !height) throw new Error("This photo has no usable size.");
  if (width * height > MAX_PIXELS) throw new Error("Choose a photo smaller than 40 megapixels.");
  return { image, width, height };
}

/** Opens a stored photo (a data: JPEG) again, to adjust it. */
export async function openStoredPhoto(dataUrl) {
  const image = await decodeImage(dataUrl);
  const { width, height } = sizeOf(image);
  return { image, width, height };
}

/**
 * Where the photo sits in a square frame of `frame` pixels. `zoom` 1 fills the frame (the short
 * side fits), `x` and `y` move the photo's centre in frame pixels. The offsets are limited so
 * the photo always covers the whole frame.
 */
export function placement({ width, height }, { zoom, x, y }, frame) {
  const z = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const scale = (frame / Math.min(width, height)) * z;
  const drawW = width * scale;
  const drawH = height * scale;
  const maxX = (drawW - frame) / 2;
  const maxY = (drawH - frame) / 2;
  const cx = Math.min(maxX, Math.max(-maxX, x));
  const cy = Math.min(maxY, Math.max(-maxY, y));
  return {
    zoom: z,
    x: cx,
    y: cy,
    left: (frame - drawW) / 2 + cx,
    top: (frame - drawH) / 2 + cy,
    width: drawW,
    height: drawH,
  };
}

/** Draws the photo as placed in a frame of `frame` pixels onto a canvas of `size` pixels. */
export function drawPhoto(context, photo, view, frame, size) {
  const place = placement(photo, view, frame);
  const k = size / frame;
  // A JPEG has no transparency: transparent areas become white.
  context.fillStyle = "white";
  context.fillRect(0, 0, size, size);
  context.imageSmoothingQuality = "high";
  context.drawImage(photo.image, place.left * k, place.top * k, place.width * k, place.height * k);
}

/** The photo as placed, as a square JPEG data address the profile can keep. */
export function renderPhoto(photo, view, frame) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Photo editing is unavailable in this browser.");
  drawPhoto(context, photo, view, frame, PHOTO_SIZE);
  for (const quality of [0.82, 0.7, 0.55, 0.4]) {
    const data = canvas.toDataURL("image/jpeg", quality);
    if (data.startsWith("data:image/jpeg;base64,") && data.length <= MAX_DATA_LENGTH) return data;
  }
  throw new Error("The photo could not be made small enough. Try another photo.");
}
