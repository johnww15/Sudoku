import { BOARD_SIZE, colOf, rowOf } from '@sudoku/shared';
import { memo } from 'react';
import styles from './Board.module.css';

interface CellViewProps {
  index: number;
  value: number;
  given: boolean;
  selected: boolean;
  same: boolean;
  peer: boolean;
  conflict: boolean;
  tabStop: boolean;
  onSelect: (index: number) => void;
}

export const CellView = memo(function CellView({
  index,
  value,
  given,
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
    given ? styles.given : styles.player,
    col % 3 === 2 && col !== BOARD_SIZE - 1 ? styles.boxRight : '',
    row % 3 === 2 && row !== BOARD_SIZE - 1 ? styles.boxBottom : '',
    col === BOARD_SIZE - 1 ? styles.lastCol : '',
    row === BOARD_SIZE - 1 ? styles.lastRow : '',
  ]
    .filter(Boolean)
    .join(' ');
  const label = `Row ${row + 1}, column ${col + 1}, ${value === 0 ? 'empty' : value}${
    given ? ', given' : ''
  }${conflict ? ', conflict' : ''}`;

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
      {value === 0 ? '' : value}
    </button>
  );
});
