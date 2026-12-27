import { createHash } from 'node:crypto';
import { renderPrePaintScript } from '@sudoku/shared';
import { describe, expect, it } from 'vitest';
import config from '../../../vercel.json' with { type: 'json' };

describe('content security policy', () => {
  it('allows the theme script as it is now, the only inline one', () => {
    const csp = config.headers
      .flatMap((entry) => entry.headers)
      .find((header) => header.key === 'Content-Security-Policy')?.value;
    const hash = createHash('sha256').update(renderPrePaintScript()).digest('base64');
    // After changing the script, put this hash in vercel.json.
    expect(csp).toContain(`script-src 'self' 'sha256-${hash}';`);
  });
});
