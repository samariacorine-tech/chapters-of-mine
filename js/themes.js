// The theme engine: palettes, fonts and every appearance choice.
// Applying a theme only changes how things look, never your records.

const P = (o) => o; // readability marker for palette objects

export const THEMES = {
  luxuryCheetah: {
    name: 'Luxury Cheetah',
    summary: 'Espresso leather, ivory pages, muted gold and a touch of cheetah.',
    heading: 'bodoni', background: 'leather', cover: 'cheetahLeather',
    light: P({ canvas: '#4A3427', canvasDeep: '#2B1E16', paper: '#FBF6EC', paperShade: '#EFE3D0', ink: '#3A2A20', inkSoft: '#7C6553', accent: '#B8955A', accentSoft: '#E9D9B4', rule: '#E2D2BB', spotBase: '#C8955C', spotDark: '#2E1F17',
      tabs: ['#C08A55', '#B8955A', '#9C6B4A', '#D2B48C', '#8A6A55', '#C9A27E', '#7B5236', '#A9855E', '#6B4A33'] }),
    dark: P({ canvas: '#21170F', canvasDeep: '#120C08', paper: '#2C221B', paperShade: '#241B15', ink: '#F2E6D3', inkSoft: '#BDA68C', accent: '#D2B178', accentSoft: '#5A4631', rule: '#40322A', spotBase: '#8F6A44', spotDark: '#1A120D',
      tabs: ['#B07D4C', '#C9A66B', '#93664A', '#B89B76', '#86675A', '#B08F6E', '#8B5E40', '#A0815C', '#7A5540'] })
  },
  minimalistBlack: {
    name: 'Minimalist Black',
    summary: 'Black leather, bright white pages and a restrained gold line.',
    heading: 'didot', background: 'plain', cover: 'blackLeather',
    light: P({ canvas: '#161514', canvasDeep: '#050505', paper: '#FAFAF7', paperShade: '#EDEDE8', ink: '#151515', inkSoft: '#6B6B68', accent: '#A88D57', accentSoft: '#E6DCC5', rule: '#E3E3DE', spotBase: '#3A3632', spotDark: '#0A0A0A',
      tabs: ['#3A3836', '#4A4745', '#2F2D2B', '#55514D', '#403D3A', '#5E5A55', '#343230', '#4D4945', '#262423'] }),
    dark: P({ canvas: '#050505', canvasDeep: '#000000', paper: '#171717', paperShade: '#111111', ink: '#EDEDEA', inkSoft: '#9A9A96', accent: '#C6AA72', accentSoft: '#3E3628', rule: '#2C2C2C', spotBase: '#2A2826', spotDark: '#000000',
      tabs: ['#2E2D2C', '#3B3A38', '#262524', '#444240', '#333230', '#4B4946', '#2A2928', '#3F3D3B', '#222120'] })
  },
  cleanWhite: {
    name: 'Clean White',
    summary: 'Airy white pages on a soft gray desk, with quiet taupe details.',
    heading: 'newYork', background: 'plain', cover: 'ivoryLinen',
    light: P({ canvas: '#E7E6E2', canvasDeep: '#D6D4CF', paper: '#FFFFFF', paperShade: '#F3F2EF', ink: '#23221F', inkSoft: '#76736D', accent: '#9A8562', accentSoft: '#EDE6D8', rule: '#E8E6E1', spotBase: '#E0D6C6', spotDark: '#8C7B66',
      tabs: ['#D9CFC0', '#CFC6B8', '#E2D9CB', '#C6BCAE', '#DDD3C5', '#D3C9BA', '#C9BFB1', '#E0D7C9', '#CCC2B4'] }),
    dark: P({ canvas: '#1C1C1E', canvasDeep: '#111113', paper: '#2A2A2C', paperShade: '#232325', ink: '#F2F1EE', inkSoft: '#A5A39E', accent: '#C2AE88', accentSoft: '#403A30', rule: '#3A3A3C', spotBase: '#5A544B', spotDark: '#1B1A18',
      tabs: ['#4A4640', '#55504A', '#423E39', '#5C5751', '#4E4A44', '#615B54', '#46423D', '#58534D', '#3F3B37'] })
  },
  warmNeutral: {
    name: 'Warm Neutral',
    summary: 'Taupe linen, oatmeal pages and soft caramel accents.',
    heading: 'cochin', background: 'linen', cover: 'espressoLeather',
    light: P({ canvas: '#BFAE97', canvasDeep: '#9E8B73', paper: '#FAF5EE', paperShade: '#EEE5D8', ink: '#4A3F35', inkSoft: '#857565', accent: '#A8865C', accentSoft: '#EADBC4', rule: '#E6DACA', spotBase: '#C9AE88', spotDark: '#5C4A39',
      tabs: ['#B59A78', '#C4AB8A', '#A88E6E', '#D0BA9C', '#9F8668', '#BCA284', '#917A5E', '#C8B190', '#8A7358'] }),
    dark: P({ canvas: '#2B251F', canvasDeep: '#1C1813', paper: '#332C25', paperShade: '#2B251F', ink: '#F1E8DB', inkSoft: '#BBAA94', accent: '#C9A77A', accentSoft: '#4E4233', rule: '#473D33', spotBase: '#7A6650', spotDark: '#231C15',
      tabs: ['#7E6A54', '#8C775F', '#725F4B', '#97826A', '#6C5A47', '#887360', '#655342', '#917C64', '#5E4E3E'] })
  },
  softFeminine: {
    name: 'Soft Feminine',
    summary: 'Blush velvet, petal-white pages and rose-gold details.',
    heading: 'didot', background: 'plain', cover: 'blushVelvet',
    light: P({ canvas: '#E3C7C2', canvasDeep: '#CFA9A3', paper: '#FFF8F5', paperShade: '#F7E9E4', ink: '#553A40', inkSoft: '#93737A', accent: '#BF8F7E', accentSoft: '#F2DDD5', rule: '#F0DCD6', spotBase: '#E8C4B8', spotDark: '#8F5F5C',
      tabs: ['#E7C3BD', '#D9B3B8', '#EED2C4', '#C9B3C9', '#E3BFB0', '#D8C6D9', '#F0CFC8', '#C7D3C1', '#E6C9C9'] }),
    dark: P({ canvas: '#2E2224', canvasDeep: '#1E1617', paper: '#382B2E', paperShade: '#302427', ink: '#F7E7E5', inkSoft: '#C6A6AB', accent: '#D8A796', accentSoft: '#553C39', rule: '#4A383B', spotBase: '#8C6460', spotDark: '#2A1B1C',
      tabs: ['#8A6066', '#7E5E6E', '#936B62', '#6F5D74', '#8C6658', '#766478', '#9A7068', '#667260', '#86686A'] })
  },
  modernMonochrome: {
    name: 'Modern Monochrome',
    summary: 'Graphite cloth, crisp gray pages and clean sans-serif type.',
    heading: 'modern', background: 'plain', cover: 'slateCloth',
    light: P({ canvas: '#3A3A3C', canvasDeep: '#222224', paper: '#F5F5F4', paperShade: '#E8E8E6', ink: '#1B1B1C', inkSoft: '#6E6E72', accent: '#5F6168', accentSoft: '#DCDCE0', rule: '#E0E0DE', spotBase: '#6A6B70', spotDark: '#1A1A1C',
      tabs: ['#6B6D73', '#7A7C82', '#5E6066', '#878990', '#63656B', '#8F9198', '#585A60', '#81838A', '#4F5156'] }),
    dark: P({ canvas: '#141416', canvasDeep: '#0A0A0B', paper: '#1F1F21', paperShade: '#19191B', ink: '#EEEEEF', inkSoft: '#9C9CA2', accent: '#A9ABB3', accentSoft: '#35363B', rule: '#313134', spotBase: '#45464B', spotDark: '#0E0E10',
      tabs: ['#4A4C52', '#55575E', '#414349', '#5F6168', '#46484E', '#666870', '#3D3F44', '#5A5C63', '#383A3F'] })
  }
};

