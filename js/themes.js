// The theme engine: palettes, fonts and every appearance choice.
// Applying a theme only changes how things look, never your records.

const P = (o) => o; // readability marker for palette objects

export const THEMES = {
  luxuryCheetah: {
    name: 'Luxury Cheetah',
    summary: 'Espresso leather, ivory pages, muted gold and cheetah. Bodoni and Source Serif.',
    heading: 'bodoni', body: 'serif', background: 'leather', cover: 'cheetahLeather',
    light: P({ canvas: '#4A3427', canvasDeep: '#2B1E16', paper: '#FBF6EC', paperShade: '#EFE3D0', ink: '#3A2A20', inkSoft: '#7C6553', accent: '#B8955A', accentSoft: '#E9D9B4', rule: '#E2D2BB', spotBase: '#C8955C', spotDark: '#2E1F17',
      tabs: ['#C08A55', '#B8955A', '#9C6B4A', '#D2B48C', '#8A6A55', '#C9A27E', '#7B5236', '#A9855E', '#6B4A33'] }),
    dark: P({ canvas: '#21170F', canvasDeep: '#120C08', paper: '#2C221B', paperShade: '#241B15', ink: '#F2E6D3', inkSoft: '#BDA68C', accent: '#D2B178', accentSoft: '#5A4631', rule: '#40322A', spotBase: '#8F6A44', spotDark: '#1A120D',
      tabs: ['#B07D4C', '#C9A66B', '#93664A', '#B89B76', '#86675A', '#B08F6E', '#8B5E40', '#A0815C', '#7A5540'] })
  },
  minimalistBlack: {
    name: 'Minimalist Black',
    summary: 'Black leather, crisp white pages and bright champagne gold. DM Serif and Inter.',
    heading: 'dmSerif', body: 'sans', background: 'plain', cover: 'blackLeather',
    light: P({ canvas: '#141312', canvasDeep: '#000000', paper: '#FFFFFF', paperShade: '#F0EEE9', ink: '#0E0E0E', inkSoft: '#5E5C58', accent: '#C9A227', accentSoft: '#F3E6B8', rule: '#E6E3DC', spotBase: '#3A3632', spotDark: '#000000',
      tabs: ['#C9A227', '#2B2A28', '#8C7A52', '#3D3B38', '#B08D3A', '#4A4744', '#D9BE6A', '#33312F', '#6E6250'] }),
    dark: P({ canvas: '#000000', canvasDeep: '#000000', paper: '#141414', paperShade: '#0D0D0D', ink: '#F4F2EC', inkSoft: '#A3A09A', accent: '#E3C565', accentSoft: '#3D3420', rule: '#2A2A2A', spotBase: '#2A2826', spotDark: '#000000',
      tabs: ['#E3C565', '#3A3937', '#9C8754', '#4A4846', '#C9A64C', '#555250', '#EBD48A', '#42403E', '#7E7058'] })
  },
  cleanWhite: {
    name: 'Clean White',
    summary: 'Bright white pages, navy ink and fresh pastel tabs. Fraunces and Inter.',
    heading: 'fraunces', body: 'sans', background: 'plain', cover: 'ivoryLinen',
    light: P({ canvas: '#E9EEF3', canvasDeep: '#D3DCE6', paper: '#FFFFFF', paperShade: '#F4F6F9', ink: '#1F2A44', inkSoft: '#66718A', accent: '#2F5BA8', accentSoft: '#DCE6F7', rule: '#E5EAF1', spotBase: '#E0D6C6', spotDark: '#8C7B66',
      tabs: ['#9CC3E6', '#B9DDB0', '#F3B9B9', '#F5DE8F', '#CDB8EA', '#A8DCD6', '#F6C9A0', '#B4C8F0', '#E9B8D6'] }),
    dark: P({ canvas: '#141A26', canvasDeep: '#0B0F18', paper: '#1E2533', paperShade: '#18202C', ink: '#EEF2F8', inkSoft: '#9AA6BD', accent: '#7FA7F0', accentSoft: '#26344F', rule: '#2D3647', spotBase: '#5A544B', spotDark: '#1B1A18',
      tabs: ['#4F7DAA', '#5E8F57', '#B06A6A', '#B39A45', '#7E67A8', '#4F9890', '#B9804F', '#5C76B0', '#A45F8C'] })
  },
  warmNeutral: {
    name: 'Warm Neutral',
    summary: 'Oatmeal linen with terracotta, olive and mustard. Cormorant and Lora.',
    heading: 'cormorant', body: 'lora', background: 'linen', cover: 'espressoLeather',
    light: P({ canvas: '#CDBBA2', canvasDeep: '#A8927A', paper: '#FBF6EE', paperShade: '#F0E6D6', ink: '#3F332A', inkSoft: '#7E6E5F', accent: '#B5562F', accentSoft: '#F2D7C8', rule: '#E8DCCB', spotBase: '#C9AE88', spotDark: '#5C4A39',
      tabs: ['#B5562F', '#7E8452', '#C9A04A', '#C98B6B', '#5F7A6B', '#D4B48C', '#8C5A3C', '#A9A27A', '#D08A5A'] }),
    dark: P({ canvas: '#2A221C', canvasDeep: '#19140F', paper: '#342B23', paperShade: '#2C241D', ink: '#F4EADC', inkSoft: '#BEAA92', accent: '#E08A5E', accentSoft: '#4E3528', rule: '#4A3E33', spotBase: '#7A6650', spotDark: '#231C15',
      tabs: ['#B5623A', '#7C8252', '#B8923F', '#B07A5C', '#5B7466', '#A88B66', '#8A5A3E', '#8E8865', '#B8794E'] })
  },
  softFeminine: {
    name: 'Soft Feminine',
    summary: 'Blush velvet, rose, peach and lavender. Playfair Display and Nunito.',
    heading: 'playfair', body: 'rounded', background: 'plain', cover: 'blushVelvet',
    light: P({ canvas: '#EFC9CC', canvasDeep: '#DDA4AA', paper: '#FFF8F7', paperShade: '#FBEAEA', ink: '#4F2E3A', inkSoft: '#94697A', accent: '#C2477A', accentSoft: '#F8D5E3', rule: '#F3DDE0', spotBase: '#E8C4B8', spotDark: '#8F5F5C',
      tabs: ['#F2A7BE', '#F6C2A4', '#CDB4EE', '#B9E0CF', '#F7D58C', '#E9A6D0', '#A9CBEF', '#F5B7B1', '#D9C2A8'] }),
    dark: P({ canvas: '#2D1D24', canvasDeep: '#1C1116', paper: '#38252D', paperShade: '#2F1F26', ink: '#FBE9EE', inkSoft: '#D1A3B4', accent: '#F07EAA', accentSoft: '#5A2F42', rule: '#4C3440', spotBase: '#8C6460', spotDark: '#2A1B1C',
      tabs: ['#B5607C', '#B67C60', '#8A6FB0', '#5E9480', '#B79A50', '#A65E8D', '#5F82AE', '#B06C68', '#9A8166'] })
  },
  modernMonochrome: {
    name: 'Modern Monochrome',
    summary: 'Graphite and white with one electric cobalt accent. Montserrat and Inter.',
    heading: 'montserrat', body: 'sans', background: 'plain', cover: 'slateCloth',
    light: P({ canvas: '#2E2F33', canvasDeep: '#18191C', paper: '#FAFAFA', paperShade: '#EDEDEE', ink: '#111214', inkSoft: '#62646B', accent: '#2F55E4', accentSoft: '#DCE3FD', rule: '#E2E2E5', spotBase: '#6A6B70', spotDark: '#1A1A1C',
      tabs: ['#2F55E4', '#3B3D42', '#8E9097', '#55575D', '#B9BBC1', '#46484D', '#6F7178', '#2B2C30', '#A3A5AB'] }),
    dark: P({ canvas: '#0E0F11', canvasDeep: '#060708', paper: '#1A1B1E', paperShade: '#141518', ink: '#F2F2F3', inkSoft: '#9EA0A7', accent: '#7C9BFF', accentSoft: '#232C4F', rule: '#2C2D31', spotBase: '#45464B', spotDark: '#0E0E10',
      tabs: ['#7C9BFF', '#3B3D42', '#7E8087', '#4E5056', '#9C9EA5', '#44464B', '#62646B', '#34363A', '#8A8C93'] })
  }
};

