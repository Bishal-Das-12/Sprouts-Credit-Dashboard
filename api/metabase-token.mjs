import crypto from "crypto";

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function signJwt(payload, secret) {
  const header = { alg: "HS256", typ: "JWT" };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const content = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto
    .createHmac("sha256", secret)
    .update(content)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  return `${content}.${signature}`;
}

export function GET() {
  const secret = process.env.METABASE_SECRET_KEY;

  if (!secret) {
    return new Response(JSON.stringify({ error: "METABASE_SECRET_KEY is not configured" }), {
      status: 500,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  const now = Math.round(Date.now() / 1000);
  const token = signJwt(
    {
      resource: { dashboard: 15 },
      params: {},
      iat: now,
      exp: now + 10 * 60,
      _embedding_params: {
        date: "enabled",
      },
    },
    secret
  );

  return new Response(JSON.stringify({ token }), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
