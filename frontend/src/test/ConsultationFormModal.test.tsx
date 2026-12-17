import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ConsultationFormModal } from '../components/consultations/ConsultationFormModal';

describe('ConsultationFormModal', () => {
  it('adds medication and clinical finding rows and keeps them when typing without patients prop', () => {
    render(
      <ConsultationFormModal
        isOpen
        onClose={vi.fn()}
        onSaved={vi.fn()}
        patientId="11111111-1111-4111-8111-111111111111"
      />,
    );

    expect(screen.getByText('No medications added.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add medication/i }));
    const medInput = screen.getByPlaceholderText(/medication name/i);
    expect(medInput).toBeInTheDocument();

    fireEvent.change(medInput, { target: { value: 'Metformin' } });
    expect(medInput).toHaveValue('Metformin');

    fireEvent.click(screen.getByRole('button', { name: /add finding/i }));
    const findingTitle = screen.getByPlaceholderText(/finding title/i);
    expect(findingTitle).toBeInTheDocument();

    fireEvent.change(findingTitle, { target: { value: 'Blood Pressure' } });
    expect(findingTitle).toHaveValue('Blood Pressure');
    expect(medInput).toHaveValue('Metformin');
  });
});
