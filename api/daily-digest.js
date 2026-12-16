export default async function handler(req, res) {
  const RESEND_API_KEY = process.env.RESEND_API_KEY;
  const SUPABASE_URL = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const SUPABASE_KEY = (process.env.SUPABASE_ANON_KEY || "").trim();
  const OWNER_EMAIL = process.env.OWNER_EMAIL || "aafaqsaadat@gmail.com";

  if (!RESEND_API_KEY || !SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({ error: "Missing RESEND_API_KEY or Supabase env vars" });
  }

  // Optional secret guard when triggered via URL
  const origin = req.headers.origin || req.headers.referer || "";
  const isAdminOrigin = origin.startsWith("https://mantesalva.vercel.app") || origin.startsWith("https://www.mantesalva.com");
  const isAdminTrigger = req.headers["x-admin-trigger"] === "1";
  if (process.env.CRON_SECRET && !isAdminTrigger && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}` && req.query.key !== process.env.CRON_SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    // Start of today in IST (UTC+5:30)
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);
    const istDateStr = istNow.toISOString().slice(0, 10);
    const startUtc = new Date(new Date(`${istDateStr}T00:00:00.000Z`).getTime() - istOffset).toISOString();

    const ordersRes = await fetch(
      `${SUPABASE_URL}/rest/v1/orders?select=*&created_at=gte.${encodeURIComponent(startUtc)}&order=created_at.desc`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          ...(SUPABASE_KEY.startsWith("eyJ") ? { Authorization: `Bearer ${SUPABASE_KEY}` } : {})
        }
      }
    );

    if (!ordersRes.ok) {
      const errTxt = await ordersRes.text();
      throw new Error(`Supabase fetch failed (${ordersRes.status}): ${errTxt}`);
    }

    const orders = await ordersRes.json();
    const validOrders = orders.filter(o => (o.status || "").toLowerCase() !== "cancelled");

    let totalRevenue = 0;
    let dineInCount = 0, takeawayCount = 0, deliveryCount = 0;
    const itemCounts = {};

    for (const o of validOrders) {
      const amt = Number(o.total_amount ?? o.total ?? o.amount ?? 0);
      totalRevenue += isNaN(amt) ? 0 : amt;

      const type = (o.order_type || o.type || "dine-in").toLowerCase();
      if (type.includes("takeaway")) takeawayCount++;
      else if (type.includes("delivery")) deliveryCount++;
      else dineInCount++;

      const items = Array.isArray(o.items) ? o.items : [];
      for (const it of items) {
        const name = it.name || it.title || "Item";
        const qty = Number(it.qty || it.quantity || 1);
        itemCounts[name] = (itemCounts[name] || 0) + qty;
      }
    }

    const topItems = Object.entries(itemCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, qty]) => `<li style="margin:4px 0;color:#e5e5e5;"><strong>${qty}x</strong> ${name}</li>`)
      .join("") || `<li style="color:#9ca3af;">No itemized dish records today</li>`;

    const html = `
      <div style="background:#070605;color:#f5f5f4;font-family:system-ui,-apple-system,sans-serif;padding:28px;border-radius:12px;max-width:560px;margin:auto;border:1px solid #d4af37;">
        <div style="border-bottom:1px solid #292524;padding-bottom:16px;margin-bottom:20px;">
          <div style="font-size:12px;letter-spacing:2px;color:#d4af37;text-transform:uppercase;">Mann té Salva • Daily Owner Digest</div>
          <h1 style="margin:6px 0 0;font-size:22px;color:#ffffff;">${istDateStr} Summary</h1>
        </div>
        <div style="display:flex;gap:12px;margin-bottom:20px;">
          <div style="flex:1;background:#12100e;padding:14px;border-radius:8px;border:1px solid #292524;">
            <div style="font-size:12px;color:#a8a29e;">Net Revenue</div>
            <div style="font-size:24px;font-weight:700;color:#d4af37;margin-top:4px;">₹${totalRevenue.toLocaleString("en-IN")}</div>
          </div>
          <div style="flex:1;background:#12100e;padding:14px;border-radius:8px;border:1px solid #292524;">
            <div style="font-size:12px;color:#a8a29e;">Completed Orders</div>
            <div style="font-size:24px;font-weight:700;color:#ffffff;margin-top:4px;">${validOrders.length}</div>
          </div>
        </div>
        <div style="background:#12100e;padding:14px;border-radius:8px;border:1px solid #292524;margin-bottom:16px;font-size:14px;color:#d6d3d1;">
          <strong>Channel Split:</strong> Dine-In: ${dineInCount} &nbsp;|&nbsp; Takeaway: ${takeawayCount} &nbsp;|&nbsp; Delivery: ${deliveryCount}
        </div>
        <div style="background:#12100e;padding:14px;border-radius:8px;border:1px solid #292524;">
          <div style="font-size:13px;color:#d4af37;font-weight:600;margin-bottom:8px;">Top Selling Items Today</div>
          <ul style="margin:0;padding-left:18px;font-size:14px;">${topItems}</ul>
        </div>
        <div style="margin-top:20px;font-size:12px;color:#78716c;text-align:center;">
          Automated POS Telemetry • mantesalva.vercel.app
        </div>
      </div>
    `;

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: "Mann te Salva POS <onboarding@resend.dev>",
        to: [OWNER_EMAIL],
        subject: `Mann té Salva Daily Summary (${istDateStr}) — ₹${totalRevenue.toLocaleString("en-IN")}`,
        html
      })
    });

    const resendData = await resendRes.json();
    if (!resendRes.ok) {
      return res.status(resendRes.status).json({ error: resendData });
    }

    return res.status(200).json({
      ok: true,
      date: istDateStr,
      ordersCount: validOrders.length,
      totalRevenue,
      emailId: resendData.id
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
