import { renderFontCss } from './fonts';
import { renderPaletteCss } from './palettes';
import { renderThemeCss } from './theme';

/** The whole generated stylesheet: themes, then palettes over them, then fonts. */
export function renderStylesheet(): string {
  return [renderThemeCss(), renderPaletteCss(), renderFontCss()].join('\n');
}
