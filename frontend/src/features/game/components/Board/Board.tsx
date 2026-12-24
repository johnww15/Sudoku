import type { Cell, Highlights } from '@sudoku/shared';
import styles from './Board.module.css';
import { CellView } from './CellView';

interface BoardProps {
  cells: readonly Cell[];
  selected: number | null;
  focusDigit: number | null;
  highlights: Highlights;
  onSelect: (index: number) => void;
}

export function Board({ cells, selected, focusDigit, highlights, onSelect }: BoardProps) {
  const tabStop = selected ?? 0;

  return (
    <div className={styles.board} role="group" aria-label="Sudoku board">
      {cells.map((cell, index) => (
        <CellView
          key={index}
          index={index}
          value={cell.value}
          notes={cell.notes}
          focusDigit={focusDigit}
          given={cell.given}
          hint={cell.hint}
          selected={index === selected}
          same={highlights.sameDigit.has(index)}
          peer={highlights.peers.has(index)}
          conflict={highlights.conflicts.has(index)}
          tabStop={index === tabStop}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
