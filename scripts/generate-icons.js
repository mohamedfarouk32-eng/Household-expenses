import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const svgPath = path.resolve('public/icon.svg');
const svgBuffer = fs.readFileSync(svgPath);

async function generateIcons() {
  console.log('Generating PWA icons from public/icon.svg...');

  // 192x192 PNG
  await sharp(svgBuffer)
    .resize(192, 192)
    .png()
    .toFile('public/pwa-192x192.png');
  console.log('Created public/pwa-192x192.png');

  // 512x512 PNG
  await sharp(svgBuffer)
    .resize(512, 512)
    .png()
    .toFile('public/pwa-512x512.png');
  console.log('Created public/pwa-512x512.png');

  // 180x180 apple-touch-icon.png
  await sharp(svgBuffer)
    .resize(180, 180)
    .png()
    .toFile('public/apple-touch-icon.png');
  console.log('Created public/apple-touch-icon.png');

  // 48x48 favicon.ico / favicon.png
  await sharp(svgBuffer)
    .resize(48, 48)
    .png()
    .toFile('public/favicon.ico');
  console.log('Created public/favicon.ico');

  // 512x512 Maskable Icon with Safe Margin
  // Scale down the icon slightly (e.g. 410x410) and compose onto a 512x512 sunset background
  const scaledIcon = await sharp(svgBuffer)
    .resize(420, 420)
    .png()
    .toBuffer();

  // Create a 512x512 background with the sunset gradient
  const bgSvg = `
    <svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FF7A1A"/>
          <stop offset="50%" stop-color="#FF2E79"/>
          <stop offset="100%" stop-color="#8C25B9"/>
        </linearGradient>
      </defs>
      <rect width="512" height="512" fill="url(#bg)"/>
    </svg>
  `;

  await sharp(Buffer.from(bgSvg))
    .composite([{ input: scaledIcon, top: 46, left: 46 }])
    .png()
    .toFile('public/pwa-maskable-512x512.png');
  console.log('Created public/pwa-maskable-512x512.png');

  console.log('All icons generated successfully!');
}

generateIcons().catch((err) => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
