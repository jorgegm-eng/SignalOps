import "dotenv/config";
import { z } from "zod";

const WorkerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  AI_PROVIDER: z.enum(["demo", "gemini", "openai"]).default("demo"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://signalops:signalops_dev@localhost:5433/signalops"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  WEBHOOK_HMAC_SECRET: z
    .string()
    .min(8)
    .default("signalops_dev_hmac_secret_change_in_prod"),
  N8N_OUTBOUND_WEBHOOK_URL: z
    .string()
    .default("http://localhost:5678/webhook/signalops-action-dispatch"),
});

export const workerEnv = WorkerEnvSchema.parse(process.env);
