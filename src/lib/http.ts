export function jsonError(
  status: number,
  code: string,
  message: string,
  extra?: Record<string, unknown>,
): Response {
  return Response.json(
    { ok: false, error: { code, message }, ...(extra ?? {}) },
    { status },
  );
}

export function jsonOk(data: Record<string, unknown>, status = 200): Response {
  return Response.json({ ok: true, ...data }, { status });
}
