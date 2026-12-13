# HalalLens Web V5

HalalLens provides product search, ingredient evidence and pipeline monitoring. The React frontend calls an Express API backed by Elasticsearch 9.6.0.

## Local setup on Windows

Start the team's V5 Docker stack with Elasticsearch on port 9201. The app reads `products-v5`, `knowledge-base-v5`, `flagged-ingredients-5m` and `pipeline_metrics`. Populate these indices with the V5 pipeline before running the demo.

Use Node.js 24 and open PowerShell from the repository root. Start the backend.

```powershell
Set-Location backend
Copy-Item .env.example .env
npm.cmd ci
npm.cmd start
```

Create `.env` only on a fresh checkout. For an existing configuration, check `ES_URL`, `PRODUCTS_INDEX`, `KB_INDEX`, `RUN_ID` and `PORT` against `.env.example`. The API defaults to port 3001.

Open a second terminal from the repository root.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open the URL printed by Vite. Set `VITE_API_URL` or `VITE_KIBANA_URL` if using different endpoints. Kibana defaults to port 5602.

## Demo and validation

1. Search for `gelatin`, change the classification filter and move between pages. Search barcode `0000790110040` and expand the ingredient groups in Product Details.
2. Upload a cropped English ingredient label. Read the image, correct the extracted text and analyze `curcumin, E100`. Both entries returned Needs Verification with references in the V5 test.
3. Open Live Pipeline. The reference run showed 100,000 indexed products, 2,346,793 exact lookups and 527,933 avoided lookups. The Bloom cards use the configured run's latest snapshot, and the chart requires at least two snapshots. The latest product event timestamp shows when the newest indexed event occurred.

Camera scanning depends on browser support. Manual barcode entry was verified on Windows. OCR quality depends on the image. Ingredient analysis matches names, aliases and E-numbers in the knowledge base and provides ingredient-level guidance. Product certification requires separate evidence.

With the backend running, verify the integration from the repository root.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\check-v5.ps1
Set-Location frontend
npm.cmd run lint
npm.cmd run build
```

[Kibana saved objects documentation](https://www.elastic.co/docs/explore-analyze/find-and-organize/saved-objects) · [Tesseract.js](https://github.com/naptha/tesseract.js)
