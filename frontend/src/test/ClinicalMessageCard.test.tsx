import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ClinicalMessageCard } from '../components/ai/ClinicalMessageCard';
import { ChatMessage } from '../types';

describe('ClinicalMessageCard', () => {
  it('renders user messages cleanly', () => {
    const msg: ChatMessage = {
      id: 'm1',
      conversationId: 'c1',
      role: 'USER',
      content: 'What was the previous HbA1c?',
      structuredPayload: null,
      createdAt: '2026-12-16T10:00:00Z',
    };

    render(<ClinicalMessageCard message={msg} />);
    expect(screen.getByText('What was the previous HbA1c?')).toBeInTheDocument();
  });

  it('clearly separates Recorded Facts, AI Observations, Uncertainties, and Disclaimer', () => {
    const msg: ChatMessage = {
      id: 'm2',
      conversationId: 'c1',
      role: 'ASSISTANT',
      content: 'HbA1c decreased from 7.8% to 6.7%.',
      structuredPayload: {
        recordedFacts: [
          {
            statement: 'HbA1c: 7.8 % (Ref: 4.0 - 5.6 %)',
            sourceType: 'DOCUMENT',
            sourceName: 'Baseline Metabolic Panel',
            sourceDate: '2026-08-18',
          },
        ],
        aiObservations: [
          {
            observation: '1.1% improvement over 4 months.',
            category: 'TREND',
            supportingSources: ['Baseline Metabolic Panel', 'Follow-up Report'],
          },
        ],
        suggestedInvestigations: ['Repeat HbA1c in 3 months'],
        uncertainties: ['One handwritten note marked [ILLEGIBLE]'],
        clinicalDisclaimer: 'AI clinical support only. Doctor decides.',
      },
      createdAt: '2026-12-16T10:01:00Z',
    };

    render(<ClinicalMessageCard message={msg} />);

    expect(screen.getByText('HbA1c decreased from 7.8% to 6.7%.')).toBeInTheDocument();
    expect(screen.getByText('Recorded Facts (From Patient Records)')).toBeInTheDocument();
    expect(screen.getByText('HbA1c: 7.8 % (Ref: 4.0 - 5.6 %)')).toBeInTheDocument();
    expect(screen.getByText('Baseline Metabolic Panel')).toBeInTheDocument();

    expect(screen.getByText('AI-Generated Observations (Not a Diagnosis)')).toBeInTheDocument();
    expect(screen.getByText('Historical Trend')).toBeInTheDocument();
    expect(screen.getByText('1.1% improvement over 4 months.')).toBeInTheDocument();

    expect(screen.getByText('Repeat HbA1c in 3 months')).toBeInTheDocument();
    expect(screen.getByText('One handwritten note marked [ILLEGIBLE]')).toBeInTheDocument();
    expect(screen.getByText('AI clinical support only. Doctor decides.')).toBeInTheDocument();
  });
});
