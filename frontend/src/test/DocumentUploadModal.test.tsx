import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DocumentUploadModal } from '../components/documents/DocumentUploadModal';

describe('DocumentUploadModal', () => {
  it('displays the 4.5 MB limit and rejects files exceeding 4.5 MB', () => {
    const { container } = render(
      <DocumentUploadModal
        isOpen
        onClose={vi.fn()}
        onUploaded={vi.fn()}
        patientId="11111111-1111-4111-8111-111111111111"
      />,
    );

    expect(screen.getByText(/Maximum upload size is 4\.5 MB per document\./i)).toBeInTheDocument();

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    const oversized = new File([new Uint8Array(4_600_000)], 'large-scan.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [oversized] } });

    expect(
      screen.getByText(/File exceeds the 4\.5 MB maximum upload limit/i),
    ).toBeInTheDocument();

    const validFile = new File([new Uint8Array(4_400_000)], 'lab-report.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    expect(screen.queryByText(/File exceeds the 4\.5 MB maximum upload limit/i)).toBeNull();
    expect(screen.getByText('lab-report.pdf')).toBeInTheDocument();
  });
});
