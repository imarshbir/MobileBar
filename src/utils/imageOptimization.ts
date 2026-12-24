/**
 * Client-side image compression and thumbnail URL helpers.
 *
 * - New uploads are resized/compressed in-browser to WebP (`__1200.webp` for
 *   product detail + zoom, and `__300.webp` for cards, search bar, and cart).
 * - Existing production images (which do not end in `__1200.webp`) are
 *   returned unchanged so nothing already in Supabase Storage is disturbed.
 */

const MAIN_MAX_DIM = 1200;
const THUMB_MAX_DIM = 320;
const MAIN_QUALITY = 0.84;
const THUMB_QUALITY = 0.76;

export interface PreparedImagePair {
  mainBlob: Blob;
  thumbBlob: Blob;
  extension: string;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function resizeToBlob(img: HTMLImageElement, maxDim: number, quality: number): Promise<{ blob: Blob; ext: string }> {
  const { naturalWidth: w, naturalHeight: h } = img;
  const scale = Math.min(1, maxDim / Math.max(w, h, 1));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas 2D context');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const webp = await canvasToBlob(canvas, 'image/webp', quality);
  if (webp && webp.type === 'image/webp') {
    return { blob: webp, ext: 'webp' };
  }

  const jpeg = await canvasToBlob(canvas, 'image/jpeg', quality);
  if (jpeg) {
    return { blob: jpeg, ext: 'jpg' };
  }

  throw new Error('Image compression failed');
}

/**
 * Compresses an uploaded image file into a 1200px main WebP and a 320px thumbnail WebP.
 * Falls back to the original file if browser canvas encoding is unavailable.
 */
export async function prepareProductImageUpload(file: File): Promise<PreparedImagePair | null> {
  try {
    const img = await loadImageElement(file);
    const [mainRes, thumbRes] = await Promise.all([
      resizeToBlob(img, MAIN_MAX_DIM, MAIN_QUALITY),
      resizeToBlob(img, THUMB_MAX_DIM, THUMB_QUALITY),
    ]);
    if (mainRes.ext === thumbRes.ext) {
      return {
        mainBlob: mainRes.blob,
        thumbBlob: thumbRes.blob,
        extension: mainRes.ext,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Returns the lightweight 320px thumbnail URL when available (`*__1200.webp`),
 * or the original URL untouched for existing production images.
 */
export function getThumbnailUrl(url?: string | null): string {
  if (!url) return '';
  return url.replace(/__1200\.webp(\?.*)?$/i, '__300.webp$1');
}
