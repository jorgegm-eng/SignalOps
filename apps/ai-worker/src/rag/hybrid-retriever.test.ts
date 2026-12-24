import { describe, it, expect } from "vitest";
import { fuseWithRrf, type RankedChunk } from "./hybrid-retriever.js";

describe("Hybrid RAG Reciprocal Rank Fusion (RRF)", () => {
  it("boosts documents appearing in both semantic and lexical rankings", () => {
    const docA: RankedChunk = {
      chunkId: "a",
      documentId: "doc-a",
      documentTitle: "Postgres Pool Runbook",
      chunkIndex: 0,
      content: "HTTP 502 and connection slots exhausted",
      score: 0.9,
    };
    const docB: RankedChunk = {
      chunkId: "b",
      documentId: "doc-b",
      documentTitle: "OAuth SSO Runbook",
      chunkIndex: 0,
      content: "ERR_OAUTH_STATE_MISMATCH",
      score: 0.85,
    };
    const docC: RankedChunk = {
      chunkId: "c",
      documentId: "doc-c",
      documentTitle: "SLA Policy",
      chunkIndex: 0,
      content: "P1 response SLA is 15 minutes",
      score: 0.7,
    };

    const semantic = [docB, docA, docC];
    const lexical = [docA, docC];

    const citations = fuseWithRrf(semantic, lexical, 2);
    expect(citations).toHaveLength(2);
    // docA is #2 in semantic AND #1 in lexical -> should win RRF fusion
    expect(citations[0]?.documentId).toBe("doc-a");
    expect(citations[0]?.retrievalMethod).toBe("hybrid_rrf");
  });
});
