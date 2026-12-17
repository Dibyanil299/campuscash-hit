import { isSupabaseConfigured, supabase } from '../services/supabaseClient';

/**
 * Compresses an uploaded image file client-side (max 800px) and either uploads it
 * to a private Supabase Storage bucket (`avatars` or `receipts`) or returns a
 * compact data URL in Local Sandbox mode.
 */
export async function compressImageToBlob(file: File, maxDim = 800): Promise<Blob> {
  if (typeof createImageBitmap !== 'function') {
    return file;
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob ?? file),
      'image/webp',
      0.82
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Read failed')));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(blob);
  });
}

export async function uploadPrivateMedia(
  bucket: 'avatars' | 'receipts',
  userId: string,
  file: File
): Promise<string> {
  const compressed = await compressImageToBlob(file, bucket === 'avatars' ? 512 : 1024);

  if (!isSupabaseConfigured || !supabase) {
    return blobToDataUrl(compressed);
  }

  const ext = compressed.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${Date.now()}-${Math.random().toString(16).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, compressed, {
    contentType: compressed.type || 'image/webp',
    upsert: true,
  });
  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }
  return `sb://${bucket}/${path}`;
}

export async function resolveMediaUrl(storedUrl: string): Promise<string> {
  if (!storedUrl) return '';
  if (!storedUrl.startsWith('sb://')) return storedUrl;
  if (!supabase) return '';

  const withoutScheme = storedUrl.slice(5);
  const slashIdx = withoutScheme.indexOf('/');
  if (slashIdx === -1) return '';
  const bucket = withoutScheme.slice(0, slashIdx);
  const path = withoutScheme.slice(slashIdx + 1);

  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
  return data?.signedUrl ?? '';
}
