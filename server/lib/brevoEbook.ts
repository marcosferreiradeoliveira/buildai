/**
 * Convertly list for the ebook form.
 * Prompt cited id 3; Brevo API on this account has no list 3 (404) — active Convertly captura is 12.
 * Override with BREVO_CONVERTLY_LIST_ID.
 */
export const BREVO_CONVERTLY_LIST_ID = Number(process.env.BREVO_CONVERTLY_LIST_ID || "12");
export const EBOOK_ORIGIN = "landing_ebook";
export const EBOOK_PDF_PATH = "/ebook/50-coisas.pdf";

export type EbookLeadInput = {
  name: string;
  email: string;
  whatsapp?: string;
  consent: boolean;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
};

export type BrevoUpsertResult =
  | { ok: true }
  | { ok: false; reason: "no_api_key" | "brevo_error" | "invalid"; status?: number };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeWhatsAppDigits = (value?: string): string | undefined => {
  if (!value?.trim()) return undefined;
  const digits = value.replace(/\D/g, "");
  if (digits.length < 10) return undefined;
  return digits;
};

export const validateEbookLead = (
  input: EbookLeadInput,
): { ok: true; data: Required<Pick<EbookLeadInput, "name" | "email" | "consent">> & EbookLeadInput } | { ok: false; error: string } => {
  const name = input.name?.trim() ?? "";
  const email = input.email?.trim().toLowerCase() ?? "";
  if (name.length < 2) return { ok: false, error: "Informe seu nome." };
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Informe um e-mail válido." };
  if (!input.consent) return { ok: false, error: "É preciso aceitar a política de privacidade." };
  return {
    ok: true,
    data: {
      ...input,
      name,
      email,
      consent: true,
      whatsapp: normalizeWhatsAppDigits(input.whatsapp),
    },
  };
};

/** Upsert contact into Brevo Convertly list. Never log PII. */
export const upsertEbookLeadInBrevo = async (
  input: EbookLeadInput,
): Promise<BrevoUpsertResult> => {
  const validated = validateEbookLead(input);
  if (!validated.ok) return { ok: false, reason: "invalid" };

  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) return { ok: false, reason: "no_api_key" };

  const { data } = validated;
  const attributes: Record<string, string> = {
    NOME: data.name,
    ORIGEM: EBOOK_ORIGIN,
  };

  if (data.whatsapp) {
    attributes.SMS = data.whatsapp;
    attributes.WHATSAPP = data.whatsapp;
  }
  if (data.utmSource) {
    attributes.UTM_SOURCE = data.utmSource;
    attributes.LAST_UTM_SOURCE = data.utmSource;
  }
  if (data.utmMedium) {
    attributes.UTM_MEDIUM = data.utmMedium;
    attributes.LAST_UTM_MEDIUM = data.utmMedium;
  }
  if (data.utmCampaign) {
    attributes.UTM_CAMPAIGN = data.utmCampaign;
    attributes.LAST_UTM_CAMPAIGN = data.utmCampaign;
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
        email: data.email,
        attributes,
        listIds: [BREVO_CONVERTLY_LIST_ID],
        updateEnabled: true,
      }),
    });

    if (response.ok || response.status === 204) {
      return { ok: true };
    }

    // 400 duplicate without updateEnabled would fail; with updateEnabled Brevo returns 204
    console.error("ebook-lead: brevo failed", { status: response.status });
    return { ok: false, reason: "brevo_error", status: response.status };
  } catch {
    console.error("ebook-lead: brevo request error");
    return { ok: false, reason: "brevo_error" };
  }
};
