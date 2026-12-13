require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Client } = require('@elastic/elasticsearch');

const app = express();
app.use(cors());
app.use(express.json());

const es = new Client({
  node: process.env.ES_URL || 'http://localhost:9201',
});

const PRODUCTS_INDEX = process.env.PRODUCTS_INDEX || 'products-v5';
const SEARCH_FIELDS = ['product_name^3', 'brand^2', 'ingredients'];

function toApiProduct(product) {
  return {
    ...product,
    brands: product.brand ?? product.brands ?? null,
    status: product.halal_status?.toLowerCase() ?? product.status ?? null,
  };
}

app.post('/api/analysis', require('./lookup')(es));

app.get('/api/health', async (req, res) => {
  try {
    const info = await es.info();
    const count = await es.count({ index: PRODUCTS_INDEX });

    res.json({
      status: 'ok',
      elasticsearch: info.version.number,
      products: count.count, index: PRODUCTS_INDEX,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/api/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const status = typeof req.query.status === 'string'
    ? req.query.status.trim().toUpperCase()
    : '';
  const size = Math.max(1, Math.min(parseInt(req.query.size, 10) || 10, 50));

  const page = Number(req.query.page ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page * size > 10000)
    return res.status(400).json({error:'Invalid page'});
  if (!q) {
    return res.status(400).json({ error: 'Missing query parameter q' });
  }

  try {
    const filter = status ? [{ term: { halal_status: status } }] : [];

    const result = await es.search({
      index: PRODUCTS_INDEX,
      size, from:(page-1)*size, track_total_hits:true,
      sort: [{_score:"desc"},{barcode:"asc"}],
      query: {
        bool: {
          must: {
            multi_match: {
              query: q,
              fields: SEARCH_FIELDS,
              fuzziness: 'AUTO',
            },
          },

        },
      },
      post_filter: filter.length ? {bool:{filter}} : undefined,
      aggs: {statuses:{terms:{field:'halal_status',size:10}}},
      highlight: {
        pre_tags: ['<mark>'],
        post_tags: ['</mark>'],
        fields: { product_name: {}, ingredients: {} },
      },
    });

    const hits = result.hits.hits.map((hit) => ({
      score: hit._score,
      ...toApiProduct(hit._source),
      highlight: hit.highlight || {},
    }));

    const counts = {all:0};
    for (const bucket of result.aggregations.statuses.buckets) {
      counts[bucket.key.toLowerCase()] = bucket.doc_count;
      counts.all += bucket.doc_count;
    }
    res.json({
      counts, page, size,
      total: result.hits.total.value,
      count: hits.length,
      hits,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/products/:barcode', async (req, res) => {
  const barcode = req.params.barcode.trim();

  if (!/^\d{8,14}$/.test(barcode)) {
    return res.status(400).json({ error: 'Barcode must be 8 to 14 digits' });
  }

  try {
    const result = await es.search({
      index: PRODUCTS_INDEX,
      size: 1,
      query: { term: { barcode } },
    });

    const hit = result.hits.hits[0];

    if (!hit) {
      return res.status(404).json({ error: 'Product not found', barcode });
    }

    res.json(toApiProduct(hit._source));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Read product and window data independently so each section can load on its own.
app.get('/api/live', async (req, res) => {
  res.set('Cache-Control', 'no-store');

  const [products, flagged, metrics] = await Promise.allSettled([
    es.search({
      index: PRODUCTS_INDEX,
      size: 10,
      track_total_hits: true,
      sort: [{ event_time: { order: 'desc', unmapped_type: 'date' } }],
      _source: ['barcode', 'product_name', 'brand', 'halal_status', 'event_time'],
      aggs: {
        by_status: { terms: { field: 'halal_status', size: 10 } },
      },
    }),
    es.search({
      index: 'flagged-ingredients-5m',
      size: 30,
      query: { bool: { must_not: [{ term: { kind: 'unknown' } }] } },
      sort: [
        { window_start: { order: 'desc', unmapped_type: 'date' } },
        { count: { order: 'desc', unmapped_type: 'integer' } },
      ],
    }),
    es.search({
      index:'pipeline_metrics', size:60, sort:[{timestamp:'desc'}],
      query:{bool:{filter:[
        {term:{metric_type:'dataset_snapshot'}},
        {term:{run_id:process.env.RUN_ID || 'v5-dataset-100k'}},
        {term:{is_test_data:false}}
      ]}}
    }),
  ]);

  const errors = {};
  const out = {
    updated_at: new Date().toISOString(),
    products: null,
    bloom: null,
    flagged: null,
    errors,
  };

  if (products.status === 'fulfilled') {
    const aggs = products.value.aggregations;
    const byStatus = {};

    for (const bucket of aggs.by_status.buckets) {
      byStatus[bucket.key.toLowerCase()] = bucket.doc_count;
    }

    out.products = {
      total: products.value.hits.total.value,
      byStatus,
      latest: products.value.hits.hits.map((hit) => toApiProduct(hit._source)),
    };

  } else {
    errors.products = products.reason.message;
  }

  if (metrics.status === 'fulfilled') {
    const rows = metrics.value.hits.hits.map(h=>h._source);
    if (rows.length) out.bloom = {
      exactLookups:rows[0].exact_lookup_count, avoidedLookups:rows[0].avoided_lookup_count,
      overTime:rows.reverse().map(r=>({time:r.timestamp,exact:r.exact_lookup_count,avoided:r.avoided_lookup_count}))
    };
  } else errors.metrics = 'Metrics unavailable';

  if (flagged.status === 'fulfilled') {
    const rows = flagged.value.hits.hits.map((hit) => hit._source);

    if (rows.length) {
      const latest = rows[0];

      out.flagged = {
        window_start: latest.window_start,
        window_end: latest.window_end,
        items: rows
          .filter((row) => row.window_start === latest.window_start)
          .slice(0, 5)
          .map((row) => ({
            ingredient: row.ingredient,
            status: row.status ?? null,
            kind: row.kind ?? null,
            count: row.count,
          })),
      };

      try {
        const haram = await es.search({
          index: 'flagged-ingredients-5m',
          size: 5,
          query: {
            bool: {
              filter: [
                { term: { kind: 'haram' } },
                { term: { window_start: latest.window_start } },
              ],
            },
          },
          sort: [{ count: { order: 'desc' } }],
          _source: ['ingredient', 'kind', 'count'],
        });

        out.flagged.haramItems = haram.hits.hits.map((hit) => hit._source);
      } catch (err) {
        errors.haram = err.message;
      }
    }
  } else {
    errors.flagged = flagged.reason.message;
  }

  res.json(out);
});

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`Backend running on http://localhost:${port}`));