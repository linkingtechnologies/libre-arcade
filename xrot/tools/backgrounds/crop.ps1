# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Cuts the square of each photograph that becomes a 200x200 background (Windows PowerShell, System.Drawing).
Add-Type -AssemblyName System.Drawing
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
# source, output, left, top, side
$cuts = @(
  @('canyon.jpg', 'bg1.png', 250, 0, 639),
  @('redwoods.jpg', 'bg2.png', 180, 0, 486),
  @('mars.jpg', 'bg4.png', 25, 0, 512)
)
foreach ($c in $cuts) {
  $src = [System.Drawing.Image]::FromFile((Join-Path $here $c[0]))
  $dst = New-Object System.Drawing.Bitmap 200, 200, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $attr = New-Object System.Drawing.Imaging.ImageAttributes
  $attr.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::TileFlipXY)
  $rect = New-Object System.Drawing.Rectangle 0, 0, 200, 200
  $g.DrawImage($src, $rect, $c[2], $c[3], $c[4], $c[4], [System.Drawing.GraphicsUnit]::Pixel, $attr)
  $dst.Save((Join-Path $here $c[1]), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $dst.Dispose(); $src.Dispose()
}
