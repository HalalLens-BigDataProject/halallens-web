require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Client } = require('@elastic/elasticsearch');

const app = express();
app.use(cors());
app.use(express.json());

const es = new Client({ node: process.env.ES_URL || 'http://localhost:9200' });

// Search fields and boosts in one place: change here if the Elasticsearch mapping changes.
const SEARCH_FIELDS = ['product_name^3', 'brands^2', 'ingredients'];

app.get('/api/health', async (req, res) => {
  try {
    const info = await es.info();
    const count = await es.count({ index: 'products' });
    res.json({
      status: 'ok',
      elasticsearch: info.version.number,
      products: count.count,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/api/search', async (req, res) => {
  const q = (req.query.q || '').trim();
  const status = req.query.status;
  const size = Math.min(parseInt(req.query.size, 10) || 10, 50);

  if (!q) {
    return res.status(400).json({ error: 'Missing query parameter q' });
  }

  try {
    const filter = status ? [{ term: { status } }] : [];
    const result = await es.search({
      index: 'products',
      size,
      query: {
        bool: {
          must: {
            multi_match: {
              query: q,
              fields: SEARCH_FIELDS,
              fuzziness: 'AUTO',
            },
          },
          filter,
        },
      },
      highlight: {
        pre_tags: ['<mark>'],
        post_tags: ['</mark>'],
        fields: { product_name: {}, ingredients: {} },
      },
    });

    const hits = result.hits.hits.map((h) => ({
      score: h._score,
      ...h._source,
      highlight: h.highlight || {},
    }));

    res.json({ total: result.hits.total.value, count: hits.length, hits });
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
      index: 'products',
      size: 1,
      query: { term: { barcode } },
    });

    if (result.hits.hits.length === 0) {
      return res.status(404).json({ error: 'Product not found', barcode });
    }

    res.json(result.hits.hits[0]._source);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Live snapshot for the /live page: totals, latest products, throughput and top flagged ingredients.
// Each section is read separately, so one missing index does not break the others.
app.get('/api/live', async (req, res) => {
  res.set('Cache-Control', 'no-store');

  const [products, metrics, flagged] = await Promise.allSettled([
    es.search({
      index: 'products',
      size: 10,
      track_total_hits: true,
      sort: [{ event_time: { order: 'desc', unmapped_type: 'date' } }],
      _source: ['barcode', 'product_name', 'brands', 'status', 'event_time'],
      aggs: { by_status: { terms: { field: 'status', size: 10 } } },
    }),
    es.search({
      index: 'pipeline-metrics',
      size: 20,
      sort: [{ timestamp: { order: 'desc', unmapped_type: 'date' } }],
    }),
    es.search({
      index: 'flagged-ingredients-5m',
      size: 30,
      // Rows of kind "unknown" are ingredients the knowledge base does not know; they are not "flagged".
      query: { bool: { must_not: [{ term: { kind: 'unknown' } }] } },
      sort: [
        { window_start: { order: 'desc', unmapped_type: 'date' } },
        { count: { order: 'desc', unmapped_type: 'integer' } },
      ],
    }),
  ]);

  const errors = {};
  const out = { updated_at: new Date().toISOString(), products: null, metrics: [], flagged: null, errors };

  if (products.status === 'fulfilled') {
    const byStatus = {};
    for (const b of products.value.aggregations?.by_status?.buckets || []) byStatus[b.key] = b.doc_count;
    out.products = {
      total: products.value.hits.total.value,
      byStatus,
      latest: products.value.hits.hits.map((h) => h._source),
    };
  } else {
    errors.products = products.reason.message;
  }

  if (metrics.status === 'fulfilled') {
    out.metrics = metrics.value.hits.hits.map((h) => h._source).reverse();
  } else {
    errors.metrics = metrics.reason.message;
  }

  if (flagged.status === 'fulfilled') {
    const rows = flagged.value.hits.hits.map((h) => h._source);
    if (rows.length) {
      const latest = rows[0].window_start;
      out.flagged = {
        window_start: rows[0].window_start,
        window_end: rows[0].window_end,
        items: rows
          .filter((r) => r.window_start === latest)
          .slice(0, 5)
          .map((r) => ({ ingredient: r.ingredient, status: r.status ?? null, kind: r.kind ?? null, count: r.count })),
      };
    }
  } else {
    errors.flagged = flagged.reason.message;
  }

  res.json(out);
});

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`Backend running on http://localhost:${port}`));