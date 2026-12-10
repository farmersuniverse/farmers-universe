import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Rocket,
  Shield,
  Compass,
  Wrench,
  Sparkles,
  Trophy,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Wallet,
  BatteryCharging,
  Sprout,
  Coins,
  Layers,
  Award,
  ArrowRight,
  Calculator,
  Gift,
  Copy,
  ExternalLink,
  User,
  Check,
  X,
} from "lucide-react";
import { API_BASE_URL, resolveAssetImage } from "../lib/config.js";
import { signCommanderMessage, takeOfferInSage } from "../lib/sageWallet.js";

const RARITY_STYLES = {
  Epic: {
    badge:
      "bg-gradient-to-r from-amber-500/20 to-violet-500/20 border-amber-400/60 text-amber-700 dark:text-amber-300",
    ring: "border-amber-400/50 dark:border-amber-400/40 shadow-amber-500/10",
    glow: "from-amber-400/15 via-violet-500/10 to-transparent",
  },
  Rare: {
    badge: "bg-cyan-500/15 border-cyan-400/50 text-cyan-800 dark:text-cyan-300",
    ring: "border-cyan-400/40 dark:border-cyan-400/35 shadow-cyan-500/10",
    glow: "from-cyan-400/15 via-sky-500/10 to-transparent",
  },
  Common: {
    badge: "bg-emerald-500/15 border-emerald-400/40 text-emerald-800 dark:text-emerald-300",
    ring: "border-slate-200/90 dark:border-white/10 shadow-emerald-900/5",
    glow: "from-emerald-400/10 to-transparent",
  },
};

const POSTURE_CARDS = [
  {
    key: "production",
    title: "Production",
    icon: Rocket,
    accent: "emerald",
    hullDelta: "-5% Hull / day",
    resText: "100% $ENG & $BIO",
    credText: "100% $CRED Score",
    perk: "Maximum harvest output on favorable weather days.",
  },
  {
    key: "exploration",
    title: "Exploration",
    icon: Compass,
    accent: "sky",
    hullDelta: "-8% Hull / day",
    resText: "50% $ENG & $BIO",
    credText: "50% $CRED Score",
    perk: "Daily chance to loot an Expedition Gear NFT (14-day pity), claimable on-chain at 0 XCH via Sage Wallet.",
  },
  {
    key: "maintenance",
    title: "Maintenance",
    icon: Wrench,
    accent: "amber",
    hullDelta: "+20% Hull / day",
    resText: "0% $ENG & $BIO",
    credText: "25% $CRED Score",
    perk: "Free hull restoration back up to 100% on off-weather days.",
  },
];

function computeSimScore({ plots, rovers, farmers, capsules, epicGear, rareGear, commonGear, weather }) {
  const S = Math.min(plots, rovers, farmers);
  const remP = plots - S;
  const remR = rovers - S;
  const remF = farmers - S;
  const dAuto = Math.min(remP, remR);
  const dMan = Math.min(remP - dAuto, remF);

  const mCat = (cat) => {
    if (!weather) return 1.0;
    if (weather.bonus_category === "all") return Number(weather.multiplier || 1.15);
    return weather.bonus_category === cat ? Number(weather.multiplier || 1.25) : 1.0;
  };
  const mP = mCat("astro_plot");
  const mR = mCat("astro_rover");
  const mF = mCat("space_farmer");
  const mC = mCat("capsule");

  const gearList = [
    ...Array(epicGear).fill(0.35),
    ...Array(rareGear).fill(0.25),
    ...Array(commonGear).fill(0.15),
  ].slice(0, S);

  const oneSetPts = 100 * mP + 120 * mR + 250 * mF + 150;
  let setsScore = 0;
  for (let k = 1; k <= S; k++) {
    const w = k <= 5 ? 1 : k <= 15 ? 0.75 : k <= 30 ? 0.5 : 0.25;
    const g = gearList[k - 1] || 0;
    setsScore += w * oneSetPts * (1 + g);
  }
  const curW = S <= 5 ? 1 : S <= 15 ? 0.75 : S <= 30 ? 0.5 : 0.25;
  const offPts =
    (remP * 100 * mP + remR * 120 * mR + remF * 250 * mF + capsules * 25 * mC + (dAuto + dMan) * 50) * curW;

  const gearSum = gearList.reduce((a, b) => a + b, 0);
  const eng = Math.floor(
    rovers * 10 * mR + farmers * 6 * mF + capsules * mC + S * 4 + dAuto * 2 + dMan * 1 + gearSum * (10 * mR + 6 * mF + 4)
  );
  const bio = Math.floor(
    plots * 14 * mP + farmers * 4 * mF + capsules * mC + S * 2 + dAuto * 2 + dMan * 2 + gearSum * (14 * mP + 4 * mF + 2)
  );

  return {
    fullSets: S,
    duos: dAuto + dMan,
    equippedCount: gearList.length,
    score: Math.round(setsScore + offPts),
    eng,
    bio,
  };
}

