const { z } = require('zod');
const { STATUS_VALUES, PRIORITY_VALUES } = require('../utils/constants');

const dateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be in YYYY-MM-DD format')
  .nullable()
  .optional();

const labelsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, 'Label cannot be empty')
      .max(30, 'Label cannot exceed 30 characters')
  )
  .max(10, 'A task can have at most 10 labels')
  .transform((labels) => Array.from(new Set(labels.map((l) => l.toLowerCase()))));

const createTaskSchema = z.object({
  title: z
    .string({ required_error: 'Task title is required' })
    .trim()
    .min(2, 'Task title must be at least 2 characters')
    .max(200, 'Task title cannot exceed 200 characters'),
  description: z
    .string()
    .trim()
    .max(5000, 'Description cannot exceed 5000 characters')
    .optional()
    .default(''),
  status: z.enum(STATUS_VALUES).optional().default('todo'),
  priority: z.enum(PRIORITY_VALUES).optional().default('medium'),
  assigneeId: z.number().int().positive('Assignee ID must be a positive integer').nullable().optional(),
  dueDate: dateStringSchema,
  labels: labelsSchema.optional().default([]),
});

const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Task title must be at least 2 characters')
      .max(200, 'Task title cannot exceed 200 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(5000, 'Description cannot exceed 5000 characters')
      .optional(),
    status: z.enum(STATUS_VALUES).optional(),
    priority: z.enum(PRIORITY_VALUES).optional(),
    assigneeId: z.number().int().positive('Assignee ID must be a positive integer').nullable().optional(),
    dueDate: dateStringSchema,
    labels: labelsSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

const moveTaskSchema = z.object({
  status: z.enum(STATUS_VALUES, { required_error: 'Target status is required' }),
  position: z
    .number({ required_error: 'Target position is required' })
    .int('Position must be an integer')
    .min(0, 'Position cannot be negative'),
});

module.exports = {
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
};
