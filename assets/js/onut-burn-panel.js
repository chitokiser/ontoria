// ONUT Bank 영역의 "플랫폼 이용 소각" 현황 — OnutBurn 컨트랙트(opBNB)를 직접 조회
const RPC = "https://opbnb-mainnet-rpc.bnbchain.org";
const BURN = "0x33EC71284dc3735A891A960F2d311f58c29D646B";
const ONUT = "0x35F5Bc9c759C4C81212260021f0a9D2A1096e07B";

const word = (n) => n.toString(16).padStart(64, "0");
const CALLS = [
  [BURN, "0xd89135cd"],           // totalBurned()
  [BURN, "0x78493011" + word(0)], // totalBurnedByAction(ItemPurchase)
  [BURN, "0x78493011" + word(1)], // totalBurnedByAction(TournamentCreation)
  [BURN, "0x9cfc4a5c" + word(0)], // actionCount(ItemPurchase)
  [BURN, "0x9cfc4a5c" + word(1)], // actionCount(TournamentCreation)
  [ONUT, "0x18160ddd"]            // totalSupply()
];

async function ethCall([to, data]) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] })
  });
  const body = await res.json();
  if (!res.ok || body.error || !body.result || body.result === "0x") throw new Error("eth_call 실패");
  return BigInt(body.result);
}

const set = (id, text) => {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
};
const onut = (n) => `${n.toLocaleString("en-US")} ONUT`; // ONUT은 소수점 0
const IDS = ["onutBurnTotal", "onutBurnRatio", "onutBurnTournament", "onutBurnItem", "onutBurnTournamentCount", "onutBurnItemCount"];

async function load() {
  try {
    const [total, item, tournament, itemCount, tournamentCount, supply] = await Promise.all(CALLS.map(ethCall));
    set("onutBurnTotal", onut(total));
    set("onutBurnRatio", `총발행량의 ${(Number(total) / Number(supply) * 100).toFixed(4)}%`);
    set("onutBurnTournament", onut(tournament));
    set("onutBurnTournamentCount", `누적 ${tournamentCount.toLocaleString("en-US")}건`);
    set("onutBurnItem", onut(item));
    set("onutBurnItemCount", `누적 ${itemCount.toLocaleString("en-US")}건`);
  } catch (error) {
    console.warn("[ONUT burn] 소각 현황 조회 실패", error);
    IDS.forEach((id) => set(id, "조회 실패"));
  }
}

load();
document.getElementById("onutRefreshBtn")?.addEventListener("click", load);
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
