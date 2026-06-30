const sharp = require('sharp');
const { execSync } = require('child_process');

async function processIcon() {
  const inputPath = 'C:\\Users\\hello\\Downloads\\mpesa-sms-tracker.png';
  const finalPath = 'assets\\icon.png';

  console.log('Using sharp to resize and optimize to 1024x1024...');
  await sharp(inputPath)
    .resize(1024, 1024, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 0 } // Transparent padding
    })
    .png({ compressionLevel: 9, adaptiveFiltering: true, palette: true, quality: 90 })
    .toFile(finalPath);

  console.log('Done! Running capacitor-assets...');
  execSync('npx capacitor-assets generate --android', { stdio: 'inherit' });

  console.log('All set!');
}

processIcon().catch(console.error);
