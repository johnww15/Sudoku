import { BOARD_SIZE, colOf, rowOf } from '@sudoku/shared';
import { memo } from 'react';
import { DIGITS } from '../../../../constants/board';
import styles from './Board.module.css';

interface CellViewProps {
  index: number;
  value: number;
  notes: number;
  /** Digit to emphasise inside notes (the picked or selected digit), or null. */
  focusDigit: number | null;
  given: boolean;
  hint: boolean;
  selected: boolean;
  same: boolean;
  peer: boolean;
  conflict: boolean;
  tabStop: boolean;
  onSelect: (index: number) => void;
}

function noteLabel(value: number, notes: number): string {
  if (value !== 0 || notes === 0) return '';
  const digits = DIGITS.filter((d) => notes & (1 << (d - 1)));
  return `, notes ${digits.join(' ')}`;
}

export const CellView = memo(function CellView({
  index,
  value,
  notes,
  focusDigit,
  given,
  hint,
  selected,
  same,
  peer,
  conflict,
  tabStop,
  onSelect,
}: CellViewProps) {
  const row = rowOf(index);
  const col = colOf(index);
  const className = [
    styles.cell,
    given ? styles.given : hint ? styles.hint : styles.player,
    col % 3 === 2 && col !== BOARD_SIZE - 1 ? styles.boxRight : '',
    row % 3 === 2 && row !== BOARD_SIZE - 1 ? styles.boxBottom : '',
    col === BOARD_SIZE - 1 ? styles.lastCol : '',
    row === BOARD_SIZE - 1 ? styles.lastRow : '',
  ]
    .filter(Boolean)
    .join(' ');
  const label = `Row ${row + 1}, column ${col + 1}, ${value === 0 ? 'empty' : value}${
    given ? ', given' : hint ? ', hint' : ''
  }${conflict ? ', conflict' : ''}${noteLabel(value, notes)}`;

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      aria-pressed={selected}
      tabIndex={tabStop ? 0 : -1}
      data-selected={selected}
      data-same={same}
      data-peer={peer}
      data-conflict={conflict}
      onClick={() => {
        onSelect(index);
      }}
    >
      {value !== 0 ? (
        value
      ) : notes !== 0 ? (
        <span className={styles.notes} aria-hidden="true">
          {DIGITS.map((digit) => (
            <span key={digit} className={digit === focusDigit ? styles.noteFocus : undefined}>
              {notes & (1 << (digit - 1)) ? digit : ''}
            </span>
          ))}
        </span>
      ) : (
        ''
      )}
    </button>
  );
});
