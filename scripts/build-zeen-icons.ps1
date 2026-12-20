$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$srcDir = "C:\APP\OneUEH\zeen"
$outDir = "C:\APP\OneUEH\public\zeen-icons"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
Get-ChildItem -Path $outDir -Filter "*.png" | Remove-Item -Force

function Convert-ToWorkingBitmap([System.Drawing.Bitmap]$src, [int]$maxSide = 640) {
  $scale = [Math]::Min(1.0, [double]$maxSide / [Math]::Max($src.Width, $src.Height))
  $nw = [Math]::Max(1, [int][Math]::Round($src.Width * $scale))
  $nh = [Math]::Max(1, [int][Math]::Round($src.Height * $scale))
  $dst = New-Object System.Drawing.Bitmap($nw, $nh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.DrawImage($src, 0, 0, $nw, $nh)
  $g.Dispose()
  return $dst
}

function Crop-BitmapRegion([System.Drawing.Bitmap]$src, [double]$xFrac, [double]$yFrac, [double]$wFrac, [double]$hFrac) {
  $rx = [int][Math]::Round($src.Width * $xFrac)
  $ry = [int][Math]::Round($src.Height * $yFrac)
  $rw = [Math]::Max(1, [int][Math]::Round($src.Width * $wFrac))
  $rh = [Math]::Max(1, [int][Math]::Round($src.Height * $hFrac))
  if ($rx + $rw -gt $src.Width) { $rw = $src.Width - $rx }
  if ($ry + $rh -gt $src.Height) { $rh = $src.Height - $ry }
  $rect = New-Object System.Drawing.Rectangle($rx, $ry, $rw, $rh)
  $dst = New-Object System.Drawing.Bitmap($rw, $rh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, $rw, $rh)), $rect, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  return $dst
}

function Remove-OuterWhiteBg([System.Drawing.Bitmap]$bmp) {
  $w = $bmp.Width; $h = $bmp.Height
  $rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
  $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $stride = $data.Stride
  $bytes = New-Object byte[] ($stride * $h)
  [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)

  $visited = New-Object bool[] ($w * $h)
  $queue = New-Object 'System.Collections.Generic.Queue[int]'

  function IsNearWhite([int]$idx) {
    $b = $bytes[$idx]; $g = $bytes[$idx + 1]; $r = $bytes[$idx + 2]; $a = $bytes[$idx + 3]
    if ($a -lt 20) { return $true }
    $min = [Math]::Min($r, [Math]::Min($g, $b))
    $max = [Math]::Max($r, [Math]::Max($g, $b))
    return ($min -ge 228 -and ($max - $min) -le 26)
  }

  for ($x = 0; $x -lt $w; $x++) {
    foreach ($y in @(0, ($h - 1))) {
      $p = $y * $w + $x
      if (-not $visited[$p] -and (IsNearWhite ($y * $stride + $x * 4))) {
        $visited[$p] = $true; $queue.Enqueue($p)
      }
    }
  }
  for ($y = 0; $y -lt $h; $y++) {
    foreach ($x in @(0, ($w - 1))) {
      $p = $y * $w + $x
      if (-not $visited[$p] -and (IsNearWhite ($y * $stride + $x * 4))) {
        $visited[$p] = $true; $queue.Enqueue($p)
      }
    }
  }

  while ($queue.Count -gt 0) {
    $p = $queue.Dequeue()
    $x = $p % $w
    $y = [int][Math]::Floor($p / $w)
    $bytes[$y * $stride + $x * 4 + 3] = 0

    if ($x -gt 0) {
      $np = $p - 1
      if (-not $visited[$np] -and (IsNearWhite ($y * $stride + ($x - 1) * 4))) { $visited[$np] = $true; $queue.Enqueue($np) }
    }
    if ($x -lt $w - 1) {
      $np = $p + 1
      if (-not $visited[$np] -and (IsNearWhite ($y * $stride + ($x + 1) * 4))) { $visited[$np] = $true; $queue.Enqueue($np) }
    }
    if ($y -gt 0) {
      $np = $p - $w
      if (-not $visited[$np] -and (IsNearWhite (($y - 1) * $stride + $x * 4))) { $visited[$np] = $true; $queue.Enqueue($np) }
    }
    if ($y -lt $h - 1) {
      $np = $p + $w
      if (-not $visited[$np] -and (IsNearWhite (($y + 1) * $stride + $x * 4))) { $visited[$np] = $true; $queue.Enqueue($np) }
    }
  }

  # 1px soft edge decontamination against white halo
  for ($y = 1; $y -lt $h - 1; $y++) {
    for ($x = 1; $x -lt $w - 1; $x++) {
      $idx = $y * $stride + $x * 4
      if ($bytes[$idx + 3] -gt 0) {
        $touchesClear = (
          $bytes[$idx - 4 + 3] -eq 0 -or
          $bytes[$idx + 4 + 3] -eq 0 -or
          $bytes[$idx - $stride + 3] -eq 0 -or
          $bytes[$idx + $stride + 3] -eq 0
        )
        if ($touchesClear) {
          $b = $bytes[$idx]; $g = $bytes[$idx + 1]; $r = $bytes[$idx + 2]
          $min = [Math]::Min($r, [Math]::Min($g, $b))
          if ($min -ge 200) {
            $bytes[$idx + 3] = [byte][Math]::Max(0, [int]((255 - $min) * 2.5))
          }
        }
      }
    }
  }

  [System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $data.Scan0, $bytes.Length)
  $bmp.UnlockBits($data)
}

