import type { FastifyInstance } from "fastify";
import { desc } from "drizzle-orm";
import { db } from "../../db/client.js";
import { evalRuns } from "../../db/schema.js";

export async function registerEvalRoutes(app: FastifyInstance) {
  app.get("/api/v1/evals", async () => {
    const runs = await db.select().from(evalRuns).orderBy(desc(evalRuns.createdAt)).limit(20);
    return { runs };
  });
}
