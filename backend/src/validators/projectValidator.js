const { z } = require('zod');

const createProjectSchema = z.object({
  name: z
    .string({ required_error: 'Project name is required' })
    .trim()
    .min(2, 'Project name must be at least 2 characters')
    .max(150, 'Project name cannot exceed 150 characters'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description cannot exceed 2000 characters')
    .optional()
    .default(''),
});

const updateProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Project name must be at least 2 characters')
      .max(150, 'Project name cannot exceed 150 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, 'Description cannot exceed 2000 characters')
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.description !== undefined, {
    message: 'Provide at least one field to update (name or description)',
  });

const inviteMemberSchema = z.object({
  email: z
    .string({ required_error: 'Member email is required' })
    .trim()
    .email('Please provide a valid email address')
    .transform((v) => v.toLowerCase()),
});

module.exports = {
  createProjectSchema,
  updateProjectSchema,
  inviteMemberSchema,
};
