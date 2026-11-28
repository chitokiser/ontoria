// ONETORIA x OpenMMO — Server-Side UGP & EXP Reward Bridge
// Receives verified game events from OpenMMO server and writes to Supabase ledger.
import http from "node:http";
import { createClient } from "@supabase/supabase-js";

const PORT = Number(process.env.PORT || 10008);
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BRIDGE_SECRET = process.env.BRIDGE_SECRET;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !BRIDGE_SECRET) {
  console.error("[UGP-Bridge] Missing required env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, BRIDGE_SECRET");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

// Event Reward Policy Table (aligned with ONETORIA Spec 6.4)
const REWARD_POLICY = {
  BOSS_KILL:      { ugp: 100, exp: 40 },
  QUEST_COMPLETE: { ugp: 60,  exp: 30 },
  LEVEL_UP:       { ugp: 150, exp: 80 },
  TOURNAMENT:     { ugp: 250, exp: 100 },
  PLAY_SESSION:   { ugp: 20,  exp: 15 }
};

function calcLevel(exp) {
  if (exp >= 250000) return 7;
  if (exp >= 100000) return 6;
  if (exp >= 40000)  return 5;
  if (exp >= 15000)  return 4;
  if (exp >= 5000)   return 3;
  if (exp >= 1000)   return 2;
  return 1;
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 64 * 1024) reject(new Error("Payload too large"));
    });
    req.on("end", () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { reject(new Error("Invalid JSON")); }
    });
    req.on("error", reject);
  });
}

async function handleReward(req, res) {
  // 1. Verify internal shared secret
  const secret = req.headers["x-onetoria-secret"];
  if (!secret || secret !== BRIDGE_SECRET) {
    return sendJson(res, 401, { ok: false, error: "UNAUTHORIZED" });
  }

  let payload;
  try {
    payload = await readBody(req);
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message });
  }

  const { email, userId, eventType, eventId, score = 0 } = payload;
  const policy = REWARD_POLICY[String(eventType || "").toUpperCase()];
  if (!policy) {
    return sendJson(res, 400, { ok: false, error: "UNSUPPORTED_EVENT_TYPE" });
  }
  if (!eventId || (!email && !userId)) {
    return sendJson(res, 400, { ok: false, error: "MISSING_USER_OR_EVENT_ID" });
  }

  // 2. Locate ONETORIA user
  const userQuery = userId
    ? supabase.from("onetoria_users").select("id, total_exp, level").eq("id", userId).single()
    : supabase.from("onetoria_users").select("id, total_exp, level").ilike("email", email).single();

  const { data: user, error: userErr } = await userQuery;
  if (userErr || !user) {
    return sendJson(res, 404, { ok: false, error: "ONETORIA_USER_NOT_FOUND" });
  }

  // 3. Idempotent Ledger Insert (prevents duplicate payouts)
  const idempotencyKey = `openmmo:${eventType}:${eventId}`;
  const { error: ledgerErr } = await supabase.from("ugp_ledger").insert({
    user_id: user.id,
    transaction_type: `OPENMMO_${String(eventType).toUpperCase()}`,
    amount: policy.ugp,
    reference_id: String(eventId),
    source_game_id: "openmmo",
    idempotency_key: idempotencyKey
  });

  if (ledgerErr) {
    if (ledgerErr.code === "23505") {
      return sendJson(res, 200, { ok: true, duplicate: true, message: "Already credited" });
    }
    return sendJson(res, 500, { ok: false, error: ledgerErr.message });
  }

  // 4. Update UGP Account balance & User EXP / Level
  const { data: acct } = await supabase
    .from("ugp_accounts")
    .select("total_earned, available_balance")
    .eq("user_id", user.id)
    .single();

  const nextEarned = Number(acct?.total_earned || 0) + policy.ugp;
  const nextAvail = Number(acct?.available_balance || 0) + policy.ugp;
  await supabase
    .from("ugp_accounts")
    .update({ total_earned: nextEarned, available_balance: nextAvail, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  const nextExp = Number(user.total_exp || 0) + policy.exp;
  const nextLevel = calcLevel(nextExp);
  await supabase
    .from("onetoria_users")
    .update({ total_exp: nextExp, level: nextLevel, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  // 5. Record score entry if provided
  if (Number(score) > 0) {
    await supabase.from("onetoria_game_scores").insert({
      user_id: user.id,
      game_id: "openmmo",
      score: Math.floor(Number(score)),
      ugp_earned: policy.ugp,
      exp_earned: policy.exp
    });
  }

  return sendJson(res, 200, {
    ok: true,
    userId: user.id,
    ugpEarned: policy.ugp,
    expEarned: policy.exp,
    availableUGP: nextAvail,
    level: nextLevel
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    return sendJson(res, 200, { ok: true, service: "onetoria-openmmo-ugp-bridge" });
  }
  if (req.method === "POST" && req.url === "/api/openmmo/reward") {
    return handleReward(req, res);
  }
  sendJson(res, 404, { ok: false, error: "NOT_FOUND" });
});

server.listen(PORT, () => {
  console.log(`[UGP-Bridge] ONETORIA OpenMMO Reward Bridge listening on :${PORT}`);
});
