import { fetchHubspotLeads } from "../server/lib/hubspotServer";

export const config = {
  runtime: "edge",
};

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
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

  if (req.method !== "GET") {
    return json(405, { error: "Method not allowed" });
  }

  try {
    const result = await fetchHubspotLeads();

    if (!result.ok) {
      if (result.reason === "no_token") {
        return json(503, {
          error: "HubSpot não configurado",
        });
      }

      return json(502, {
        error: `Não foi possível buscar leads no HubSpot.${result.detail ? ` ${result.detail}` : ""}`,
      });
    }

    return json(200, { leads: result.leads });
  } catch (error) {
    console.error("hubspot-leads:", error);
    const message = error instanceof Error ? error.message : "Falha ao buscar leads do HubSpot.";
    return json(500, { error: message });
  }
}
