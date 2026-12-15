# Processes generated raw sheets into transparent, consistently scaled & anchored PNG sprites.
# Uses .NET System.Drawing (no external Python/ImageMagick dependencies required).

param(
    [ValidateSet("all", "background", "hero", "crops", "props", "mentor", "lumi_chest", "pack1")]
    [string]$Only = "all",
    [string]$Pack1SheetPath = "",
    [switch]$SkipQa
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

$ArtifactDir = "C:\Users\tchar\.gemini\antigravity\brain\2576ff07-8ce5-4a01-84b0-d0e65677b22b"
$CurrentArtifactDir = "C:\Users\tchar\.gemini\antigravity\brain\1b7e1d44-c3d4-408e-b476-9be03bd331e0"
$ScratchDir  = Join-Path $CurrentArtifactDir "scratch"
$OutDir      = Resolve-Path (Join-Path $PSScriptRoot "..") | ForEach-Object { Join-Path $_.Path "assets" }

New-Item -ItemType Directory -Force -Path $ScratchDir | Out-Null
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$SrcBackground = Join-Path $ArtifactDir "background_1797341856446.jpg"
$SrcHeroSheet  = Join-Path $ArtifactDir "hero_sheet_final_1797341932292.jpg"
$SrcCropSheet  = Join-Path $ArtifactDir "carrot_plot_sheet_refined_1797342039527.jpg"
$SrcPropsSheet = Join-Path $ArtifactDir "env_props_sheet_1797342007534.jpg"
$SrcMentor     = Join-Path $ArtifactDir "mestra_flora_sprite_v2_1797342028704.jpg"
$SrcLumiChest  = Join-Path $ArtifactDir "lumi_chest_sheet_1797354741127.jpg"

function Save-ResizedBackground {
    param([string]$SrcPath, [string]$DestPath, [int]$Width, [int]$Height)
    $src = [System.Drawing.Bitmap]::FromFile($SrcPath)
    try {
        $dst = New-Object System.Drawing.Bitmap($Width, $Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        try {
            $g = [System.Drawing.Graphics]::FromImage($dst)
            try {
                $g.InterpolationMode  = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $g.SmoothingMode      = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
                $g.PixelOffsetMode    = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $g.DrawImage($src, 0, 0, $Width, $Height)
            } finally { $g.Dispose() }
            $dst.Save($DestPath, [System.Drawing.Imaging.ImageFormat]::Png)
        } finally { $dst.Dispose() }
    } finally { $src.Dispose() }
}

function Extract-KeyedRegion {
    param(
        [System.Drawing.Bitmap]$Sheet,
        [int]$Rx, [int]$Ry, [int]$Rw, [int]$Rh
    )

    $sub = New-Object System.Drawing.Bitmap($Rw, $Rh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($sub)
    try {
        $g.DrawImage($Sheet, (New-Object System.Drawing.Rectangle(0, 0, $Rw, $Rh)), (New-Object System.Drawing.Rectangle($Rx, $Ry, $Rw, $Rh)), [System.Drawing.GraphicsUnit]::Pixel)
    } finally { $g.Dispose() }

    $rect = New-Object System.Drawing.Rectangle(0, 0, $Rw, $Rh)
    $bmpData = $sub.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
        $stride = $bmpData.Stride
        $byteCount = $stride * $Rh
        $pixels = New-Object byte[] $byteCount
        [System.Runtime.InteropServices.Marshal]::Copy($bmpData.Scan0, $pixels, 0, $byteCount)

        # Sample corners to identify exact background magenta color
        $halfW = [int]($Rw / 2)
        $halfH = [int]($Rh / 2)
        $maxX = $Rw - 3
        $maxY = $Rh - 3
        $samples = @(
            @(2, 2),
            @($maxX, 2),
            @(2, $maxY),
            @($maxX, $maxY),
            @($halfW, 2),
            @(2, $halfH)
        )
        $sumR = 0; $sumG = 0; $sumB = 0
        foreach ($pt in $samples) {
            $idx = $pt[1] * $stride + $pt[0] * 4
            $sumB += $pixels[$idx]
            $sumG += $pixels[$idx + 1]
            $sumR += $pixels[$idx + 2]
        }
        $bgR = $sumR / $samples.Count
        $bgG = $sumG / $samples.Count
        $bgB = $sumB / $samples.Count

        $totalPx = $Rw * $Rh
        $visited = New-Object bool[] $totalPx
        $removed = New-Object bool[] $totalPx
        $queue = New-Object int[] $totalPx
        $head = 0; $tail = 0

        # Seed BFS from all 4 outer edges AND any strict enclosed pure-magenta holes
        for ($x = 0; $x -lt $Rw; $x++) {
            foreach ($y in @(0, ($Rh - 1))) {
                $p = $y * $Rw + $x
                if (-not $visited[$p]) {
                    $visited[$p] = $true
                    $queue[$tail++] = $p
                }
            }
        }
        for ($y = 1; $y -lt ($Rh - 1); $y++) {
            foreach ($x in @(0, ($Rw - 1))) {
                $p = $y * $Rw + $x
                if (-not $visited[$p]) {
                    $visited[$p] = $true
                    $queue[$tail++] = $p
                }
            }
        }
        for ($y = 1; $y -lt ($Rh - 1); $y++) {
            $rowBase = $y * $Rw
            for ($x = 1; $x -lt ($Rw - 1); $x++) {
                $p = $rowBase + $x
                if ($visited[$p]) { continue }
                $idx = $y * $stride + $x * 4
                $b = [int]$pixels[$idx]
                $gVal = [int]$pixels[$idx + 1]
                $r = [int]$pixels[$idx + 2]
                $dr = $r - $bgR; $dg = $gVal - $bgG; $db = $b - $bgB
                $distSq = $dr * $dr + $dg * $dg + $db * $db
                $magExcess = (($r + $b) * 0.5) - $gVal
                if (($distSq -lt (72 * 72)) -or (($r -gt 175) -and ($b -gt 175) -and ($magExcess -gt 85))) {
                    $visited[$p] = $true
                    $queue[$tail++] = $p
                }
            }
        }

        while ($head -lt $tail) {
            $p = $queue[$head++]
            $py = [int][Math]::Floor($p / $Rw)
            $px = $p - ($py * $Rw)
            $idx = $py * $stride + $px * 4
            $b = [int]$pixels[$idx]
            $gVal = [int]$pixels[$idx + 1]
            $r = [int]$pixels[$idx + 2]

            $dr = $r - $bgR; $dg = $gVal - $bgG; $db = $b - $bgB
            $distSq = $dr * $dr + $dg * $dg + $db * $db
            $magExcess = (($r + $b) * 0.5) - $gVal

            $isBg = ($distSq -lt (92 * 92)) -or (($r -gt 135) -and ($b -gt 135) -and ($magExcess -gt 52))
            if ($isBg) {
                $removed[$p] = $true
                $pixels[$idx + 3] = 0
                $pixels[$idx] = 0
                $pixels[$idx + 1] = 0
                $pixels[$idx + 2] = 0

                if ($px -gt 0)        { $n = $p - 1;   if (-not $visited[$n]) { $visited[$n] = $true; $queue[$tail++] = $n } }
                if ($px -lt ($Rw - 1)){ $n = $p + 1;   if (-not $visited[$n]) { $visited[$n] = $true; $queue[$tail++] = $n } }
                if ($py -gt 0)        { $n = $p - $Rw; if (-not $visited[$n]) { $visited[$n] = $true; $queue[$tail++] = $n } }
                if ($py -lt ($Rh - 1)){ $n = $p + $Rw; if (-not $visited[$n]) { $visited[$n] = $true; $queue[$tail++] = $n } }
            }
        }

        # Two-pass edge despill & soft anti-aliased fringe cleanup
        for ($pass = 0; $pass -lt 2; $pass++) {
            $toFeather = New-Object System.Collections.Generic.List[int]
            for ($y = 1; $y -lt ($Rh - 1); $y++) {
                $rowBase = $y * $Rw
                for ($x = 1; $x -lt ($Rw - 1); $x++) {
                    $p = $rowBase + $x
                    if ($removed[$p]) { continue }
                    $hasRemovedNeighbor = $removed[$p - 1] -or $removed[$p + 1] -or $removed[$p - $Rw] -or $removed[$p + $Rw]
                    if (-not $hasRemovedNeighbor) { continue }

                    $idx = $y * $stride + $x * 4
                    $b = [int]$pixels[$idx]
                    $gVal = [int]$pixels[$idx + 1]
                    $r = [int]$pixels[$idx + 2]
                    $a = [int]$pixels[$idx + 3]

                    $dr = $r - $bgR; $dg = $gVal - $bgG; $db = $b - $bgB
                    $dist = [Math]::Sqrt($dr * $dr + $dg * $dg + $db * $db)
                    $magExcess = (($r + $b) * 0.5) - $gVal

                    if (($dist -lt 132) -or (($r -gt ($gVal + 24)) -and ($b -gt ($gVal + 24)) -and ($magExcess -gt 32))) {
                        if (($dist -lt 108) -and ($pass -eq 0)) {
                            $toFeather.Add($p)
                            $pixels[$idx + 3] = 0
                            $pixels[$idx] = 0; $pixels[$idx + 1] = 0; $pixels[$idx + 2] = 0
                            continue
                        }
                        # Despill magenta cast on border pixels
                        if ($r -gt ($b + 28)) {
                            # Warm brown/red/orange outline edge: suppress blue spill
                            $newB = [Math]::Min($b, $gVal + 8)
                            $pixels[$idx] = [byte][Math]::Max(0, $newB)
                        } elseif ([Math]::Abs($r - $b) -le 35 -and $magExcess -gt 14) {
                            # Neutral/pure magenta fringe: pull R and B down and soften alpha
                            $cap = [Math]::Min(255, $gVal + 14)
                            $pixels[$idx] = [byte][Math]::Max(0, [Math]::Min($b, $cap))
                            $pixels[$idx + 2] = [byte][Math]::Max(0, [Math]::Min($r, $cap))
                            $newA = [int]($a * 0.55)
                            $pixels[$idx + 3] = [byte][Math]::Max(0, $newA)
                        }
                    }
                }
            }
            foreach ($fp in $toFeather) { $removed[$fp] = $true }
        }

        [System.Runtime.InteropServices.Marshal]::Copy($pixels, 0, $bmpData.Scan0, $byteCount)
    } finally {
        $sub.UnlockBits($bmpData)
    }

    return $sub
}

function Get-OpaqueBounds {
    param([System.Drawing.Bitmap]$Bmp, [int]$AlphaThreshold = 16)
    $w = $Bmp.Width; $h = $Bmp.Height
    $rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
    $bmpData = $Bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
        $stride = $bmpData.Stride
        $pixels = New-Object byte[] ($stride * $h)
        [System.Runtime.InteropServices.Marshal]::Copy($bmpData.Scan0, $pixels, 0, $pixels.Length)

        $minX = $w; $minY = $h; $maxX = -1; $maxY = -1
        for ($y = 0; $y -lt $h; $y++) {
            $row = $y * $stride
            for ($x = 0; $x -lt $w; $x++) {
                if ($pixels[$row + $x * 4 + 3] -gt $AlphaThreshold) {
                    if ($x -lt $minX) { $minX = $x }
                    if ($x -gt $maxX) { $maxX = $x }
                    if ($y -lt $minY) { $minY = $y }
                    if ($y -gt $maxY) { $maxY = $y }
                }
            }
        }
        if ($maxX -lt $minX) {
            return (New-Object System.Drawing.Rectangle(0, 0, $w, $h))
        }
        return (New-Object System.Drawing.Rectangle($minX, $minY, ($maxX - $minX + 1), ($maxY - $minY + 1)))
    } finally {
        $Bmp.UnlockBits($bmpData)
    }
}

function Save-AnchoredSprite {
    param(
        [System.Drawing.Bitmap]$SrcBmp,
        [System.Drawing.Rectangle]$TrimRect,
        [int]$CanvasW,
        [int]$CanvasH,
        [double]$Scale,
        [int]$AnchorX,
        [int]$BottomY,
        [string]$DestPath,
        [bool]$CenterVertically = $false
    )
    $out = New-Object System.Drawing.Bitmap($CanvasW, $CanvasH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
        $drawW = [Math]::Max(1, [int][Math]::Round($TrimRect.Width * $Scale))
        $drawH = [Math]::Max(1, [int][Math]::Round($TrimRect.Height * $Scale))
        $dx = [int][Math]::Round($AnchorX - ($drawW / 2.0))
        if ($CenterVertically) {
            $dy = [int][Math]::Round(($CanvasH - $drawH) / 2.0)
        } else {
            $dy = $BottomY - $drawH
        }

        $g = [System.Drawing.Graphics]::FromImage($out)
        try {
            $g.Clear([System.Drawing.Color]::Transparent)
            $g.InterpolationMode  = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $g.SmoothingMode      = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
            $g.PixelOffsetMode    = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $g.DrawImage($SrcBmp, (New-Object System.Drawing.Rectangle($dx, $dy, $drawW, $drawH)), $TrimRect, [System.Drawing.GraphicsUnit]::Pixel)
        } finally { $g.Dispose() }
        $out.Save($DestPath, [System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $out.Dispose() }
}

function Save-PortraitFromSprite {
    param(
        [string]$SpritePath,
        [string]$DestPath,
        [double]$HeadFraction = 0.56
    )
    $src = [System.Drawing.Bitmap]::FromFile($SpritePath)
    try {
        $trim = Get-OpaqueBounds -Bmp $src -AlphaThreshold 20
        $cropH = [int][Math]::Round($trim.Height * $HeadFraction)
        $cropSize = [Math]::Max($cropH, [int][Math]::Round($trim.Width * 0.88))
        $cx = $trim.X + ($trim.Width / 2.0)
        $sx = [int][Math]::Round($cx - ($cropSize / 2.0))
        $sy = [Math]::Max(0, $trim.Y - 4)

        $out = New-Object System.Drawing.Bitmap(128, 128, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        try {
            $g = [System.Drawing.Graphics]::FromImage($out)
            try {
                $g.Clear([System.Drawing.Color]::Transparent)
                $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $g.SmoothingMode     = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
                $g.PixelOffsetMode   = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $g.DrawImage($src, (New-Object System.Drawing.Rectangle(6, 6, 116, 116)), (New-Object System.Drawing.Rectangle($sx, $sy, $cropSize, $cropSize)), [System.Drawing.GraphicsUnit]::Pixel)
            } finally { $g.Dispose() }
            $out.Save($DestPath, [System.Drawing.Imaging.ImageFormat]::Png)
        } finally { $out.Dispose() }
    } finally { $src.Dispose() }
}

$bgOut = Join-Path $OutDir "map-bg.png"

if ($Only -eq "all" -or $Only -eq "background") {
    Write-Host "1/6 Resizing courtyard background..."
    Save-ResizedBackground -SrcPath $SrcBackground -DestPath $bgOut -Width 1600 -Height 900
}

if ($Only -eq "all" -or $Only -eq "hero") {
    Write-Host "2/6 Processing Hero 2x2 sheet..."
    $heroSheet = [System.Drawing.Bitmap]::FromFile($SrcHeroSheet)
    try {
        $hw = [int]($heroSheet.Width / 2)
        $hh = [int]($heroSheet.Height / 2)
        $heroSpecs = @(
            @{ Name = "hero_idle.png";  Qx = 0; Qy = 0 },
            @{ Name = "hero_walk1.png"; Qx = 1; Qy = 0 },
            @{ Name = "hero_walk2.png"; Qx = 0; Qy = 1 },
            @{ Name = "hero_cast.png";  Qx = 1; Qy = 1 }
        )
        foreach ($spec in $heroSpecs) {
            $raw = Extract-KeyedRegion -Sheet $heroSheet -Rx ($spec.Qx * $hw) -Ry ($spec.Qy * $hh) -Rw $hw -Rh $hh
            try {
                $trim = Get-OpaqueBounds -Bmp $raw
                $scale = 205.0 / $trim.Height
                Save-AnchoredSprite -SrcBmp $raw -TrimRect $trim -CanvasW 256 -CanvasH 256 -Scale $scale -AnchorX 128 -BottomY 240 -DestPath (Join-Path $OutDir $spec.Name)
            } finally { $raw.Dispose() }
        }
    } finally { $heroSheet.Dispose() }

    Save-PortraitFromSprite -SpritePath (Join-Path $OutDir "hero_idle.png") -DestPath (Join-Path $OutDir "hero_portrait.png") -HeadFraction 0.56
}

if ($Only -eq "all" -or $Only -eq "crops") {
    Write-Host "3/6 Processing Crop 2x2 sheet..."
    $cropSheet = [System.Drawing.Bitmap]::FromFile($SrcCropSheet)
    try {
        $cw = [int]($cropSheet.Width / 2)
        $ch = [int]($cropSheet.Height / 2)
        $cropSpecs = @(
            @{ Name = "crop_empty.png";  Qx = 0; Qy = 0 },
            @{ Name = "crop_sprout.png"; Qx = 1; Qy = 0 },
            @{ Name = "crop_ripe.png";   Qx = 0; Qy = 1 },
            @{ Name = "crop_golden.png"; Qx = 1; Qy = 1 }
        )
        $baseScale = $null
        foreach ($spec in $cropSpecs) {
            $raw = Extract-KeyedRegion -Sheet $cropSheet -Rx ($spec.Qx * $cw) -Ry ($spec.Qy * $ch) -Rw $cw -Rh $ch
            try {
                $trim = Get-OpaqueBounds -Bmp $raw
                if ($null -eq $baseScale) {
                    $baseScale = 200.0 / $trim.Width
                }
                Save-AnchoredSprite -SrcBmp $raw -TrimRect $trim -CanvasW 256 -CanvasH 256 -Scale $baseScale -AnchorX 128 -BottomY 228 -DestPath (Join-Path $OutDir $spec.Name)
            } finally { $raw.Dispose() }
        }
    } finally { $cropSheet.Dispose() }
}

if ($Only -eq "all" -or $Only -eq "props") {
    Write-Host "4/6 Processing Props 2x2 sheet..."
    $propsSheet = [System.Drawing.Bitmap]::FromFile($SrcPropsSheet)
    try {
        $pw = [int]($propsSheet.Width / 2)
        $ph = [int]($propsSheet.Height / 2)
        $propSpecs = @(
            @{ Name = "prop_tree.png";    Qx = 0; Qy = 0; CW = 320; CH = 320; TargetH = 292; AnchorX = 160; BottomY = 304; CenterV = $false },
            @{ Name = "prop_pillar.png";  Qx = 1; Qy = 0; CW = 220; CH = 220; TargetH = 195; AnchorX = 110; BottomY = 206; CenterV = $false },
            @{ Name = "prop_lantern.png"; Qx = 0; Qy = 1; CW = 180; CH = 220; TargetH = 198; AnchorX = 90;  BottomY = 208; CenterV = $false },
            @{ Name = "prop_wisp.png";    Qx = 1; Qy = 1; CW = 128; CH = 128; TargetH = 92;  AnchorX = 64;  BottomY = 110; CenterV = $true  }
        )
        foreach ($spec in $propSpecs) {
            $raw = Extract-KeyedRegion -Sheet $propsSheet -Rx ($spec.Qx * $pw) -Ry ($spec.Qy * $ph) -Rw $pw -Rh $ph
            try {
                $trim = Get-OpaqueBounds -Bmp $raw
                $scale = $spec.TargetH / [double]$trim.Height
                Save-AnchoredSprite -SrcBmp $raw -TrimRect $trim -CanvasW $spec.CW -CanvasH $spec.CH -Scale $scale -AnchorX $spec.AnchorX -BottomY $spec.BottomY -DestPath (Join-Path $OutDir $spec.Name) -CenterVertically $spec.CenterV
            } finally { $raw.Dispose() }
        }
    } finally { $propsSheet.Dispose() }
}

if ($Only -eq "all" -or $Only -eq "mentor") {
    Write-Host "5/6 Processing Mestra Flora..."
    $mentorSheet = [System.Drawing.Bitmap]::FromFile($SrcMentor)
    try {
        $raw = Extract-KeyedRegion -Sheet $mentorSheet -Rx 0 -Ry 0 -Rw $mentorSheet.Width -Rh $mentorSheet.Height
        try {
            $trim = Get-OpaqueBounds -Bmp $raw
            $scale = 218.0 / $trim.Height
            Save-AnchoredSprite -SrcBmp $raw -TrimRect $trim -CanvasW 256 -CanvasH 256 -Scale $scale -AnchorX 128 -BottomY 240 -DestPath (Join-Path $OutDir "mentor_idle.png")
        } finally { $raw.Dispose() }
    } finally { $mentorSheet.Dispose() }

    Save-PortraitFromSprite -SpritePath (Join-Path $OutDir "mentor_idle.png") -DestPath (Join-Path $OutDir "mentor_portrait.png") -HeadFraction 0.54
}

if ($Only -eq "all" -or $Only -eq "lumi_chest") {
    Write-Host "6/6 Processing Lumi Evoluída & Cesto Arcano 2x2 sheet..."
    $lumiChestSheet = [System.Drawing.Bitmap]::FromFile($SrcLumiChest)
    try {
        $lw = [int]($lumiChestSheet.Width / 2)
        $lh = [int]($lumiChestSheet.Height / 2)

        # Top-left & Top-right: Evolved Lumi (lock scale & top alignment so hat/body match seamlessly)
        $rawLumi = Extract-KeyedRegion -Sheet $lumiChestSheet -Rx 0 -Ry 0 -Rw $lw -Rh $lh
        $rawCarry = Extract-KeyedRegion -Sheet $lumiChestSheet -Rx $lw -Ry 0 -Rw $lw -Rh $lh
        try {
            $trimLumi = Get-OpaqueBounds -Bmp $rawLumi
            $trimCarry = Get-OpaqueBounds -Bmp $rawCarry
            $lumiScale = 94.0 / [double]$trimLumi.Height
            $lumiTopY = 12
            $lumiBottom = $lumiTopY + [int][Math]::Round($trimLumi.Height * $lumiScale)
            $carryBottom = $lumiTopY + [int][Math]::Round($trimCarry.Height * $lumiScale)
            Save-AnchoredSprite -SrcBmp $rawLumi -TrimRect $trimLumi -CanvasW 128 -CanvasH 128 -Scale $lumiScale -AnchorX 64 -BottomY $lumiBottom -DestPath (Join-Path $OutDir "lumi_evolved.png")
            Save-AnchoredSprite -SrcBmp $rawCarry -TrimRect $trimCarry -CanvasW 128 -CanvasH 128 -Scale $lumiScale -AnchorX 64 -BottomY $carryBottom -DestPath (Join-Path $OutDir "lumi_carry.png")
        } finally {
            $rawLumi.Dispose()
            $rawCarry.Dispose()
        }

        # Bottom-left & Bottom-right: Arcane Harvest Chest (lock scale by empty width & bottom anchor)
        $rawEmpty = Extract-KeyedRegion -Sheet $lumiChestSheet -Rx 0 -Ry $lh -Rw $lw -Rh $lh
        $rawFull = Extract-KeyedRegion -Sheet $lumiChestSheet -Rx $lw -Ry $lh -Rw $lw -Rh $lh
        try {
            $trimEmpty = Get-OpaqueBounds -Bmp $rawEmpty
            $trimFull = Get-OpaqueBounds -Bmp $rawFull
            $chestScale = 156.0 / [double]$trimEmpty.Width
            Save-AnchoredSprite -SrcBmp $rawEmpty -TrimRect $trimEmpty -CanvasW 200 -CanvasH 200 -Scale $chestScale -AnchorX 100 -BottomY 188 -DestPath (Join-Path $OutDir "prop_chest_empty.png")
            Save-AnchoredSprite -SrcBmp $rawFull -TrimRect $trimFull -CanvasW 200 -CanvasH 200 -Scale $chestScale -AnchorX 100 -BottomY 188 -DestPath (Join-Path $OutDir "prop_chest_full.png")
        } finally {
            $rawEmpty.Dispose()
            $rawFull.Dispose()
        }
    } finally { $lumiChestSheet.Dispose() }
}

if ($Only -eq "pack1") {
    if (-not $Pack1SheetPath -or -not (Test-Path $Pack1SheetPath)) {
        throw "Pack1SheetPath not found: $Pack1SheetPath"
    }
    Write-Host "Processing Pack 1 2x2 sheet..."
    $pack1Sheet = [System.Drawing.Bitmap]::FromFile($Pack1SheetPath)
    try {
        $pw1 = [int]($pack1Sheet.Width / 2)
        $ph1 = [int]($pack1Sheet.Height / 2)
        $pack1Specs = @(
            @{ Name = "prop_shop_tent.png";  Qx = 0; Qy = 0; CW = 320; CH = 320; TargetH = 285; AnchorX = 160; BottomY = 306; CenterV = $false },
            @{ Name = "npc_merchant.png";    Qx = 1; Qy = 0; CW = 256; CH = 256; TargetH = 208; AnchorX = 128; BottomY = 240; CenterV = $false },
            @{ Name = "animal_bunny.png";    Qx = 0; Qy = 1; CW = 128; CH = 128; TargetH = 88;  AnchorX = 64;  BottomY = 116; CenterV = $false },
            @{ Name = "prop_star_shard.png"; Qx = 1; Qy = 1; CW = 128; CH = 128; TargetH = 86;  AnchorX = 64;  BottomY = 110; CenterV = $true  }
        )
        foreach ($spec in $pack1Specs) {
            $raw = Extract-KeyedRegion -Sheet $pack1Sheet -Rx ($spec.Qx * $pw1) -Ry ($spec.Qy * $ph1) -Rw $pw1 -Rh $ph1
            try {
                $trim = Get-OpaqueBounds -Bmp $raw
                $scale = $spec.TargetH / [double]$trim.Height
                Save-AnchoredSprite -SrcBmp $raw -TrimRect $trim -CanvasW $spec.CW -CanvasH $spec.CH -Scale $scale -AnchorX $spec.AnchorX -BottomY $spec.BottomY -DestPath (Join-Path $OutDir $spec.Name) -CenterVertically $spec.CenterV
            } finally { $raw.Dispose() }
        }
    } finally { $pack1Sheet.Dispose() }

    Save-PortraitFromSprite -SpritePath (Join-Path $OutDir "npc_merchant.png") -DestPath (Join-Path $OutDir "merchant_portrait.png") -HeadFraction 0.54
}

if (-not $SkipQa) {
    Write-Host "Rendering QA Preview composite..."
    $qaDir = "C:\Users\tchar\.gemini\antigravity\brain\1b7e1d44-c3d4-408e-b476-9be03bd331e0\scratch"
    New-Item -ItemType Directory -Force -Path $qaDir | Out-Null
    $qaPath = Join-Path $qaDir "qa_preview_pack1.png"
    $qa = [System.Drawing.Bitmap]::FromFile($bgOut)
    try {
        $g = [System.Drawing.Graphics]::FromImage($qa)
        try {
            $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

            $placements = @(
                @{ File = "prop_tree.png";        X = 60;   Y = 140; W = 230; H = 230 },
                @{ File = "prop_shop_tent.png";   X = 185;  Y = 235; W = 220; H = 210 },
                @{ File = "npc_merchant.png";     X = 330;  Y = 305; W = 132; H = 132 },
                @{ File = "animal_bunny.png";     X = 210;  Y = 485; W = 68;  H = 68  },
                @{ File = "prop_star_shard.png";  X = 1140; Y = 460; W = 54;  H = 54  },
                @{ File = "prop_pillar.png";      X = 430;  Y = 120; W = 135; H = 135 },
                @{ File = "prop_lantern.png";     X = 320;  Y = 230; W = 95;  H = 116 },
                @{ File = "mentor_idle.png";      X = 735;  Y = 145; W = 145; H = 145 },
                @{ File = "prop_chest_empty.png"; X = 930;  Y = 195; W = 120; H = 120 },
                @{ File = "prop_chest_full.png";  X = 1070; Y = 195; W = 120; H = 120 },
                @{ File = "hero_idle.png";        X = 360;  Y = 340; W = 130; H = 130 },
                @{ File = "hero_walk1.png";       X = 500;  Y = 340; W = 130; H = 130 },
                @{ File = "hero_walk2.png";       X = 640;  Y = 340; W = 130; H = 130 },
                @{ File = "hero_cast.png";        X = 780;  Y = 340; W = 130; H = 130 },
                @{ File = "prop_wisp.png";        X = 930;  Y = 350; W = 56;  H = 56  },
                @{ File = "lumi_evolved.png";     X = 1005; Y = 344; W = 68;  H = 68  },
                @{ File = "lumi_carry.png";       X = 1085; Y = 344; W = 68;  H = 68  },
                @{ File = "crop_empty.png";       X = 350;  Y = 510; W = 150; H = 150 },
                @{ File = "crop_sprout.png";      X = 520;  Y = 510; W = 150; H = 150 },
                @{ File = "crop_ripe.png";        X = 690;  Y = 510; W = 150; H = 150 },
                @{ File = "crop_golden.png";      X = 860;  Y = 510; W = 150; H = 150 }
            )

            foreach ($p in $placements) {
                $fp = Join-Path $OutDir $p.File
                if (Test-Path $fp) {
                    $img = [System.Drawing.Bitmap]::FromFile($fp)
                    try {
                        $g.DrawImage($img, $p.X, $p.Y, $p.W, $p.H)
                    } finally { $img.Dispose() }
                }
            }
        } finally { $g.Dispose() }
        $qa.Save($qaPath, [System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $qa.Dispose() }
    Write-Host "QA Preview written to: $qaPath"
}

Write-Host "Done! Assets written to: $OutDir"
