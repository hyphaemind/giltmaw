const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const [, , toolDirectory, browserPath, destination] = process.argv;
if (!toolDirectory || !browserPath || !destination) {
  console.error('Usage: node operator/rasterize.cjs <playwright-core parent directory> <Chromium executable> <output directory>');
  process.exit(1);
}
const { chromium } = createRequire(path.resolve(toolDirectory, 'package.json'))('playwright-core');
const assets = [
  ['jadefang', 780, 916],
  ['wordmark', 1800, 310],
];

async function rasterize() {
  fs.mkdirSync(destination, { recursive: true });
  const browser = await chromium.launch({ executablePath: browserPath });
  try {
    const page = await browser.newPage();
    await page.route('**/*', route => route.abort());
    for (const [name, width, height] of assets) {
      const svg = fs.readFileSync(path.join(__dirname, '..', 'art', `${name}.svg`), 'utf8');
      const image = await page.evaluate(async ({ svg, width, height }) => {
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
        if (doc.querySelector('parsererror')) throw new Error('Invalid SVG');
        doc.documentElement.setAttribute('width', width);
        doc.documentElement.setAttribute('height', height);
        const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
        try {
          const img = new Image();
          img.src = url;
          await img.decode();
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          return canvas.toDataURL('image/png').split(',')[1];
        } finally {
          URL.revokeObjectURL(url);
        }
      }, { svg, width, height });
      fs.writeFileSync(path.join(destination, `${name}.png`), Buffer.from(image, 'base64'));
    }
  } finally {
    await browser.close();
  }
}

rasterize().catch(error => { console.error(error); process.exitCode = 1; });
