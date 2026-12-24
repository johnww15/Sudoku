/** A short buzz where the device has one, when the Vibration setting is on. */
export function vibrate(milliseconds: number, enabled: boolean): void {
  if (enabled && 'vibrate' in navigator) navigator.vibrate(milliseconds);
}
