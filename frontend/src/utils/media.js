const DEFAULT_API_URL =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.onrender.com')
    ? 'https://hms-backend-fm04.onrender.com/api/v1'
    : 'http://localhost:8000/api/v1';

export const DEFAULT_ROOM_PLACEHOLDER =
  'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=80';

export function getApiOrigin() {
  const apiUrl = import.meta.env.VITE_API_URL || DEFAULT_API_URL;
  return apiUrl.replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '');
}

export function getImageUrl(path, fallback = DEFAULT_ROOM_PLACEHOLDER) {
  if (!path || typeof path !== 'string') return fallback;
  const trimmed = path.trim();
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }
  const origin = getApiOrigin();
  return `${origin}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}
