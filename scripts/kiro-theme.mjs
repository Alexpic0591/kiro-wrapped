// Recolors and retypes the story page for Kiro: purple and lavender-grey, as on kiro.dev.
// Kiro's own fonts are proprietary, so Space Grotesk and Space Mono stand in. No logos.
const COLORS = {
  F3EEE3: 'F2F1F4', FFF6EA: 'F2F1F4', FFF8EE: 'FFFFFF', EDE8DC: 'EAE8ED',
  161412: '19161D', '24201C': '28242E', '0C0B0A': '0E0C11', '0B0A09': '0E0C11',
  E2653A: '9046FF', FF6B35: '9046FF', FF8E5E: 'A66BFF', '6C4BFF': '7138CC',
  C8F43A: 'D9C2FF', FF7AB8: 'B58CFF', FF9ECB: 'C7A8FF', '55C6F5': 'EBE1FC', '37BDF8': 'B58CFF',
  FFC53D: 'D9C2FF', FFD23F: 'D9C2FF', '0F3B2D': '352F3D', A3F0C4: 'EBE1FC', '1A1240': '231B33',
};
const RGB = { '22,20,18': '25,22,29', '163,240,196': '217,194,255' };
const FONTS = 'family=Space+Grotesk:wght@400..700&family=Space+Mono:wght@400;700';

export const kiroTheme = s => s
  .replace(/#([0-9A-Fa-f]{6})\b/g, (m, h) => (COLORS[h.toUpperCase()] ? '#' + COLORS[h.toUpperCase()] : m))
  .replace(/rgba\((22,20,18|163,240,196),/g, (m, c) => `rgba(${RGB[c]},`)
  .replace(/family=Bricolage\+Grotesque[^&]*&family=JetBrains\+Mono[^&]*/, FONTS)
  .replaceAll('Bricolage Grotesque', 'Space Grotesk')
  .replaceAll('JetBrains Mono', 'Space Mono')
  .replace('</style>', '.grain{display:none}\n</style>');
