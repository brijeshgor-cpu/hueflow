// Theme management: liquid palettes, symbols and bottle styles. Cosmetic only: none of this changes the rules.

export const SYMBOLS = ['●', '▲', '■', '◆', '★', '✚', '⬢', '♥', '✦', '◗'].map((s) => s + '\uFE0E');

// Every palette has 10 colours (the most a puzzle uses). `unlock` is checked against progress in app.js.
export const PALETTES = [
  { id: 'classic', name: 'Classic', colours: ['#8DB89A', '#DB9469', '#7FB3D5', '#AD8CC7', '#E1C36F', '#EE6F6A', '#3F9C97', '#E79DBB', '#5D4A9C', '#B7641E'], names: ['sage green', 'terracotta', 'sky blue', 'lavender', 'mustard yellow', 'coral', 'teal', 'rose pink', 'deep violet', 'burnt orange'] },
  { id: 'clear', name: 'Clear', blurb: 'Colour-blind friendly, with symbols', symbols: true, colours: ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00', '#CC79A7', '#8B8B8B', '#4B2E83', '#9AD2A4'], names: ['orange', 'sky blue', 'bluish green', 'yellow', 'blue', 'vermilion', 'reddish purple', 'grey', 'indigo', 'mint'] },
  { id: 'mono', name: 'Monochrome', blurb: 'Symbols and shades', symbols: true, colours: ['#2B2B2B', '#4A4A4A', '#6A6A6A', '#8A8A8A', '#A8A8A8', '#C4C4C4', '#DDDDDD', '#3A3F47', '#7A746C', '#B9B2A6'], names: ['charcoal', 'graphite', 'slate', 'steel', 'silver', 'mist', 'pearl', 'ink', 'stone', 'sand'] },
  { id: 'pastel', name: 'Pastel', unlock: { k: 'classic', n: 10, t: 'Reach Classic level 10' }, colours: ['#A8D5BA', '#F4B9A0', '#A9CDE8', '#CDB4E0', '#F2DFA0', '#F7A1A1', '#8ED0C9', '#F5C2DA', '#9C8BC9', '#E5AE7C'], names: ['mint', 'peach', 'powder blue', 'lilac', 'butter', 'blush', 'seafoam', 'candy pink', 'periwinkle', 'apricot'] },
  { id: 'ocean', name: 'Ocean', unlock: { k: 'done', n: 25, t: 'Complete 25 puzzles' }, colours: ['#2E86AB', '#A3D9E2', '#1B4965', '#5FA8A0', '#EAD7A4', '#E07A5F', '#81B29A', '#5B6BA8', '#F2A65A', '#C9ADA7'], names: ['ocean blue', 'shallows', 'deep sea', 'kelp', 'sand', 'coral', 'sea glass', 'dusk blue', 'sunfish', 'shell'] },
  { id: 'sunset', name: 'Sunset', unlock: { k: 'perfect', n: 5, t: 'Earn 5 Perfect Pours' }, colours: ['#F25F5C', '#FFB677', '#FFE066', '#F78DA7', '#9B5DE5', '#5C2751', '#F48C06', '#3A86FF', '#FFCAD4', '#2EC4B6'], names: ['red sky', 'apricot', 'gold', 'pink cloud', 'violet', 'plum', 'amber', 'evening blue', 'blush', 'lagoon'] },
  { id: 'botanical', name: 'Botanical', unlock: { k: 'streak', n: 3, t: '3-day Daily Flow streak' }, colours: ['#6A994E', '#A7C957', '#386641', '#BC6C25', '#E9C46A', '#8E7DBE', '#D1495B', '#6D597A', '#F2CC8F', '#4D9DA1'], names: ['leaf', 'lime', 'fern', 'bark', 'pollen', 'iris', 'berry', 'heather', 'petal', 'pond'] },
  { id: 'retro', name: 'Retro', unlock: { k: 'mystery', n: 5, t: 'Solve 5 Mystery puzzles' }, colours: ['#E63946', '#F4A261', '#2A9D8F', '#264653', '#E9C46A', '#8D99AE', '#B5838D', '#457B9D', '#FFB4A2', '#6B705C'], names: ['tomato', 'tangerine', 'jade', 'petrol', 'mustard', 'pewter', 'mauve', 'denim', 'salmon', 'olive'] },
  { id: 'neon', name: 'Neon', dark: true, unlock: { k: 'survival', n: 10, t: 'Reach 10 in Survival' }, colours: ['#39FF14', '#FF2079', '#00E5FF', '#FFE600', '#B026FF', '#FF6B00', '#00FFA3', '#FF8BD8', '#4D7CFF', '#F5F5F5'], names: ['acid green', 'hot pink', 'cyan', 'electric yellow', 'ultraviolet', 'blaze', 'spring', 'candy', 'laser blue', 'white'] },
  { id: 'aurora', name: 'Aurora', unlock: { k: 'collection', n: 1, t: 'Finish a collection' }, colours: ['#4FD1C5', '#9F7AEA', '#68D391', '#F687B3', '#63B3ED', '#F6E05E', '#B83280', '#2C7A7B', '#ED8936', '#CBD5E0'], names: ['glacier', 'aurora violet', 'aurora green', 'polar pink', 'ice blue', 'starlight', 'magenta', 'fjord', 'ember', 'frost'] },
];

export const BOTTLES = [
  { id: 'classic', name: 'Classic glass' },
  { id: 'tube', name: 'Laboratory tube', unlock: { k: 'classic', n: 15, t: 'Reach Classic level 15' } },
  { id: 'flask', name: 'Rounded flask', unlock: { k: 'perfect', n: 10, t: 'Earn 10 Perfect Pours' } },
  { id: 'cylinder', name: 'Tall cylinder', unlock: { k: 'rush', n: 5, t: 'Solve 5 in a 60-second Rush' } },
  { id: 'geo', name: 'Geometric', unlock: { k: 'streak', n: 7, t: '7-day Daily Flow streak' } },
];

export const palette = (id) => PALETTES.find((p) => p.id === id) || PALETTES[0];

// Bottle outline geometry for a width W and liquid height LH (cap × unit).
// Returns the svg path, the lip rect, and where the liquid sits.
export function geometry(style, W, LH) {
  const g = STYLES[style] || STYLES.classic;
  return shape(g, W, LH);
}
const STYLES = {
    classic: { nw: 0.42, nh: 0.3, sh: 0.24, br: 0.3, pad: 0.1, lipH: 0.11, curve: true },
    tube: { nw: 0.78, nh: 0.14, sh: 0.06, br: 0.5, pad: 0.12, lipH: 0.09, curve: true, flare: 0.1 },
    flask: { nw: 0.34, nh: 0.36, sh: 0.32, br: 0.46, pad: 0.11, lipH: 0.1, curve: true },
    cylinder: { nw: 0.86, nh: 0.08, sh: 0.04, br: 0.12, pad: 0.1, lipH: 0.08, curve: false },
    geo: { nw: 0.44, nh: 0.26, sh: 0.22, br: 0.16, pad: 0.1, lipH: 0.1, curve: false, chamfer: true },
};
function shape(g, W, LH) {
  const lip = g.lipH * W;
  const nh = g.nh * W, sh = g.sh * W, pad = g.pad * W;
  const nw = g.nw * W, br = Math.min(g.br * W, W / 2);
  const bodyTop = lip + nh + sh;
  const H = bodyTop + LH + pad * 1.1;
  const xl = (W - nw) / 2, xr = (W + nw) / 2;
  const L = 1.2, R = W - 1.2;
  let d;
  if (g.chamfer) {
    const c = br;
    d = `M${xl},${lip} L${xl},${lip + nh} L${L},${bodyTop} L${L},${H - c} L${L + c},${H - 1.2} L${R - c},${H - 1.2} L${R},${H - c} L${R},${bodyTop} L${xr},${lip + nh} L${xr},${lip}`;
  } else if (g.curve) {
    d = `M${xl},${lip} L${xl},${lip + nh} C${xl},${lip + nh + sh * 0.6} ${L},${lip + nh + sh * 0.4} ${L},${bodyTop} L${L},${H - br} Q${L},${H - 1.2} ${L + br},${H - 1.2} L${R - br},${H - 1.2} Q${R},${H - 1.2} ${R},${H - br} L${R},${bodyTop} C${R},${lip + nh + sh * 0.4} ${xr},${lip + nh + sh * 0.6} ${xr},${lip + nh} L${xr},${lip}`;
  } else {
    d = `M${xl},${lip} L${xl},${lip + nh} L${L},${bodyTop} L${L},${H - br} Q${L},${H - 1.2} ${L + br},${H - 1.2} L${R - br},${H - 1.2} Q${R},${H - 1.2} ${R},${H - br} L${R},${bodyTop} L${xr},${lip + nh} L${xr},${lip}`;
  }
  const flare = (g.flare || 0.06) * W;
  return {
    W, H, d,
    lip: { x: xl - flare, y: 1.2, w: nw + flare * 2, h: lip + 1, r: Math.min(5, lip / 2) },
    liq: { left: pad, width: W - pad * 2, bottom: pad * 0.9, height: LH, radius: `3px 3px ${Math.max(3, br - pad)}px ${Math.max(3, br - pad)}px` },
    ref: `M${pad * 0.9},${bodyTop + 6} L${pad * 0.9},${bodyTop + Math.min(LH * 0.45, 60)}`,
    mouthY: 1.2,
    bodyTop,
    nx0: xl, nx1: xr, lipY: lip, neckY: lip + nh, liqR: Math.max(3, br - pad),
  };
}
