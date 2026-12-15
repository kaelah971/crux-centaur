// Manage the Centaur webhook endpoint for CRUX. Run manually by the operator — never exposed
// as a public app action (it spends the owner's webhook endpoint slots and returns a secret once).
//
// Usage (Node 24):
//   node --env-file=.env.local scripts/register-webhook.mjs --list
//   node --env-file=.env.local scripts/register-webhook.mjs https://<your-domain>/api/webhooks/centaur
//   node --env-file=.env.local scripts/register-webhook.mjs --test https://<your-domain>/api/webhooks/centaur
//
// On success the signing secret is written to .webhook-secret (gitignored) and never printed.
// Add it to Vercel as CENTAUR_WEBHOOK_SECRET, then redeploy.

import fs from "node:fs";

const API = "https://api.centaur.io/v2";
const key = (process.env.CENTAUR_API_KEY ?? "").trim();
if (!key) {
  console.error("CENTAUR_API_KEY is missing. Run with --env-file=.env.local or export it.");
  process.exit(1);
}

async function api(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "x-api-key": key,
      accept: "application/json",
      ...(init.body ? { "content-type": "application/json" } : {}),
    },
    body: init.body,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, ok: res.ok, json, text };
}

function endpointsOf(json) {
  const d = json?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.results)) return d.results;
  if (Array.isArray(d?.endpoints)) return d.endpoints;
  return [];
}

function brief(e) {
  return {
    id: e.id,
    url: e.url,
    status: e.status,
    eventTypes: e.eventTypes,
    payloadSchemaVersion: e.payloadSchemaVersion,
    description: e.description,
  };
}

const args = process.argv.slice(2);

if (args.includes("--list")) {
  const r = await api("/webhooks");
  if (!r.ok) {
    console.error("Could not list webhooks:", r.status, JSON.stringify(r.json?.error ?? r.text));
    process.exit(1);
  }
  console.log(JSON.stringify(endpointsOf(r.json).map(brief), null, 2));
  process.exit(0);
}

const testIdx = args.indexOf("--test");
if (testIdx >= 0) {
  const url = args[testIdx + 1];
  if (!url) {
    console.error("Pass the endpoint URL after --test");
    process.exit(1);
  }
  const list = await api("/webhooks");
  if (!list.ok) {
    console.error("Could not list webhooks:", list.status, JSON.stringify(list.json?.error ?? list.text));
    process.exit(1);
  }
  const ep = endpointsOf(list.json).find((e) => e.url === url);
  if (!ep) {
    console.error("No registered endpoint with that URL. Register it first.");
    process.exit(1);
  }
  const t = await api(`/webhooks/${encodeURIComponent(ep.id)}/test`, { method: "POST", body: "{}" });
  if (!t.ok) {
    console.error("Test delivery failed:", t.status, JSON.stringify(t.json?.error ?? t.text));
    process.exit(1);
  }
  console.log("Test delivery queued:", JSON.stringify(t.json?.data ?? t.json));
  process.exit(0);
}

const url = args[0];
if (!url || !/^https:\/\//i.test(url)) {
  console.error(
    "Usage: register-webhook.mjs https://<domain>/api/webhooks/centaur | --list | --test <url>",
  );
  process.exit(1);
}

const list = await api("/webhooks");
if (!list.ok) {
  console.error(
    "Cannot list webhooks:",
    list.status,
    JSON.stringify(list.json?.error ?? list.text),
  );
  process.exit(1);
}
const existing = endpointsOf(list.json).find((e) => e.url === url);
if (existing) {
  console.log("Endpoint already registered:", JSON.stringify(brief(existing)));
  console.log("No new secret is issued. Rotate in the Centaur app or via POST /v2/webhooks/{id}/rotate-secret.");
  process.exit(0);
}

const body = {
  url,
  description: "CRUX kill-switch receiver — verifies Centaur-Signature, auto-fires thesis.ended tickets",
  eventTypes: ["thesis.ended", "positioning.smart_money.updated", "positioning.crowd_fade.updated"],
};
const created = await api("/webhooks", { method: "POST", body: JSON.stringify(body) });
if (!created.ok) {
  console.error("Create failed:", created.status, JSON.stringify(created.json?.error ?? created.text));
  process.exit(1);
}
const data = created.json?.data ?? {};
console.log("Registered webhook:", JSON.stringify(brief(data)));
if (typeof data.secret === "string" && data.secret.startsWith("whsec_")) {
  fs.writeFileSync(".webhook-secret", `${data.secret}\n`, { encoding: "utf8", mode: 0o600 });
  console.log("Signing secret saved to .webhook-secret (not printed). Add it to Vercel as CENTAUR_WEBHOOK_SECRET, then redeploy.");
} else {
  console.warn("Response did not include a secret. Check GET /v2/webhooks or rotate the secret in the Centaur app.");
}
