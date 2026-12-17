import {
  deleteDocument,
  getFirebaseRestConfig,
  runQuery,
} from "./firebaseRest";

export type DeleteLeadInput = {
  slug?: string;
  id?: string;
};

export type DeleteLeadResult =
  | { ok: true; deletedIds: string[] }
  | { ok: false; reason: "no_firebase" | "not_found" };

const COLLECTION = "lead_pages";

/** DELETE via Firestore REST (Edge/Node safe — sem Admin SDK). */
export const deleteLeadPageServer = async (input: DeleteLeadInput): Promise<DeleteLeadResult> => {
  const config = getFirebaseRestConfig();
  if (!config) return { ok: false, reason: "no_firebase" };

  const slug = input.slug?.trim();
  const id = input.id?.trim();
  if (!slug && !id) throw new Error("Informe slug ou id do lead.");

  const deletedIds: string[] = [];

  if (slug) {
    const removed = await deleteDocument(config, COLLECTION, slug);
    if (removed) deletedIds.push(slug);
  }

  if (id && (!slug || !deletedIds.length)) {
    const rows = await runQuery(config, {
      from: [{ collectionId: COLLECTION }],
      where: {
        fieldFilter: {
          field: { fieldPath: "id" },
          op: "EQUAL",
          value: { stringValue: id },
        },
      },
      limit: 10,
    });

    for (const row of rows) {
      const docId = String(row.id ?? "");
      if (!docId) continue;
      const removed = await deleteDocument(config, COLLECTION, docId);
      if (removed) deletedIds.push(docId);
    }
  }

  if (!deletedIds.length) return { ok: false, reason: "not_found" };
  return { ok: true, deletedIds };
};
