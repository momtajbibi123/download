export const MAX_APK_SIZE_BYTES = 200 * 1024 * 1024; // 200 MB
export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ALLOWED_APK_MIME_TYPES = new Set([
  'application/vnd.android.package-archive',
  'application/octet-stream',
  '',
]);

/**
 * Validates that a dynamic URL uses strictly http:, https:, or a relative app asset path.
 * Blocks javascript:, data:, vbscript:, or other unsafe URI schemes.
 */
export function sanitizeHttpUrl(url: string | null | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value >= 100 || unitIndex === 0 ? Math.round(value) : value.toFixed(1)} ${units[unitIndex]}`;
}

export function validateApkFile(file: File): { valid: boolean; error?: string } {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.apk')) {
    return { valid: false, error: 'Only .apk files are permitted for APK uploads.' };
  }
  if (!ALLOWED_APK_MIME_TYPES.has(file.type)) {
    return { valid: false, error: `Unsupported APK MIME type (${file.type}).` };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Uploaded APK file is empty.' };
  }
  if (file.size > MAX_APK_SIZE_BYTES) {
    return { valid: false, error: `APK file exceeds maximum size of ${formatBytes(MAX_APK_SIZE_BYTES)}.` };
  }
  return { valid: true };
}

export function validateImageFile(file: File, maxBytes = MAX_IMAGE_SIZE_BYTES): { valid: boolean; error?: string } {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return { valid: false, error: 'Only PNG, JPEG, and WebP images are permitted.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Image file is empty.' };
  }
  if (file.size > maxBytes) {
    return { valid: false, error: `Image exceeds ${formatBytes(maxBytes)} limit.` };
  }
  return { valid: true };
}

export function formatCompactNumber(num: number): string {
  if (!Number.isFinite(num)) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString();
}

export function formatDateShort(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getClientFingerprint(): string {
  if (typeof window === 'undefined') return 'ssr';
  const key = 'dv_client_fp';
  try {
    let existing = window.sessionStorage.getItem(key);
    if (!existing) {
      existing = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return 'anonymous';
  }
}
