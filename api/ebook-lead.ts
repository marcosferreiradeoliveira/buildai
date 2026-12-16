import {
  EBOOK_PDF_PATH,
  processEbookLeadCapture,
  type EbookLeadInput,
  validateEbookLead,
} from "../server/lib/brevoEbook";

export const config = {
  runtime: "edge",
};

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json(405, { error: "Method not allowed", pdfUrl: EBOOK_PDF_PATH });
  }

  let body: EbookLeadInput;
  try {
    body = (await req.json()) as EbookLeadInput;
  } catch {
    return json(400, { error: "JSON inválido.", pdfUrl: EBOOK_PDF_PATH });
  }

  const validated = validateEbookLead(body);
  if (!validated.ok) {
    return json(400, { error: validated.error, pdfUrl: EBOOK_PDF_PATH });
  }

  try {
    const result = await processEbookLeadCapture(validated.data);
    // Download always unlocked — Brevo/queue failure is soft for the visitor.
    return json(200, {
      ok: true,
      registered: result.registered,
      queued: result.queued,
      pdfUrl: EBOOK_PDF_PATH,
      ...(result.registered ? {} : { warning: result.warning ?? "brevo_unavailable" }),
    });
  } catch (error) {
    console.error("ebook-lead: unexpected error", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return json(200, {
      ok: true,
      registered: false,
      queued: false,
      pdfUrl: EBOOK_PDF_PATH,
      warning: "brevo_unavailable",
    });
  }
}
