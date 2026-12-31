/* =================================================================
   توليبا — الوركر بتاع الموقع
   -----------------------------------------------------------------
   شغالين هنا حاجتين بس:
   1) /api/order        — بياخد الطلب من المتجر ويكتبه في D1 قبل أي حاجة تانية.
   2) /orders?k=...     — صفحة ندى الخاصة: بتقرا الطلبات من D1 وبتشتغل
                          حتى لو إرسال الواتساب واقع.
   أي حاجة تانية بتروح للملفات الثابتة زي ما هي.
   ================================================================= */

const ORDER_ID_RE = /^TUL-\d{8}-\d{6}$/;

function cairoNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hour12: false
  }).formatToParts(new Date());
  const g = {};
  for (const p of parts) g[p.type] = p.value;
  return {
    date: `${g.year}${g.month}${g.day}`,
    time: `${g.hour}${g.minute}${g.second}`,
    iso: `${g.year}-${g.month}-${g.day}T${g.hour}:${g.minute}:${g.second}+02:00`
  };
}

function newOrderId() {
  const n = cairoNow();
  return `TUL-${n.date}-${n.time}`;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function str(v, max = 500) {
  return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);
}

function money(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function piasters(v) {
  return Math.round(money(v) * 100);
}

/* ---------------- استقبال الطلب ---------------- */
async function handleOrder(request, env) {
  if (!env.DB) return json({ ok: false, error: "no_database" }, 500);

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 20000) return json({ ok: false, error: "too_large" }, 413);
    body = JSON.parse(raw);
  } catch (e) {
    return json({ ok: false, error: "bad_json" }, 400);
  }

  const c = body && body.customer ? body.customer : {};
  const rows = Array.isArray(body && body.rows) ? body.rows : [];
  const totals = body && body.totals ? body.totals : {};

  const customer = {
    name: str(c.name, 120),
    phone: str(c.phone, 40),
    gov: str(c.gov, 60),
    address: str(c.address, 400),
    notes: str(c.notes, 400)
  };

  const errors = [];
  if (customer.name.length < 3) errors.push("name");
  if (!/^(01\d{9}|201\d{9}|00201\d{9})$/.test(customer.phone.replace(/[^\d]/g, ""))) errors.push("phone");
  if (!customer.gov) errors.push("gov");
  if (customer.address.length < 10) errors.push("address");
  if (!rows.length) errors.push("items");
  if (errors.length) return json({ ok: false, error: "invalid", fields: errors }, 400);

  const items = rows.slice(0, 60).map((r) => ({
    name: str(r.name, 200),
    qty: Math.max(1, Math.min(99, parseInt(r.qty, 10) || 1)),
    price: money(r.price),
    key: str(r.key, 120)
  }));

  const computedSubtotal = items.reduce((s, r) => s + r.price * r.qty, 0);
  const subtotal = money(totals.subtotal);
  const shipping = money(totals.shipping);
  const discount = money(totals.discount);
  const total = money(totals.total);
  const totalsMatch =
    Math.abs(computedSubtotal - subtotal) < 0.01 &&
    Math.abs(subtotal - discount + shipping - total) < 0.01;

  const id = ORDER_ID_RE.test(str(body.orderId, 40)) ? str(body.orderId, 40) : newOrderId();
  const now = cairoNow();

  const payload = {
    id,
    customer,
    items,
    totals: { subtotal, shipping, discount, total, discountLabel: str(totals.discountLabel, 80) },
    totalsMatch,
    page: str(body.page, 200),
    client_ts: str(body.clientTs, 40)
  };

  /* الطلب بيتكتب الأول. الإرسال بعد كده، وفشله مش بيضيّع الطلب. */
  try {
    await env.DB.prepare(
      `INSERT INTO orders (id, created_at, name, phone, gov, address, notes,
        items_json, subtotal_piasters, shipping_piasters, discount_piasters, total_piasters,
        payload_json, send_status, send_error, attempts)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, 0)`
    ).bind(
      id, now.iso, customer.name, customer.phone, customer.gov, customer.address, customer.notes,
      JSON.stringify(items), piasters(subtotal), piasters(shipping), piasters(discount), piasters(total),
      JSON.stringify(payload)
    ).run();
  } catch (e) {
    return json({ ok: false, error: "store_failed", detail: String(e && e.message || e).slice(0, 200) }, 500);
  }

  /* الإرسال لسه مش متظبط — بيتسجل، والطلب محفوظ على أي حال. */
  const send = await trySend(env, id);
  return json({ ok: true, id, created_at: now.iso, send: send.ok ? "sent" : "pending" });
}

