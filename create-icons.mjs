import sharp from 'sharp';
import toIco from 'to-ico';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create a simple orange/red square icon
const size = 256;
const channels = 4;
const buffer = Buffer.alloc(size * size * channels);

for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const idx = (y * size + x) * channels;
    buffer[idx] = 249;     // R
    buffer[idx + 1] = 115; // G
    buffer[idx + 2] = 22;  // B
    buffer[idx + 3] = 255; // A
  }
}

async function generate() {
  const iconsDir = path.join(__dirname, 'src-tauri', 'icons');
  fs.mkdirSync(iconsDir, { recursive: true });

  // Create PNG buffer
  const pngBuffer = await sharp(buffer, {
    raw: { width: size, height: size, channels }
  })
    .resize(256, 256)
    .png()
    .toBuffer();

  // Create ICO from PNG buffer
  const icoBuffer = await toIco([pngBuffer]);
  
  fs.writeFileSync(path.join(iconsDir, 'icon.png'), pngBuffer);
  fs.writeFileSync(path.join(iconsDir, 'icon.ico'), icoBuffer);
  
  console.log('Icons created successfully!');
}

generate().catch(console.error);
