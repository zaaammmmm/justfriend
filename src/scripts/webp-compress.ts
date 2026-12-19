export interface CompressedWebP {
  file: File;
  originalBytes: number;
  webpBytes: number;
  width: number;
  height: number;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function decodeImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if ('createImageBitmap' in window) {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }

  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    img.src = url;
  });
  return {
    source: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    cleanup: () => URL.revokeObjectURL(url),
  };
}

/**
 * Resize proporsional dan konversi gambar ke WebP di browser sebelum upload.
 * Metadata EXIF/GPS ikut hilang otomatis saat digambar ulang ke Canvas.
 */
export async function compressToWebP(
  file: File,
  maxWidth: number,
  quality = 0.8,
): Promise<CompressedWebP> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File yang dipilih harus berupa gambar.');
  }

  const decoded = await decodeImage(file);
  try {
    const scale = decoded.width > maxWidth ? maxWidth / decoded.width : 1;
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia di browser ini.');

    ctx.drawImage(decoded.source, 0, 0, width, height);

    let q = quality;
    let blob: Blob | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', q));
      if (!blob) break;
      if (blob.size <= 1.8 * 1024 * 1024) break;
      q = Math.max(0.5, q - 0.12);
    }

    if (!blob || blob.type !== 'image/webp') {
      throw new Error('Browser tidak mendukung konversi WebP. Gunakan Chrome, Edge, Safari, atau Firefox terbaru.');
    }

    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'photo';
    const webpFile = new File([blob], `${baseName}.webp`, { type: 'image/webp' });
    return {
      file: webpFile,
      originalBytes: file.size,
      webpBytes: webpFile.size,
      width,
      height,
    };
  } finally {
    decoded.cleanup();
  }
}
