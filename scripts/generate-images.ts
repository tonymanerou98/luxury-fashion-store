/**
 * Generates studio-style SVG product visuals for the seed catalogue.
 * Replace them with real product photography via the admin panel
 * (image URLs) or by dropping files into /public/images/products.
 */
import fs from "node:fs";
import path from "node:path";
import { COLORS, SEED_PRODUCTS, type ColorKey } from "../prisma/catalog-data";

const OUT = path.join(process.cwd(), "public/images/products");
fs.mkdirSync(OUT, { recursive: true });

function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((n >> 16) & 255) + amount);
  const g = clamp(((n >> 8) & 255) + amount);
  const b = clamp((n & 255) + amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

const SHAPES: Record<string, { body: string; details: string; gold: string }> = {
  "t-skjorter": {
    body: "M330 210 Q400 255 470 210 L565 238 L670 330 L615 405 L562 372 L562 812 Q400 830 238 812 L238 372 L185 405 L130 330 L235 238 Z",
    details:
      '<path d="M330 210 Q400 272 470 210" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="7"/>' +
      '<path d="M238 372 L262 420 M562 372 L538 420" stroke="rgba(0,0,0,.12)" stroke-width="3"/>' +
      '<path d="M300 520 Q330 640 290 780 M505 470 Q480 620 520 790" fill="none" stroke="rgba(0,0,0,.08)" stroke-width="10"/>',
    gold: '<text x="400" y="330" text-anchor="middle" font-family="Georgia,serif" font-size="26" fill="#C9A24B" letter-spacing="4">LF</text>',
  },
  hettegensere: {
    body: "M300 250 L230 275 L150 440 L112 720 L172 736 L228 490 L236 820 Q400 838 564 820 L572 490 L628 736 L688 720 L650 440 L570 275 L500 250 Q520 120 400 108 Q280 120 300 250 Z",
    details:
      '<path d="M332 248 Q330 168 400 160 Q470 168 468 248 Q400 285 332 248 Z" fill="rgba(0,0,0,.28)"/>' +
      '<path d="M372 282 L366 400 M428 282 L434 400" stroke="rgba(255,255,255,.55)" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M296 600 L504 600 L536 712 L264 712 Z" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="4"/>' +
      '<path d="M236 790 Q400 806 564 790" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="22"/>' +
      '<path d="M228 490 Q250 560 240 640 M572 490 Q552 560 560 640" fill="none" stroke="rgba(0,0,0,.1)" stroke-width="8"/>',
    gold:
      '<circle cx="366" cy="404" r="7" fill="#C9A24B"/><circle cx="434" cy="404" r="7" fill="#C9A24B"/>',
  },
  jakker: {
    body: "M318 180 L228 210 L168 340 L128 780 L190 794 L236 440 L226 912 Q400 930 574 912 L564 440 L610 794 L672 780 L632 340 L572 210 L482 180 Q400 214 318 180 Z",
    details:
      '<path d="M318 180 L290 246 L350 318 L332 350 L400 492 L468 350 L450 318 L510 246 L482 180" fill="rgba(0,0,0,.16)" stroke="rgba(0,0,0,.25)" stroke-width="3"/>' +
      '<path d="M400 492 L400 912" stroke="rgba(0,0,0,.3)" stroke-width="4"/>' +
      '<path d="M262 640 L352 632 M448 632 L538 640" stroke="rgba(0,0,0,.25)" stroke-width="5"/>' +
      '<path d="M300 480 Q320 700 290 900 M510 480 Q486 700 512 900" fill="none" stroke="rgba(0,0,0,.08)" stroke-width="12"/>',
    gold:
      '<circle cx="418" cy="560" r="9" fill="#C9A24B"/><circle cx="418" cy="660" r="9" fill="#C9A24B"/><circle cx="418" cy="760" r="9" fill="#C9A24B"/>',
  },
  bukser: {
    body: "M268 150 L532 150 L538 206 L566 890 L428 898 L400 380 L372 898 L234 890 L262 206 Z",
    details:
      '<path d="M262 206 L538 206" stroke="rgba(0,0,0,.25)" stroke-width="5"/>' +
      '<path d="M400 206 L400 380" stroke="rgba(0,0,0,.25)" stroke-width="4"/>' +
      '<path d="M300 206 Q300 280 268 300 M500 206 Q500 280 532 300" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="4"/>' +
      '<path d="M318 230 L305 880 M482 230 L495 880" stroke="rgba(255,255,255,.12)" stroke-width="4"/>',
    gold: '<rect x="392" y="166" width="16" height="22" rx="3" fill="#C9A24B"/>',
  },
};

function garmentSvg(category: string, colorHex: string, variant: "front" | "detail") {
  const shape = SHAPES[category];
  const light = luminance(colorHex) > 0.6;
  const bgTop = variant === "detail" ? "#1B1917" : light ? "#D8D1C5" : "#F1EDE6";
  const bgBottom = variant === "detail" ? "#0C0B0A" : light ? "#C9C0B1" : "#E2DBD0";
  const viewBox = variant === "detail" ? "180 110 440 550" : "0 0 800 1000";
  const id = `${category}-${colorHex.slice(1)}-${variant}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice">
<defs>
<radialGradient id="bg-${id}" cx="50%" cy="38%" r="75%">
<stop offset="0%" stop-color="${bgTop}"/><stop offset="100%" stop-color="${bgBottom}"/>
</radialGradient>
<linearGradient id="g-${id}" x1="0" y1="0" x2="1" y2="1">
<stop offset="0%" stop-color="${shade(colorHex, 34)}"/>
<stop offset="55%" stop-color="${colorHex}"/>
<stop offset="100%" stop-color="${shade(colorHex, -38)}"/>
</linearGradient>
<filter id="s-${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="18"/></filter>
</defs>
<rect x="-200" y="-200" width="1200" height="1400" fill="url(#bg-${id})"/>
<ellipse cx="400" cy="940" rx="250" ry="26" fill="rgba(0,0,0,.18)" filter="url(#s-${id})"/>
<path d="${shape.body}" fill="url(#g-${id})" stroke="${shade(colorHex, -50)}" stroke-width="2" stroke-linejoin="round"/>
${shape.details}
${shape.gold}
</svg>`;
}

function heroSvg() {
  const coat = SHAPES.jakker;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<defs>
<radialGradient id="spot" cx="68%" cy="30%" r="65%"><stop offset="0%" stop-color="#3A3127"/><stop offset="45%" stop-color="#17140F"/><stop offset="100%" stop-color="#060505"/></radialGradient>
<linearGradient id="coat" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#CFA070"/><stop offset="50%" stop-color="#A97A4C"/><stop offset="100%" stop-color="#5C3F24"/></linearGradient>
<linearGradient id="coat2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3B3B3B"/><stop offset="60%" stop-color="#171717"/><stop offset="100%" stop-color="#050505"/></linearGradient>
<linearGradient id="gold" x1="0" x2="1"><stop offset="0%" stop-color="#8A6A2E"/><stop offset="50%" stop-color="#E5C77F"/><stop offset="100%" stop-color="#8A6A2E"/></linearGradient>
<filter id="blur"><feGaussianBlur stdDeviation="30"/></filter>
</defs>
<rect width="1600" height="1000" fill="url(#spot)"/>
<g opacity=".07" stroke="#E5C77F">${Array.from({ length: 24 }, (_, i) => `<line x1="${i * 70}" y1="0" x2="${i * 70 - 300}" y2="1000"/>`).join("")}</g>
<ellipse cx="1080" cy="960" rx="420" ry="40" fill="#000" opacity=".7" filter="url(#blur)"/>
<line x1="760" y1="40" x2="1400" y2="40" stroke="url(#gold)" stroke-width="4"/>
<g transform="translate(640 20) scale(0.9)">
<path d="M400 22 L400 90 M330 150 Q400 80 470 150" fill="none" stroke="url(#gold)" stroke-width="6"/>
<path d="${coat.body}" fill="url(#coat2)" stroke="#000" stroke-width="2"/>
${coat.details}
<circle cx="418" cy="560" r="9" fill="url(#gold)"/><circle cx="418" cy="660" r="9" fill="url(#gold)"/><circle cx="418" cy="760" r="9" fill="url(#gold)"/>
</g>
<g transform="translate(940 60) scale(0.88)">
<path d="M400 22 L400 90 M330 150 Q400 80 470 150" fill="none" stroke="url(#gold)" stroke-width="6"/>
<path d="${coat.body}" fill="url(#coat)" stroke="#3a2a18" stroke-width="2"/>
${coat.details}
<circle cx="418" cy="560" r="9" fill="url(#gold)"/><circle cx="418" cy="660" r="9" fill="url(#gold)"/><circle cx="418" cy="760" r="9" fill="url(#gold)"/>
</g>
</svg>`;
}

function categorySvg(category: string, hex: string) {
  return garmentSvg(category, hex, "front");
}

let count = 0;
for (const product of SEED_PRODUCTS) {
  product.colors.forEach((key: ColorKey) => {
    fs.writeFileSync(path.join(OUT, `${product.slug}-${key}.svg`), garmentSvg(product.category, COLORS[key].hex, "front"));
    count++;
  });
  fs.writeFileSync(
    path.join(OUT, `${product.slug}-detalj.svg`),
    garmentSvg(product.category, COLORS[product.colors[0]].hex, "detail"),
  );
  count++;
}

const IMG = path.join(process.cwd(), "public/images");
fs.writeFileSync(path.join(IMG, "hero.svg"), heroSvg());
const categoryColors: Record<string, string> = {
  "t-skjorter": COLORS.krem.hex,
  hettegensere: COLORS.gra.hex,
  jakker: COLORS.kamel.hex,
  bukser: COLORS.svart.hex,
};
for (const [cat, hex] of Object.entries(categoryColors)) {
  fs.writeFileSync(path.join(IMG, `kategori-${cat}.svg`), categorySvg(cat, hex));
}
fs.writeFileSync(path.join(IMG, "herre.svg"), garmentSvg("jakker", COLORS.marine.hex, "front"));
fs.writeFileSync(path.join(IMG, "dame.svg"), garmentSvg("jakker", COLORS.sand.hex, "front"));
console.log(`Genererte ${count} produktbilder + kampanjebilder.`);
