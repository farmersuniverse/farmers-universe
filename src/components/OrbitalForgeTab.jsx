import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Copy,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Timer,
} from "lucide-react";
import { API_BASE_URL } from "../lib/config.js";
import { useI18n } from "../lib/i18n.jsx";
import { takeOfferInSage } from "../lib/sageWallet.js";

const FORGED_PREVIEWS = {
  astro_plot: "/nft-media/forged_ch1/forged_astro_plot_01.gif",
  astro_rover: "/nft-media/forged_ch1/forged_astro_rover_01.gif",
  space_farmer: "/nft-media/forged_ch1/forged_space_farmer_01.gif",
};

const CAT_ACCENTS = {
  CRED: {
    border: "border-amber-400/40",
    bg: "from-amber-500/15 via-slate-900/90 to-slate-950",
    badge: "bg-amber-500/20 text-amber-300 border-amber-400/40",
    btn: "bg-amber-500 hover:bg-amber-400 text-slate-950",
  },
  ENG: {
    border: "border-cyan-400/40",
    bg: "from-cyan-500/15 via-slate-900/90 to-slate-950",
    badge: "bg-cyan-500/20 text-cyan-300 border-cyan-400/40",
    btn: "bg-cyan-500 hover:bg-cyan-400 text-slate-950",
  },
  BIO: {
    border: "border-emerald-400/40",
    bg: "from-emerald-500/15 via-slate-900/90 to-slate-950",
    badge: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
    btn: "bg-emerald-500 hover:bg-emerald-400 text-slate-950",
  },
};