/** Heading typefaces. Web fonts are bundled for offline use; Apple fonts come with the iPad and iPhone. */
export const HEADING_FONTS = {
  bodoni:     { name: 'Bodoni',             stack: '"Bodoni Moda", "Bodoni 72", Didot, serif' },
  playfair:   { name: 'Playfair Display',   stack: '"Playfair Display", Georgia, serif' },
  dmSerif:    { name: 'DM Serif Display',   stack: '"DM Serif Display", Georgia, serif' },
  fraunces:   { name: 'Fraunces',           stack: 'Fraunces, Georgia, serif' },
  cormorant:  { name: 'Cormorant Garamond', stack: '"Cormorant Garamond", Garamond, serif' },
  montserrat: { name: 'Montserrat',         stack: 'Montserrat, system-ui, sans-serif' },
  didot:      { name: 'Didot (Apple)',      stack: 'Didot, "Bodoni Moda", serif' },
  baskerville:{ name: 'Baskerville (Apple)',stack: 'Baskerville, "Cormorant Garamond", serif' },
  georgia:    { name: 'Georgia',            stack: 'Georgia, "Source Serif 4", serif' },
  modern:     { name: 'System Sans',        stack: 'system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif' }
};

/** Typefaces for reading text. */
export const BODY_FONTS = {
  serif:   { name: 'Source Serif', stack: '"Source Serif 4", ui-serif, Georgia, serif' },
  lora:    { name: 'Lora',         stack: 'Lora, Georgia, serif' },
  sans:    { name: 'Inter',        stack: 'Inter, system-ui, -apple-system, sans-serif' },
  rounded: { name: 'Nunito',       stack: 'Nunito, ui-rounded, system-ui, sans-serif' },
  geometric: { name: 'Montserrat', stack: 'Montserrat, system-ui, sans-serif' }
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
  bodyFont: null,           // null follows the theme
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
  name: ''                   // asked for the first time a new notebook opens
});

/** Fills in any setting missing from older saved data. */
export function normalizePrefs(saved) {
  const p = { ...DEFAULT_PREFS, ...(saved || {}) };
  if (!THEMES[p.themeId]) p.themeId = DEFAULT_PREFS.themeId;
  if (p.headingFont && !HEADING_FONTS[p.headingFont]) p.headingFont = null;
  if (p.bodyFont && !BODY_FONTS[p.bodyFont]) p.bodyFont = null;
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
    body: prefs.bodyFont || theme.body,
    background: prefs.background || theme.background,
    cover: prefs.cover || theme.cover
  };
}