/** Heading typefaces. Apple fonts come with the iPad; Cormorant Garamond is bundled. */
export const HEADING_FONTS = {
  bodoni:     { name: 'Bodoni',             stack: '"Bodoni 72", "Bodoni Moda", Didot, "Cormorant Garamond", serif' },
  didot:      { name: 'Didot',              stack: 'Didot, "Bodoni 72", "Cormorant Garamond", serif' },
  cormorant:  { name: 'Cormorant Garamond', stack: '"Cormorant Garamond", Garamond, serif' },
  baskerville:{ name: 'Baskerville',        stack: 'Baskerville, "Libre Baskerville", "Cormorant Garamond", serif' },
  hoefler:    { name: 'Hoefler Text',       stack: '"Hoefler Text", "Cormorant Garamond", Georgia, serif' },
  cochin:     { name: 'Cochin',             stack: 'Cochin, "Cormorant Garamond", Georgia, serif' },
  georgia:    { name: 'Georgia',            stack: 'Georgia, "Source Serif 4", serif' },
  newYork:    { name: 'New York',           stack: 'ui-serif, "New York", "Source Serif 4", Georgia, serif' },
  modern:     { name: 'Modern Sans',        stack: 'system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif' },
  rounded:    { name: 'Soft Rounded',       stack: 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif' }
};

export const BODY_FONTS = {
  serif:   { name: 'Serif',      stack: '"Source Serif 4", ui-serif, Georgia, serif' },
  sans:    { name: 'Sans Serif', stack: 'system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif' },
  rounded: { name: 'Rounded',    stack: 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif' }
};

export const TEXT_SIZES = {
  small: { name: 'Small', scale: 0.92 },
  standard: { name: 'Standard', scale: 1 },
  large: { name: 'Large', scale: 1.1 },
  extraLarge: { name: 'Extra Large', scale: 1.2 },
  largest: { name: 'Largest', scale: 1.32 }
};

export const BACKGROUNDS = { leather: 'Leather', cheetah: 'Cheetah', linen: 'Linen', plain: 'Plain' };

export const COVERS = {
  cheetahLeather: { name: 'Cheetah Leather', light: false },
  espressoLeather: { name: 'Espresso Leather', light: false },
  ivoryLinen: { name: 'Ivory Linen', light: true },
  blackLeather: { name: 'Black Leather', light: false },
  blushVelvet: { name: 'Blush Velvet', light: true },
  slateCloth: { name: 'Slate Cloth', light: false }
};

export const coverInk = cover => (cover === 'ivoryLinen' ? '#4A3A2E' : cover === 'blushVelvet' ? '#4E3236' : '#F4E8D3');

/** Defaults for every appearance setting. Style choices set to null follow the theme. */
export const DEFAULT_PREFS = Object.freeze({
  themeId: 'luxuryCheetah',
  appearance: 'system',      // system | light | dark
  headingFont: null,
  bodyFont: 'serif',
  textSize: 'standard',
  accent: null,              // custom accent color, or null for the theme's
  paper: null,               // custom paper color (light mode), or null
  background: null,
  cover: null,
  patternStrength: 0.6,
  paperTexture: true,
  ruledLines: true,
  rings: true,
  pageNumbers: true,
  dividers: true,
  sidebar: 'expanded',       // expanded | compact | hidden
  floatingSide: 'right',     // left | right
  name: 'Samaria'
});

/** Fills in any setting missing from older saved data. */
export function normalizePrefs(saved) {
  const p = { ...DEFAULT_PREFS, ...(saved || {}) };
  if (!THEMES[p.themeId]) p.themeId = DEFAULT_PREFS.themeId;
  if (p.headingFont && !HEADING_FONTS[p.headingFont]) p.headingFont = null;
  if (!BODY_FONTS[p.bodyFont]) p.bodyFont = 'serif';
  if (!TEXT_SIZES[p.textSize]) p.textSize = 'standard';
  if (p.background && !BACKGROUNDS[p.background]) p.background = null;
  if (p.cover && !COVERS[p.cover]) p.cover = null;
  return p;
}

export function resolve(prefs, dark) {
  const theme = THEMES[prefs.themeId];
  const palette = { ...(dark ? theme.dark : theme.light) };
  if (prefs.accent) palette.accent = prefs.accent;
  if (prefs.paper && !dark) palette.paper = prefs.paper;
  return {
    theme,
    palette,
    heading: prefs.headingFont || theme.heading,
    background: prefs.background || theme.background,
    cover: prefs.cover || theme.cover
  };
}
