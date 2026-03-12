const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

// Create a simple 256x256 orange/red lobster-like color square
const size = 256;
const channels = 4; // RGBA
const buffer = Buffer.alloc(size * size * channels);

for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const idx = (y * size + x) * channels;
    // Orange color (lobster themed)
    buffer[idx] = 249;     // R
    buffer[idx + 1] = 115;  // G  
    buffer[idx + 2] = 22;   // B
    buffer[idx + 3] = 255; // A
  }
}

async function generate() {
  // Create icons directory
  const iconsDir = path.join(__dirname, 'src-tauri', 'icons');
  fs.mkdirSync(iconsDir, { recursive: true });
  
  // Save as PNG first
  const pngPath = path.join(iconsDir, 'icon.png');
  await sharp(buffer, {
    raw: { width: size, height: size, channels }
  })
    .resize(256, 256)
    .png()
    .toFile(pngPath);
  
  console.log('Created:', pngPath);
  
  // Create ICO file (simple version with 256x256 PNG)
  const icoPath = path.join(iconsDir, 'icon.ico');
  
  // For Windows, we'll just copy the PNG as ICO (Tauri can handle this)
  fs.copyFileSync(pngPath, icoPath);
  console.log('Created:', icoPath);
}

generate().catch(console.error);