/* ---------------- الإرسال على واتساب (CallMeBot) ----------------
   المفتاح في إعدادات الصفحة (WA_KEY) مش في الملفات العامة.
   من غير مفتاح، الطلب بيتسجل ويفضل مستني — مش بيضيع. */
const WA_ENDPOINT = "https://api.callmebot.com/whatsapp.php";

function waReady(env) {
  return !!(env && env.WA_KEY && env.WA_TO);
}

async function trySend(env, id) {
  const row = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first();
  if (!row) return { ok: false, error: "not_found" };

  const attempts = (row.attempts || 0) + 1;

  if (!waReady(env)) {
    await env.DB.prepare(
      "UPDATE orders SET send_status = 'pending', send_error = ?, attempts = ? WHERE id = ?"
    ).bind("sender_not_configured", attempts, id).run();
    return { ok: false, error: "sender_not_configured" };
  }

  const text = clip(orderText(row), 900);
  const url = WA_ENDPOINT +
    "?phone=" + encodeURIComponent(env.WA_TO) +
    "&text=" + encodeURIComponent(text) +
    "&apikey=" + encodeURIComponent(env.WA_KEY);

  try {
    const res = await fetch(url, { method: "GET", headers: { accept: "text/html,text/plain,*/*" } });
    const body = (await res.text()).slice(0, 800);

    /* CallMeBot بيرجع 200 حتى وهو رافض، فالرد نفسه هو اللي بيقول. */
    const queued = /queued/i.test(body);
    const problem = /error|not sent|0 messages left|limit of/i.test(body);

    if (res.ok && queued && !problem) {
      await env.DB.prepare(
        "UPDATE orders SET send_status = 'sent', send_error = NULL, attempts = ?, sent_at = ? WHERE id = ?"
      ).bind(attempts, cairoNow().iso, id).run();
      return { ok: true };
    }

    const reason = !res.ok ? "http_" + res.status : (problem ? cleanBody(body) : "no_confirmation");
    await env.DB.prepare(
      "UPDATE orders SET send_status = 'failed', send_error = ?, attempts = ? WHERE id = ?"
    ).bind(reason.slice(0, 300), attempts, id).run();
    return { ok: false, error: "send_failed" };
  } catch (e) {
    await env.DB.prepare(
      "UPDATE orders SET send_status = 'failed', send_error = ?, attempts = ? WHERE id = ?"
    ).bind(("network: " + String(e && e.message || e)).slice(0, 300), attempts, id).run();
    return { ok: false, error: "send_failed" };
  }
}

function clip(s, max) {
  const t = String(s || "");
  return t.length <= max ? t : t.slice(0, max - 1) + "…";
}

