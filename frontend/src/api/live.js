const api = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/$/, '');

export async function fetchLive() {
  const response = await fetch(api + '/api/live', { cache: 'no-store' });
  if (!response.ok) throw new Error('Live data unavailable (' + response.status + ')');
  return response.json();
}
