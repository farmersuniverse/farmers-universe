import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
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
  Wallet,
  X,
} from "lucide-react";
import { API_BASE_URL } from "../lib/config.js";
import { useI18n } from "../lib/i18n.jsx";
import { takeOfferInSage } from "../lib/sageWallet.js";

const FORGED_PREVIEWS = {
  astro_plot: "/nft-media/forged_ch1/forged_astro_plot_01.gif",
  astro_rover: "/nft-media/forged_ch1/forged_astro_rover_01.gif",
  space_farmer: "/nft-media/forged_ch1/forged_space_farmer_01.gif",
};

const FEE_PRESETS_XCH = [0, 0.001, 0.002, 0.005];
const MOJOS_PER_XCH = 1_000_000_000_000;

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
  const [inlineOfferNote, setInlineOfferNote] = useState(null);
  const [sagePrompt, setSagePrompt] = useState("");
  const [claimInputs, setClaimInputs] = useState({ CRED: "", ENG: "", BIO: "" });
  const [activeCatOffer, setActiveCatOffer] = useState(null);
  const [activeForgeOffer, setActiveForgeOffer] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");
  const [mempoolPct, setMempoolPct] = useState(null);
  const [recommendedFeeXch, setRecommendedFeeXch] = useState(0);
  const [selectedFeeXch, setSelectedFeeXch] = useState(0);
  const [feeTouchedByUser, setFeeTouchedByUser] = useState(false);

  const fetchForge = useCallback(async () => {
    try {
      const qs = walletAddress ? `?wallet=${encodeURIComponent(walletAddress)}` : "";
      const r = await fetch(`${API_BASE_URL}/api/chapter/forge${qs}`);
      if (r.ok) {
        const d = await r.json();
        setForgeData(d);
        // Restore any pending CAT claim offer from D1 so refresh never hides an in-flight offer
        const pendingList = d?.commander?.pending_cat_claims || [];
        if (pendingList.length > 0) {
          setActiveCatOffer((prev) => prev || pendingList[0]);
        }
      }
    } catch {
      // keep previous state on transient failure
    } finally {
      setLoading(false);
    }
  }, [walletAddress]);

  // Live Chia Mainnet mempool congestion reader (direct client Coinset call, 0 D1/Worker cost)
  const fetchMempoolFee = useCallback(async () => {
    try {
      const r = await fetch("https://api.coinset.org/get_blockchain_state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!r.ok) return;
      const d = await r.json();
      const bs = d?.blockchain_state || {};
      const mc = Number(bs.mempool_cost || 0);
      const mm = Number(bs.mempool_max_total_cost || 110_000_000_000);
      const pct = mm > 0 ? Math.min(100, Math.round((mc / mm) * 1000) / 10) : 0;
      setMempoolPct(pct);
      const rec = pct >= 90 ? 0.002 : pct >= 70 ? 0.001 : 0;
      setRecommendedFeeXch(rec);
      if (!feeTouchedByUser) {
        setSelectedFeeXch(rec);
      }
    } catch {
      // ignore
    }
  }, [feeTouchedByUser]);

  useEffect(() => {
    fetchForge();
    fetchMempoolFee();
  }, [fetchForge, fetchMempoolFee]);

  function copyText(key, text) {
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 2000);
    } catch {
      // ignore
    }
  }

  function showNotice(type, text, inline = false) {
    const payload = { type, text };
    setMsg(payload);
    if (inline) setInlineOfferNote(payload);
  }

  async function handleAcceptOfferInSage(offerStr, label) {
    const feeNum = Math.max(0, Number(selectedFeeXch) || 0);
    const feeMojos = Math.round(feeNum * MOJOS_PER_XCH);
    setBusyKey(`sage_take:${label}`);
    setInlineOfferNote(null);
    setSagePrompt(
      tr(
        `Open your Sage Wallet app now to review & approve ${label} (network fee: ${feeNum} XCH)...`,
        `请立即打开您的 Sage 钱包应用以确认并批准 ${label}（网络手续费：${feeNum} XCH）...`
      )
    );
    try {
      await takeOfferInSage({ offer: offerStr, feeMojos });
      showNotice(
        "success",
        tr(
          `Offer submitted in Sage Wallet (fee: ${feeNum} XCH)! Wait ~1 block (30–60s) then click Verify On-Chain.`,
          `报价已在 Sage 钱包提交（手续费：${feeNum} XCH）！请等待约 1 个区块（30–60 秒）后点击「验证链上状态」。`
        ),
        true
      );
    } catch (err) {
      const raw = String(err?.message || err || "");
      const isFeeErr = /fee|mempool|zero/i.test(raw);
      showNotice(
        "error",
        isFeeErr
          ? tr(
              `Chia mempool rejected the fee (${raw}). Select 0.002 or 0.005 XCH below and click Accept in Sage again.`,
              `Chia 内存池拒绝了该手续费（${raw}）。请在下方选择 0.002 或 0.005 XCH 后重试。`
            )
          : tr(
              `Sage Wallet cancelled or returned an error: ${raw || "Please open Sage and retry."}`,
              `Sage 钱包已取消或返回错误：${raw || "请打开 Sage 重试。"}`
            ),
        true
      );
    } finally {
      setSagePrompt("");
      setBusyKey("");
    }
  }

  async function handleClaimCat(catCode) {
    if (!walletAddress || !playerData?.registered) {
      showNotice(
        "error",
        tr("Connect and register your Commander wallet first.", "请先连接并注册您的指挥官钱包。")
      );
      return;
    }
    const amt = Number(claimInputs[catCode] || 0);
    if (!Number.isFinite(amt) || amt < 1) {
      showNotice("error", tr("Enter an amount >= 1 token to claim.", "请输入至少 1 个代币的领取数量。"));
      return;
    }
    setBusyKey(`cat:${catCode}`);
    setMsg(null);
    setInlineOfferNote(null);
    setSagePrompt(
      tr(
        `Open your Sage Wallet app to sign the $${catCode} claim authorization...`,
        `请打开您的 Sage 钱包应用，签名授权领取 $${catCode}...`
      )
    );
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("claim_cat");
      setSagePrompt("");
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
      showNotice(
        "success",
        tr(
          `0-XCH claim offer ready for ${data.amount_whole} $${data.cat_code}! Choose your network fee below and click Accept in Sage.`,
          `${data.amount_whole} $${data.cat_code} 的 0 XCH 领取报价已生成！请在下方选择手续费并点击在 Sage 中接受。`
        ),
        true
      );
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      showNotice("error", err?.message || tr("Claim cancelled or failed.", "领取已取消或失败。"));
    } finally {
      setSagePrompt("");
      setBusyKey("");
    }
  }

  async function handleVerifyCatClaim(claimId) {
    setBusyKey(`verify_cat:${claimId}`);
    setInlineOfferNote(null);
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
        showNotice(
          "success",
          tr("Confirmed on-chain! Your CAT tokens have arrived in your Sage Wallet.", "链上已确认！您的 CAT 代币已到达 Sage 钱包。"),
          true
        );
      } else if (data.status === "expired") {
        setActiveCatOffer(null);
        showNotice(
          "success",
          tr("Offer expired without settling — your balance has been refunded to your Commander account.", "报价已过期未成交，余额已退回您的游戏账户。"),
          true
        );
      } else {
        showNotice(
          "pending",
          tr(
            "Waiting for full Coinset block indexing — Sage may already display your CATs before the block finishes indexing. Wait 30–60s and click Verify On-Chain again (or let the automatic check settle it within 5 minutes).",
            "等待 Coinset 完整区块索引 — Sage 钱包可能会在区块索引完成前提前显示您的 CAT 代币。请等待 30–60 秒后再次点击链上验证（系统也会在 5 分钟内自动完成结算确认）。"
          ),
          true
        );
      }
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      showNotice("error", err?.message || "Verification failed.", true);
    } finally {
      setBusyKey("");
    }
  }

  async function handleStartMission(missionType) {
    if (!walletAddress || !playerData?.registered) {
      showNotice("error", tr("Connect and register your Commander wallet first.", "请先连接并注册您的指挥官钱包。"));
      return;
    }
    setBusyKey(`mission:${missionType}`);
    setMsg(null);
    setSagePrompt(
      tr(
        "Open your Sage Wallet app to sign and launch this Orbital Forge mission...",
        "请打开您的 Sage 钱包应用，签名并启动该轨道锻造任务..."
      )
    );
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("start_mission");
      setSagePrompt("");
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
      showNotice(
        "success",
        tr(
          "Orbital Forge mission launched! Required resources are reserved and your fleet is now in Orbital Mission posture.",
          "轨道锻造任务已启动！所需资源已锁定，您的舰队现已切换至「轨道锻造任务」姿态。"
        )
      );
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      showNotice("error", err?.message || tr("Mission launch cancelled or failed.", "任务启动已取消或失败。"));
    } finally {
      setSagePrompt("");
      setBusyKey("");
    }
  }

  async function handleGenerateForgeOffer(missionId) {
    setBusyKey(`forge_buy:${missionId}`);
    setMsg(null);
    setInlineOfferNote(null);
    setSagePrompt(
      tr(
        "Open your Sage Wallet app to sign your Forged NFT purchase request...",
        "请打开您的 Sage 钱包应用，签名确认动态锻造 NFT 购买请求..."
      )
    );
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("claim_forged");
      setSagePrompt("");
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
      showNotice(
        "success",
        tr(
          `Forged NFT offer ready (${data.price_xch} XCH + 10% NFT royalty, ${data.dust_used} Starlight Dust applied)! Accept in Sage within 40 min.`,
          `锻造 NFT 报价已生成（${data.price_xch} XCH + 10% NFT 版税，已抵扣 ${data.dust_used} 星尘）！请在 40 分钟内于 Sage 接受。`
        ),
        true
      );
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      showNotice("error", err?.message || tr("Offer creation failed.", "生成报价失败。"));
    } finally {
      setSagePrompt("");
      setBusyKey("");
    }
  }

  async function handleVerifyForgePurchase(missionId) {
    setBusyKey(`forge_verify:${missionId}`);
    setInlineOfferNote(null);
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
        showNotice(
          "success",
          tr("Forged Animated NFT confirmed in your wallet!", "动态锻造 NFT 已在您的链上钱包中确认！"),
          true
        );
      } else {
        showNotice(
          "pending",
          tr(
            "Waiting for full Coinset block indexing. If you already accepted the offer in Sage, wait 30–60s and click Verify again (or let the automatic check confirm it within 5 minutes).",
            "等待 Coinset 完整区块索引。如果您已在 Sage 中接受报价，请等待 30–60 秒后重新验证（系统也会在 5 分钟内自动确认）。"
          ),
          true
        );
      }
      await Promise.all([fetchForge(), onRefreshAll?.()]);
    } catch (err) {
      showNotice("error", err?.message || "Verification failed.", true);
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

  const renderFeeSelector = () => (
    <div className="rounded-xl p-3 bg-black/35 border border-white/15 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-slate-200 flex items-center gap-1.5">
          <AlertTriangle
            className={`w-3.5 h-3.5 ${mempoolPct >= 75 ? "text-amber-400" : "text-emerald-400"}`}
          />
          {mempoolPct != null
            ? tr(
                `Chia Mempool: ${mempoolPct}% full · Recommended fee: ${recommendedFeeXch} XCH`,
                `Chia 内存池拥堵：${mempoolPct}% · 推荐手续费：${recommendedFeeXch} XCH`
              )
            : tr("Chia Network Fee (adjustable)", "Chia 网络手续费（可自由调整）")}
        </span>
        <span className="text-[11px] text-slate-400">
          {tr("Paid to Chia miners, not the game", "支付给 Chia 矿工，项目方不收取")}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {FEE_PRESETS_XCH.map((preset) => {
          const active = Number(selectedFeeXch) === preset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setFeeTouchedByUser(true);
                setSelectedFeeXch(preset);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                active
                  ? "bg-amber-400 text-slate-950 border-amber-300"
                  : "bg-white/10 text-slate-200 border-white/15 hover:bg-white/20"
              }`}
            >
              {preset === 0 ? "0 XCH" : `${preset} XCH`}
              {preset === recommendedFeeXch && recommendedFeeXch > 0 ? tr(" (Auto)", " (推荐)") : ""}
            </button>
          );
        })}
        <input
          type="number"
          min="0"
          step="0.0005"
          value={selectedFeeXch}
          onChange={(e) => {
            setFeeTouchedByUser(true);
            setSelectedFeeXch(e.target.value);
          }}
          className="w-24 px-2 py-1 rounded-lg bg-black/50 border border-white/20 text-xs text-white focus:outline-none focus:border-amber-400"
          aria-label="Custom XCH fee"
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Floating bottom toast so Sage prompt & Verify status are ALWAYS visible even when scrolled */}
      {(sagePrompt || msg) && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-50">
          {sagePrompt ? (
            <div className="rounded-2xl p-4 bg-amber-500 text-slate-950 shadow-2xl border-2 border-amber-200 flex items-center gap-3 animate-pulse">
              <Wallet className="w-6 h-6 shrink-0" />
              <div className="text-xs sm:text-sm font-black leading-snug">{sagePrompt}</div>
            </div>
          ) : msg ? (
            <div
              className={`rounded-2xl p-3.5 shadow-2xl border flex items-start justify-between gap-2.5 text-xs sm:text-sm font-bold ${
                msg.type === "success"
                  ? "bg-emerald-950/95 border-emerald-400 text-emerald-100"
                  : msg.type === "pending"
                  ? "bg-amber-950/95 border-amber-400 text-amber-100"
                  : "bg-rose-950/95 border-rose-400 text-rose-100"
              }`}
            >
              <span>{msg.text}</span>
              <button onClick={() => setMsg(null)} className="p-0.5 hover:opacity-75 shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : null}
        </div>
      )}

      {sagePrompt && (
        <div className="rounded-2xl p-4 bg-amber-500/20 border-2 border-amber-400 text-amber-900 dark:text-amber-200 flex items-center gap-3 font-bold text-sm">
          <Loader2 className="w-5 h-5 animate-spin shrink-0" />
          <span>{sagePrompt}</span>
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
            onClick={() => {
              fetchForge();
              fetchMempoolFee();
            }}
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
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition disabled:opacity-40 inline-flex items-center gap-1 ${acc.btn}`}
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{tr("Open Sage...", "打开 Sage...")}</span>
                      </>
                    ) : (
                      tr("Claim", "领取")
                    )}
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
          <div className="rounded-2xl p-4 bg-emerald-950/75 border-2 border-emerald-400/50 text-emerald-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-black">
                {tr(
                  `Active 0-XCH Offer: ${activeCatOffer.amount_whole} $${activeCatOffer.cat_code}`,
                  `当前 0 XCH 报价：${activeCatOffer.amount_whole} $${activeCatOffer.cat_code}`
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() =>
                    handleAcceptOfferInSage(
                      activeCatOffer.offer,
                      `${activeCatOffer.amount_whole} $${activeCatOffer.cat_code}`
                    )
                  }
                  disabled={busyKey.startsWith("sage_take:")}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {busyKey.startsWith("sage_take:") ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{tr("Open Sage Wallet...", "请打开 Sage 钱包...")}</span>
                    </>
                  ) : (
                    <>
                      <Wallet className="w-3.5 h-3.5" />
                      <span>
                        {tr(
                          `Accept in Sage (fee: ${selectedFeeXch} XCH)`,
                          `在 Sage 中接受 (费: ${selectedFeeXch} XCH)`
                        )}
                      </span>
                    </>
                  )}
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
                  className="px-3 py-1.5 rounded-xl bg-sky-500/25 border border-sky-400/50 hover:bg-sky-500/35 text-sky-100 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {busyKey === `verify_cat:${activeCatOffer.claim_id}` ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{tr("Checking Coinset...", "正在查询链上...")}</span>
                    </>
                  ) : (
                    <span>{tr("Verify On-Chain", "验证链上状态")}</span>
                  )}
                </button>
              </div>
            </div>
            {renderFeeSelector()}
            {inlineOfferNote && (
              <div
                className={`rounded-xl px-3 py-2 text-xs font-bold border ${
                  inlineOfferNote.type === "success"
                    ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-100"
                    : inlineOfferNote.type === "pending"
                    ? "bg-amber-500/20 border-amber-400/50 text-amber-100"
                    : "bg-rose-500/20 border-rose-400/50 text-rose-100"
                }`}
              >
                {inlineOfferNote.text}
              </div>
            )}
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
                `Your Starlight Dust: ${dust.toLocaleString()} / 1,000 → Forge Price: ${pricing.priceXch} XCH (+10% royalty)`,
                `您的星尘：${dust.toLocaleString()} / 1,000 → 当前锻造价：${pricing.priceXch} XCH（+10% 版税）`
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
            "Full Sets in Orbital Mission posture generate +10 Starlight Dust per Full Set per snapshot (Duos earn 0 Dust). 1,000 Dust (= 10 Full Sets × 10 mission days) lowers any Forged NFT from 1.00 XCH down to the 0.01 XCH floor (+10% on-chain NFT royalty added automatically by Sage Wallet). Unused Dust carries over to the next Chapter.",
            "处于「轨道锻造任务」姿态的完整套装每个快照产出 +10 星尘/套（双人组合不产星尘）。累计 1,000 星尘可将任意锻造 NFT 从 1.00 XCH 降至最低 0.01 XCH（在 Sage 钱包确认时会自动附加 10% 链上 NFT 版税），未使用星尘自动保留至下一章。"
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
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white text-xs font-extrabold transition disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{tr("Open Sage Wallet to Sign...", "请打开 Sage 钱包签名...")}</span>
                      </>
                    ) : hasActive ? (
                      tr("1 Active Mission Max", "已有进行中的任务")
                    ) : (
                      tr("Reserve & Launch Mission", "锁定资源并启动任务")
                    )}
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
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      {busyKey === `forge_buy:${m.id}` ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>{tr("Open Sage Wallet...", "请打开 Sage 钱包...")}</span>
                        </>
                      ) : (
                        tr(
                          `Buy Forged NFT (${pricing.priceXch} XCH + 10% royalty)`,
                          `购买锻造 NFT (${pricing.priceXch} XCH + 10% 版税)`
                        )
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {activeForgeOffer && (
            <div className="rounded-2xl p-4 bg-purple-950/75 border-2 border-purple-400/50 text-purple-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-black">
                    {activeForgeOffer.forged_nft?.name} · {activeForgeOffer.price_xch} XCH{" "}
                    <span className="text-xs font-bold text-purple-300">
                      {tr("(+10% NFT royalty)", "（+10% NFT 版税）")}
                    </span>
                  </div>
                  <div className="text-[11px] text-purple-200/80">
                    {tr(
                      `Total in Sage: ${(Number(activeForgeOffer.price_xch || 0) * 1.1).toFixed(4)} XCH (excl. Chia network fee)`,
                      `Sage 合计支付：${(Number(activeForgeOffer.price_xch || 0) * 1.1).toFixed(4)} XCH（不含 Chia 网络手续费）`
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      handleAcceptOfferInSage(
                        activeForgeOffer.offer,
                        `${activeForgeOffer.forged_nft?.name || "Forged NFT"} (${activeForgeOffer.price_xch} XCH)`
                      )
                    }
                    disabled={busyKey.startsWith("sage_take:")}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    {busyKey.startsWith("sage_take:") ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{tr("Open Sage Wallet...", "请打开 Sage 钱包...")}</span>
                      </>
                    ) : (
                      <>
                        <Wallet className="w-3.5 h-3.5" />
                        <span>
                          {tr(
                            `Accept in Sage (fee: ${selectedFeeXch} XCH)`,
                            `在 Sage 中接受 (费: ${selectedFeeXch} XCH)`
                          )}
                        </span>
                      </>
                    )}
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
                    className="px-3 py-1.5 rounded-xl bg-sky-500/25 border border-sky-400/50 text-sky-100 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {busyKey === `forge_verify:${activeForgeOffer.mission_id}` ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{tr("Checking Coinset...", "正在查询链上...")}</span>
                      </>
                    ) : (
                      <span>{tr("Verify On-Chain", "验证链上状态")}</span>
                    )}
                  </button>
                </div>
              </div>
              {renderFeeSelector()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
