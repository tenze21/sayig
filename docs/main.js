const http = require("http");
const QRCode = require("qrcode");
const { connect, nkeyAuthenticator, StringCodec } = require("nats");

const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.HOST || "127.0.0.1";
const ACCESS_TOKEN = process.env.NDI_ACCESS_TOKEN;
const NATS_NKEY = process.env.NDI_NATS_NKEY;

const NDI_API_BASE = process.env.NDI_API_BASE || "https://demo-client.bhutanndi.com";
const NATS_SERVER = process.env.NDI_NATS_SERVER || "wss://natsdemoclient.bhutanndi.com";
const ESIGN_SCHEMA =
  process.env.NDI_ESIGN_SCHEMA ||
  "https://dev-schema.ngotag.com/schemas/4a2554a5-e347-49e9-81b4-932d25c1aca3";
const ESIGN_ATTRIBUTE = process.env.NDI_ESIGN_ATTRIBUTE || "E-signature";

const activeThreads = new Set();
const sseClients = new Set();
const sc = StringCodec();

function sendEvent(event, data) {
  const line = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) res.write(line);
}

function logEvent(label, data) {
  console.log(`\n[${new Date().toISOString()}] ${label}`);
  console.dir(data, { depth: null });
  sendEvent(label, data);
}

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body, null, 2));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};

  const raw = Buffer.concat(chunks).toString("utf8");
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Request body must be JSON.");
  }
}

async function createProofRequest(accessTokenOverride) {
  const token = accessTokenOverride || ACCESS_TOKEN;
  if (!token) {
    throw new Error("Paste an access token or set NDI_ACCESS_TOKEN.");
  }

  const response = await fetch(`${NDI_API_BASE}/verifier/v1/proof-request`, {
    method: "POST",
    headers: {
      accept: "*/*",
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      proofName: "Request E-signature",
      proofAttributes: [
        {
          name: ESIGN_ATTRIBUTE,
          restrictions: [{ schema_name: ESIGN_SCHEMA }],
        },
      ],
      purpose: "ekyc",
      authenticationLevel: "Standard",
      isShortenUrl: true,
    }),
  });

  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`NDI returned non-JSON ${response.status}: ${text}`);
  }

  if (!response.ok) {
    throw new Error(`NDI proof request failed ${response.status}: ${text}`);
  }

  const data = json.data || json;
  if (!data.proofRequestURL || !data.proofRequestThreadId) {
    throw new Error(`NDI response did not include proofRequestURL/threadId: ${text}`);
  }

  activeThreads.add(data.proofRequestThreadId);
  logEvent("proof-request-created", data);

  return {
    ...data,
    qrSvg: await QRCode.toString(data.proofRequestURL, {
      type: "svg",
      margin: 1,
      width: 320,
      color: { dark: "#111827", light: "#ffffff" },
    }),
  };
}

function getThreadId(message) {
  return message?.pattern || message?.data?.thid || message?.data?.threadId || message?.thid;
}

function extractEsignValue(message) {
  const inner = message?.data?.requested_presentation ? message.data : message;
  const presentation = inner?.requested_presentation || {};
  const attrs = {
    ...(presentation.revealed_attrs || {}),
    ...(presentation.self_attested_attrs || {}),
  };
  const raw = attrs[ESIGN_ATTRIBUTE];
  const picked = Array.isArray(raw) ? raw[0] : raw;
  return picked?.value;
}

