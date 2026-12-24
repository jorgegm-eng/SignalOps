import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_HOST: z.string().default("0.0.0.0"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://signalops:signalops_dev@localhost:5433/signalops"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  WEBHOOK_HMAC_SECRET: z
    .string()
    .min(8)
    .default("signalops_dev_hmac_secret_change_in_prod"),
  DEFAULT_TENANT_ID: z.string().default("tenant_acme_cloud"),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid API environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
