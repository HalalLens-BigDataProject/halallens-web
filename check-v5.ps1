$ErrorActionPreference = 'Stop'
$api = 'http://localhost:3001/api'
$health = Invoke-RestMethod "$api/health"
$health
if ($health.index -ne 'products-v5' -or $health.products -lt 1) { throw 'Check ES_URL and PRODUCTS_INDEX' }
$live = Invoke-RestMethod "$api/live"
$live.errors | ConvertTo-Json
$live.bloom | Select-Object exactLookups,avoidedLookups | Format-List
$live.flagged | Select-Object window_start,window_end | Format-List
$p = $live.products.latest | Where-Object { $_.barcode -match '^\d{8,14}$' -and $_.product_name } | Select-Object -First 1
if ($p) {
  $name = [Uri]::EscapeDataString($p.product_name)
  $search = Invoke-RestMethod "$api/search?q=$name"
  if ($search.total -lt 1) {throw 'Search returned no results'}
  $item = Invoke-RestMethod "$api/products/$($p.barcode)"
  if ($item.barcode -ne $p.barcode) {throw 'Unexpected barcode'}
  Write-Output 'Search and barcode OK'
} else {Write-Warning 'No suitable sample for barcode test'}
$kb = Invoke-RestMethod "$api/analysis" -Method Post -ContentType 'application/json' -Body '{"text":"curcumin, E100"}'
$kb.items | Format-Table name,status
if ($kb.items.Count -ne 2 -or ($kb.items | Where-Object {$_.status -ne 'needs_verification'})) {throw 'Check E100 mapping'}
if (!$live.bloom -or !$live.flagged -or !$live.products) {throw 'Incomplete live data'}