export default function Chapter1Hub({
  walletAddress,
  walletConnected,
  onConnectWallet,
  onNavigateMigrate,
}) {
  const [subTab, setSubTab] = useState("mission"); // 'mission' | 'gear' | 'leaderboard'
  const [statusData, setStatusData] = useState(null);
  const [gearItems, setGearItems] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [playerData, setPlayerData] = useState(null);
  const [lookupWallet, setLookupWallet] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState("");
  const [bannerMsg, setBannerMsg] = useState(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [claimOffers, setClaimOffers] = useState({}); // { [voucherId]: { offer, expires_at, copied } }
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileAvatarId, setProfileAvatarId] = useState("");

  useEffect(() => {
    const t = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  // Interactive simulator counts
  const [sim, setSim] = useState({
    plots: 2,
    rovers: 2,
    farmers: 2,
    capsules: 0,
    epicGear: 0,
    rareGear: 1,
    commonGear: 1,
  });

  const activeWallet = (walletAddress || lookupWallet || "").trim().toLowerCase();

  const fetchPublicData = useCallback(async () => {
    try {
      const [stRes, gearRes, lbRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/chapter/status`),
        fetch(`${API_BASE_URL}/api/chapter/gear`),
        fetch(`${API_BASE_URL}/api/chapter/leaderboard`),
      ]);
      if (stRes.ok) setStatusData(await stRes.json());
      if (gearRes.ok) {
        const g = await gearRes.json();
        setGearItems(g.items || []);
      }
      if (lbRes.ok) {
        const l = await lbRes.json();
        setLeaderboard(l.leaderboard || []);
      }
    } catch {
      // silent retry on next poll
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPlayer = useCallback(
    async (addr, refresh = false) => {
      if (!/^xch1[0-9a-z]{58}$/.test(addr || "")) {
        setPlayerData(null);
        return;
      }
      try {
        const r = await fetch(
          `${API_BASE_URL}/api/chapter/player?wallet=${encodeURIComponent(addr)}${refresh ? "&refresh=1" : ""}`
        );
        if (r.ok) {
          setPlayerData(await r.json());
        }
      } catch {
        // ignore transient network errors
      }
    },
    []
  );

  useEffect(() => {
    fetchPublicData();
  }, [fetchPublicData]);

  useEffect(() => {
    if (activeWallet && /^xch1[0-9a-z]{58}$/.test(activeWallet)) {
      fetchPlayer(activeWallet);
    }
  }, [activeWallet, fetchPlayer]);

  useEffect(() => {
    if (playerData?.player) {
      setProfileName(playerData.player.display_name || "");
      setProfileAvatarId(playerData.player.avatar_nft_id || "");
    } else {
      setProfileName("");
      setProfileAvatarId("");
      setProfileEditorOpen(false);
    }
  }, [
    playerData?.wallet_address,
    playerData?.player?.display_name,
    playerData?.player?.avatar_nft_id,
  ]);

  async function requestSignedNonce(action) {
    if (!walletConnected || !walletAddress) {
      throw new Error("Connect your Sage Wallet first to sign this Commander action.");
    }
    const nonceResp = await fetch(`${API_BASE_URL}/api/chapter/nonce`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wallet_address: walletAddress, action }),
    });
    const nonceData = await nonceResp.json();
    if (!nonceResp.ok || !nonceData.nonce) {
      throw new Error(nonceData.error || "Could not create signing challenge.");
    }
    const { signature, pubkey } = await signCommanderMessage({
      address: walletAddress,
      message: nonceData.message,
    });
    return { nonce: nonceData.nonce, signature, pubkey };
  }

  async function handleRegister() {
    setBusyAction("register");
    setBannerMsg(null);
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("register");
      const resp = await fetch(`${API_BASE_URL}/api/chapter/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: walletAddress,
          nonce,
          signature,
          pubkey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Registration failed.");
      const v1Left = data?.fleet?.v1_eligible?.total || 0;
      const v2Now = data?.fleet?.v2_total_owned || 0;
      setBannerMsg({
        type: "success",
        text:
          statusData?.chapter?.status === "pre_launch"
            ? v2Now === 0 && v1Left > 0
              ? `Commander wallet pre-registered! You have ${v1Left} legacy V1/XPLOT NFT(s) ready to migrate — migrate them before Friday Dec 4 · 13:00 Paris (12:00 UTC) so your Space Farm clears the 24h cooldown for Day 1!`
              : v1Left > 0
                ? `Commander wallet pre-registered! Your Space Farm is locked in for Saturday 13:00 Paris (12:00 UTC) — and you still have ${v1Left} legacy NFT(s) you can migrate to boost your daily $CRED and Expedition Gear odds.`
                : "Commander wallet pre-registered for Chapter 1! Your Space Farm & starting posture are locked in for Saturday Dec 5 · 13:00 Paris (12:00 UTC)."
            : "Commander wallet registered for Chapter 1! You will be included in the next daily random snapshot.",
      });
      await Promise.all([fetchPublicData(), fetchPlayer(walletAddress, true)]);
    } catch (err) {
      setBannerMsg({ type: "error", text: err?.message || "Wallet signature cancelled or failed." });
    } finally {
      setBusyAction("");
    }
  }

  async function handlePostureChange(newPosture) {
    if (!playerData?.registered) {
      setBannerMsg({ type: "error", text: "Register your Commander wallet first before choosing a posture." });
      return;
    }
    setBusyAction(`posture:${newPosture}`);
    setBannerMsg(null);
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("posture");
      const resp = await fetch(`${API_BASE_URL}/api/chapter/posture`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: walletAddress,
          posture: newPosture,
          nonce,
          signature,
          pubkey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to update posture.");
      setBannerMsg({ type: "success", text: `Posture switched to ${newPosture.toUpperCase()}!` });
      await fetchPlayer(walletAddress);
    } catch (err) {
      setBannerMsg({ type: "error", text: err?.message || "Could not change posture." });
    } finally {
      setBusyAction("");
    }
  }

  async function handleQuickRepair(method) {
    setBusyAction(`repair:${method}`);
    setBannerMsg(null);
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("repair");
      const resp = await fetch(`${API_BASE_URL}/api/chapter/repair`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: walletAddress,
          method,
          nonce,
          signature,
          pubkey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Quick Repair failed.");
      setBannerMsg({ type: "success", text: "Hull restored to 100% condition!" });
      await fetchPlayer(walletAddress);
    } catch (err) {
      setBannerMsg({ type: "error", text: err?.message || "Quick Repair cancelled or failed." });
    } finally {
      setBusyAction("");
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!playerData?.registered) {
      setBannerMsg({ type: "error", text: "Register your Commander wallet first before customizing your profile." });
      return;
    }
    setBusyAction("profile");
    setBannerMsg(null);
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("profile");
      const resp = await fetch(`${API_BASE_URL}/api/chapter/profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: walletAddress,
          display_name: profileName.trim() || null,
          avatar_nft_id: profileAvatarId || null,
          nonce,
          signature,
          pubkey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to update Commander profile.");
      setBannerMsg({
        type: "success",
        text: data?.profile?.display_name
          ? `Commander profile updated! You now appear as "${data.profile.display_name}" on the leaderboard.`
          : "Commander profile updated!",
      });
      setProfileEditorOpen(false);
      await Promise.all([fetchPublicData(), fetchPlayer(walletAddress, true)]);
    } catch (err) {
      setBannerMsg({ type: "error", text: err?.message || "Profile update cancelled or failed." });
    } finally {
      setBusyAction("");
    }
  }

  async function handleGenerateClaimOffer(voucher) {
    setBusyAction(`claim:${voucher.id}`);
    setBannerMsg(null);
    try {
      const { nonce, signature, pubkey } = await requestSignedNonce("claim_gear");
      const resp = await fetch(`${API_BASE_URL}/api/chapter/claim-gear`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: walletAddress,
          voucher_id: voucher.id,
          nonce,
          signature,
          pubkey,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Could not generate 0-XCH claim offer.");
      if (data.already_claimed) {
        setBannerMsg({
          type: "success",
          text: `${data.gear_name || "Expedition Gear"} is already claimed on-chain! Refreshing your fleet.`,
        });
        await Promise.all([fetchPublicData(), fetchPlayer(walletAddress, true)]);
        return;
      }
      setClaimOffers((prev) => ({
        ...prev,
        [voucher.id]: {
          offer: data.offer,
          expires_at: data.expires_at,
          copied: false,
        },
      }));
      setBannerMsg({
        type: "success",
        text: `Private 0-XCH Chia Offer ready for ${data.gear_name || "your Expedition Gear"}! Click "Accept in Sage Wallet" (or copy the offer into Sage) within 40 minutes.`,
      });
    } catch (err) {
      setBannerMsg({ type: "error", text: err?.message || "Claim offer signature cancelled or failed." });
    } finally {
      setBusyAction("");
    }
  }

  async function handleAcceptClaimInSage(voucher) {
    const entry = claimOffers[voucher.id];
    if (!entry?.offer) return;
    setBusyAction(`take:${voucher.id}`);
    setBannerMsg(null);
    try {
      await takeOfferInSage({ offer: entry.offer, feeMojos: 0 });
      setBannerMsg({
        type: "success",
        text: "Offer submitted in Sage Wallet! Wait ~30–60s for Chia block confirmation, then click Verify On-Chain Claim.",
      });
    } catch (err) {
      setBannerMsg({
        type: "error",
        text: err?.message || "Sage Wallet offer acceptance cancelled or failed. You can also copy the offer string manually.",
      });
    } finally {
      setBusyAction("");
    }
  }

  async function handleVerifyClaim(voucher) {
    setBusyAction(`verify:${voucher.id}`);
    setBannerMsg(null);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/chapter/claim-gear/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wallet_address: activeWallet,
          voucher_id: voucher.id,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Verification failed.");
      if (data.claimed) {
        setClaimOffers((prev) => {
          const next = { ...prev };
          delete next[voucher.id];
          return next;
        });
        setBannerMsg({
          type: "success",
          text: `${voucher.gear_name || "Expedition Gear"} confirmed on-chain in your wallet! It will auto-equip onto your Full Set after the 24h cooldown.`,
        });
        await Promise.all([fetchPublicData(), fetchPlayer(activeWallet, true)]);
      } else {
        setBannerMsg({
          type: "error",
          text: "Not confirmed on-chain yet. If you just accepted the offer in Sage Wallet, wait ~30–60s for the next Chia block and retry.",
        });
      }
    } catch (err) {
      setBannerMsg({ type: "error", text: err?.message || "Could not verify on-chain claim." });
    } finally {
      setBusyAction("");
    }
  }

  function handleCopyClaimOffer(voucherId) {
    const entry = claimOffers[voucherId];
    if (!entry?.offer) return;
    navigator.clipboard?.writeText(entry.offer).catch(() => {});
    setClaimOffers((prev) => ({
      ...prev,
      [voucherId]: { ...prev[voucherId], copied: true },
    }));
    setTimeout(() => {
      setClaimOffers((prev) =>
        prev[voucherId] ? { ...prev, [voucherId]: { ...prev[voucherId], copied: false } } : prev
      );
    }, 2500);
  }

  const chapter = statusData?.chapter;
  const weather = statusData?.weather;
  const isPreLaunch = !chapter || chapter.status === "pre_launch";
  const isActive = chapter?.status === "active";
  const isCompleted = chapter?.status === "completed";

  const simOut = useMemo(
    () => computeSimScore({ ...sim, weather }),
    [sim, weather]
  );

  const player = playerData?.player;
  const proj = playerData?.projection;
  const ownedProj = playerData?.owned_projection;
  const displayProj = isPreLaunch && (ownedProj?.scoreFinal || 0) > (proj?.scoreFinal || 0) ? ownedProj : proj;
  const hull = player ? player.hull_condition : 100;
  const hullGreen = hull >= 80;

  const scheduledLaunchAt = chapter?.scheduled_launch_at || 1796472000; // Sat Dec 5 2026 12:00 UTC (13:00 Paris)
  const countdownRem = Math.max(0, scheduledLaunchAt - nowSec);
  const cdDays = Math.floor(countdownRem / 86400);
  const cdHours = Math.floor((countdownRem % 86400) / 3600);
  const cdMins = Math.floor((countdownRem % 3600) / 60);
  const cdSecs = countdownRem % 60;

  const v2OwnedTotal =
    playerData?.fleet?.v2_total_owned ??
    ((playerData?.fleet?.total_owned?.astro_plot || 0) +
      (playerData?.fleet?.total_owned?.astro_rover || 0) +
      (playerData?.fleet?.total_owned?.space_farmer || 0) +
      (playerData?.fleet?.total_owned?.capsule || 0) +
      (playerData?.fleet?.gear_all?.length || 0));
  const v1EligibleTotal = playerData?.fleet?.v1_eligible?.total || 0;
  const hasFleetChecked = Boolean(playerData && playerData.fleet);
  const isEligibleToRegister =
    playerData?.fleet?.eligible_to_register ?? (v2OwnedTotal > 0 || v1EligibleTotal > 0);

  return (
    <section className="space-y-5 sm:space-y-6">
      {/* Chapter 1 Hero Status Banner */}
      <div
        className={`rounded-2xl sm:rounded-3xl border p-5 sm:p-6 shadow-lg transition ${
          isPreLaunch
            ? "bg-gradient-to-br from-amber-50 via-white to-emerald-50/70 border-amber-300/80 dark:from-amber-950/35 dark:via-space-900 dark:to-emerald-950/30 dark:border-amber-400/35"
            : isActive
              ? "bg-gradient-to-br from-emerald-50 via-white to-cyan-50/70 border-emerald-300/80 dark:from-emerald-950/40 dark:via-space-900 dark:to-cyan-950/30 dark:border-emerald-400/40"
              : "bg-gradient-to-br from-slate-100 via-white to-violet-50 border-slate-300 dark:from-space-900 dark:to-violet-950/30 dark:border-violet-400/30"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                  isPreLaunch
                    ? "bg-amber-100 border-amber-300 text-amber-900 dark:bg-amber-500/20 dark:border-amber-400/40 dark:text-amber-200"
                    : isActive
                      ? "bg-emerald-100 border-emerald-300 text-emerald-900 dark:bg-emerald-500/20 dark:border-emerald-400/40 dark:text-emerald-200"
                      : "bg-violet-100 border-violet-300 text-violet-900 dark:bg-violet-500/20 dark:border-violet-400/40 dark:text-violet-200"
                }`}
              >
                {isPreLaunch && <Clock className="w-3.5 h-3.5" />}
                {isActive && <Sparkles className="w-3.5 h-3.5" />}
                {isCompleted && <Trophy className="w-3.5 h-3.5" />}
                {isPreLaunch
                  ? "Pre-Launch · Registration Open"
                  : isActive
                    ? `Live · Day ${chapter.current_day} / ${chapter.duration_days}`
                    : "Chapter 1 Completed"}
              </span>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300">
                100% Soft-Staking · 0 XCH Entry
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {chapter?.title || "Chapter 1 — First Orbit"}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {isPreLaunch
                ? "Welcome to Farmers Universe! Migrate your legacy NFTs to grow your Space Farm, pre-register your Commander wallet below, and pick your starting posture. Emissions, hull wear, and daily random snapshots start automatically on Saturday, Dec 5 at 13:00 Paris (12:00 UTC)."
                : isActive
                  ? "Daily random snapshots are live! Adapt your posture to Chia on-chain weather, maintain your hull above 80%, equip Expedition Gear on your Full Sets, and earn your share of the fixed 1,000 $CRED daily pool."
                  : "Chapter 1 has concluded after 30 days of orbital farming. Final balances and Expedition Gear vouchers remain secured for Chapter 2."}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="rounded-2xl bg-white/85 dark:bg-space-950/75 border border-slate-200/80 dark:border-white/10 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                Daily Pool
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {(chapter?.daily_cred_pool || 1000).toLocaleString()}
              </div>
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">$CRED / day</div>
            </div>
            <div className="rounded-2xl bg-white/85 dark:bg-space-950/75 border border-slate-200/80 dark:border-white/10 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                Commanders
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-sky-600 dark:text-cyan-300">
                {chapter?.registered_commanders ?? 0}
              </div>
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Registered</div>
            </div>
            <div className="rounded-2xl bg-white/85 dark:bg-space-950/75 border border-slate-200/80 dark:border-white/10 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                Duration
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-amber-600 dark:text-amber-300">
                {chapter?.duration_days || 30}d
              </div>
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                {isPreLaunch ? "Standby" : `Day ${chapter?.current_day || 0}`}
              </div>
            </div>
          </div>
        </div>

        {isPreLaunch && (
          <div className="mt-5 pt-5 border-t border-amber-200/80 dark:border-white/10 space-y-4">
            {/* Live Auto-Launch Countdown */}
            <div className="rounded-2xl bg-slate-900 text-white dark:bg-space-950 border border-amber-400/40 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Automatic Launch Countdown</span>
                </div>
                <div className="text-base sm:text-lg font-extrabold text-white">
                  Saturday, Dec 5 · 13:00 Paris (12:00 UTC)
                </div>
                <div className="text-xs text-slate-300">
                  Migrate before <span className="font-bold text-amber-300">Friday, Dec 4 · 13:00 Paris (12:00 UTC)</span> to clear the 24h anti-loan cooldown for Day 1.
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 shrink-0">
                {[
                  { label: "Days", val: String(cdDays).padStart(2, "0") },
                  { label: "Hours", val: String(cdHours).padStart(2, "0") },
                  { label: "Min", val: String(cdMins).padStart(2, "0") },
                  { label: "Sec", val: String(cdSecs).padStart(2, "0") },
                ].map((u) => (
                  <div
                    key={u.label}
                    className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-center min-w-[58px]"
                  >
                    <div className="text-xl sm:text-2xl font-black font-mono text-amber-300 leading-none">
                      {u.val}
                    </div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-300 mt-1">
                      {u.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2-Step Onboarding Banner: Migrate First -> Pre-Register */}
            <div className="grid md:grid-cols-2 gap-3.5">
              <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white p-4 sm:p-5 shadow-md shadow-emerald-600/20 flex flex-col justify-between gap-3.5">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold uppercase tracking-wider">
                    <span>Step 1 · Migrate First</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black leading-snug">
                    Build a Bigger Space Farm, Aim for Exclusive Expedition Gear NFTs
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-50 leading-relaxed">
                    Migrate your legacy Plots, XPlots, Tractors &amp; Farmers first. The larger your Space Farm &amp; Full Sets, the bigger your daily share of <span className="font-bold text-white">1,000 $CRED</span> and the higher your daily odds of looting the <span className="font-bold text-amber-200">104 exclusive Expedition Gear NFTs</span> (+15% to +35% permanent boost).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {onNavigateMigrate && (
                    <button
                      onClick={onNavigateMigrate}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 text-xs sm:text-sm font-black transition shadow-sm"
                    >
                      <span>Migrate My NFTs Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => setSubTab("gear")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-950/35 hover:bg-emerald-950/50 border border-white/25 text-white text-xs font-bold transition"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>See 104 Gear NFTs</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-white/95 dark:bg-space-950/85 border border-amber-300/80 dark:border-amber-400/35 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3.5">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                    <span>Step 2 · Pre-Register (0 XCH)</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
                    Lock In Your Commander Wallet Before Saturday
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Open exclusively to wallets holding at least <span className="font-bold text-slate-900 dark:text-white">1 eligible legacy V1 / XPLOT NFT or 1 Farmers Universe NFT</span>. Sign a free message with Sage Wallet — 100% soft-staking, your NFTs never leave your wallet.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {!walletConnected ? (
                    <button
                      onClick={onConnectWallet}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs sm:text-sm font-black transition shadow-sm"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>Connect Sage Wallet &amp; Pre-Register</span>
                    </button>
                  ) : playerData?.registered ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Commander Registered · Ready for Launch</span>
                    </span>
                  ) : (
                    <button
                      onClick={handleRegister}
                      disabled={busyAction === "register" || (hasFleetChecked && !isEligibleToRegister)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 disabled:opacity-50 text-white text-xs sm:text-sm font-black transition shadow-sm"
                    >
                      <Shield className="w-4 h-4" />
                      <span>
                        {busyAction === "register"
                          ? "Waiting for Sage signature..."
                          : hasFleetChecked && !isEligibleToRegister
                            ? "Requires ≥ 1 V1/XPLOT or Farmers Universe NFT"
                            : "Sign & Pre-Register Now (0 XCH)"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sub-navigation: Mission Control | Expedition Gear | Leaderboard */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-white/90 dark:bg-space-900/90 border border-slate-200 dark:border-white/10 shadow-sm">
          {[
            { id: "mission", label: "Mission Control", icon: Rocket },
            { id: "gear", label: `Expedition Gear (${gearItems.length || 15})`, icon: Sparkles },
            { id: "leaderboard", label: `Leaderboard (${leaderboard.length})`, icon: Trophy },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition ${
                  active
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => {
            fetchPublicData();
            if (activeWallet) fetchPlayer(activeWallet, true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/90 dark:bg-space-900 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-400 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Live State</span>
        </button>
      </div>

      {bannerMsg && (
        <div
          className={`rounded-2xl p-4 text-sm font-medium border flex items-start gap-2.5 ${
            bannerMsg.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-200"
              : "bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-500/15 dark:border-rose-500/40 dark:text-rose-200"
          }`}
        >
          {bannerMsg.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <span>{bannerMsg.text}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 1: MISSION CONTROL                                        */}
      {/* ================================================================= */}
      {subTab === "mission" && (
        <div className="space-y-6">
          {/* Top Row: Weather + Commander Registration / Wallet */}
          <div className="grid lg:grid-cols-2 gap-5">
            {/* Daily Chia Weather Card */}
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {weather?.preview_only ? "Today's Weather Preview (Chia On-Chain)" : "Active Daily Weather (00:00 UTC Lock)"}
                </div>
                <span className="text-xs font-mono font-semibold text-sky-700 dark:text-cyan-300">
                  Block #{weather?.chia_block_height?.toLocaleString() || "..."}
                </span>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-sky-50 to-amber-50/70 border border-sky-200/80 dark:from-space-950 dark:to-space-950 dark:border-white/10 p-4 flex items-center gap-4">
                <div className="text-4xl shrink-0">{weather?.icon || "🌌"}</div>
                <div className="min-w-0">
                  <div className="text-lg font-black text-slate-900 dark:text-white">
                    {weather?.name || (loading ? "Syncing Chia block..." : "Cosmic Harmony")}
                  </div>
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Multiplier: ×{weather?.multiplier || 1.25} · Targeted Category:{" "}
                    <span className="uppercase">{(weather?.bonus_category || "all").replace("_", " ")}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Locked once daily from the first confirmed Chia block after 00:00 UTC.
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {(statusData?.weather_table || []).map((w) => {
                  const isToday = w.key === weather?.key;
                  return (
                    <div
                      key={w.key}
                      className={`rounded-xl px-3 py-2 border flex items-center gap-2 ${
                        isToday
                          ? "bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-500/15 dark:border-emerald-400/40 dark:text-emerald-200 font-bold"
                          : "bg-slate-50/80 border-slate-200/70 text-slate-600 dark:bg-space-950/60 dark:border-white/10 dark:text-slate-400"
                      }`}
                    >
                      <span>{w.icon}</span>
                      <span className="truncate">{w.name}</span>
                      <span className="ml-auto font-mono">×{w.multiplier}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Commander Registration & Wallet Card */}
            <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Shield className="w-5 h-5 text-emerald-500" />
                    <span>Commander Registration</span>
                  </h3>
                  {playerData?.registered && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Registered
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Sign a free one-time challenge with Sage Wallet to prove ownership of your{" "}
                  <span className="font-mono">xch1</span> address. Your NFTs never leave your wallet.
                </p>

                {walletConnected && walletAddress ? (
                  <div className="rounded-2xl bg-slate-50 dark:bg-space-950 border border-slate-200 dark:border-white/10 p-3.5 space-y-2.5">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Connected Sage Wallet
                    </div>
                    <div className="text-xs font-mono text-slate-900 dark:text-white break-all">
                      {walletAddress}
                    </div>
                    {hasFleetChecked && (
                      <div className="pt-1">
                        {v2OwnedTotal > 0 ? (
                          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
                            <div className="font-bold flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Eligible · {v2OwnedTotal} Farmers Universe NFT(s) detected</span>
                            </div>
                            {v1EligibleTotal > 0 && (
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span>+ {v1EligibleTotal} legacy V1/XPLOT NFT(s) still ready to migrate!</span>
                                {onNavigateMigrate && (
                                  <button
                                    onClick={onNavigateMigrate}
                                    className="font-bold underline hover:text-emerald-700 dark:hover:text-emerald-100"
                                  >
                                    Migrate more →
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ) : v1EligibleTotal > 0 ? (
                          <div className="rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/35 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
                            <div className="font-bold flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Eligible to Pre-Register · {v1EligibleTotal} legacy V1/XPLOT NFT(s) detected</span>
                            </div>
                            <div className="text-[11px]">
                              You can pre-register now! Remember to migrate your legacy NFTs before Friday 13:00 Paris (12:00 UTC) so your Space Farm scores on Day 1.
                            </div>
                            {onNavigateMigrate && (
                              <button
                                onClick={onNavigateMigrate}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 underline"
                              >
                                <span>Migrate my legacy NFTs now</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 px-3 py-2 text-xs text-rose-900 dark:text-rose-200 space-y-1">
                            <div className="font-bold flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>0 eligible V1/XPLOT or Farmers Universe NFTs detected</span>
                            </div>
                            <div className="text-[11px]">
                              Pre-registration requires at least 1 eligible legacy V1 / XPLOT NFT or 1 Farmers Universe NFT on this <span className="font-mono">xch1</span> address.
                            </div>
                            <div className="text-[11px] text-rose-800/90 dark:text-rose-200/85 pt-0.5 border-t border-rose-200/70 dark:border-rose-500/25">
                              <strong>Sage Wallet HD tip:</strong> if your NFTs don&apos;t show up here, they may sit on an older receive address of the same wallet. Check an NFT&apos;s owner <span className="font-mono">xch1</span> address on MintGarden or consolidate your NFTs onto this main registered address.
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button
                      onClick={onConnectWallet}
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20 transition"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>Connect Sage Wallet to Register & Play</span>
                    </button>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={lookupWallet}
                        onChange={(e) => setLookupWallet(e.target.value)}
                        placeholder="Or inspect any xch1... wallet (read-only)"
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 dark:bg-space-950 border border-slate-200 dark:border-white/10 text-xs font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {walletConnected && walletAddress && (
                <button
                  onClick={handleRegister}
                  disabled={
                    busyAction === "register" ||
                    (!playerData?.registered && hasFleetChecked && !isEligibleToRegister)
                  }
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 disabled:opacity-50 text-white dark:text-space-950 font-black text-sm shadow-md shadow-orange-500/20 transition"
                >
                  {busyAction === "register"
                    ? "Waiting for Sage Wallet signature..."
                    : playerData?.registered
                      ? "Re-Verify & Sync My Fleet (0 XCH)"
                      : hasFleetChecked && !isEligibleToRegister
                        ? "Requires ≥ 1 V1/XPLOT or Farmers Universe NFT"
                        : "Sign & Pre-Register for Chapter 1 (0 XCH)"}
                </button>
              )}
            </div>
          </div>

          {/* Player Fleet, Hull Condition, Silos & 3 Postures (when wallet selected) */}
          {activeWallet && /^xch1[0-9a-z]{58}$/.test(activeWallet) && playerData && (
            <div className="space-y-5">
              {/* Commander Profile (Display Name & Owned NFT Avatar) */}
              {playerData.registered && (
                <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {playerData.player?.avatar_uri ? (
                        <img
                          src={resolveAssetImage(playerData.player.avatar_uri)}
                          alt={playerData.player?.display_name || "Commander Avatar"}
                          className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-emerald-400/70 shadow-sm shrink-0 bg-slate-100 dark:bg-space-950"
                        />
                      ) : (
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
                          <User className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Commander Profile
                        </div>
                        <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                          {playerData.player?.display_name || "Unnamed Commander"}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {activeWallet.slice(0, 12)}...{activeWallet.slice(-8)}
                        </div>
                      </div>
                    </div>

                    {walletConnected && walletAddress?.toLowerCase() === activeWallet && (
                      <button
                        type="button"
                        onClick={() => setProfileEditorOpen((prev) => !prev)}
                        className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:text-emerald-200 text-xs font-bold transition touch-manipulation"
                      >
                        {profileEditorOpen ? "Close Editor" : "Customize Name & Avatar"}
                      </button>
                    )}
                  </div>

                  {profileEditorOpen && walletConnected && walletAddress?.toLowerCase() === activeWallet && (
                    <form
                      onSubmit={handleSaveProfile}
                      className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            Commander Name (public on Leaderboard)
                          </label>
                          <span className="text-[11px] font-mono text-slate-400">
                            {profileName.trim().length}/24
                          </span>
                        </div>
                        <div className="relative">
                          <input
                            type="text"
                            maxLength={24}
                            value={profileName}
                            onChange={(e) => setProfileName(e.target.value)}
                            placeholder="e.g. AstroSam, OrbitKing (2-24 chars, optional)"
                            className="w-full px-3.5 py-2.5 pr-9 rounded-xl bg-slate-50 dark:bg-space-950 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
                          />
                          {profileName && (
                            <button
                              type="button"
                              onClick={() => setProfileName("")}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                              aria-label="Clear display name"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Letters, numbers, spaces, _, -, and dots only. Leave blank to show your masked Chia address.
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            Avatar (pick from your owned Farmers Universe NFTs)
                          </label>
                          {profileAvatarId && (
                            <button
                              type="button"
                              onClick={() => setProfileAvatarId("")}
                              className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400"
                            >
                              Remove avatar
                            </button>
                          )}
                        </div>

                        {(playerData.fleet?.owned_nfts || []).length > 0 ? (
                          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 max-h-56 overflow-y-auto pr-1">
                            {(playerData.fleet.owned_nfts || []).map((nft) => {
                              const selected =
                                String(profileAvatarId || "").toLowerCase() ===
                                String(nft.encoded_id || "").toLowerCase();
                              return (
                                <button
                                  key={nft.encoded_id}
                                  type="button"
                                  onClick={() =>
                                    setProfileAvatarId(selected ? "" : nft.encoded_id)
                                  }
                                  className={`group relative rounded-xl overflow-hidden border-2 text-left transition touch-manipulation ${
                                    selected
                                      ? "border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/15"
                                      : "border-slate-200 dark:border-white/10 hover:border-emerald-400/60 bg-slate-50 dark:bg-space-950"
                                  }`}
                                  title={nft.name}
                                >
                                  <div className="aspect-square w-full overflow-hidden bg-slate-100 dark:bg-space-950">
                                    <img
                                      src={resolveAssetImage(nft.image_uri)}
                                      alt={nft.name}
                                      loading="lazy"
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  {selected && (
                                    <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                                      <Check className="w-3 h-3" />
                                    </span>
                                  )}
                                  <div className="px-1.5 py-1 text-[10px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                                    {nft.name}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-slate-50 dark:bg-space-950 border border-dashed border-slate-300 dark:border-white/15 px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
                            No Farmers Universe Actor or Expedition Gear NFTs detected in this wallet yet. You can still set a Commander Name now and pick an NFT avatar as soon as you migrate!
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={busyAction === "profile"}
                          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 disabled:opacity-50 text-white dark:text-space-950 font-bold text-xs sm:text-sm shadow-sm shadow-emerald-500/20 transition touch-manipulation"
                        >
                          {busyAction === "profile"
                            ? "Waiting for Sage Wallet signature..."
                            : "Save Profile (Sign in Sage · 0 XCH)"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileName(playerData.player?.display_name || "");
                            setProfileAvatarId(playerData.player?.avatar_nft_id || "");
                            setProfileEditorOpen(false);
                          }}
                          className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-300 text-xs font-semibold transition"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* Detected Fleet + Auto-Equipped Expedition Gear */}
              <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-5 h-5 text-emerald-500" />
                    <span>Detected Orbital Fleet & Equipped Gear</span>
                  </h3>
                  <div className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    Full Sets: {displayProj?.fleet?.fullSets ?? 0} · Duos:{" "}
                    {(displayProj?.fleet?.duoAuto ?? 0) + (displayProj?.fleet?.duoManual ?? 0)}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { key: "astro_plot", label: "Astro-Plots", pts: "100 pts · 14 BIO" },
                    { key: "astro_rover", label: "Astro-Rovers", pts: "120 pts · 10 ENG" },
                    { key: "space_farmer", label: "Space-Farmers", pts: "250 pts · 6E / 4B" },
                    { key: "capsule", label: "Escape Capsules", pts: "25 pts · 1E / 1B" },
                  ].map((c) => {
                    const owned = playerData.fleet?.total_owned?.[c.key] ?? 0;
                    const elig = playerData.fleet?.eligible?.[c.key] ?? 0;
                    return (
                      <div
                        key={c.key}
                        className="rounded-2xl bg-slate-50 dark:bg-space-950 border border-slate-200/80 dark:border-white/10 p-3.5"
                      >
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-200">{c.label}</div>
                        <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1">
                          {owned}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {elig < owned ? `${elig} eligible (24h cooldown)` : c.pts}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Auto-Equipped Gear strip */}
                <div className="rounded-2xl bg-slate-50/90 dark:bg-space-950/70 border border-slate-200/70 dark:border-white/10 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      Auto-Equipped Expedition Gear (max 1 per Full Set)
                    </span>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {(displayProj?.equippedGear || []).length} / {displayProj?.fleet?.fullSets ?? 0} slots active
                    </span>
                  </div>
                  {(displayProj?.equippedGear || []).length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {displayProj.equippedGear.map((g, idx) => (
                        <div
                          key={g.launcher_id || idx}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-2 ${
                            RARITY_STYLES[g.rarity]?.badge || RARITY_STYLES.Common.badge
                          }`}
                        >
                          <span>{g.name || g.item_id}</span>
                          <span className="font-mono">+{Math.round(g.bonus * 100)}%</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      No Expedition Gear equipped yet. Hold Expedition Gear NFTs in your wallet (or loot them in Exploration posture) to automatically boost your Full Sets by +15%, +25%, or +35%.
                    </div>
                  )}
                </div>
              </div>

              {/* Hull Condition + Silos 7 Days + Balances */}
              <div className="grid lg:grid-cols-2 gap-5">
                {/* Hull Condition & Quick Repair */}
                <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Wrench className="w-5 h-5 text-amber-500" />
                      <span>Hull Condition & Quick Repair</span>
                    </h3>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-black font-mono ${
                        hullGreen
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                      }`}
                    >
                      {hull}% · {hullGreen ? "100% Efficiency" : `${hull}% Efficiency`}
                    </span>
                  </div>

                  <div className="w-full h-3.5 rounded-full bg-slate-200 dark:bg-space-950 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        hull >= 80
                          ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                          : hull >= 50
                            ? "bg-gradient-to-r from-amber-500 to-orange-400"
                            : "bg-gradient-to-r from-rose-600 to-rose-400"
                      }`}
                      style={{ width: `${hull}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Green zone is 80%–100% (zero efficiency penalty). Run 4 days of Production (100→80%) then 1 day of free Maintenance (80→100%), or use Quick Repair anytime.
                  </p>

                  {player && hull < 100 && walletConnected && walletAddress === activeWallet ? (
                    <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                      <button
                        onClick={() => handleQuickRepair("resources")}
                        disabled={busyAction.startsWith("repair:")}
                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold transition"
                      >
                        Repair ({playerData.repair_cost?.engCost} $ENG + {playerData.repair_cost?.bioCost} $BIO)
                      </button>
                      <button
                        onClick={() => handleQuickRepair("cred")}
                        disabled={busyAction.startsWith("repair:")}
                        className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-white dark:text-space-950 text-xs font-bold transition"
                      >
                        Repair ({playerData.repair_cost?.credCost} $CRED)
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Hull integrity is at 100% — optimal orbital readiness.
                    </div>
                  )}
                </div>

                {/* Off-Chain Vault & 7-Day Production Silos */}
                <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Coins className="w-5 h-5 text-emerald-500" />
                      <span>Resources & 7-Day Silos</span>
                    </h3>
                    <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {(player?.cred_balance ?? 0).toFixed(2)} $CRED
                    </span>
                  </div>

                  {/* $ENG Silo */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-sky-700 dark:text-cyan-300 inline-flex items-center gap-1">
                        <BatteryCharging className="w-3.5 h-3.5" /> $ENG Silo
                      </span>
                      <span className="font-mono text-slate-700 dark:text-slate-200">
                        {player?.eng_silo ?? 0} / {displayProj?.siloCapEng ?? 0} (+{displayProj?.engPotential ?? 0}/day)
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-space-950 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-sky-500 to-cyan-400"
                        style={{
                          width: `${
                            displayProj?.siloCapEng
                              ? Math.min(100, ((player?.eng_silo || 0) / displayProj.siloCapEng) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* $BIO Silo */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                        <Sprout className="w-3.5 h-3.5" /> $BIO Silo
                      </span>
                      <span className="font-mono text-slate-700 dark:text-slate-200">
                        {player?.bio_silo ?? 0} / {displayProj?.siloCapBio ?? 0} (+{displayProj?.bioPotential ?? 0}/day)
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-space-950 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-lime-400"
                        style={{
                          width: `${
                            displayProj?.siloCapBio
                              ? Math.min(100, ((player?.bio_silo || 0) / displayProj.siloCapBio) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Projected Score:{" "}
                      <strong className="font-mono text-slate-900 dark:text-white">
                        {(displayProj?.scoreFinal ?? 0).toLocaleString()} pts
                      </strong>
                    </span>
                    <span>
                      Exploration Pity:{" "}
                      <strong className="font-mono text-sky-700 dark:text-cyan-300">
                        {player?.exploration_pity ?? 0} / 14
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* 3 Postures Selector */}
              <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Daily Fleet Posture
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Switch anytime between random snapshots
                  </span>
                </div>

                <div className="grid md:grid-cols-3 gap-3.5">
                  {POSTURE_CARDS.map((p) => {
                    const Icon = p.icon;
                    const selected = (player?.posture || "production") === p.key;
                    return (
                      <button
                        key={p.key}
                        type="button"
                        disabled={!playerData?.registered || !walletConnected || busyAction.startsWith("posture:")}
                        onClick={() => handlePostureChange(p.key)}
                        className={`text-left rounded-2xl p-4 border transition flex flex-col justify-between gap-3 ${
                          selected
                            ? "bg-emerald-50/90 border-emerald-400 ring-2 ring-emerald-400/30 dark:bg-emerald-500/15 dark:border-emerald-400"
                            : "bg-slate-50/80 border-slate-200 hover:border-slate-300 dark:bg-space-950/70 dark:border-white/10 dark:hover:border-white/25"
                        } disabled:cursor-default`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-slate-900 dark:text-white inline-flex items-center gap-2">
                              <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              {p.title}
                            </span>
                            {selected && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                            <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
                              {p.credText}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
                              {p.resText}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
                              {p.hullDelta}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                            {p.perk}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Expedition Gear Loot Vault (0-XCH On-Chain Claim) */}
              <div className="rounded-2xl sm:rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50/60 via-white to-emerald-50/40 dark:border-amber-400/25 dark:from-space-900 dark:via-space-900 dark:to-amber-950/20 p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Gift className="w-5 h-5 text-amber-500" />
                    <span>Expedition Gear Loot Vault (0 XCH Claim)</span>
                  </h3>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200">
                    Private Sage Offer · 0 XCH Cost
                  </span>
                </div>

                {(playerData.loot_vouchers || []).length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    No Exploration loot dropped yet. Switch your posture to <span className="font-bold">Exploration</span> during Chapter 1 for a daily chance (with a guaranteed 14-day pity) to win one of the 104 Expedition Gear NFTs — each looted NFT appears here for instant <span className="font-bold text-emerald-700 dark:text-emerald-300">0 XCH on-chain claim</span> via a private Sage Wallet Chia Offer (you only pay your own Chia network fee).
                  </p>
                ) : (
                  <div className="grid md:grid-cols-2 gap-4">
                    {(playerData.loot_vouchers || []).map((v) => {
                      const style = RARITY_STYLES[v.rarity] || RARITY_STYLES.Common;
                      const offerEntry = claimOffers[v.id];
                      const offerRemSec = offerEntry?.expires_at ? Math.max(0, offerEntry.expires_at - nowSec) : 0;
                      const offerValid = Boolean(offerEntry?.offer && offerRemSec > 0);
                      const isClaimed = v.status === "claimed";
                      return (
                        <div
                          key={v.id}
                          className={`rounded-2xl border bg-white/95 dark:bg-space-950/85 p-4 space-y-3 shadow-sm ${style.ring}`}
                        >
                          <div className="flex items-start gap-3">
                            {v.image_uri && (
                              <img
                                src={resolveAssetImage(v.image_uri)}
                                alt={v.gear_name || v.item_id}
                                className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"
                                loading="lazy"
                              />
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${style.badge}`}>
                                  {v.rarity} {v.yield_bonus_pct ? `+${v.yield_bonus_pct}%` : ""}
                                </span>
                                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                  {v.day_date}
                                </span>
                              </div>
                              <div className="font-black text-sm text-slate-900 dark:text-white truncate">
                                {v.gear_name || v.item_id}
                              </div>
                              {v.gear_encoded_id && (
                                <a
                                  href={`https://mintgarden.io/nfts/${v.gear_encoded_id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-mono text-sky-600 dark:text-cyan-300 hover:underline"
                                >
                                  <span>{v.gear_encoded_id.slice(0, 14)}…{v.gear_encoded_id.slice(-6)}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          {isClaimed ? (
                            <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                              <span className="inline-flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Claimed On-Chain</span>
                              </span>
                              <span className="text-[11px] font-normal">Auto-equips after 24h cooldown</span>
                            </div>
                          ) : !offerValid ? (
                            <div className="space-y-2">
                              <button
                                type="button"
                                disabled={!walletConnected || busyAction === `claim:${v.id}`}
                                onClick={() => handleGenerateClaimOffer(v)}
                                className="w-full py-2.5 px-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 disabled:opacity-50 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition"
                              >
                                <Gift className="w-4 h-4" />
                                <span>
                                  {busyAction === `claim:${v.id}`
                                    ? "Signing & preparing 0-XCH offer..."
                                    : walletConnected
                                      ? "Claim On-Chain (0 XCH Chia Offer)"
                                      : "Connect Sage Wallet to Claim"}
                                </span>
                              </button>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                Generates a private 0-XCH Chia Offer valid 40 min (never posted on Dexie). You only pay your Chia network fee in Sage.
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2.5 rounded-xl bg-slate-50 dark:bg-space-900 border border-emerald-300/70 dark:border-emerald-500/35 p-3">
                              <div className="flex items-center justify-between text-[11px] font-semibold">
                                <span className="text-emerald-700 dark:text-emerald-300">Private 0-XCH Offer Ready</span>
                                <span className="font-mono text-amber-700 dark:text-amber-300">
                                  Expires in {Math.floor(offerRemSec / 60)}m {String(offerRemSec % 60).padStart(2, "0")}s
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={busyAction === `take:${v.id}`}
                                  onClick={() => handleAcceptClaimInSage(v)}
                                  className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
                                >
                                  <Wallet className="w-3.5 h-3.5" />
                                  <span>{busyAction === `take:${v.id}` ? "Waiting for Sage..." : "Accept in Sage (0 XCH)"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopyClaimOffer(v.id)}
                                  className="py-2 px-3 rounded-xl bg-white dark:bg-space-950 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 hover:border-emerald-400 transition"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>{offerEntry.copied ? "Copied!" : "Copy Offer"}</span>
                                </button>
                              </div>
                              <button
                                type="button"
                                disabled={busyAction === `verify:${v.id}`}
                                onClick={() => handleVerifyClaim(v)}
                                className="w-full py-1.5 px-3 rounded-lg bg-amber-100/80 dark:bg-amber-500/15 hover:bg-amber-200/80 dark:hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 transition"
                              >
                                <RefreshCw className={`w-3 h-3 ${busyAction === `verify:${v.id}` ? "animate-spin" : ""}`} />
                                <span>{busyAction === `verify:${v.id}` ? "Checking Chia blockchain..." : "Verify On-Chain Claim"}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Interactive Chapter 1 Yield & Gear Simulator */}
          <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calculator className="w-5 h-5 text-emerald-500" />
                <span>Chapter 1 Fleet & Gear Yield Simulator</span>
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Includes anti-whale tiers, targeted weather & auto-equipped gear
              </span>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: "plots", label: "Astro-Plots" },
                  { key: "rovers", label: "Astro-Rovers" },
                  { key: "farmers", label: "Space-Farmers" },
                  { key: "capsules", label: "Escape Capsules" },
                  { key: "epicGear", label: "Epic Gear (+35%)" },
                  { key: "rareGear", label: "Rare Gear (+25%)" },
                  { key: "commonGear", label: "Common Gear (+15%)" },
                ].map((f) => (
                  <label
                    key={f.key}
                    className="rounded-xl bg-slate-50 dark:bg-space-950 border border-slate-200 dark:border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                      {f.label}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={sim[f.key]}
                      onChange={(e) =>
                        setSim((prev) => ({ ...prev, [f.key]: Math.max(0, Number(e.target.value) || 0) }))
                      }
                      className="w-16 px-2 py-1 rounded-lg bg-white dark:bg-space-900 border border-slate-200 dark:border-white/10 text-right font-mono text-xs text-slate-900 dark:text-white"
                    />
                  </label>
                ))}
              </div>

              <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 dark:bg-space-950 dark:border-emerald-500/30 p-5 flex flex-col justify-between space-y-3">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Assembled Full Sets</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {simOut.fullSets} sets ({simOut.equippedCount} gear equipped)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Daily $ENG Production</span>
                    <span className="font-mono font-bold text-sky-700 dark:text-cyan-300">
                      +{simOut.eng} $ENG / day
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Daily $BIO Production</span>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      +{simOut.bio} $BIO / day
                    </span>
                  </div>
                </div>
                <div className="pt-3 border-t border-emerald-200 dark:border-white/10 flex items-baseline justify-between">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Projected Daily Score
                  </span>
                  <span className="text-3xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                    {simOut.score.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 2: EXPEDITION GEAR GALLERY (15 DESIGNS / 104 NFTS)        */}
      {/* ================================================================= */}
      {subTab === "gear" && (
        <div className="space-y-5">
          <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <span>Farmers Universe — Expedition Gear</span>
              </h3>
              <span className="px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 text-xs font-bold">
                104 Limited On-Chain Relics & Gear
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Independent official Chia collection minted under the verified Farmers Universe DID. Equip up to 1 Expedition Gear NFT per active Full Set (automatically assigned highest bonus first) to permanently boost both your $CRED score and $ENG/$BIO harvests. Earned exclusively through Exploration loot and Rescue Expeditions.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold">
              <span className="px-3 py-1 rounded-xl border bg-gradient-to-r from-amber-500/20 to-violet-500/20 border-amber-400/50 text-amber-800 dark:text-amber-300">
                Epic (+35%): 2 designs × 2 editions = 4 NFTs
              </span>
              <span className="px-3 py-1 rounded-xl border bg-cyan-500/15 border-cyan-400/40 text-cyan-800 dark:text-cyan-300">
                Rare (+25%): 5 designs × 4 editions = 20 NFTs
              </span>
              <span className="px-3 py-1 rounded-xl border bg-emerald-500/15 border-emerald-400/40 text-emerald-800 dark:text-emerald-300">
                Common (+15%): 8 designs × 10 editions = 80 NFTs
              </span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {gearItems.map((item) => {
              const st = RARITY_STYLES[item.rarity] || RARITY_STYLES.Common;
              return (
                <div
                  key={item.item_id}
                  className={`rounded-2xl border bg-white/95 dark:bg-space-900/85 overflow-hidden shadow-md flex flex-col ${st.ring}`}
                >
                  <div className={`relative aspect-square bg-gradient-to-b ${st.glow} overflow-hidden`}>
                    <img
                      src={resolveAssetImage(item.image_uri)}
                      alt={item.name}
                      loading="lazy"
                      className="w-full h-full object-cover hover:scale-105 transition duration-500"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-1 rounded-lg border backdrop-blur-md text-[11px] font-black uppercase tracking-wide ${st.badge} bg-white/85 dark:bg-space-950/80`}
                      >
                        {item.rarity} · +{item.yield_bonus_pct}%
                      </span>
                    </div>
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-mono font-bold backdrop-blur-md">
                      {item.available_count}/{item.edition_total} in vault
                    </div>
                  </div>
                  <div className="p-4 space-y-1.5 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="font-black text-slate-900 dark:text-white text-base">
                        {item.name}
                      </h4>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Origin Sector: {item.origin_sector}
                      </div>
                    </div>
                    <div className="pt-2 mt-2 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Crew Bonus</span>
                      <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                        +{item.yield_bonus_pct}% Yield
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 3: LEADERBOARD                                            */}
      {/* ================================================================= */}
      {subTab === "leaderboard" && (
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>Chapter 1 Commanders Leaderboard</span>
            </h3>
            <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
              {isPreLaunch ? "Pre-Launch Roster" : `Day ${chapter?.current_day || 0} / ${chapter?.duration_days || 30}`}
            </span>
          </div>

          {leaderboard.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 dark:bg-space-950 border border-dashed border-slate-300 dark:border-white/15 p-8 text-center space-y-2">
              <Rocket className="w-8 h-8 text-emerald-500 mx-auto" />
              <div className="font-bold text-slate-900 dark:text-white">
                No Commanders registered yet
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Be the first Commander to sign in with Sage Wallet in Mission Control and claim Rank #1 ahead of Chapter 1 launch!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] uppercase text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3">#</th>
                    <th className="py-2.5 pr-3">Commander</th>
                    <th className="py-2.5 pr-3">Full Sets</th>
                    <th className="py-2.5 pr-3">Gear</th>
                    <th className="py-2.5 pr-3">Posture</th>
                    <th className="py-2.5 pr-3">Hull</th>
                    <th className="py-2.5 pr-3 text-right">Last Score</th>
                    <th className="py-2.5 text-right">Total $CRED</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {leaderboard.map((row) => (
                    <tr key={row.wallet_address} className="hover:bg-slate-50/70 dark:hover:bg-white/5">
                      <td className="py-3 pr-3 font-mono font-bold text-slate-500">#{row.rank}</td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5 min-w-[140px]">
                          {row.avatar_uri ? (
                            <img
                              src={resolveAssetImage(row.avatar_uri)}
                              alt={row.display_name || row.wallet_masked}
                              loading="lazy"
                              className="w-8 h-8 rounded-xl object-cover border border-emerald-400/60 shrink-0 bg-slate-100 dark:bg-space-950"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-400 shrink-0">
                              <User className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            {row.display_name ? (
                              <>
                                <div className="font-bold text-slate-900 dark:text-white truncate">
                                  {row.display_name}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400 truncate">
                                  {row.wallet_masked}
                                </div>
                              </>
                            ) : (
                              <div className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                                {row.wallet_masked}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-mono">{row.full_sets}</td>
                      <td className="py-3 pr-3 font-mono">{row.gear_count}</td>
                      <td className="py-3 pr-3 capitalize">{row.posture}</td>
                      <td className="py-3 pr-3 font-mono">{row.hull_condition}%</td>
                      <td className="py-3 pr-3 text-right font-mono">{row.last_score.toLocaleString()}</td>
                      <td className="py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {row.total_cred_earned.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
