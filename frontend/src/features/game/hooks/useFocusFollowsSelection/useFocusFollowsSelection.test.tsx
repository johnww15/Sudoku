import { cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, expect, test } from 'vitest';
import { useFocusFollowsSelection } from './useFocusFollowsSelection';

afterEach(cleanup);

function Cells({ selected }: { selected: number | null }) {
  const board = useRef<HTMLDivElement>(null);
  useFocusFollowsSelection(board, selected);
  return (
    <>
      <button type="button">elsewhere</button>
      <div ref={board}>
        <button type="button">first</button>
        <button type="button">second</button>
      </div>
    </>
  );
}

const button = (name: string) => screen.getByRole('button', { name });

test('focus on the board moves with the selection', () => {
  const view = render(<Cells selected={0} />);
  button('first').focus();

  view.rerender(<Cells selected={1} />);

  expect(document.activeElement).toBe(button('second'));
});

test('focus elsewhere is left alone', () => {
  const view = render(<Cells selected={0} />);
  button('elsewhere').focus();

  view.rerender(<Cells selected={1} />);

  expect(document.activeElement).toBe(button('elsewhere'));
});
