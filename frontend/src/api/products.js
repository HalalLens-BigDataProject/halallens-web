const api = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/$/, '');

export function fetchProducts(value, barcode) {
  const path = barcode
    ? '/api/products/' + encodeURIComponent(value)
    : '/api/search?' + new URLSearchParams({ q: value });
  return fetch(api + path);
}

export function connectProductStream() {
  return new EventSource(api + '/api/stream/products');
}
