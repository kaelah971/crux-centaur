// CRUX Guard MCP server (Streamable HTTP, stateless JSON-RPC 2.0).
// Tools: crux_recommend_trade · crux_check_trade · crux_list_tickets · crux_ticket_status
// Connect from Claude / Cursor / any agent: POST https://crux-centaur.vercel.app/api/mcp

import type { NextRequest } from "next/server";
import { readState } from "@/lib/store";
import { GUARD_TOOL_DOCS, GuardInputError, runGuardCheck } from "@/lib/guard";
import { sortTicketsNewestFirst } from "@/lib/ledger";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, GET, OPTIONS",
  "access-control-allow-headers": "content-type, mcp-protocol-version, authorization",
};

function rpcResult(id: unknown, result: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function rpcError(id: unknown, code: number, message: string, data?: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data !== undefined ? { data } : {}) } };
}

function toolText(payload: unknown, isError = false) {
  return {
    content: [{ type: "text", text: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
    ...(isError ? { isError: true } : {}),
  };
}

async function callTool(name: string, args: Record<string, unknown>) {
  if (name === "crux_recommend_trade") {
    try {
      if (typeof args.belief !== "string") {
        return toolText({ error: "INVALID_INPUT", message: "belief is required and must be one sentence." }, true);
      }
      const result = await runGuardCheck({
        belief: args.belief,
        preset: typeof args.preset === "string" ? args.preset : null,
        policy: args.policy && typeof args.policy === "object" ? args.policy : undefined,
        markets: args.markets,
        narratives: args.narratives,
      });
      return toolText(result);
    } catch (err) {
      if (err instanceof GuardInputError) return toolText({ error: err.code, message: err.message }, true);
      return toolText({ error: "GUARD_ERROR", message: err instanceof Error ? err.message : "Guard recommendation failed." }, true);
    }
  }

  if (name === "crux_check_trade") {
    try {
      const result = await runGuardCheck({
        symbol: typeof args.symbol === "string" ? args.symbol : null,
        assetId: args.assetId != null ? Number(args.assetId) : null,
        thesisId: args.thesisId != null ? Number(args.thesisId) : null,
        side: typeof args.side === "string" ? args.side : null,
        preset: typeof args.preset === "string" ? args.preset : null,
        policy: args.policy && typeof args.policy === "object" ? args.policy : undefined,
      });
      return toolText(result);
    } catch (err) {
      if (err instanceof GuardInputError) return toolText({ error: err.code, message: err.message }, true);
      return toolText({ error: "GUARD_ERROR", message: err instanceof Error ? err.message : "Guard check failed." }, true);
    }
  }

  if (name === "crux_list_tickets") {
    const state = await readState();
    const tickets = sortTicketsNewestFirst(state.tickets ?? []).map((t) => ({
      ticketId: t.id,
      assetSymbol: t.assetSymbol,
      assetName: t.assetName,
      direction: t.direction,
      status: t.status,
      thesisId: t.thesisId,
      thesisTitle: t.thesisTitle,
      wrongIf: t.wrongIf,
      armedAt: t.createdAt,
      lastCheckedAt: t.lastCheckedAt,
      lockPrice: t.lockedAtPrice,
      liveThesisStatus: t.liveThesisStatus,
      backers: { current: t.currentBackerCount, initial: t.initialBackerCount },
      holdings: { current: t.currentHoldingCount, initial: t.initialHoldingCount },
      triggeredReasons: t.triggeredReasons,
      warnings: t.warnings,
      closedAt: t.closedAt,
      exitReturnPct: t.exitReturnPct ?? null,
    }));
    return toolText({ generatedAt: new Date().toISOString(), count: tickets.length, tickets });
  }

  if (name === "crux_ticket_status") {
    const raw = typeof args.ticketId === "string" ? args.ticketId.trim().toLowerCase() : "";
    if (!raw) return toolText({ error: "INVALID_INPUT", message: "ticketId is required." }, true);
    const state = await readState();
    const list = state.tickets ?? [];
    const ticket = list.find((t) => t.id.toLowerCase() === raw) ?? list.find((t) => t.id.toLowerCase().startsWith(raw));
    if (!ticket) return toolText({ error: "NOT_FOUND", message: `No paper position matches "${raw}".` }, true);
    return toolText({ generatedAt: new Date().toISOString(), ticket });
  }

  return toolText({ error: "UNKNOWN_TOOL", message: `Unknown tool "${name}". Available: ${GUARD_TOOL_DOCS.map((t) => t.name).join(", ")}.` }, true);
}

async function handleMessage(msg: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  const id = msg.id;
  const method = typeof msg.method === "string" ? msg.method : "";
  const params = (msg.params && typeof msg.params === "object" ? msg.params : {}) as Record<string, unknown>;

  // Notifications (no id) get no JSON-RPC response.
  if (id === undefined && method.startsWith("notifications/")) return null;
  if (id === undefined && (method === "notifications/initialized" || method === "initialized")) return null;

  if (method === "initialize") {
    const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "2025-03-26";
    return rpcResult(id, {
      protocolVersion: requested,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "crux-guard", version: "2.1.0" },
      instructions:
        "CRUX Guard is the permission layer for agentic social trades, built on live Centaur API v2 data. One belief in, one checked trade out. Starting from a belief or social call, call crux_recommend_trade({ belief, preset? }) FIRST: it matches live Centaur theses, returns one recommended trade (side, asset, why, written invalidation rule) plus an APPROVED or BLOCKED verdict with every guardrail rule, failing blockers, alternative matches, crowd context and actual holder counts. If you already have a specific trade, call crux_check_trade({ symbol, side?, preset? }). Use crux_list_tickets / crux_ticket_status to read paper positions. Paper portfolio only — CRUX never places orders.",
    });
  }
  if (method === "ping") return rpcResult(id, {});
  if (method === "tools/list") return rpcResult(id, { tools: GUARD_TOOL_DOCS });
  if (method === "tools/call") {
    const name = typeof params.name === "string" ? params.name : "";
    const args = (params.arguments && typeof params.arguments === "object" ? params.arguments : {}) as Record<string, unknown>;
    try {
      const result = await callTool(name, args);
      return rpcResult(id, result);
    } catch (err) {
      return rpcResult(id, toolText({ error: "TOOL_FAILED", message: err instanceof Error ? err.message : "Tool failed." }, true));
    }
  }
  if (method === "resources/list") return rpcResult(id, { resources: [] });
  if (method === "prompts/list") return rpcResult(id, { prompts: [] });
  return rpcError(id, -32601, `Method not found: ${method || "(missing)"}`);
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify(rpcError(null, -32700, "Parse error: body must be JSON.")), {
      status: 400,
      headers: { "content-type": "application/json", ...CORS_HEADERS },
    });
  }

  const messages = Array.isArray(body) ? body : [body];
  const responses: Record<string, unknown>[] = [];
  for (const raw of messages) {
    if (!raw || typeof raw !== "object") {
      responses.push(rpcError(null, -32600, "Invalid Request"));
      continue;
    }
    const msg = raw as Record<string, unknown>;
    if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
      responses.push(rpcError(msg.id, -32600, "Invalid Request: expected JSON-RPC 2.0 with a method."));
      continue;
    }
    const out = await handleMessage(msg);
    if (out) responses.push(out);
  }

  if (responses.length === 0) {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }
  return new Response(JSON.stringify(Array.isArray(body) ? responses : responses[0]), {
    status: 200,
    headers: { "content-type": "application/json", ...CORS_HEADERS },
  });
}

export async function GET() {
  return new Response(
    JSON.stringify({
      name: "crux-guard",
      transport: "streamable-http (stateless JSON-RPC over POST)",
      usage: "POST JSON-RPC 2.0 messages to /api/mcp. Methods: initialize, tools/list, tools/call.",
      tools: GUARD_TOOL_DOCS.map((t) => t.name),
    }),
    { status: 200, headers: { "content-type": "application/json", ...CORS_HEADERS } },
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
