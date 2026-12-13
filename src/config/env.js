const { z } = require('zod');

const currentYear = new Date().getFullYear();
const defaultAcademicYear = `${currentYear}/${currentYear + 1}`;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_USER: z.string().min(1),
  DB_PASS: z.string().default(''),
  DB_NAME: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  SCHOOL_ACADEMIC_YEAR: z.string()
    .regex(/^\d{4}\/\d{4}$/)
    .refine((value) => Number(value.slice(0, 4)) + 1 === Number(value.slice(5)), 'Academic years must be consecutive.')
    .default(defaultAcademicYear),
  JWT_EXPIRES_IN: z.string().min(1).default('1d')
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const invalidVariables = result.error.issues
    .map((issue) => issue.path.join('.'))
    .join(', ');

  throw new Error(`Invalid environment configuration: ${invalidVariables}`);
}

module.exports = Object.freeze(result.data);
