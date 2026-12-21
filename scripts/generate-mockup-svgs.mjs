import fs from 'node:fs';
import path from 'node:path';

const outProducts = path.resolve('apps/web-frontend/public/images/products');
const outCategories = path.resolve('apps/web-frontend/public/images/categories');
const outBanners = path.resolve('apps/web-frontend/public/images/banners');
fs.mkdirSync(outProducts, { recursive: true });
fs.mkdirSync(outCategories, { recursive: true });
fs.mkdirSync(outBanners, { recursive: true });

function jarMockupSvg({ name, accent, fillMain, fillSpeck, ingredientNote }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#FCF9F2"/>
      <stop offset="100%" stop-color="#EDE5D4"/>
    </radialGradient>
    <linearGradient id="lid" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#07271A"/>
      <stop offset="35%" stop-color="#124C34"/>
      <stop offset="70%" stop-color="#0B3825"/>
      <stop offset="100%" stop-color="#062015"/>
    </linearGradient>
    <linearGradient id="glass" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.45"/>
      <stop offset="15%" stop-color="#ffffff" stop-opacity="0.08"/>
      <stop offset="85%" stop-color="#ffffff" stop-opacity="0.05"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.38"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-10%" width="140%" height="140%">
      <feDropShadow dx="0" dy="26" stdDeviation="22" flood-color="#202B23" flood-opacity="0.18"/>
    </filter>
  </defs>
  <rect width="1000" height="1000" fill="url(#bg)"/>
  <ellipse cx="500" cy="835" rx="220" ry="34" fill="#3A2F22" opacity="0.16"/>
  <g filter="url(#shadow)">
    <!-- Jar Body -->
    <rect x="295" y="255" width="410" height="565" rx="56" fill="${fillMain}" stroke="#D8CEBC" stroke-width="4"/>
    <!-- Pickle texture chunks -->
    <circle cx="360" cy="330" r="32" fill="${fillSpeck}" opacity="0.75"/>
    <circle cx="440" cy="310" r="24" fill="${accent}" opacity="0.7"/>
    <circle cx="560" cy="325" r="36" fill="${fillSpeck}" opacity="0.8"/>
    <circle cx="640" cy="350" r="28" fill="${accent}" opacity="0.65"/>
    <circle cx="350" cy="740" r="34" fill="${fillSpeck}" opacity="0.8"/>
    <circle cx="465" cy="765" r="28" fill="${accent}" opacity="0.75"/>
    <circle cx="585" cy="755" r="36" fill="${fillSpeck}" opacity="0.8"/>
    <circle cx="650" cy="725" r="24" fill="${accent}" opacity="0.7"/>
    <!-- Glass shine overlay -->
    <rect x="295" y="255" width="410" height="565" rx="56" fill="url(#glass)"/>
    <!-- Gold neck collar -->
    <rect x="315" y="226" width="370" height="32" rx="8" fill="#C89B3C"/>
    <!-- Forest green twist lid -->
    <rect x="298" y="168" width="404" height="66" rx="18" fill="url(#lid)"/>
    <rect x="310" y="176" width="380" height="8" rx="4" fill="#2A6B4F" opacity="0.45"/>
    <!-- Matte Cream Label -->
    <rect x="322" y="388" width="356" height="310" rx="10" fill="#FAF6EC" stroke="#0B3825" stroke-width="3"/>
    <rect x="334" y="400" width="332" height="286" rx="6" fill="none" stroke="${accent}" stroke-width="2"/>
    <!-- Botanical motif -->
    <path d="M500 426 C485 438, 485 454, 500 462 C515 454, 515 438, 500 426 Z" fill="#0B3825"/>
    <path d="M476 444 C486 438, 496 446, 498 456 C486 458, 478 452, 476 444 Z" fill="#71843C"/>
    <path d="M524 444 C514 438, 504 446, 502 456 C514 458, 522 452, 524 444 Z" fill="#71843C"/>
    <text x="500" y="512" text-anchor="middle" font-family="Georgia, serif" font-size="38" font-weight="bold" letter-spacing="3" fill="#0B3825">MOKSHA</text>
    <text x="500" y="554" text-anchor="middle" font-family="Georgia, serif" font-size="38" font-weight="bold" letter-spacing="3" fill="#0B3825">HARVEST</text>
    <line x1="395" y1="575" x2="605" y2="575" stroke="#C89B3C" stroke-width="2.5"/>
    <text x="500" y="625" text-anchor="middle" font-family="Georgia, serif" font-size="31" font-weight="600" fill="#202B23">${name}</text>
    <text x="500" y="662" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" letter-spacing="2" fill="${accent}">${ingredientNote.toUpperCase()}</text>
  </g>
  <text x="500" y="938" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#68736B">CLIENT REVIEW PACKAGING MOCKUP • PURE • NATURAL • AUTHENTIC</text>
</svg>`;
}

function pouchMockupSvg({ name, accent, powderColor, subtitle }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#FCF9F2"/>
      <stop offset="100%" stop-color="#ECE4D2"/>
    </radialGradient>
    <linearGradient id="pouchBody" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#E7DFCC"/>
      <stop offset="18%" stop-color="#F8F3E7"/>
      <stop offset="82%" stop-color="#F6F0E2"/>
      <stop offset="100%" stop-color="#DDD3BD"/>
    </linearGradient>
    <linearGradient id="topBand" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#07271A"/>
      <stop offset="50%" stop-color="#0B3825"/>
      <stop offset="100%" stop-color="#07271A"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-10%" width="140%" height="140%">
      <feDropShadow dx="0" dy="24" stdDeviation="20" flood-color="#202B23" flood-opacity="0.16"/>
    </filter>
  </defs>
  <rect width="1000" height="1000" fill="url(#bg)"/>
  <ellipse cx="470" cy="842" rx="250" ry="34" fill="#3A2F22" opacity="0.14"/>
  <g filter="url(#shadow)">
    <!-- Stand-up Pouch -->
    <path d="M260 155 L680 155 L702 792 C704 824, 675 842, 640 842 L300 842 C265 842, 236 824, 238 792 Z" fill="url(#pouchBody)" stroke="#D4C9B2" stroke-width="3"/>
    <!-- Resealable Forest Green Header -->
    <path d="M260 155 L680 155 L684 265 L256 265 Z" fill="url(#topBand)"/>
    <line x1="258" y1="222" x2="682" y2="222" stroke="#C89B3C" stroke-width="3" opacity="0.85"/>
    <!-- Accent Ribbon -->
    <rect x="246" y="658" width="448" height="105" fill="${accent}"/>
    <rect x="246" y="652" width="448" height="6" fill="#C89B3C"/>
    <!-- Botanical Crest -->
    <circle cx="470" cy="345" r="46" fill="none" stroke="#0B3825" stroke-width="2" opacity="0.35"/>
    <path d="M470 315 C454 330, 454 352, 470 364 C486 352, 486 330, 470 315 Z" fill="#0B3825"/>
    <path d="M442 338 C455 330, 466 340, 468 355 C453 358, 444 350, 442 338 Z" fill="#71843C"/>
    <path d="M498 338 C485 330, 474 340, 472 355 C487 358, 496 350, 498 338 Z" fill="#71843C"/>
    <!-- Brand Typography -->
    <text x="470" y="438" text-anchor="middle" font-family="Georgia, serif" font-size="40" font-weight="bold" letter-spacing="4" fill="#0B3825">MOKSHA HARVEST</text>
    <text x="470" y="472" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" letter-spacing="4" fill="#68736B">PURE • NATURAL • AUTHENTIC</text>
    <line x1="365" y1="498" x2="575" y2="498" stroke="#C89B3C" stroke-width="2"/>
    <text x="470" y="562" text-anchor="middle" font-family="Georgia, serif" font-size="38" font-weight="bold" fill="#202B23">${name}</text>
    <text x="470" y="604" text-anchor="middle" font-family="Arial, sans-serif" font-size="19" fill="#68736B">${subtitle}</text>
    <text x="470" y="718" text-anchor="middle" font-family="Georgia, serif" font-size="22" letter-spacing="2" fill="#F8F3E7">MADE WITH CARE FOR BETTER LIVING</text>
  </g>
  <!-- Small ceramic bowl with powder beside pouch -->
  <g filter="url(#shadow)">
    <ellipse cx="730" cy="795" rx="115" ry="44" fill="#FAF6EC" stroke="#D8CEBC" stroke-width="3"/>
    <path d="M615 795 C625 855, 835 855, 845 795 Z" fill="#EFE8D7" stroke="#D8CEBC" stroke-width="3"/>
    <ellipse cx="730" cy="790" rx="95" ry="30" fill="${powderColor}"/>
    <path d="M655 786 Q730 742 805 786 Z" fill="${powderColor}"/>
  </g>
  <text x="500" y="938" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#68736B">CLIENT REVIEW PACKAGING MOCKUP • PURE • NATURAL • AUTHENTIC</text>
</svg>`;
}

