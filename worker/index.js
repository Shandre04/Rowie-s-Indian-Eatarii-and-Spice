// rowies.co.za Worker: stores "today's curry" that Rowie posts from his phone page (/today/).
// GET  /api/today  -> { date, dish, status, at } for today (Cape Town date), or null
// POST /api/today  -> { pin, action: "cooking" | "soldout" | "none" | "clear", dish? }  (needs the ROWIE_PIN secret)
// Everything else is served from the site's files.

const TZ = "Africa/Johannesburg";
const KEY = "today";
const MAX_FAILS = 8; // wrong PINs allowed per 15 minutes per visitor, then locked out for a while

const todayInSA = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

// constant-time string compare, so the PIN can't be guessed from response timing
function same(a, b) {
  const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b));
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function readToday(env) {
  const v = await env.TODAY.get(KEY, "json");
  return v && v.date === todayInSA() ? v : null; // yesterday's post doesn't count today
}

async function handleApi(request, env) {
  if (request.method === "GET") return json(await readToday(env));
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const failKey = `fail:${ip}`;
  const fails = Number((await env.TODAY.get(failKey)) || 0);
  if (fails >= MAX_FAILS) return json({ error: "Too many wrong PINs. Try again in 15 minutes." }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad request" }, 400); }

  if (!env.ROWIE_PIN) return json({ error: "The PIN hasn't been set up yet." }, 503);
  if (!same(body?.pin ?? "", env.ROWIE_PIN)) {
    await env.TODAY.put(failKey, String(fails + 1), { expirationTtl: 900 });
    return json({ error: "Wrong PIN." }, 401);
  }

  const action = body?.action;
  if (action === "check") return json({ ok: true, today: await readToday(env) }); // PIN check only
  if (action === "clear") { await env.TODAY.delete(KEY); return json({ ok: true, today: null }); }
  if (!["cooking", "soldout", "none"].includes(action)) return json({ error: "Unknown action." }, 400);

  const dish = typeof body.dish === "string" ? body.dish.trim().slice(0, 80) : "";
  if (action !== "none" && !dish) return json({ error: "Pick a dish first." }, 400);

  const today = { date: todayInSA(), dish: action === "none" ? "" : dish, status: action, at: new Date().toISOString() };
  await env.TODAY.put(KEY, JSON.stringify(today), { expirationTtl: 60 * 60 * 48 });
  return json({ ok: true, today });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/today") return handleApi(request, env);
    if (url.pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);
    return env.ASSETS.fetch(request);
  },
};
