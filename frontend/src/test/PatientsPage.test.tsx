import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PatientsPage } from '../pages/PatientsPage';
import { patientsApi } from '../api/patients.api';

describe('PatientsPage deletion flow', () => {
  it('opens confirmation dialog and deletes patient from the list', async () => {
    const listSpy = vi.spyOn(patientsApi, 'list').mockResolvedValue([
      {
        id: '11111111-1111-4111-8111-111111111111',
        patientCode: 'PAT-1001',
        doctorId: 'doc-1',
        fullName: 'Aarav Sharma',
        dateOfBirth: '1985-04-12',
        gender: 'Male',
        phone: '+91-9000000001',
        email: null,
        address: null,
        bloodGroup: 'B+',
        knownAllergies: [],
        existingConditions: [],
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
      },
    ]);
    const removeSpy = vi.spyOn(patientsApi, 'remove').mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <PatientsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Aarav Sharma')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /delete aarav sharma/i }));
    expect(screen.getByText(/delete aarav sharma\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^delete patient$/i }));

    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111');
      expect(screen.queryByText('Aarav Sharma')).toBeNull();
    });

    listSpy.mockRestore();
    removeSpy.mockRestore();
  });
});
