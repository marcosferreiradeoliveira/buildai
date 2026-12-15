import { describe, expect, it } from "vitest";
import { normalizeWhatsAppDigits, validateEbookLead } from "../../server/lib/brevoEbook";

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
