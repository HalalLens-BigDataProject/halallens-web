const api = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/$/, '');

export function fetchProducts(value, barcode, status = 'all', page = 1) {
  const path = barcode
    ? '/api/products/' + encodeURIComponent(value)
    : '/api/search?' + new URLSearchParams({ q: value, page, ...(status === 'all' ? {} : {status}) });
  return fetch(api + path);
}

