/**
 * Compress an image file on the client before uploading to Cloudinary.
 * Resizes longest edge to max 1400px and encodes as JPEG (~0.78 quality),
 * keeping typical phone camera captures under ~250-350 KB.
 */
export async function compressImage(
  file: File,
  maxDimension = 1400,
  quality = 0.78
): Promise<File> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select an image file');
  }

  const bitmap = await createImageBitmap(file);
  let { width, height } = bitmap;

  if (width > maxDimension || height > maxDimension) {
    const scale = maxDimension / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality)
  );

  if (!blob) return file;
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
}
