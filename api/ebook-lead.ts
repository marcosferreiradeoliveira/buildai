export const config = {
  runtime: "edge",
};

const PDF_URL = "/ebook/50-coisas.pdf";
const ORIGIN = "landing_ebook";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type LeadBody = {
  name?: string;
  email?: string;
  whatsapp?: string;
  consent?: boolean;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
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

const digits = (value?: string) => {
  if (!value?.trim()) return undefined;
  const only = value.replace(/\D/g, "");
  return only.length >= 10 ? only : undefined;
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json(405, { error: "Method not allowed", pdfUrl: PDF_URL });
  }

  let body: LeadBody = {};
  try {
    body = (await req.json()) as LeadBody;
  } catch {
    return json(400, { error: "JSON inválido.", pdfUrl: PDF_URL });
  }

  const name = body.name?.trim() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  if (name.length < 2) return json(400, { error: "Informe seu nome.", pdfUrl: PDF_URL });
  if (!EMAIL_RE.test(email)) return json(400, { error: "Informe um e-mail válido.", pdfUrl: PDF_URL });
  if (!body.consent) return json(400, { error: "É preciso aceitar a política de privacidade.", pdfUrl: PDF_URL });

  const apiKey = process.env.BREVO_API_KEY?.trim();
  const listId = Number(process.env.BREVO_CONVERTLY_LIST_ID || "12");
  if (!apiKey) {
    console.error("ebook-lead: brevo failed", { reason: "no_api_key" });
    return json(200, { ok: true, registered: false, pdfUrl: PDF_URL, warning: "brevo_not_configured" });
  }

  const attributes: Record<string, string> = {
    NOME: name,
    ORIGEM: ORIGIN,
  };
  const whatsapp = digits(body.whatsapp);
  if (whatsapp) {
    attributes.SMS = whatsapp;
    attributes.WHATSAPP = whatsapp;
  }
  if (body.utmSource?.trim()) {
    attributes.UTM_SOURCE = body.utmSource.trim();
    attributes.LAST_UTM_SOURCE = body.utmSource.trim();
  }
  if (body.utmMedium?.trim()) {
    attributes.UTM_MEDIUM = body.utmMedium.trim();
    attributes.LAST_UTM_MEDIUM = body.utmMedium.trim();
  }
  if (body.utmCampaign?.trim()) {
    attributes.UTM_CAMPAIGN = body.utmCampaign.trim();
    attributes.LAST_UTM_CAMPAIGN = body.utmCampaign.trim();
  }

  try {
    const response = await fetch("https://api.brevo.com/v3/contacts", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        email,
        attributes,
        listIds: [listId],
        updateEnabled: true,
      }),
    });

    if (!response.ok && response.status !== 204) {
      console.error("ebook-lead: brevo failed", { status: response.status });
      return json(200, { ok: true, registered: false, pdfUrl: PDF_URL, warning: "brevo_unavailable" });
    }

    return json(200, { ok: true, registered: true, pdfUrl: PDF_URL });
  } catch {
    console.error("ebook-lead: brevo request error");
    return json(200, { ok: true, registered: false, pdfUrl: PDF_URL, warning: "brevo_unavailable" });
  }
}
