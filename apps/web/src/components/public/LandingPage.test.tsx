import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { OFFER } from '../../config/offer';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('shows the promise, the founders price and links to the gift page', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('heading', { name: 'Le livre de sa vie, raconté de sa voix.' }),
    ).toBeInTheDocument();
    const cta = screen.getByRole('link', {
      name: `Offrir le livre — ${OFFER.foundersPriceEuros} €`,
    });
    expect(cta).toHaveAttribute('href', '/offrir');
    expect(
      screen.getByText(`Exemplaire supplémentaire : ${OFFER.extraCopyEuros} €`),
    ).toBeInTheDocument();
  });
});
