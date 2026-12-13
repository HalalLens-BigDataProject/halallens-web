const api = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/$/, '');
export async function analyzeIngredients(text) {
  const response = await fetch(api + '/api/analysis', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text})
  });
  if(!response.ok) throw new Error(String(response.status));
  return response.json();
}
