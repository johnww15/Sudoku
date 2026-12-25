/** Turns a time into a day number on the calendar of `timeZone`, as the app does on the device. */
export function calendar(timeZone: string): ((ms: number) => number) | null {
  try {
    const format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return (ms) => Date.parse(format.format(ms)) / 86_400_000;
  } catch {
    return null;
  }
}
