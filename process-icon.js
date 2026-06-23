const sharp = require('sharp');
const { execSync } = require('child_process');

async function processIcon() {
  const inputPath = 'C:\\Users\\hello\\Downloads\\app icon.png';
  const finalPath = 'assets\\icon.png';

  console.log('Using sharp to trim and resize to 1024x1024...');
  await sharp(inputPath)
    .trim() // Trims any uniform background edges
    .resize(1024, 1024, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 0 } // Transparent padding
    })
    .toFile(finalPath);

  console.log('Done! Running capacitor-assets...');
  execSync('npx capacitor-assets generate --android', { stdio: 'inherit' });

  console.log('All set!');
}

processIcon().catch(console.error);
