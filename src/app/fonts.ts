import localFont from "next/font/local";

/**
 * Brand fonts (A3), served from the repo so a build never depends on reaching Google.
 * Variable woff2 files from Google Fonts, SIL Open Font License 1.1 (src/fonts/OFL.txt).
 *
 * Each family is three files, fetched only when a page uses their characters: Latin
 * (preloaded for the first two), extended Latin (the ₦ sign, ṣ) and accented Latin (ẹ, ọ in Yoruba and
 * Igbo names). globals.css lists the two extras first: they cover only their own ranges.
 * next/font needs literal arguments, hence the repetition.
 */

const jakartaAccents = localFont({
  src: "../fonts/plus-jakarta-sans-accents.woff2",
  weight: "200 800",
  variable: "--font-jakarta-accents",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB" }],
});

const jakartaExt = localFont({
  src: "../fonts/plus-jakarta-sans-ext.woff2",
  weight: "200 800",
  variable: "--font-jakarta-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

const jakarta = localFont({
  src: "../fonts/plus-jakarta-sans-latin.woff2",
  weight: "200 800",
  variable: "--font-jakarta",
  display: "swap",
  declarations: [{ prop: "unicode-range", value: "U+00??, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

const interAccents = localFont({
  src: "../fonts/inter-accents.woff2",
  weight: "100 900",
  variable: "--font-inter-accents",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB" }],
});

const interExt = localFont({
  src: "../fonts/inter-ext.woff2",
  weight: "100 900",
  variable: "--font-inter-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

const inter = localFont({
  src: "../fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
  declarations: [{ prop: "unicode-range", value: "U+00??, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

const jetbrainsAccents = localFont({
  src: "../fonts/jetbrains-mono-accents.woff2",
  weight: "100 800",
  variable: "--font-jetbrains-accents",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB" }],
});

const jetbrainsExt = localFont({
  src: "../fonts/jetbrains-mono-ext.woff2",
  weight: "100 800",
  variable: "--font-jetbrains-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

// Only codes and tracking IDs use it, so it must not compete with the first paint.
const jetbrains = localFont({
  src: "../fonts/jetbrains-mono-latin.woff2",
  weight: "100 800",
  variable: "--font-jetbrains",
  display: "swap",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+00??, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

/** Every font variable, for <html className>. */
export const fontVariables = [
  jakartaAccents,
  jakartaExt,
  jakarta,
  interAccents,
  interExt,
  inter,
  jetbrainsAccents,
  jetbrainsExt,
  jetbrains,
]
  .map((font) => font.variable)
  .join(" ");
