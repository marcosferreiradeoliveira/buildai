import { describe, expect, it } from "vitest";
import {
  buildBrevoAttributes,
  getBuildAiBrevoListId,
  maskEmail,
  normalizeWhatsAppDigits,
  validateEbookLead,
} from "../../server/lib/brevoEbook";

describe("validateEbookLead", () => {
  it("accepts a valid lead", () => {
    const result = validateEbookLead({
      name: "Marcos",
      email: "teste@buildai.dev.br",
      consent: true,
      utmSource: "instagram",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.email).toBe("teste@buildai.dev.br");
      expect(result.data.utmSource).toBe("instagram");
    }
  });

  it("rejects missing consent", () => {
    const result = validateEbookLead({
      name: "Marcos",
      email: "teste@buildai.dev.br",
      consent: false,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects bad email", () => {
    const result = validateEbookLead({
      name: "Marcos",
      email: "nao-e-email",
      consent: true,
    });
    expect(result.ok).toBe(false);
  });
});

describe("normalizeWhatsAppDigits", () => {
  it("keeps only digits", () => {
    expect(normalizeWhatsAppDigits("(21) 98501-5148")).toBe("21985015148");
  });

  it("drops short numbers", () => {
    expect(normalizeWhatsAppDigits("123")).toBeUndefined();
  });
});

describe("buildBrevoAttributes", () => {
  it("sets BuildAI ebook fields without Oráculo list assumptions", () => {
    const attrs = buildBrevoAttributes({
      name: "Marcos",
      email: "a@b.com",
      consent: true,
      whatsapp: "21985015148",
      utmSource: "ig",
      utmMedium: "bio",
      utmCampaign: "ebook",
    });
    expect(attrs.NOME).toBe("Marcos");
    expect(attrs.ORIGEM).toBe("landing_ebook");
    expect(attrs.WHATSAPP).toBe("21985015148");
    expect(attrs.UTM_SOURCE).toBe("ig");
    expect(attrs.SMS).toBeUndefined();
  });
});

describe("getBuildAiBrevoListId", () => {
  it("defaults to Convertly list 3", () => {
    const prev = process.env.BREVO_BUILD_AI_LIST_ID;
    delete process.env.BREVO_BUILD_AI_LIST_ID;
    expect(getBuildAiBrevoListId()).toBe(3);
    if (prev !== undefined) process.env.BREVO_BUILD_AI_LIST_ID = prev;
  });
});

describe("maskEmail", () => {
  it("masks local part", () => {
    expect(maskEmail("marcos@buildai.dev.br")).toBe("ma***@buildai.dev.br");
  });
});
