import { describe, expect, it } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { getApiErrorMessage } from '../api/client';

describe('getApiErrorMessage', () => {
  it('extracts structured API error message from AxiosError response', () => {
    const axiosErr = new AxiosError(
      'Request failed',
      '400',
      undefined,
      undefined,
      {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { success: false, error: { code: 'BAD_REQUEST', message: 'Invalid patient ID' } },
      },
    );
    expect(getApiErrorMessage(axiosErr)).toBe('Invalid patient ID');
  });

  it('falls back to AxiosError message when API error payload is missing', () => {
    const axiosErr = new AxiosError('Network Error');
    expect(getApiErrorMessage(axiosErr)).toBe('Network Error');
  });

  it('handles standard Error and unknown values', () => {
    expect(getApiErrorMessage(new Error('Boom'))).toBe('Boom');
    expect(getApiErrorMessage('unknown', 'Fallback text')).toBe('Fallback text');
  });
});