export default function OrbitalForgeTab({
  walletAddress,
  playerData,
  requestSignedNonce,
  onRefreshAll,
  onOpenMissionControl,
}) {
  const { tr } = useI18n();
  const [forgeData, setForgeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [msg, setMsg] = useState(null);
  const [claimInputs, setClaimInputs] = useState({ CRED: "", ENG: "", BIO: "" });
  const [activeCatOffer, setActiveCatOffer] = useState(null);
  const [activeForgeOffer, setActiveForgeOffer] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");

  const fetchForge = useCallback(async () => {
    try {
      const qs = walletAddress ? `?wallet=${encodeURIComponent(walletAddress)}` : "";
      const r = await fetch(`${API_BASE_URL}/api/chapter/forge${qs}`);
      if (r.ok) {
        const d = await r.json();
        setForgeData(d);
      }
    } catch {
      // keep previous state on transient failure
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    fetchForge();
  }, [fetchForge]);

  function copyText(key, text) {
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 2000);
    } catch {
      // ignore
    }
  }

  async function handleClaimCat(catCode) {
    if (!walletAddress || !playerData?.registered) {
      setMsg({
        type: "error",
        text: tr(
          "Connect and register your Commander wallet first.",
          "请先连接并注册您的指挥官钱包。"
        ),
      });
      return;
    }
    const amt = Number(claimInputs[catCode] || 0);
    if (!Number.isFinite(amt) || amt < 1) {
      setMsg({
        type: "error",
        text: tr("Enter an amount >= 1 token to claim.", "请输入至少 1 个代币的领取数量。"),
      });
      return;
    }
    setBusyKey(`cat:${catCode}`);
    setMsg(null);
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("claim_cat");
      const resp = await fetch(`${API_BASE_URL}/api/chapter/cat/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: walletAddress,
          cat_code: catCode,
          amount_whole: amt,
          nonce,
          signature,
          pubkey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || tr("CAT claim failed.", "CAT 领取失败。"));
      setActiveCatOffer(data);
      setClaimInputs((prev) => ({ ...prev, [catCode]: "" }));
      setMsg({
        type: "success",
        text: tr(
          `0-XCH claim offer ready for ${data.amount_whole} $${data.cat_code}! Accept it in Sage Wallet within 20 min.`,
          `${data.amount_whole} $${data.cat_code} 的 0 XCH 领取报价已生成！请在 20 分钟内于 Sage 钱包中接受。`
        ),
      });
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      setMsg({ type: "error", text: err?.message || tr("Claim cancelled or failed.", "领取已取消或失败。") });
    } finally {
      setBusyKey("");
    }
  }

  async function handleVerifyCatClaim(claimId) {
    setBusyKey(`verify_cat:${claimId}`);
    setMsg(null);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/chapter/cat/claim/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet_address: walletAddress, claim_id: claimId }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Verify failed.");
      if (data.status === "settled") {
        setActiveCatOffer(null);
        setMsg({
          type: "success",
          text: tr("On-chain CAT transfer confirmed in your wallet!", "链上 CAT 转账已在您的钱包中确认！"),
        });
      } else if (data.status === "expired") {
        setActiveCatOffer(null);
        setMsg({
          type: "success",
          text: tr("Expired offer detected — balance refunded to your Commander account.", "报价已过期，余额已自动退回您的游戏账户。"),
        });
      } else {
        setMsg({
          type: "success",
          text: tr("Offer is still pending on-chain. Wait 1 block after accepting in Sage and verify again.", "报价仍在链上等待确认，在 Sage 接受后请等待 1 个区块再验证。"),
        });
      }
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      setMsg({ type: "error", text: err?.message || "Verification failed." });
    } finally {
      setBusyKey("");
    }
  }

  async function handleStartMission(missionType) {
    if (!walletAddress || !playerData?.registered) {
      setMsg({
        type: "error",
        text: tr("Connect and register your Commander wallet first.", "请先连接并注册您的指挥官钱包。"),
      });
      return;
    }
    setBusyKey(`mission:${missionType}`);
    setMsg(null);
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("start_mission");
      const resp = await fetch(`${API_BASE_URL}/api/chapter/mission/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: walletAddress,
          mission_type: missionType,
          nonce,
          signature,
          pubkey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || tr("Failed to launch mission.", "启动锻造任务失败。"));
      setMsg({
        type: "success",
        text: tr(
          `Orbital Forge mission launched! Required resources are reserved and your fleet is now in Orbital Mission posture.`,
          `轨道锻造任务已启动！所需资源已锁定，您的舰队现已切换至「轨道锻造任务」姿态。`
        ),
      });
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      setMsg({ type: "error", text: err?.message || tr("Mission launch cancelled or failed.", "任务启动已取消或失败。") });
    } finally {
      setBusyKey("");
    }
  }

  async function handleGenerateForgeOffer(missionId) {
    setBusyKey(`forge_buy:${missionId}`);
    setMsg(null);
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("claim_forged");
      const resp = await fetch(`${API_BASE_URL}/api/chapter/forge/purchase`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: walletAddress,
          mission_id: missionId,
          nonce,
          signature,
          pubkey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || tr("Failed to build Forge offer.", "生成锻造购买报价失败。"));
      setActiveForgeOffer(data);
      setMsg({
        type: "success",
        text: tr(
          `Forged NFT offer ready (${data.price_xch} XCH, ${data.dust_used} Starlight Dust applied)! Accept in Sage within 40 min.`,
          `锻造 NFT 报价已生成（${data.price_xch} XCH，已抵扣 ${data.dust_used} 星尘）！请在 40 分钟内于 Sage 接受。`
        ),
      });
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      setMsg({ type: "error", text: err?.message || tr("Offer creation failed.", "生成报价失败。") });
    } finally {
      setBusyKey("");
    }
  }

  async function handleVerifyForgePurchase(missionId) {
    setBusyKey(`forge_verify:${missionId}`);
    setMsg(null);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/chapter/forge/purchase/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet_address: walletAddress, mission_id: missionId }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Verify failed.");
      if (data.purchased) {
        setActiveForgeOffer(null);
        setMsg({
          type: "success",
          text: tr("Forged Animated NFT confirmed in your wallet!", "动态锻造 NFT 已在您的链上钱包中确认！"),
        });
      } else {
        setMsg({
          type: "success",
          text: tr("Not settled on-chain yet. Accept the offer in Sage and verify after 1 block.", "链上尚未结算。请在 Sage 中接受报价并等待 1 个区块后重新验证。"),
        });
      }
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      setMsg({ type: "error", text: err?.message || "Verification failed." });
    } finally {
      setBusyKey("");
    }
  }

  const commander = forgeData?.commander || null;
  const avail = commander?.available_balances || { cred: 0, eng: 0, bio: 0 };
  const dust = Number(commander?.starlight_dust || 0);
  const pricing = commander?.forge_pricing || { priceXch: 1.0, discountPct: 0, dustUsed: 0 };
  const recipes = forgeData?.recipes ? Object.values(forgeData.recipes) : [];
  const cats = forgeData?.official_cats || [];
  const stock = forgeData?.forged_stock || {};
  const missions = commander?.missions || [];

  return (
    <div className="space-y-6">
      {msg && (
        <div
          className={`rounded-2xl p-4 text-sm font-medium border flex items-start gap-2.5 ${
            msg.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-200"
              : "bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-500/15 dark:border-rose-500/40 dark:text-rose-200"
          }`}
        >
          <Sparkles className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{msg.text}</span>
        </div>
      )}

      {/* 1. Official Single-Issuance CATs (CRED / ENG / BIO) */}
      <div className="rounded-3xl p-5 sm:p-6 bg-white/95 dark:bg-space-900/90 border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
              <Coins className="w-4 h-4" />
              <span>{tr("Official Chia CAT2 Tokens · Fixed Supply", "官方 Chia CAT2 代币 · 永久固定总量")}</span>
            </div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {tr("Claim $CRED, $ENG & $BIO On-Chain (0 XCH)", "链上 0 XCH 领取 $CRED、$ENG 与 $BIO")}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              {tr(
                "Single-issuance non-revocable CATs confirmed on Chia Mainnet. No 7-day Silo cap: resources earned in Chapter N stay available through Chapter N+1. Spent tokens return to the closed-loop game treasury.",
                "已在 Chia 主网确认的不可撤销单次发行 CAT。取消 7 天仓库上限：第 N 章获得的资源可保留至第 N+1 章结束。消耗的代币将回流游戏金库循环使用。"
              )}
            </p>
          </div>
          <button
            onClick={fetchForge}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{tr("Refresh", "刷新")}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {cats.map((c) => {
            const acc = CAT_ACCENTS[c.code] || CAT_ACCENTS.CRED;
            const bal = c.code === "CRED" ? avail.cred : c.code === "ENG" ? avail.eng : avail.bio;
            const isBusy = busyKey === `cat:${c.code}`;
            return (
              <div
                key={c.code}
                className={`rounded-2xl p-4 bg-gradient-to-br ${acc.bg} border ${acc.border} text-white space-y-3`}
              >
                <div className="flex items-center gap-3">
                  <img
                    src={c.icon_url}
                    alt={c.code}
                    className="w-12 h-12 rounded-full border border-white/20 shadow-md shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-base">${c.code}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${acc.badge}`}>
                        {Number(c.supply_whole).toLocaleString()} MAX
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 truncate">{c.name}</div>
                  </div>
                </div>

                <div className="text-[11px] font-mono bg-black/35 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 border border-white/10">
                  <span className="truncate text-slate-300">{c.asset_id}</span>
                  <button
                    onClick={() => copyText(`aid:${c.code}`, c.asset_id)}
                    className="text-slate-300 hover:text-white shrink-0"
                    title="Copy Asset ID"
                  >
                    {copiedKey === `aid:${c.code}` ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{tr("Available to Claim", "可领取余额")}</span>
                  <span className="font-extrabold text-white">
                    {c.code === "CRED" ? Number(bal).toFixed(2) : Math.floor(Number(bal)).toLocaleString()} ${c.code}
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    step={c.code === "CRED" ? "0.1" : "1"}
                    placeholder={tr("Amount", "数量")}
                    value={claimInputs[c.code] || ""}
                    onChange={(e) => setClaimInputs((prev) => ({ ...prev, [c.code]: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-white/40"
                  />
                  <button
                    onClick={() => handleClaimCat(c.code)}
                    disabled={isBusy || !walletAddress || bal < 1}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition disabled:opacity-40 ${acc.btn}`}
                  >
                    {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : tr("Claim", "领取")}
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/10">
                  <a
                    href={c.spacescan_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-slate-300 hover:text-white inline-flex items-center gap-1"
                  >
                    <span>Spacescan</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={c.dexie_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-slate-300 hover:text-white inline-flex items-center gap-1"
                  >
                    <span>Dexie</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {activeCatOffer && (
          <div className="rounded-2xl p-4 bg-emerald-950/60 border border-emerald-400/40 text-emerald-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold">
                {tr(
                  `Active 0-XCH Offer: ${activeCatOffer.amount_whole} $${activeCatOffer.cat_code}`,
                  `当前 0 XCH 报价：${activeCatOffer.amount_whole} $${activeCatOffer.cat_code}`
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => takeOfferInSage({ offer: activeCatOffer.offer, feeMojos: 0 })}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold"
                >
                  {tr("Accept in Sage (0 XCH)", "在 Sage 中接受 (0 XCH)")}
                </button>
                <button
                  onClick={() => copyText("cat_offer", activeCatOffer.offer)}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedKey === "cat_offer" ? tr("Copied!", "已复制！") : tr("Copy Offer", "复制报价")}</span>
                </button>
                <button
                  onClick={() => handleVerifyCatClaim(activeCatOffer.claim_id)}
                  disabled={busyKey === `verify_cat:${activeCatOffer.claim_id}`}
                  className="px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 hover:bg-sky-500/30 text-sky-200 text-xs font-bold"
                >
                  {tr("Verify On-Chain", "验证链上状态")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Starlight Dust Gauge & Dynamic Forge XCH Price */}
      <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-fuchsia-950/80 via-slate-900 to-indigo-950 border border-fuchsia-400/30 text-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-fuchsia-300">
              <Sparkles className="w-4 h-4" />
              <span>{tr("Starlight Dust · In-Game Forge Discount", "星尘（Starlight Dust）· 链内锻造折扣")}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-black mt-0.5">
              {tr(
                `Your Starlight Dust: ${dust.toLocaleString()} / 1,000 → Forge Price: ${pricing.priceXch} XCH`,
                `您的星尘：${dust.toLocaleString()} / 1,000 → 当前锻造价：${pricing.priceXch} XCH`
              )}
            </h3>
          </div>
          <span className="px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 text-xs font-extrabold text-fuchsia-200">
            {tr(`-${pricing.discountPct}% XCH Discount`, `已减免 ${pricing.discountPct}% XCH`)}
          </span>
        </div>
        <div className="w-full h-3 rounded-full bg-black/50 overflow-hidden border border-white/10">
          <div
            className="h-full bg-gradient-to-r from-fuchsia-500 via-purple-400 to-cyan-400 transition-all"
            style={{ width: `${Math.min(100, (dust / 1000) * 100)}%` }}
          />
        </div>
        <p className="text-xs text-slate-300">
          {tr(
            "Full Sets in Orbital Mission posture generate +10 Starlight Dust per Full Set per snapshot (Duos earn 0 Dust). 1,000 Dust (= 10 Full Sets × 10 mission days) lowers any Forged NFT from 1.00 XCH down to the 0.01 XCH floor. Unused Dust carries over to the next Chapter.",
            "处于「轨道锻造任务」姿态的完整套装每个快照产出 +10 星尘/套（双人组合不产星尘）。累计 1,000 星尘可将任意锻造 NFT 从 1.00 XCH 降至最低 0.01 XCH，未使用星尘自动保留至下一章。"
          )}
        </p>
      </div>

      {/* 3. The 3 Orbital Forge Missions & Animated Forged NFTs */}
      <div className="rounded-3xl p-5 sm:p-6 bg-white/95 dark:bg-space-900/90 border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-300">
            <Flame className="w-4 h-4" />
            <span>{tr("Chapter 1 Limited Edition · Animated Forged Series", "第 1 章限量版 · 动态锻造系列")}</span>
          </div>
          <h3 className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
            {tr("Orbital Forge Missions (30 Animated NFTs Cap)", "轨道锻造任务（限量 30 枚动态 NFT）")}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
            {tr(
              "1 active mission at a time (0 production during mission days; days accumulate non-consecutively). Full Sets can launch any mission; Duos unlock the mission for their missing Actor NFT (including the new Astro-Rover + Space-Farmer Duo). Purchase window stays open through the end of Chapter N+1.",
              "同时仅限 1 个进行中的任务（任务日不产出资源，天数可非连续累计）。完整套装可任选任务；双人组合可解锁缺失单位的锻造任务（含新增轨道农机+太空农夫双人组合）。完成后购买窗口保留至第 N+1 章结束。"
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {recipes.map((r) => {
            const st = stock[r.target_category] || { available: 0, total: 10 };
            const isBusy = busyKey === `mission:${r.key}`;
            const hasActive = Boolean(commander?.active_mission_id);
            const duoLabel =
              r.key === "terraformation"
                ? tr("Full Set or Rover+Farmer Duo", "完整套装 或 农机+农夫组合")
                : r.key === "assembly"
                ? tr("Full Set or Plot+Farmer Duo", "完整套装 或 地块+农夫组合")
                : tr("Full Set or Plot+Rover Duo", "完整套装 或 地块+农机组合");
            return (
              <div
                key={r.key}
                className="rounded-2xl overflow-hidden bg-slate-950 border border-white/15 text-white flex flex-col"
              >
                <div className="relative aspect-square bg-black">
                  <img
                    src={FORGED_PREVIEWS[r.target_category]}
                    alt={r.target_label}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/75 border border-white/20 text-[11px] font-extrabold text-emerald-300">
                    {st.available}/{st.total} {tr("LEFT", "剩余")}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-purple-300">{r.name}</div>
                    <div className="text-lg font-black">{r.target_label}</div>
                    <div className="text-[11px] text-slate-400">{duoLabel}</div>
                    <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-lg bg-white/10 inline-flex items-center gap-1">
                        <Timer className="w-3 h-3 text-purple-300" />
                        {r.days_required} {tr("days", "天")}
                      </span>
                      {r.bio_cost > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300">
                          {r.bio_cost} $BIO
                        </span>
                      )}
                      {r.eng_cost > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-300">
                          {r.eng_cost} $ENG
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300">
                        {r.cred_cost} $CRED
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleStartMission(r.key)}
                    disabled={isBusy || hasActive || st.available <= 0 || !walletAddress}
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white text-xs font-extrabold transition disabled:opacity-40"
                  >
                    {isBusy
                      ? tr("Sign in Sage Wallet...", "请在 Sage 钱包签名...")
                      : hasActive
                      ? tr("1 Active Mission Max", "已有进行中的任务")
                      : tr("Reserve & Launch Mission", "锁定资源并启动任务")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Commander's Active & Completed Missions */}
      {missions.length > 0 && (
        <div className="rounded-3xl p-5 sm:p-6 bg-white/95 dark:bg-space-900/90 border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
          <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            <span>{tr("Your Orbital Forge Missions", "您的轨道锻造任务")}</span>
          </h3>
          <div className="space-y-3">
            {missions.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl p-4 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm text-slate-900 dark:text-white">
                    #{m.id} · {m.mission_type.toUpperCase()} → {m.target_category.replace("_", " ")} ({m.status})
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {tr(
                      `Progress: ${m.days_completed} / ${m.days_required} snapshot days · Reserved: ${m.reserved_bio} BIO, ${m.reserved_eng} ENG, ${m.reserved_cred} CRED`,
                      `进度：${m.days_completed} / ${m.days_required} 快照日 · 已锁定：${m.reserved_bio} BIO, ${m.reserved_eng} ENG, ${m.reserved_cred} CRED`
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {m.status === "active" && (
                    <button
                      onClick={onOpenMissionControl}
                      className="px-3 py-1.5 rounded-xl bg-purple-600 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      <span>{tr("Manage Posture", "管理姿态")}</span>
                    </button>
                  )}
                  {m.status === "completed_ready" && (
                    <button
                      onClick={() => handleGenerateForgeOffer(m.id)}
                      disabled={busyKey === `forge_buy:${m.id}`}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold"
                    >
                      {tr(`Buy Forged NFT (${pricing.priceXch} XCH)`, `购买锻造 NFT (${pricing.priceXch} XCH)`)}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {activeForgeOffer && (
            <div className="rounded-2xl p-4 bg-purple-950/70 border border-purple-400/40 text-purple-100 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-bold">
                {activeForgeOffer.forged_nft?.name} · {activeForgeOffer.price_xch} XCH
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => takeOfferInSage({ offer: activeForgeOffer.offer, feeMojos: 0 })}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold"
                >
                  {tr("Accept in Sage Wallet", "在 Sage 钱包中接受")}
                </button>
                <button
                  onClick={() => copyText("forge_offer", activeForgeOffer.offer)}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
                >
                  {copiedKey === "forge_offer" ? tr("Copied!", "已复制！") : tr("Copy Offer", "复制报价")}
                </button>
                <button
                  onClick={() => handleVerifyForgePurchase(activeForgeOffer.mission_id)}
                  disabled={busyKey === `forge_verify:${activeForgeOffer.mission_id}`}
                  className="px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-bold"
                >
                  {tr("Verify On-Chain", "验证链上状态")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
