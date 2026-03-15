$ErrorActionPreference = 'Stop'

# 龙虾助手 ICO 生成脚本
# 需要安装 ImageMagick 或使用 .NET 自带功能

Add-Type -AssemblyName System.Drawing

$size = 256
$bitmap = New-Object System.Drawing.Bitmap $size, $size
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = 'AntiAlias'

# 背景颜色 - 橙色
$orangeBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 107, 53))
$whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
$darkBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(51, 51, 51))

# 绘制背景圆形
$graphics.FillEllipse($orangeBrush, 8, 8, 240, 240)

# 绘制龙虾身体（简化版）
$graphics.FillEllipse($whiteBrush, 78, 100, 100, 70)  # 身体
$graphics.FillEllipse($whiteBrush, 98, 65, 60, 60)     # 头部

# 眼睛
$graphics.FillEllipse($darkBrush, 113, 80, 10, 10)
$graphics.FillEllipse($darkBrush, 133, 80, 10, 10)

# 触角
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, 4)
$graphics.DrawLine($pen, 95, 75, 60, 40)
$graphics.DrawLine($pen, 161, 75, 196, 40)

# 尾巴
$pen.Width = 8
$graphics.DrawLine($pen, 128, 170, 90, 220)
$graphics.DrawLine($pen, 128, 170, 166, 220)

# 钳子
$pen.Width = 12
$graphics.DrawLine($pen, 78, 120, 40, 60)
$graphics.DrawLine($pen, 178, 120, 216, 60)

# 钳子圆
$orangeBrush2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 107, 53))
$graphics.FillEllipse($orangeBrush2, 30, 50, 20, 20)
$graphics.FillEllipse($orangeBrush2, 206, 50, 20, 20)

# 保存为 PNG（然后可以用其他工具转 ICO）
$pngPath = Join-Path $PSScriptRoot "public\longxia.png"
$bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)

# 创建 ICO（手动创建多个尺寸）
$icoPath = Join-Path $PSScriptRoot "src-tauri\icons\icon.ico"

# 确保 icons 目录存在
$iconsDir = Join-Path $PSScriptRoot "src-tauri\icons"
if (!(Test-Path $iconsDir)) {
    New-Item -ItemType Directory -Path $iconsDir -Force | Out-Null
}

# 创建不同尺寸的位图
$sizes = @(16, 32, 48, 256)
$images = @()

foreach ($s in $sizes) {
    $resized = New-Object System.Drawing.Bitmap $s, $s
    $g = [System.Drawing.Graphics]::FromImage($resized)
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.DrawImage($bitmap, 0, 0, $s, $s)
    $g.Dispose()
    $images += $resized
}

# 保存256x256 PNG作为主图标（Tauri可能需要）
$bitmap.Save($iconsDir + "\icon.png", [System.Drawing.Imaging.ImageFormat]::Png)

Write-Host "Icon generated:"
Write-Host "  PNG: $iconsDir\icon.png"

# Cleanup
$graphics.Dispose()
$bitmap.Dispose()
foreach ($img in $images) { $img.Dispose() }

Write-Host "Done!"
