import { randomInt } from 'node:crypto';
import { expect, test as base } from '@playwright/test';
import type { BrowserContext } from '@playwright/test';

/** Each test calls from its own address, so one test's sign-ups do not use up another's limit. */
const address = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;

/** Collects what must never happen on any screen: a crash or a broken content security policy. */
async function watch(context: BrowserContext, problems: string[]) {
  await context.exposeFunction('reportViolation', (violation: string) => {
    problems.push(`Content security policy: ${violation}`);
  });
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as { reportViolation: (text: string) => void })
        .reportViolation;
      report(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  context.on('weberror', (error) => problems.push(error.error().message));
}

const returning = () => {
  // Also runs in blank pages, such as the one axe opens, which have no storage.
  if (location.protocol.startsWith('http')) window.localStorage.setItem('sudoku.welcomed', '1');
};

interface Fixtures {
  /** Opens the app as on a device that has never run it, so the introduction shows. */
  newPlayer: boolean;
  problems: string[];
  /** A second device: its own storage and cookies. */
  elsewhere: () => Promise<BrowserContext>;
}

export const test = base.extend<Fixtures>({
  // Playwright reads which fixtures are wanted from this pattern, so it must be there when empty.
  // eslint-disable-next-line no-empty-pattern
  extraHTTPHeaders: async ({}, use) => {
    await use({ 'x-real-ip': address() });
  },
  newPlayer: [false, { option: true }],
  // Only the offline journey needs the service worker; elsewhere it would hide the network.
  serviceWorkers: 'block',
  problems: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const problems: string[] = [];
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
  context: async ({ context, problems, newPlayer }, use) => {
    await watch(context, problems);
    if (!newPlayer) await context.addInitScript(returning);
    // Lets a test move time on, so that a puzzle solved by a script takes a believable while.
    await context.clock.install();
    await use(context);
  },
  elsewhere: async ({ browser, problems, baseURL }, use) => {
    const opened: BrowserContext[] = [];
    await use(async () => {
      const context = await browser.newContext({
        baseURL,
        serviceWorkers: 'block',
        extraHTTPHeaders: { 'x-real-ip': address() },
      });
      await watch(context, problems);
      await context.addInitScript(returning);
      opened.push(context);
      return context;
    });
    await Promise.all(opened.map((context) => context.close()));
  },
});

export { expect };
