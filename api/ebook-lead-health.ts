import {
  countPendingEbookRetries,
  getBuildAiBrevoApiKey,
  getBuildAiBrevoListId,
} from "../server/lib/brevoEbook";

export const config = {
  runtime: "edge",
};

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-ebook-admin-token",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

const isAuthorized = (req: Request): boolean => {
  const expected = process.env.EBOOK_LEAD_ADMIN_TOKEN?.trim();
  if (!expected) return true; // no token configured → allow ops check
  return req.headers.get("x-ebook-admin-token") === expected;
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "GET") {
    return json(405, { error: "Method not allowed" });
  }
  if (!isAuthorized(req)) {
    return json(401, { error: "Unauthorized" });
  }

  const apiKeyConfigured = Boolean(getBuildAiBrevoApiKey());
  const listId = getBuildAiBrevoListId();
  let pendingRetries: number | null = null;
  let queueOk = false;

  try {
    pendingRetries = await countPendingEbookRetries();
    queueOk = pendingRetries !== null;
  } catch {
    queueOk = false;
  }

  return json(200, {
    ok: true,
    account: "buildai",
    listId,
    apiKeyConfigured,
    queueOk,
    pendingRetries,
    // Where to read failures:
    logs: "Vercel → Project → Logs (filter: ebook-lead)",
    retryTable: "firestore.ebook_lead_retries",
  });
}
