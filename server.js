const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const ROOT = __dirname;
const INDEX_PATH = path.join(ROOT, "index.html");
const METABASE_SECRET_KEY = process.env.METABASE_SECRET_KEY;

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

function issueMetabaseToken() {
  if (!METABASE_SECRET_KEY) {
    throw new Error("METABASE_SECRET_KEY is not configured");
  }

  const now = Math.round(Date.now() / 1000);
  return signJwt(
    {
      resource: { dashboard: 15 },
      params: {},
      iat: now,
      exp: now + 10 * 60,
      _embedding_params: {
        date: "enabled",
      },
    },
    METABASE_SECRET_KEY
  );
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(payload));
}

function sendIndex(response) {
  fs.readFile(INDEX_PATH, (error, data) => {
    if (error) {
      sendJson(response, 500, { error: "Failed to read index.html" });
      return;
    }

    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    response.end(data);
  });
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || `${HOST}:${PORT}`}`);

  if (request.method === "GET" && url.pathname === "/api/metabase-token") {
    try {
      sendJson(response, 200, { token: issueMetabaseToken() });
    } catch (error) {
      sendJson(response, 500, { error: "Failed to generate Metabase token" });
    }
    return;
  }

  if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    sendIndex(response);
    return;
  }

  sendJson(response, 404, { error: "Not found" });
});

server.listen(PORT, HOST, () => {
  console.log(`Credits Dashboard server running at http://${HOST}:${PORT}`);
});
