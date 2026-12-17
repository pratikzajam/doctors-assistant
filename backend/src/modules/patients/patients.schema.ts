import { z } from 'zod';

const stringListSchema = z
  .array(z.string().trim().min(1).max(200))
  .max(50)
  .optional()
  .default([]);

export const patientIdParamsSchema = z.object({
  id: z.string().uuid('Invalid patient ID'),
});

export const listPatientsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
});

export const createPatientSchema = z.object({
  patientCode: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/, 'Patient ID can only contain letters, numbers, hyphens, and underscores')
    .optional(),
  fullName: z.string().trim().min(2, 'Full name is required').max(255),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD'),
  gender: z.string().trim().min(1, 'Gender is required').max(30),
  phone: z.string().trim().min(4, 'Contact phone is required').max(50),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .max(255)
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(500).optional().or(z.literal('')),
  bloodGroup: z.string().trim().max(10).optional().or(z.literal('')),
  knownAllergies: stringListSchema,
  existingConditions: stringListSchema,
});

export const updatePatientSchema = createPatientSchema
  .omit({ patientCode: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
