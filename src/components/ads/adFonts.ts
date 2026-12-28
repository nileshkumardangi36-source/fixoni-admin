export type AdFontOption = {
  value: string
  label: string
  category: 'Sans' | 'Serif' | 'Display' | 'Handwriting' | 'Monospace'
}

/** Curated cross-category fonts (names match Google Fonts / google_fonts package). */
export const AD_FONT_OPTIONS: AdFontOption[] = [
  // Sans
  { value: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', category: 'Sans' },
  { value: 'DM Sans', label: 'DM Sans', category: 'Sans' },
  { value: 'Poppins', label: 'Poppins', category: 'Sans' },
  { value: 'Montserrat', label: 'Montserrat', category: 'Sans' },
  { value: 'Nunito', label: 'Nunito', category: 'Sans' },
  { value: 'Raleway', label: 'Raleway', category: 'Sans' },
  { value: 'Outfit', label: 'Outfit', category: 'Sans' },
  { value: 'Manrope', label: 'Manrope', category: 'Sans' },
  { value: 'Work Sans', label: 'Work Sans', category: 'Sans' },
  { value: 'Figtree', label: 'Figtree', category: 'Sans' },
  { value: 'Inter', label: 'Inter', category: 'Sans' },
  { value: 'Open Sans', label: 'Open Sans', category: 'Sans' },
  { value: 'Lato', label: 'Lato', category: 'Sans' },
  { value: 'Rubik', label: 'Rubik', category: 'Sans' },
  { value: 'Mulish', label: 'Mulish', category: 'Sans' },
  { value: 'Quicksand', label: 'Quicksand', category: 'Sans' },
  { value: 'Josefin Sans', label: 'Josefin Sans', category: 'Sans' },
  { value: 'Barlow', label: 'Barlow', category: 'Sans' },
  { value: 'Kanit', label: 'Kanit', category: 'Sans' },
  { value: 'Exo 2', label: 'Exo 2', category: 'Sans' },

  // Serif
  { value: 'Playfair Display', label: 'Playfair Display', category: 'Serif' },
  { value: 'Lora', label: 'Lora', category: 'Serif' },
  { value: 'Merriweather', label: 'Merriweather', category: 'Serif' },
  { value: 'Libre Baskerville', label: 'Libre Baskerville', category: 'Serif' },
  { value: 'Cormorant Garamond', label: 'Cormorant Garamond', category: 'Serif' },
  { value: 'EB Garamond', label: 'EB Garamond', category: 'Serif' },
  { value: 'Crimson Text', label: 'Crimson Text', category: 'Serif' },
  { value: 'Spectral', label: 'Spectral', category: 'Serif' },
  { value: 'Source Serif 4', label: 'Source Serif 4', category: 'Serif' },
  { value: 'Noto Serif', label: 'Noto Serif', category: 'Serif' },
  { value: 'PT Serif', label: 'PT Serif', category: 'Serif' },
  { value: 'Roboto Slab', label: 'Roboto Slab', category: 'Serif' },

  // Display
  { value: 'Oswald', label: 'Oswald', category: 'Display' },
  { value: 'Bebas Neue', label: 'Bebas Neue', category: 'Display' },
  { value: 'Space Grotesk', label: 'Space Grotesk', category: 'Display' },
  { value: 'Anton', label: 'Anton', category: 'Display' },
  { value: 'Archivo Black', label: 'Archivo Black', category: 'Display' },
  { value: 'Bangers', label: 'Bangers', category: 'Display' },
  { value: 'Righteous', label: 'Righteous', category: 'Display' },
  { value: 'Fredoka', label: 'Fredoka', category: 'Display' },
  { value: 'Comfortaa', label: 'Comfortaa', category: 'Display' },
  { value: 'Lobster', label: 'Lobster', category: 'Display' },
  { value: 'Pacifico', label: 'Pacifico', category: 'Display' },
  { value: 'Abril Fatface', label: 'Abril Fatface', category: 'Display' },
  { value: 'Alfa Slab One', label: 'Alfa Slab One', category: 'Display' },
  { value: 'Titan One', label: 'Titan One', category: 'Display' },

  // Handwriting / cursive
  { value: 'Dancing Script', label: 'Dancing Script', category: 'Handwriting' },
  { value: 'Great Vibes', label: 'Great Vibes', category: 'Handwriting' },
  { value: 'Caveat', label: 'Caveat', category: 'Handwriting' },
  { value: 'Satisfy', label: 'Satisfy', category: 'Handwriting' },
  { value: 'Sacramento', label: 'Sacramento', category: 'Handwriting' },
  { value: 'Indie Flower', label: 'Indie Flower', category: 'Handwriting' },
  { value: 'Shadows Into Light', label: 'Shadows Into Light', category: 'Handwriting' },
  { value: 'Kalam', label: 'Kalam', category: 'Handwriting' },
  { value: 'Patrick Hand', label: 'Patrick Hand', category: 'Handwriting' },
  { value: 'Handlee', label: 'Handlee', category: 'Handwriting' },
  { value: 'Amatic SC', label: 'Amatic SC', category: 'Handwriting' },
  { value: 'Allura', label: 'Allura', category: 'Handwriting' },
  { value: 'Alex Brush', label: 'Alex Brush', category: 'Handwriting' },

  // Monospace
  { value: 'Roboto Mono', label: 'Roboto Mono', category: 'Monospace' },
  { value: 'Space Mono', label: 'Space Mono', category: 'Monospace' },
  { value: 'Source Code Pro', label: 'Source Code Pro', category: 'Monospace' },
  { value: 'JetBrains Mono', label: 'JetBrains Mono', category: 'Monospace' },
  { value: 'Fira Code', label: 'Fira Code', category: 'Monospace' },
  { value: 'IBM Plex Mono', label: 'IBM Plex Mono', category: 'Monospace' },
  { value: 'Courier Prime', label: 'Courier Prime', category: 'Monospace' },
  { value: 'Inconsolata', label: 'Inconsolata', category: 'Monospace' },
  { value: 'Ubuntu Mono', label: 'Ubuntu Mono', category: 'Monospace' },
]

export const AD_FONT_CATEGORIES = ['Sans', 'Serif', 'Display', 'Handwriting', 'Monospace'] as const

export const DEFAULT_AD_FONT = 'Plus Jakarta Sans'

export function adFontCss(family?: string | null) {
  const name = family?.trim() || DEFAULT_AD_FONT
  return `"${name}", "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`
}

/** Unique font family values for CSS loading. */
export function uniqueAdFontFamilies() {
  return [...new Set(AD_FONT_OPTIONS.map((f) => f.value))]
}
