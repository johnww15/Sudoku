import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test } from 'vitest';
import { About } from './About';

afterEach(cleanup);

test('shows the version and what is stored', () => {
  render(
    <MemoryRouter>
      <About />
    </MemoryRouter>,
  );
  expect(screen.getByText(/version \d+\.\d+\.\d+/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Privacy' })).toBeInTheDocument();
});
