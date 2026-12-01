#!/usr/bin/env bun
// «Мишээлтэй тоглоё» — гарын авлагыг PDF болгоно.
//
// Арга: guide.html-ийн одоогийн @media print CSS-ийг ашиглаж, Chrome/Edge-ийн
// headless горимоор A4 хуудаслалттай PDF үүсгэнэ. Нэмэлт сан хэрэггүй —
// зөвхөн компьютерт суусан browser.
//
// Ажиллуулах: bun run guide:pdf   (эсвэл bun scripts/guide-to-pdf.js)

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { countPdfPages } from './pdf-page-count.js';

const SRC = resolve(import.meta.dir, '..', 'public', 'guide.html');
const OUT = resolve(import.meta.dir, '..', 'public', 'guide.pdf');

const BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

function findBrowser() {
  const found = BROWSERS.find((p) => existsSync(p));
  if (!found) {
    throw new Error(
      'Chrome эсвэл Edge олдсонгүй. Суулгаад дахин ажиллуулна уу (эсвэл Ctrl+P → «PDF болгон хадгалах»).',
    );
  }
  return found;
}

function fileUrl(path) {
  return `file:///${path.replace(/\\/g, '/')}`;
}

if (!existsSync(SRC)) throw new Error(`Эх файл олдсонгүй: ${SRC}`);

const browser = findBrowser();
const profile = join(tmpdir(), `misheel-pdf-${Date.now()}`);
mkdirSync(profile, { recursive: true });
mkdirSync(dirname(OUT), { recursive: true });
if (existsSync(OUT)) rmSync(OUT);

const args = [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--no-pdf-header-footer',
  '--print-to-pdf-no-header',
  '--run-all-compositor-stages-before-draw',
  '--virtual-time-budget=20000',
  `--user-data-dir=${profile}`,
  `--print-to-pdf=${OUT}`,
  fileUrl(SRC),
];

console.log(`PDF үүсгэж байна: ${browser}`);
const res = spawnSync(browser, args, { encoding: 'utf8', timeout: 180000 });

rmSync(profile, { recursive: true, force: true });

if (!existsSync(OUT)) {
  console.error(res.stderr?.split('\n').slice(-5).join('\n') || '');
  throw new Error('PDF үүссэнгүй.');
}

const info = countPdfPages(OUT);
const kb = Math.round(statSync(OUT).size / 1024);
console.log(`✓ public/guide.pdf — ${info.pages} хуудас, ${kb} KB (A4)`);
if (info.pages < 10) {
  console.warn('⚠ Хуудас цөөн байна — HTML-ээ шалгана уу.');
  process.exit(1);
}