function galleryDetailSvg({ title, subtitle, accent, items }) {
  const pills = items.slice(0, 6).map((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 130 + col * 380;
    const y = 370 + row * 120;
    return `<g>
      <rect x="${x}" y="${y}" width="340" height="84" rx="14" fill="#FFFFFF" stroke="#E5DFD2" stroke-width="2"/>
      <circle cx="${x + 42}" cy="${y + 42}" r="14" fill="${accent}" opacity="0.22"/>
      <circle cx="${x + 42}" cy="${y + 42}" r="6" fill="${accent}"/>
      <text x="${x + 76}" y="${y + 49}" font-family="Georgia, serif" font-size="24" fill="#202B23">${item}</text>
    </g>`;
  }).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
  <rect width="1000" height="1000" fill="#F8F3E7"/>
  <rect x="64" y="64" width="872" height="872" rx="28" fill="#FCF9F2" stroke="#E5DFD2" stroke-width="3"/>
  <text x="500" y="165" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" letter-spacing="5" fill="#C89B3C">MOKSHA HARVEST</text>
  <text x="500" y="232" text-anchor="middle" font-family="Georgia, serif" font-size="46" font-weight="bold" fill="#0B3825">${title}</text>
  <text x="500" y="285" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" fill="#68736B">${subtitle}</text>
  <line x1="360" y1="320" x2="640" y2="320" stroke="#C89B3C" stroke-width="2"/>
  ${pills}
  <text x="500" y="868" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#68736B">MADE WITH CARE FOR BETTER LIVING • PURE • NATURAL • AUTHENTIC</text>
</svg>`;
}

const remainingPickles = [
  { file: 'green-chilli-pickle-front.svg', name: 'Green Chilli Pickle', accent: '#71843C', fillMain: '#697E32', fillSpeck: '#3D531B', ingredientNote: 'Homemade Spiced Chilli' },
  { file: 'red-chilli-pickle-front.svg', name: 'Red Chilli Pickle', accent: '#801D35', fillMain: '#9B222B', fillSpeck: '#5C0D18', ingredientNote: 'Traditional Stuffed Chilli' },
];

for (const item of remainingPickles) {
  fs.writeFileSync(path.join(outProducts, item.file), jarMockupSvg(item));
}

const remainingPowders = [
  { file: 'moringa-powder-front.svg', name: 'Moringa Powder', accent: '#2E6A44', powderColor: '#4E8242', subtitle: 'Fine Sun-Dried Leaf Powder' },
  { file: 'tulsi-powder-front.svg', name: 'Tulsi Powder', accent: '#486F47', powderColor: '#5B7C4B', subtitle: 'Traditional Holy Basil Powder' },
  { file: 'methi-powder-front.svg', name: 'Methi Powder', accent: '#C89B3C', powderColor: '#C49A45', subtitle: 'Roasted Fenugreek Seed Powder' },
  { file: 'papaya-pulp-powder-front.svg', name: 'Papaya Pulp Powder', accent: '#D97B29', powderColor: '#E89238', subtitle: 'Natural Fruit Pulp Powder' },
  { file: 'beetroot-powder-front.svg', name: 'Beetroot Powder', accent: '#801D35', powderColor: '#8A1C3A', subtitle: 'Rich Ruby Beetroot Powder' },
  { file: 'pomegranate-powder-front.svg', name: 'Pomegranate Powder', accent: '#9E2A3B', powderColor: '#A93849', subtitle: 'Sun-Dried Pomegranate Powder' },
];

for (const item of remainingPowders) {
  fs.writeFileSync(path.join(outProducts, item.file), pouchMockupSvg(item));
}

// Also generate clean ingredient/serving spotlight cards for categories & secondary views
const categories = [
  { file: 'homemade-pickles.svg', title: 'Homemade Pickles', subtitle: 'Mango • Lemon • Green Chilli • Red Chilli', accent: '#801D35', items: ['Mango Pickle', 'Lemon Pickle', 'Green Chilli Pickle', 'Red Chilli Pickle'] },
  { file: 'chutney-powders.svg', title: 'Chutney Powders', subtitle: 'Authentic Karnataka Pudi Traditions', accent: '#593822', items: ['Groundnut Pudi', 'Flax Seed Pudi', 'Kadle Kobri Pudi', 'Niger Seeds Pudi'] },
  { file: 'healthy-powders.svg', title: 'Healthy Powders', subtitle: 'Carefully Dried Botanicals & Fruits', accent: '#0B3825', items: ['Amla & Moringa', 'Tulsi & Methi', 'Papaya & Carrot', 'Beetroot & Pomegranate'] },
  { file: 'freeze-dried-fruits.svg', title: 'Freeze-Dried Fruits', subtitle: 'Crisp Fruit Slices & Cubes', accent: '#801D35', items: ['Strawberry Slices', 'Jamoon Fruit Cubes', 'Resealable Pouches', 'No Added Sugar'] },
  { file: 'millets-and-malt.svg', title: 'Millets & Malt', subtitle: '15-Grain Traditional Ragi Millets Malt', accent: '#593822', items: ['Ragi & Millets', 'Black & Green Gram', 'Red Rice & Jowar', 'Sesame & Ajwain'] },
];

for (const c of categories) {
  fs.writeFileSync(path.join(outCategories, c.file), galleryDetailSvg(c));
}

// Generate Ragi Millets Malt 15-ingredient visual card for secondary gallery
fs.writeFileSync(
  path.join(outProducts, 'ragi-millets-malt-ingredients.svg'),
  galleryDetailSvg({
    title: '15 Wholesome Grains & Spices',
    subtitle: 'Traditional Ragi Millets Malt Ingredients',
    accent: '#801D35',
    items: ['Ragi & Pearl Millets', 'Foxtail Millet & Jowar', 'Red Rice & Wheat', 'Black, Green & Red Gram', 'Horse Gram & Soyabean', 'Sesame, Methi & Ajwain'],
  })
);

console.log('Generated remaining packaging mockups and category assets successfully.');
