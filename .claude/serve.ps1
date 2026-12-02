# Önizleme için basit yerel sunucu (yalnızca bu bilgisayardan erişilir).
param([int]$Port = 5173)
$root = Split-Path -Parent $PSScriptRoot
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "http://localhost:$Port/ -> $root"
$types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css'; '.js'='text/javascript'; '.svg'='image/svg+xml';
            '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.json'='application/json';
            '.webmanifest'='application/manifest+json'; '.ico'='image/x-icon' }
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($rel -eq '') { $rel = 'index.html' }
    $path = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if (-not (Test-Path $path -PathType Leaf) -and (Test-Path ($path + '.html') -PathType Leaf)) { $path = $path + '.html' }
    # Hosting ile aynı yönlendirme (canlıda bu sayfaları functions/ssr.js hazırlar; yerelde iskelet + JS):
    #   /kombin, /kombin/<slug> -> sayfa/kombin.html · /kombinler -> sayfa/kombinler.html · /<slug> -> sayfa/magaza.html
    if ($rel -eq 'kombin' -or $rel -match '^kombin/[^/]+$') { $path = Join-Path $root 'sayfa\kombin.html' }
    elseif ($rel -eq 'kombinler') { $path = Join-Path $root 'sayfa\kombinler.html' }
    elseif (-not (Test-Path $path -PathType Leaf) -and $rel -match '^[a-z0-9-]+$') { $path = Join-Path $root 'sayfa\magaza.html' }
    if ($path.StartsWith($root) -and (Test-Path $path -PathType Leaf)) {
      $bytes = [IO.File]::ReadAllBytes($path)
      $ext = [IO.Path]::GetExtension($path).ToLower()
      if ($types.ContainsKey($ext)) { $ctx.Response.ContentType = $types[$ext] }
      $ctx.Response.Headers.Add('Cache-Control', 'no-store')
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else { $ctx.Response.StatusCode = 404 }
  } catch { $ctx.Response.StatusCode = 500 }
  $ctx.Response.Close()
}