async function startNats() {
  if (!NATS_NKEY) {
    logEvent("nats-disabled", {
      message:
        "Set NDI_NATS_NKEY to log the actual proof result. Without NATS/webhook, this app can render the QR but cannot receive the revealed E-signature value.",
    });
    return;
  }

  const nc = await connect({
    servers: [NATS_SERVER],
    authenticator: nkeyAuthenticator(new TextEncoder().encode(NATS_NKEY)),
  });

  logEvent("nats-connected", { server: NATS_SERVER });

  const sub = nc.subscribe(">");
  (async () => {
    for await (const msg of sub) {
      let payload;
      try {
        payload = JSON.parse(sc.decode(msg.data));
      } catch {
        continue;
      }

      const threadId = getThreadId(payload);
      if (!threadId || !activeThreads.has(threadId)) continue;

      const esignValue = extractEsignValue(payload);
      logEvent("proof-response", {
        subject: msg.subject,
        threadId,
        verificationResult: payload?.data?.verification_result || payload?.verification_result,
        esignValuePreview:
          typeof esignValue === "string" ? `${esignValue.slice(0, 120)}...` : esignValue,
        esignValueLength: typeof esignValue === "string" ? esignValue.length : null,
        payload,
      });
    }
  })().catch((error) => logEvent("nats-subscription-error", { error: error.message }));
}

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>NDI E-signature QR</title>
  <style>
    body { margin: 0; font: 15px/1.45 system-ui, sans-serif; background: #f6f7f9; color: #111827; }
    main { max-width: 920px; margin: 0 auto; padding: 32px 20px; }
    button { border: 0; background: #111827; color: white; padding: 10px 14px; border-radius: 6px; cursor: pointer; }
    button:disabled { opacity: .5; cursor: wait; }
    label { display: block; font-weight: 650; margin-bottom: 6px; }
    input { box-sizing: border-box; width: 100%; border: 1px solid #cbd3df; border-radius: 6px; padding: 10px 12px; margin-bottom: 12px; }
    .layout { display: grid; grid-template-columns: minmax(260px, 360px) 1fr; gap: 24px; align-items: start; }
    .panel { background: white; border: 1px solid #d8dde5; border-radius: 8px; padding: 18px; }
    #qr svg { display: block; width: 100%; height: auto; }
    code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #111827; color: #e5e7eb; padding: 14px; border-radius: 8px; min-height: 260px; }
    .muted { color: #596579; }
    @media (max-width: 760px) { .layout { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <main>
    <h1>NDI E-signature Proof Request</h1>
    <p class="muted">Create a proof request, scan the QR with the NDI app, and watch this page or the terminal for the response.</p>
    <div class="panel" style="margin-bottom: 18px;">
      <label for="token">Access token</label>
      <input id="token" type="password" autocomplete="off" placeholder="Paste NDI access token here or set NDI_ACCESS_TOKEN" />
      <button id="start">Create QR</button>
    </div>
    <div class="layout">
      <section class="panel">
        <div id="qr" class="muted">QR will appear here.</div>
        <p><a id="proofUrl" href="#" target="_blank" rel="noreferrer"></a></p>
        <p><a id="deepLink" href="#"></a></p>
        <p id="thread" class="muted"></p>
      </section>
      <section>
        <h2>Logs</h2>
        <pre id="logs"></pre>
      </section>
    </div>
  </main>
  <script>
    const logs = document.querySelector("#logs");
    const button = document.querySelector("#start");
    const token = document.querySelector("#token");
    const qr = document.querySelector("#qr");
    const proofUrl = document.querySelector("#proofUrl");
    const deepLink = document.querySelector("#deepLink");
    const thread = document.querySelector("#thread");

    function append(label, data) {
      logs.textContent += "[" + new Date().toISOString() + "] " + label + "\\n" + JSON.stringify(data, null, 2) + "\\n\\n";
      logs.scrollTop = logs.scrollHeight;
    }

    new EventSource("/events").addEventListener("proof-response", (event) => {
      append("proof-response", JSON.parse(event.data));
    });

    new EventSource("/events").addEventListener("nats-disabled", (event) => {
      append("nats-disabled", JSON.parse(event.data));
    });

    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const res = await fetch("/start", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ accessToken: token.value.trim() }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Request failed");
        qr.innerHTML = data.qrSvg;
        proofUrl.href = data.proofRequestURL;
        proofUrl.textContent = "Open proofRequestURL";
        deepLink.href = data.deepLinkURL || "#";
        deepLink.textContent = data.deepLinkURL ? "Open deepLinkURL" : "";
        thread.textContent = "Thread ID: " + data.proofRequestThreadId;
        append("proof-request-created", data);
      } catch (error) {
        append("error", { message: error.message });
      } finally {
        button.disabled = false;
      }
    });
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(page);
      return;
    }

    if (req.method === "GET" && req.url === "/events") {
      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        connection: "keep-alive",
      });
      res.write("\n");
      sseClients.add(res);
      req.on("close", () => sseClients.delete(res));
      return;
    }

    if (req.method === "POST" && req.url === "/start") {
      const body = await readBody(req);
      sendJson(res, 200, await createProofRequest(body.accessToken));
      return;
    }

    sendJson(res, 404, { error: "Not found" });
  } catch (error) {
    logEvent("error", { error: error.message });
    sendJson(res, 500, { error: error.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`NDI E-signature QR app listening at http://${HOST}:${PORT}`);
  startNats().catch((error) => logEvent("nats-error", { error: error.message }));
});
