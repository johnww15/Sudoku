import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiStatus } from './ApiStatus';

afterEach(() => vi.unstubAllGlobals());

describe('ApiStatus', () => {
  it('shows API, database and schema version when healthy', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ ok: true, app: 'Sudoku', db: 'ok', schemaVersion: '1' }),
      }),
    );
    render(<ApiStatus />);
    expect(await screen.findByText('API: ok · Database: ok · schema v1')).toBeInTheDocument();
  });

  it('reports a database error from a 503 health response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ ok: false, app: 'Sudoku', db: 'error' }),
      }),
    );
    render(<ApiStatus />);
    expect(await screen.findByText('API: ok · Database: error')).toBeInTheDocument();
  });

  it('reports unreachable when the request fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<ApiStatus />);
    expect(await screen.findByText('API: unreachable')).toBeInTheDocument();
  });
});
