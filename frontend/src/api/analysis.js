export async function analyzeIngredients(text) {
  const ingredients = text.split(/[,،;؛\n]+/).map((item) => item.trim()).filter(Boolean);
  if (!ingredients.length) throw new Error('Ingredient text is empty.');

  await new Promise((resolve) => setTimeout(resolve, 600));
  return { mode: 'demo', status: 'unknown', ingredientCount: ingredients.length };
}
