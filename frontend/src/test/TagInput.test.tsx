import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { TagInput } from '../components/common/TagInput';

function Harness() {
  const [values, setValues] = useState<string[]>(['Penicillin']);
  return (
    <TagInput
      label="Known Allergies"
      values={values}
      onChange={setValues}
      placeholder="Add allergy"
    />
  );
}

describe('TagInput', () => {
  it('adds tags via button and Enter, deduplicates case-insensitively, and removes tags', () => {
    render(<Harness />);

    expect(screen.getByText('Penicillin')).toBeInTheDocument();

    const input = screen.getByPlaceholderText('Add allergy');
    fireEvent.change(input, { target: { value: 'Sulfa' } });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));
    expect(screen.getByText('Sulfa')).toBeInTheDocument();

    // Case-insensitive duplicate should not be added
    fireEvent.change(input, { target: { value: 'penicillin' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getAllByText(/penicillin/i)).toHaveLength(1);

    // Remove Sulfa
    fireEvent.click(screen.getByRole('button', { name: /remove sulfa/i }));
    expect(screen.queryByText('Sulfa')).not.toBeInTheDocument();
  });
});
