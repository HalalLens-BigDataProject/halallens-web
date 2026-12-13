const INDEX = 'pipeline_metrics';
const BATCH_SORT = [{ timestamp: 'desc' }, { batch_id: 'desc' }];
const COUNTERS = {
  processed: 'products_count',
  classified: 'classified_count',
  indexed: 'indexed_count',
  candidates: 'candidate_queries',
  exact: 'exact_lookup_count',
  avoided: 'avoided_lookup_count',
  falsePositives: 'bloom_false_positives',
};

function percent(numerator, denominator) {
  return numerator != null && denominator > 0 ? (100 * numerator) / denominator : null;
}

async function liveMetrics(es, source, pinnedRunId) {
  const filter = [
    { term: { metric_type: 'micro_batch' } },
    { term: { pipeline_stage: 'classification' } },
    { term: { source } },
    { term: { is_test_data: false } },
  ];
  const search = (options) => es.search({
    index: INDEX,
    allow_partial_search_results: false,
    ...options,
  });

  let runId = pinnedRunId;
  if (!runId) {
    const runs = await search({
      size: 1,
      sort: BATCH_SORT,
      _source: ['run_id'],
      query: { bool: { filter: [...filter, { exists: { field: 'run_id' } }] } },
    });
    if (runs.timed_out) throw new Error('Live run lookup timed out');
    runId = runs.hits.hits[0]?._source.run_id;
  }
  if (!runId) return { runId: null, batches: 0 };

  const aggs = {};
  for (const [key, field] of Object.entries(COUNTERS)) {
    aggs[key] = { sum: { field } };
    aggs[key + 'Values'] = { value_count: { field } };
  }
  // Keep the recent samples and full-run totals on the same search snapshot.
  const result = await search({
    size: 60,
    track_total_hits: true,
    sort: BATCH_SORT,
    _source: ['timestamp', 'batch_id', 'batch_duration_ms', 'products_per_second',
      'products_count', 'exact_lookup_count', 'avoided_lookup_count'],
    query: { bool: { filter: [...filter, { term: { run_id: runId } }] } },
    aggs,
  });
  if (result.timed_out) throw new Error('Live metrics search timed out');

  const batches = result.hits.total.value;
  if (!batches) return { runId, batches };
  const totals = {};
  for (const key of Object.keys(COUNTERS)) {
    totals[key] = result.aggregations[key + 'Values'].value === batches
      ? result.aggregations[key].value
      : null;
  }

  const rows = result.hits.hits.map(({ _source }) => ({
    id: _source.batch_id,
    at: _source.timestamp,
    products: _source.products_count,
    durationMs: _source.batch_duration_ms,
    rate: _source.products_per_second,
    exact: _source.exact_lookup_count,
    avoided: _source.avoided_lookup_count,
  }));
  const { candidates, avoided, falsePositives } = totals;
  return {
    runId,
    batches,
    ...totals,
    lookupReduction: percent(avoided, candidates),
    falsePositiveRate: percent(falsePositives,
      avoided == null || falsePositives == null ? null : avoided + falsePositives),
    latest: rows[0],
    recent: rows.reverse(),
  };
}

module.exports = liveMetrics;
