import { BOARD_SIZE, colOf, rowOf } from '@sudoku/shared';
import type { Cell } from '@sudoku/shared';
import styles from './Board.module.css';

interface BoardProps {
  cells: readonly Cell[];
  selected: number | null;
  onSelect: (index: number) => void;
}

function cellLabel(cell: Cell, row: number, col: number): string {
  const value = cell.value === 0 ? 'empty' : String(cell.value);
  return `Row ${row + 1}, column ${col + 1}, ${value}${cell.given ? ', given' : ''}`;
}

export function Board({ cells, selected, onSelect }: BoardProps) {
  const tabStop = selected ?? 0;

  return (
    <div className={styles.board} role="group" aria-label="Sudoku board">
      {cells.map((cell, index) => {
        const row = rowOf(index);
        const col = colOf(index);
        const className = [
          styles.cell,
          cell.given ? styles.given : styles.player,
          index === selected ? styles.selected : '',
          col % 3 === 2 && col !== BOARD_SIZE - 1 ? styles.boxRight : '',
          row % 3 === 2 && row !== BOARD_SIZE - 1 ? styles.boxBottom : '',
          col === BOARD_SIZE - 1 ? styles.lastCol : '',
          row === BOARD_SIZE - 1 ? styles.lastRow : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <button
            key={index}
            type="button"
            className={className}
            aria-label={cellLabel(cell, row, col)}
            aria-pressed={index === selected}
            tabIndex={index === tabStop ? 0 : -1}
            onClick={() => {
              onSelect(index);
            }}
          >
            {cell.value === 0 ? '' : cell.value}
          </button>
        );
      })}
    </div>
  );
}
