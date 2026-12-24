import { describe, expect, it } from 'vitest';
import { actionForKey } from './keys';

describe('actionForKey', () => {
  it('maps digits 1-9 to enter', () => {
    expect(actionForKey('1')).toEqual({ type: 'enter', digit: 1 });
    expect(actionForKey('9')).toEqual({ type: 'enter', digit: 9 });
  });

  it('maps 0, Backspace and Delete to erase', () => {
    for (const key of ['0', 'Backspace', 'Delete']) {
      expect(actionForKey(key)).toEqual({ type: 'erase' });
    }
  });

  it('maps arrows to moves and Escape to deselect', () => {
    expect(actionForKey('ArrowUp')).toEqual({ type: 'move', dRow: -1, dCol: 0 });
    expect(actionForKey('ArrowDown')).toEqual({ type: 'move', dRow: 1, dCol: 0 });
    expect(actionForKey('ArrowLeft')).toEqual({ type: 'move', dRow: 0, dCol: -1 });
    expect(actionForKey('ArrowRight')).toEqual({ type: 'move', dRow: 0, dCol: 1 });
    expect(actionForKey('Escape')).toEqual({ type: 'select', index: null });
  });

  it('ignores other keys', () => {
    expect(actionForKey('a')).toBeNull();
    expect(actionForKey('10')).toBeNull();
    expect(actionForKey('Enter')).toBeNull();
  });
});
