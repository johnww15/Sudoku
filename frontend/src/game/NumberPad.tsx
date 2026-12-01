import styles from './NumberPad.module.css';

interface NumberPadProps {
  onDigit: (digit: number) => void;
  onErase: () => void;
}

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function NumberPad({ onDigit, onErase }: NumberPadProps) {
  return (
    <div className={styles.pad} role="group" aria-label="Number pad">
      {DIGITS.map((digit) => (
        <button
          key={digit}
          type="button"
          className={styles.key}
          onClick={() => {
            onDigit(digit);
          }}
        >
          {digit}
        </button>
      ))}
      <button type="button" className={`${styles.key} ${styles.erase}`} onClick={onErase}>
        Erase
      </button>
    </div>
  );
}