function Save-TightSquareIcon([System.Drawing.Bitmap]$bmp, [string]$outName, [int]$size = 128) {
  $w = $bmp.Width; $h = $bmp.Height
  $rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
  $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $stride = $data.Stride
  $bytes = New-Object byte[] ($stride * $h)
  [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
  $bmp.UnlockBits($data)

  $minX = $w; $minY = $h; $maxX = -1; $maxY = -1
  for ($y = 0; $y -lt $h; $y++) {
    $rowOff = $y * $stride
    for ($x = 0; $x -lt $w; $x++) {
      if ($bytes[$rowOff + $x * 4 + 3] -gt 24) {
        if ($x -lt $minX) { $minX = $x }
        if ($x -gt $maxX) { $maxX = $x }
        if ($y -lt $minY) { $minY = $y }
        if ($y -gt $maxY) { $maxY = $y }
      }
    }
  }
  if ($maxX -lt $minX -or $maxY -lt $minY) {
    throw "Empty image for $outName"
  }

  $cw = $maxX - $minX + 1
  $ch = $maxY - $minY + 1
  $pad = [int][Math]::Round($size * 0.04)
  $target = $size - ($pad * 2)
  $scale = [Math]::Min([double]$target / $cw, [double]$target / $ch)
  $dw = [Math]::Max(1, [int][Math]::Round($cw * $scale))
  $dh = [Math]::Max(1, [int][Math]::Round($ch * $scale))
  $dx = [int][Math]::Round(($size - $dw) / 2.0)
  $dy = [int][Math]::Round(($size - $dh) / 2.0)

  $out = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($out)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $srcRect = New-Object System.Drawing.Rectangle($minX, $minY, $cw, $ch)
  $dstRect = New-Object System.Drawing.Rectangle($dx, $dy, $dw, $dh)
  $g.DrawImage($bmp, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()

  $outPath = Join-Path $outDir "$outName.png"
  $out.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $out.Dispose()
  return (Get-Item $outPath).Length
}

# Curated 8 Zeen mascot PNGs (~110 KB): Account avatars, EmptyState illustrations, and Home 01–04 section mascots
$jobs = @(
  @{ out = "zeen-wave";       src = "9.png";     bg = $false },
  @{ out = "zeen-suit-rose";  src = "11.png";    bg = $false },
  @{ out = "zeen-glasses";    src = "10.png";    bg = $false },
  @{ out = "zeen-point";      src = "14.png";    bg = $false },
  @{ out = "zeen-box-files";  src = "37.png";    bg = $false; crop = @(0.49, 0.0, 0.51, 1.0) },
  @{ out = "zeen-gpa4";       src = "34.png";    bg = $true  },
  @{ out = "zeen-shield";     src = "10(1).png"; bg = $false },
  @{ out = "zeen-wallet-cry"; src = "12.png";    bg = $false }
)

$totalBytes = 0
foreach ($j in $jobs) {
  $full = Join-Path $srcDir $j.src
  $raw = [System.Drawing.Bitmap]::FromFile($full)
  $work = if ($j.ContainsKey("crop")) {
    $c = $j.crop
    $cropped = Crop-BitmapRegion $raw $c[0] $c[1] $c[2] $c[3]
    $w2 = Convert-ToWorkingBitmap $cropped 640
    $cropped.Dispose()
    $w2
  } else {
    Convert-ToWorkingBitmap $raw 640
  }
  $raw.Dispose()
  if ($j.bg) { Remove-OuterWhiteBg $work }
  $sz = Save-TightSquareIcon $work $j.out 128
  $totalBytes += $sz
  $work.Dispose()
  Write-Host ("OK  {0,-20} {1,6:N1} KB  (from {2})" -f "$($j.out).png", ($sz/1KB), $j.src)
}

Write-Host ("`nTotal generated: {0} icons, {1:N1} KB ({2:N2} MB)" -f $jobs.Count, ($totalBytes/1KB), ($totalBytes/1MB))
