import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportFailure } from './reportFailure';

describe('reportFailure', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs the task and the error', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = new Error('quota exceeded');
    reportFailure('save the game')(error);
    expect(logged).toHaveBeenCalledWith('Could not save the game:', error);
  });

  it('handles a rejection instead of leaving it floating', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await Promise.reject(new Error('nope')).catch(reportFailure('do the thing'));
    expect(logged).toHaveBeenCalledOnce();
  });

  it('reports a thrown non-Error as it is', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    reportFailure('try')('a bare string');
    expect(logged).toHaveBeenCalledWith('Could not try:', 'a bare string');
  });
});
