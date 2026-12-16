import {
  listPendingEbookRetries,
  markEbookRetry,
  upsertEbookLeadInBrevo,
} from "../server/lib/brevoEbook";

export const config = {
  runtime: "edge",
};

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-ebook-admin-token",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

const isAuthorized = (req: Request): boolean => {
  const expected = process.env.EBOOK_LEAD_ADMIN_TOKEN?.trim();
  if (!expected) return false; // require token for retry writes
  return req.headers.get("x-ebook-admin-token") === expected;
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json(405, { error: "Method not allowed" });
  }
  if (!isAuthorized(req)) {
    return json(401, { error: "Unauthorized" });
  }

  const pending = await listPendingEbookRetries(25);
  let sent = 0;
  let failed = 0;

  for (const row of pending) {
    const result = await upsertEbookLeadInBrevo({
      name: row.name,
      email: row.email,
      whatsapp: row.whatsapp ?? undefined,
      consent: true,
      utmSource: row.utm_source ?? undefined,
      utmMedium: row.utm_medium ?? undefined,
      utmCampaign: row.utm_campaign ?? undefined,
    });

    const attempts = (row.attempts ?? 0) + 1;
    if (result.ok) {
      await markEbookRetry(row.id, { status: "sent", attempts });
      sent += 1;
      continue;
    }

    await markEbookRetry(row.id, {
      status: attempts >= 8 ? "failed" : "pending",
      attempts,
      last_status: result.status,
      last_error: `${result.reason}${result.body ? ` ${result.body.slice(0, 200)}` : ""}`,
    });
    failed += 1;
  }

  return json(200, { ok: true, processed: pending.length, sent, failed });
}
