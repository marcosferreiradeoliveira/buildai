import {
  createDocument,
  getFirebaseRestConfig,
  patchDocument,
  runQuery,
} from "./firebaseRest";

export const EBOOK_ORIGIN = "landing_ebook";
export const EBOOK_PDF_PATH = "/ebook/50-coisas.pdf";

/** Conta Brevo da BuildAI — lista Convertly. Nunca usar chave/lista do Oráculo. */
export const getBuildAiBrevoApiKey = (): string | undefined => {
  const key = process.env.BREVO_BUILD_AI_API_KEY?.trim();
  if (key) return key;
  // Recusar chaves legadas (ex.: Oráculo) — evita gravar na conta errada em silêncio.
  if (process.env.BREVO_API_KEY?.trim()) {
    console.error("ebook-lead: refusing legacy BREVO_API_KEY; set BREVO_BUILD_AI_API_KEY");
  }
  return undefined;
};

export const getBuildAiBrevoListId = (): number => {
  const raw = process.env.BREVO_BUILD_AI_LIST_ID?.trim() || "3";
  const id = Number(raw);
  return Number.isFinite(id) && id > 0 ? id : 3;
};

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
  | {
      ok: false;
      reason: "no_api_key" | "brevo_error" | "invalid";
      status?: number;
      body?: string;
    };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const maskEmail = (email: string): string => {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "***";
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}***@${domain}`;
};

export const normalizeWhatsAppDigits = (value?: string): string | undefined => {
  if (!value?.trim()) return undefined;
  const digits = value.replace(/\D/g, "");
  if (digits.length < 10) return undefined;
  return digits;
};

export const validateEbookLead = (
  input: EbookLeadInput,
):
  | { ok: true; data: Required<Pick<EbookLeadInput, "name" | "email" | "consent">> & EbookLeadInput }
  | { ok: false; error: string } => {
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

export const buildBrevoAttributes = (data: EbookLeadInput): Record<string, string> => {
  const attributes: Record<string, string> = {
    NOME: data.name,
    ORIGEM: EBOOK_ORIGIN,
  };
  if (data.whatsapp) attributes.WHATSAPP = data.whatsapp;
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
  return attributes;
};

const RETRY_COLLECTION = "ebook_lead_retries";

export type RetryRow = {
  id: string;
  email: string;
  name: string;
  whatsapp: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  origem: string;
  last_error: string | null;
  last_status: number | null;
  attempts: number;
  status: string;
  created_at: string;
  updated_at: string;
};

const toRetryRow = (row: Record<string, unknown>): RetryRow => ({
  id: String(row.id ?? ""),
  email: String(row.email ?? ""),
  name: String(row.name ?? ""),
  whatsapp: (row.whatsapp as string | null | undefined) ?? null,
  utm_source: (row.utm_source as string | null | undefined) ?? null,
  utm_medium: (row.utm_medium as string | null | undefined) ?? null,
  utm_campaign: (row.utm_campaign as string | null | undefined) ?? null,
  origem: String(row.origem ?? EBOOK_ORIGIN),
  last_error: (row.last_error as string | null | undefined) ?? null,
  last_status: typeof row.last_status === "number" ? row.last_status : null,
  attempts: typeof row.attempts === "number" ? row.attempts : Number(row.attempts ?? 0),
  status: String(row.status ?? "pending"),
  created_at: String(row.created_at ?? ""),
  updated_at: String(row.updated_at ?? ""),
});

/** Enfileira lead para reprocessamento. Falha da fila não quebra o download. */
export const enqueueEbookLeadRetry = async (
  data: EbookLeadInput,
  error: { status?: number; body?: string; reason: string },
): Promise<{ queued: boolean }> => {
  const config = getFirebaseRestConfig();
  if (!config) {
    console.error("ebook-lead: retry queue unavailable", { reason: "no_firebase" });
    return { queued: false };
  }

  const now = new Date().toISOString();
  const payload = {
    email: data.email,
    name: data.name,
    whatsapp: data.whatsapp ?? null,
    utm_source: data.utmSource ?? null,
    utm_medium: data.utmMedium ?? null,
    utm_campaign: data.utmCampaign ?? null,
    origem: EBOOK_ORIGIN,
    last_error: `${error.reason}${error.status ? ` status=${error.status}` : ""}${error.body ? ` body=${error.body.slice(0, 300)}` : ""}`,
    last_status: error.status ?? null,
    attempts: 1,
    status: "pending",
    created_at: now,
    updated_at: now,
  };

  try {
    await createDocument(config, RETRY_COLLECTION, payload);
    return { queued: true };
  } catch (err) {
    console.error("ebook-lead: retry enqueue failed", {
      email: maskEmail(data.email),
      message: err instanceof Error ? err.message : "unknown",
    });
    return { queued: false };
  }
};

export const countPendingEbookRetries = async (): Promise<number | null> => {
  const config = getFirebaseRestConfig();
  if (!config) return null;

  try {
    const rows = await runQuery(config, {
      from: [{ collectionId: RETRY_COLLECTION }],
      where: {
        fieldFilter: {
          field: { fieldPath: "status" },
          op: "EQUAL",
          value: { stringValue: "pending" },
        },
      },
      select: { fields: [{ fieldPath: "status" }] },
    });
    return rows.length;
  } catch {
    return null;
  }
};

export const listPendingEbookRetries = async (limit = 20): Promise<RetryRow[]> => {
  const config = getFirebaseRestConfig();
  if (!config) return [];

  try {
    const rows = await runQuery(config, {
      from: [{ collectionId: RETRY_COLLECTION }],
      where: {
        fieldFilter: {
          field: { fieldPath: "status" },
          op: "EQUAL",
          value: { stringValue: "pending" },
        },
      },
      orderBy: [{ field: { fieldPath: "created_at" }, direction: "ASCENDING" }],
      limit,
    });
    return rows.map(toRetryRow);
  } catch {
    return [];
  }
};

export const markEbookRetry = async (
  id: string,
  update: { status: "sent" | "pending" | "failed"; last_error?: string; last_status?: number; attempts: number },
): Promise<void> => {
  const config = getFirebaseRestConfig();
  if (!config) return;

  await patchDocument(config, RETRY_COLLECTION, id, {
    ...update,
    updated_at: new Date().toISOString(),
  });
};

/** Upsert contact into BuildAI Brevo Convertly list (list id 3 by default). */
export const upsertEbookLeadInBrevo = async (input: EbookLeadInput): Promise<BrevoUpsertResult> => {
  const validated = validateEbookLead(input);
  if (!validated.ok) return { ok: false, reason: "invalid" };

  const apiKey = getBuildAiBrevoApiKey();
  if (!apiKey) return { ok: false, reason: "no_api_key" };

  const listId = getBuildAiBrevoListId();
  const { data } = validated;
  const attributes = buildBrevoAttributes(data);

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
        listIds: [listId],
        updateEnabled: true,
      }),
    });

    if (response.ok || response.status === 204) {
      return { ok: true };
    }

    const body = (await response.text()).slice(0, 500);
    console.error("ebook-lead: brevo failed", {
      status: response.status,
      body,
      listId,
      email: maskEmail(data.email),
    });
    return { ok: false, reason: "brevo_error", status: response.status, body };
  } catch (error) {
    console.error("ebook-lead: brevo request error", {
      email: maskEmail(data.email),
      listId,
      message: error instanceof Error ? error.message : "unknown",
    });
    return { ok: false, reason: "brevo_error" };
  }
};

export const processEbookLeadCapture = async (
  input: EbookLeadInput,
): Promise<{ registered: boolean; queued: boolean; warning?: string }> => {
  const validated = validateEbookLead(input);
  if (!validated.ok) {
    return { registered: false, queued: false, warning: validated.error };
  }

  const result = await upsertEbookLeadInBrevo(validated.data);
  if (result.ok) return { registered: true, queued: false };

  const queued = await enqueueEbookLeadRetry(validated.data, {
    reason: result.reason,
    status: result.status,
    body: result.body,
  });

  return {
    registered: false,
    queued: queued.queued,
    warning: result.reason === "no_api_key" ? "brevo_not_configured" : "brevo_unavailable",
  };
};
