const INDEX = 'flagged-ingredients-5m';

async function liveFlagged(es) {
  const latest = await es.search({
    index: INDEX,
    size: 1,
    sort: [{ window_start: 'desc' }],
    _source: ['window_start', 'window_end'],
    allow_partial_search_results: false,
  });
  if (latest.timed_out) throw new Error('Window search timed out');
  const window = latest.hits.hits[0]?._source;
  if (!window) return null;

  const topIngredients = {
    terms: { field: 'ingredient', size: 5, order: { occurrences: 'desc' } },
    aggs: { occurrences: { sum: { field: 'count' } } },
  };
  const result = await es.search({
    index: INDEX,
    size: 0,
    allow_partial_search_results: false,
    query: { term: { window_start: window.window_start } },
    aggs: {
      ingredients: topIngredients,
      haram: {
        filter: { term: { kind: 'haram' } },
        aggs: { ingredients: topIngredients },
      },
    },
  });
  if (result.timed_out) throw new Error('Window totals timed out');

  const items = (aggregation) => aggregation.buckets.map(({ key, occurrences }) => ({
    ingredient: key,
    count: occurrences.value,
  }));
  return {
    ...window,
    items: items(result.aggregations.ingredients),
    haramItems: items(result.aggregations.haram.ingredients),
  };
}

module.exports = liveFlagged;
