import { describe, expect, it } from 'vitest';
import { createStopwatch } from './stopwatch';

describe('stopwatch', () => {
  it('counts only the time spent running', () => {
    const sw = createStopwatch();
    sw.start(1000);
    sw.stop(4000); // 3s
    sw.start(10_000); // hidden or paused in between
    expect(sw.elapsed(12_000)).toBe(5000);
  });

  it('starts from the elapsed time of a resumed game', () => {
    const sw = createStopwatch(65_000);
    sw.start(0);
    expect(sw.elapsed(2000)).toBe(67_000);
  });

  it('ignores a second start and a stop while stopped', () => {
    const sw = createStopwatch();
    sw.stop(500);
    sw.start(1000);
    sw.start(3000);
    sw.stop(4000);
    sw.stop(9000);
    expect(sw.elapsed(20_000)).toBe(3000);
  });

  it('never goes backwards if the clock does', () => {
    const sw = createStopwatch(1000);
    sw.start(5000);
    expect(sw.elapsed(4000)).toBe(1000);
  });
});
