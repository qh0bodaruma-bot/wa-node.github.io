// カフェポイントカードの説明PDFを書き出す。
// 使い方: $env:PLAYWRIGHT_MODULE='<playwrightのindex.mjsの絶対パス>'; node scripts/build-cafe-point-card-pdf.mjs
// 元データ: pdf-src/cafe-point-card/guide.html → 出力: public/downloads/cafe-point-card-guide.pdf
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'pdf-src/cafe-point-card/guide.html');
const output = resolve(root, 'public/downloads/cafe-point-card-guide.pdf');

const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');

mkdirSync(dirname(output), { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(source).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: output, format: 'A4', printBackground: true, preferCSSPageSize: true });
  console.log(`PDF: ${output}`);
} finally {
  await browser.close();
}
