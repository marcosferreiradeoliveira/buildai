/** Firestore REST helpers for Vercel Edge / Node APIs (no Admin SDK). */

export type FirebaseRestConfig = {
  projectId: string;
  apiKey: string;
};

const DEFAULTS = {
  projectId: "aicrm-7246d",
  apiKey: "AIzaSyA3ZGeInWidbKoNmhL-vc11PiqCq3wCPto",
};

export const getFirebaseRestConfig = (): FirebaseRestConfig | null => {
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    DEFAULTS.projectId;
  const apiKey =
    process.env.FIREBASE_API_KEY?.trim() ||
    process.env.VITE_FIREBASE_API_KEY?.trim() ||
    DEFAULTS.apiKey;

  if (!projectId || !apiKey) return null;
  return { projectId, apiKey };
};

const documentsBase = (config: FirebaseRestConfig) =>
  `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents`;

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

const encodeValue = (value: unknown): FirestoreValue => {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(encodeValue) } };
  }
  if (typeof value === "object") {
    const fields: Record<string, FirestoreValue> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      fields[key] = encodeValue(entry);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
};

export const encodeFields = (data: Record<string, unknown>): Record<string, FirestoreValue> => {
  const fields: Record<string, FirestoreValue> = {};
  for (const [key, value] of Object.entries(data)) {
    fields[key] = encodeValue(value);
  }
  return fields;
};

const decodeValue = (value: FirestoreValue | undefined): unknown => {
  if (!value) return null;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("timestampValue" in value) return value.timestampValue;
  if ("arrayValue" in value) {
    return (value.arrayValue.values ?? []).map(decodeValue);
  }
  if ("mapValue" in value) {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value.mapValue.fields ?? {})) {
      out[key] = decodeValue(entry);
    }
    return out;
  }
  return null;
};

export const decodeFields = (
  fields: Record<string, FirestoreValue> | undefined,
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    out[key] = decodeValue(value);
  }
  return out;
};

export const docIdFromName = (name: string): string => {
  const parts = name.split("/");
  return parts[parts.length - 1] ?? name;
};

export const createDocument = async (
  config: FirebaseRestConfig,
  collectionId: string,
  data: Record<string, unknown>,
  documentId?: string,
): Promise<{ id: string }> => {
  const base = documentsBase(config);
  const url = documentId
    ? `${base}/${collectionId}?documentId=${encodeURIComponent(documentId)}&key=${config.apiKey}`
    : `${base}/${collectionId}?key=${config.apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: encodeFields(data) }),
  });

  if (!response.ok) {
    const body = (await response.text()).slice(0, 400);
    throw new Error(`Firestore create failed (${response.status}): ${body}`);
  }

  const json = (await response.json()) as { name?: string };
  return { id: json.name ? docIdFromName(json.name) : documentId ?? "" };
};

export const patchDocument = async (
  config: FirebaseRestConfig,
  collectionId: string,
  documentId: string,
  data: Record<string, unknown>,
): Promise<void> => {
  const fieldPaths = Object.keys(data);
  const mask = fieldPaths.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join("&");
  const url = `${documentsBase(config)}/${collectionId}/${encodeURIComponent(documentId)}?${mask}&key=${config.apiKey}`;

  const response = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: encodeFields(data) }),
  });

  if (!response.ok) {
    const body = (await response.text()).slice(0, 400);
    throw new Error(`Firestore patch failed (${response.status}): ${body}`);
  }
};

export const deleteDocument = async (
  config: FirebaseRestConfig,
  collectionId: string,
  documentId: string,
): Promise<boolean> => {
  const url = `${documentsBase(config)}/${collectionId}/${encodeURIComponent(documentId)}?key=${config.apiKey}`;
  const response = await fetch(url, { method: "DELETE" });
  if (response.status === 404) return false;
  if (!response.ok) {
    const body = (await response.text()).slice(0, 400);
    throw new Error(`Firestore delete failed (${response.status}): ${body}`);
  }
  return true;
};

export const getDocument = async (
  config: FirebaseRestConfig,
  collectionId: string,
  documentId: string,
): Promise<Record<string, unknown> | null> => {
  const url = `${documentsBase(config)}/${collectionId}/${encodeURIComponent(documentId)}?key=${config.apiKey}`;
  const response = await fetch(url);
  if (response.status === 404) return null;
  if (!response.ok) {
    const body = (await response.text()).slice(0, 400);
    throw new Error(`Firestore get failed (${response.status}): ${body}`);
  }
  const json = (await response.json()) as {
    name?: string;
    fields?: Record<string, FirestoreValue>;
  };
  return { id: json.name ? docIdFromName(json.name) : documentId, ...decodeFields(json.fields) };
};

export const runQuery = async (
  config: FirebaseRestConfig,
  structuredQuery: Record<string, unknown>,
): Promise<Array<Record<string, unknown>>> => {
  const url = `${documentsBase(config)}:runQuery?key=${config.apiKey}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery }),
  });

  if (!response.ok) {
    const body = (await response.text()).slice(0, 400);
    throw new Error(`Firestore query failed (${response.status}): ${body}`);
  }

  const rows = (await response.json()) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreValue> };
  }>;

  return rows
    .filter((row) => row.document)
    .map((row) => {
      const name = row.document!.name ?? "";
      return {
        id: docIdFromName(name),
        ...decodeFields(row.document!.fields),
      };
    });
};
