import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renders the app name from the shared package', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Sudoku' })).toBeInTheDocument();
  });
});