function cleanBody(html) {
  const txt = String(html || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const m = txt.match(/ERROR:?[^.]*/i);
  return (m ? m[0] : txt).trim();
}

function orderText(row) {
  let items = [];
  try { items = JSON.parse(row.items_json || "[]"); } catch (e) { items = []; }
  const egp = (p) => (Math.round(Number(p) || 0) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " ج.م";
  const out = [];
  out.push("🌷 طلب جديد من موقع توليبا — " + row.id);
  out.push("");
  out.push("الاسم: " + row.name);
  out.push("الموبايل: " + row.phone);
  out.push("المحافظة: " + row.gov);
  out.push("العنوان: " + row.address);
  if (row.notes) out.push("ملاحظات: " + row.notes);
  out.push("");
  out.push("الطلب:");
  items.forEach((l) => {
    out.push("• " + l.name + " × " + l.qty + " = " + egp(l.price * l.qty * 100) +
      (l.qty > 1 ? " (" + egp(l.price * 100) + " للواحدة)" : ""));
  });
  out.push("");
  out.push("المجموع: " + egp(row.subtotal_piasters));
  if (row.discount_piasters > 0) out.push("الخصم: −" + egp(row.discount_piasters));
  out.push("الشحن: " + (row.shipping_piasters === 0 ? "مجاني" : egp(row.shipping_piasters)));
  out.push("الإجمالي: " + egp(row.total_piasters));
  return out.join("\n");
}

/* ---------------- إعادة المحاولة ---------------- */
async function handleResend(request, url, env) {
  if (!authorized(url, env)) return new Response("not found", { status: 404 });
  const m = url.pathname.match(/^\/api\/orders\/([^/]+)\/resend$/);
  const id = m ? decodeURIComponent(m[1]) : "";
  if (!id) return new Response("not found", { status: 404 });
  await trySend(env, id);
  return Response.redirect(url.origin + "/orders?k=" + encodeURIComponent(url.searchParams.get("k") || "") + "&r=1", 303);
}

function authorized(url, env) {
  const key = env.ORDERS_KEY;
  const given = url.searchParams.get("k") || "";
  if (!key || !given) return false;
  if (given.length !== key.length) return false;
  let diff = 0;
  for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/* ---------------- صفحة الطلبات ---------------- */
const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function egpFmt(p) {
  return (Math.round(Number(p) || 0) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " ج.م";
}

function errAr(code) {
  const c = String(code || "");
  if (c === "sender_not_configured") return "الإرسال لسه مش متظبط";
  if (/limit of|messages per/i.test(c)) return "حد الرسايل اتعدى دلوقتي، جربي تاني بعد شوية";
  if (/0 messages left|subscribe/i.test(c)) return "رصيد الرسايل خلص";
  if (/no_confirmation|http_5/i.test(c)) return "خدمة الإرسال مردّتش";
  if (/^http_/.test(c)) return "خدمة الإرسال رفضت الرسالة";
  if (c === "send_failed") return "الإرسال فشل";
  if (!c) return "";
  return "الإرسال مش ناجح";
}

function whenFmt(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return esc(iso);
  const s = new Intl.DateTimeFormat("ar-EG", {
    timeZone: "Africa/Cairo", day: "numeric", month: "long",
    hour: "2-digit", minute: "2-digit", hour12: true
  }).format(d);
  return s;
}

async function handleOrdersPage(url, env) {
  if (!authorized(url, env)) return new Response("not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  if (!env.DB) return new Response("no database", { status: 500 });

  const { results } = await env.DB.prepare(
    "SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 200"
  ).all();

  const rows = results || [];
  const k = encodeURIComponent(url.searchParams.get("k") || "");
  const pending = rows.filter((r) => r.send_status !== "sent").length;

  const cards = rows.map((r) => {
    let items = [];
    try { items = JSON.parse(r.items_json || "[]"); } catch (e) { items = []; }
    const badge = r.send_status === "sent"
      ? '<span class="badge ok">اتبعت على واتساب</span>'
      : '<span class="badge wait">مستني الإرسال</span>';
    const itemsHtml = items.map((l) =>
      `<li><span>${esc(l.name)} × ${l.qty}</span><b>${egpFmt(l.price * l.qty * 100)}</b></li>`
    ).join("");
    return `<article class="card">
      <header>
        <div><b class="id">${esc(r.id)}</b><div class="when">${whenFmt(r.created_at)}</div></div>
        ${badge}
      </header>
      <p class="who">${esc(r.name)} · <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></p>
      <p class="addr">${esc(r.gov)} — ${esc(r.address)}</p>
      ${r.notes ? `<p class="notes">ملاحظات: ${esc(r.notes)}</p>` : ""}
      <ul class="items">${itemsHtml}</ul>
      <dl class="totals">
        <div><dt>المجموع</dt><dd>${egpFmt(r.subtotal_piasters)}</dd></div>
        ${r.discount_piasters > 0 ? `<div><dt>الخصم</dt><dd>−${egpFmt(r.discount_piasters)}</dd></div>` : ""}
        <div><dt>الشحن</dt><dd>${r.shipping_piasters === 0 ? "مجاني" : egpFmt(r.shipping_piasters)}</dd></div>
        <div class="total"><dt>الإجمالي</dt><dd>${egpFmt(r.total_piasters)}</dd></div>
      </dl>
      ${r.send_status !== "sent"
        ? `<form method="post" action="/api/orders/${encodeURIComponent(r.id)}/resend?k=${k}">
             <button type="submit">حاولي الإرسال تاني</button>
           </form>`
        : ""}
      ${r.send_error ? `<p class="err">${esc(errAr(r.send_error))} · محاولات: ${r.attempts}</p>` : ""}
    </article>`;
  }).join("");

  const html = `<!doctype html><html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>طلبات توليبا</title>
<style>
  :root { --ink:#2B2B2B; --muted:#7C6B73; --line:#EADFE4; --bg:#FBF7F6; --primary:#7B2D4E; --ok:#2E6B4F; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink);
    font:15px/1.7 -apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,Arial,sans-serif; }
  .wrap { max-width:640px; margin:0 auto; padding:16px 14px 40px; }
  h1 { font-size:19px; margin:8px 0 2px; }
  .sub { color:var(--muted); font-size:13px; margin:0 0 16px; }
  .card { background:#fff; border:1px solid var(--line); border-radius:14px; padding:14px; margin-bottom:12px; }
  .card header { display:flex; justify-content:space-between; align-items:flex-start; gap:8px; }
  .id { font-size:14px; letter-spacing:.2px; }
  .when { color:var(--muted); font-size:12px; margin-top:2px; }
  .badge { font-size:11.5px; padding:3px 9px; border-radius:999px; white-space:nowrap; }
  .badge.ok { background:#EAF4EE; color:var(--ok); }
  .badge.wait { background:#FDF1E4; color:#8A5A20; }
  .who { margin:10px 0 2px; font-size:14px; }
  .who a { color:var(--primary); text-decoration:none; }
  .addr { margin:0; color:var(--muted); font-size:13px; }
  .notes { margin:6px 0 0; font-size:13px; color:var(--muted); }
  .items { list-style:none; padding:10px 0 0; margin:0; border-top:1px solid var(--line); margin-top:10px; }
  .items li { display:flex; justify-content:space-between; gap:10px; font-size:13.5px; padding:3px 0; }
  .totals { margin:8px 0 0; padding:8px 0 0; border-top:1px solid var(--line); }
  .totals div { display:flex; justify-content:space-between; font-size:13.5px; color:var(--muted); }
  .totals .total { color:var(--ink); font-weight:700; font-size:15px; margin-top:4px; }
  form { margin:12px 0 0; }
  button { width:100%; min-height:44px; border:1px solid var(--primary); background:#fff;
    color:var(--primary); border-radius:11px; font:inherit; font-weight:600; cursor:pointer; }
  .err { color:#A33A3A; font-size:12px; margin:8px 0 0; }
  .empty { text-align:center; color:var(--muted); padding:40px 0; }
</style></head><body><div class="wrap">
<h1>طلبات توليبا</h1>
<p class="sub">${rows.length} طلب${pending ? " · " + pending + " مستني الإرسال" : ""} · الأحدث الأول</p>
${cards || '<p class="empty">لسه مفيش طلبات.</p>'}
</div></body></html>`;

  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/order") {
      if (request.method !== "POST") return json({ ok: false, error: "method" }, 405);
      return handleOrder(request, env);
    }
    if (url.pathname === "/orders") return handleOrdersPage(url, env);
    if (/^\/api\/orders\/[^/]+\/resend$/.test(url.pathname)) {
      if (request.method !== "POST") return new Response("method", { status: 405 });
      return handleResend(request, url, env);
    }
    return env.ASSETS.fetch(request);
  }
};
