import { z } from 'zod';

export const loginSchema = {
  body: z.object({
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
};

export const changePasswordSchema = {
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: z
        .string()
        .min(8, 'New password must be at least 8 characters long')
        .max(128, 'New password cannot exceed 128 characters'),
      confirmPassword: z.string().optional(),
    })
    .refine(
      (data) =>
        data.confirmPassword === undefined ||
        data.newPassword === data.confirmPassword,
      {
        message: 'Confirm password does not match new password',
        path: ['confirmPassword'],
      }
    ),
};
