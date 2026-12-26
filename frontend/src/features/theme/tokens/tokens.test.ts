import { renderStylesheet } from '@sudoku/shared';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', '..', '..');

function files(dir: string, extension: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path, extension);
    return path.endsWith(extension) ? [path] : [];
  });
}

describe('design tokens', () => {
  it('keeps the generated stylesheet in step with shared/src/theme.ts', () => {
    // Fails when a token changes without running `npm run theme:build`.
    const tokensCss = readFileSync(join(__dirname, 'tokens.css'), 'utf-8');
    // Git on Windows may check the file out with CRLF line ends; the content is what matters.
    const withoutCarriageReturns = tokensCss.split(String.fromCharCode(13)).join('');
    expect(withoutCarriageReturns).toBe(renderStylesheet());
  });
});

// Colours come from tokens only, so a theme change reaches every component.
const COLOUR_LITERAL =
  /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix)\(/;
const NAMED_COLOUR =
  /^\s*(?:color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|box-shadow|text-decoration(?:-color)?|accent-color)\s*:[^;]*\b(?:white|black|red|green|blue|gray|grey|yellow|orange|purple|pink|silver|navy|teal|maroon|olive|aqua|lime|fuchsia)\b/im;

describe('component styles', () => {
  const styleSheets = files(SRC, '.css').filter((path) => !path.endsWith('tokens.css'));

  it('finds the style sheets it is meant to check', () => {
    expect(styleSheets.length).toBeGreaterThan(8);
  });

  it.each(styleSheets.map((path) => [relative(SRC, path), path]))(
    '%s has no hard-coded colours',
    (_name, path) => {
      const css = readFileSync(path, 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(css).not.toMatch(COLOUR_LITERAL);
      expect(css).not.toMatch(NAMED_COLOUR);
    },
  );

  it('has no colours written into components either', () => {
    const sources = files(SRC, '.tsx').filter((path) => !path.endsWith('.test.tsx'));
    for (const path of sources) {
      const source = readFileSync(path, 'utf-8');
      expect(source, relative(SRC, path)).not.toMatch(/style=\{\{[^}]*(?:#[0-9a-f]{3,8}|rgb)/i);
    }
  });
});
