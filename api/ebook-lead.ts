import { handleOptions, parseBody, setCorsHeaders } from "../server/lib/apiResponse";
import {
  EBOOK_PDF_PATH,
  type EbookLeadInput,
  upsertEbookLeadInBrevo,
  validateEbookLead,
} from "../server/lib/brevoEbook";

type ApiRequest = {
  method?: string;
  body?: string | EbookLeadInput;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader?: (key: string, value: string) => void;
  end?: (body?: string) => void;
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    handleOptions(res);
    return;
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = parseBody<EbookLeadInput>(req);
    const validated = validateEbookLead(body);
    if (!validated.ok) {
      return res.status(400).json({ error: validated.error, pdfUrl: EBOOK_PDF_PATH });
    }

    const result = await upsertEbookLeadInBrevo(validated.data);

    // Download always unlocked — Brevo failure is soft.
    return res.status(200).json({
      ok: true,
      registered: result.ok,
      pdfUrl: EBOOK_PDF_PATH,
      ...(result.ok
        ? {}
        : {
            warning:
              result.reason === "no_api_key"
                ? "brevo_not_configured"
                : "brevo_unavailable",
          }),
    });
  } catch {
    console.error("ebook-lead: unexpected error");
    return res.status(200).json({
      ok: true,
      registered: false,
      pdfUrl: EBOOK_PDF_PATH,
      warning: "brevo_unavailable",
    });
  }
}
