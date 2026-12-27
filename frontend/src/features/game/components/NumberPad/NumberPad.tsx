import { DIGITS } from '../../../../constants/board';
import styles from './NumberPad.module.css';

interface NumberPadProps {
  /** Remaining count per digit; index 0 is digit 1. */
  remaining: readonly number[];
  /** In digit-first mode, the digit currently picked; null otherwise. */
  activeDigit: number | null;
  digitFirst: boolean;
  onDigit: (digit: number) => void;
  onErase: () => void;
}

export function NumberPad({
  remaining,
  activeDigit,
  digitFirst,
  onDigit,
  onErase,
}: NumberPadProps) {
  return (
    <div className={styles.pad} role="group" aria-label="Number pad">
      {DIGITS.map((digit) => {
        const left = remaining[digit - 1] ?? 0;
        const className = [
          styles.key,
          left === 0 ? styles.done : '',
          digitFirst && activeDigit === digit ? styles.active : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={digit}
            type="button"
            className={className}
            aria-label={`${digit}, ${left} remaining`}
            aria-pressed={digitFirst ? activeDigit === digit : undefined}
            onClick={() => {
              onDigit(digit);
            }}
          >
            <span className={styles.digit}>{digit}</span>{' '}
            <span className={styles.count} aria-hidden="true">
              {left}
            </span>
          </button>
        );
      })}
      <button type="button" className={`${styles.key} ${styles.erase}`} onClick={onErase}>
        Erase
      </button>
    </div>
  );
}
