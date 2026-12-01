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

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`Backend running on http://localhost:${port}`));