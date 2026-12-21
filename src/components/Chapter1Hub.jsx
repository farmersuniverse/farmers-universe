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
  Flame,
  BarChart3,
} from "lucide-react";
import { API_BASE_URL, resolveAssetImage } from "../lib/config.js";
import { signCommanderMessage, takeOfferInSage } from "../lib/sageWallet.js";
import { useI18n } from "../lib/i18n.jsx";
import OrbitalForgeTab from "./OrbitalForgeTab.jsx";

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
    titleZh: "生产模式",
    icon: Rocket,
    accent: "emerald",
    hullDelta: "-5% Hull / day",
    hullDeltaZh: "-5% 船体耐久 / 天",
    resText: "100% $ENG & $BIO",
    resTextZh: "100% $ENG 与 $BIO",
    credText: "100% $CRED Score",
    credTextZh: "100% $CRED 积分",
    perk: "Maximum harvest output on favorable weather days.",
    perkZh: "在有利天气日获取最高产出收益。",
  },
  {
    key: "exploration",
    title: "Exploration",
    titleZh: "探索模式",
    icon: Compass,
    accent: "sky",
    hullDelta: "-8% Hull / day",
    hullDeltaZh: "-8% 船体耐久 / 天",
    resText: "50% $ENG & $BIO",
    resTextZh: "50% $ENG 与 $BIO",
    credText: "50% $CRED Score",
    credTextZh: "50% $CRED 积分",
    perk: "Daily chance to loot an Expedition Gear NFT (14-day pity), claimable on-chain at 0 XCH via Sage Wallet.",
    perkZh: "每日有机会掉落 Expedition Gear NFT（14 天保底），可通过 Sage Wallet 0 XCH 链上领取。",
  },
  {
    key: "maintenance",
    title: "Maintenance",
    titleZh: "维护模式",
    icon: Wrench,
    accent: "amber",
    hullDelta: "+20% Hull / day",
    hullDeltaZh: "+20% 船体耐久 / 天",
    resText: "0% $ENG & $BIO",
    resTextZh: "0% $ENG 与 $BIO",
    credText: "25% $CRED Score",
    credTextZh: "25% $CRED 积分",
    perk: "Free hull restoration back up to 100% on off-weather days.",
    perkZh: "在非加成天气日免费将船体状态恢复至 100%。",
  },
  {
    key: "mission",
    title: "Orbital Mission",
    titleZh: "轨道锻造任务",
    icon: Flame,
    accent: "purple",
    hullDelta: "-5% Hull / day",
    hullDeltaZh: "-5% 船体耐久 / 天",
    resText: "0% $ENG & $BIO",
    resTextZh: "0% $ENG 与 $BIO",
    credText: "0% $CRED · +10 Dust/Set",
    credTextZh: "0% $CRED · +10 星尘/套",
    perk: "Advances your active Orbital Forge mission by +1 day and generates Starlight Dust (Full Sets only) to discount Forged NFTs down to 0.01 XCH.",
    perkZh: "推进当前轨道锻造任务 +1 天，完整套装额外产出星尘，将动态锻造 NFT 价格降至 0.01 XCH。",
  },
];

function translateWeatherName(weather, tr) {
  if (!weather) return tr("Cosmic Harmony", "宇宙谐振");
  const key = String(weather.key || "").toLowerCase();
  const name = weather.name || "";
  if (key === "solar_flare" || name === "Solar Flare Boost") {
    return tr(name || "Solar Flare Boost", "太阳耀斑增幅");
  }
  if (key === "ion_storm" || name === "Ion Storm Harvest") {
    return tr(name || "Ion Storm Harvest", "离子风暴丰收");
  }
  if (key === "zero_g_bloom" || name === "Zero-G Bloom") {
    return tr(name || "Zero-G Bloom", "零重力绽放");
  }
  if (key === "cosmic_harmony" || name === "Cosmic Harmony") {
    return tr(name || "Cosmic Harmony", "宇宙谐振");
  }
  if (key === "meteor_shower" || name === "Meteor Shower") {
    return tr(name || "Meteor Shower", "流星雨");
  }
  if (key === "radiation_storm" || name === "Radiation Storm") {
    return tr(name || "Radiation Storm", "辐射风暴");
  }
  if (key === "emp_blackout" || name === "EMP Blackout") {
    return tr(name || "EMP Blackout", "EMP 电磁断电");
  }
  if (key === "parasite_swarm" || name === "Parasite Swarm") {
    return tr(name || "Parasite Swarm", "寄生体群袭");
  }
  return name || tr("Cosmic Harmony", "宇宙谐振");
}

function translateWeatherSummary(weather, tr) {
  const key = String(weather?.key || "").toLowerCase();
  if (key === "solar_flare") {
    return tr("+25% base points & $BIO on Astro-Plots.", "Astro-Plot 基础积分与 $BIO +25%。");
  }
  if (key === "ion_storm") {
    return tr("+25% base points & $ENG on Astro-Rovers.", "Astro-Rover 基础积分与 $ENG +25%。");
  }
  if (key === "zero_g_bloom") {
    return tr("+25% base points & $ENG/$BIO on Space-Farmers.", "Space-Farmer 基础积分与 $ENG/$BIO +25%。");
  }
  if (key === "cosmic_harmony") {
    return tr("+15% base points & $ENG/$BIO across the entire fleet.", "全舰队基础积分与 $ENG/$BIO +15%。");
  }
  if (key === "meteor_shower") {
    return tr(
      "Hull wear x2 outside shelter (Production -10%, Exploration -16%). Maintenance stays safe (+20%).",
      "避难所外船体损耗翻倍（生产 -10%，探索 -16%）；维护模式安全不受伤（+20%）。"
    );
  }
  if (key === "radiation_storm") {
    return tr(
      "-20% base points & $ENG/$BIO fleet-wide, but Exploration loot chance x1.5 (+50%).",
      "全舰队基础积分与 $ENG/$BIO -20%，但探索模式战利品掉落率 ×1.5（+50%）。"
    );
  }
  if (key === "emp_blackout") {
    return tr(
      "Plots & Rovers -25%, Full Set & Duo bonuses halved (x0.5), Space-Farmers +15%.",
      "Astro-Plot 与 Astro-Rover -25%，套装/双人协同加成减半，但 Space-Farmer +15%。"
    );
  }
  if (key === "parasite_swarm") {
    return tr(
      "-35% $ENG/$BIO harvest; Exploration loot halved & -12% hull. Production holds 100% $CRED score.",
      "$ENG/$BIO 产出 -35%；探索掉落率减半且船体 -12%。生产模式保持 100% $CRED 积分。"
    );
  }
  return weather?.summary || "";
}

function formatWeatherShortBadge(w, tr) {
  const key = String(w?.key || "").toLowerCase();
  if (key === "meteor_shower") return tr("Hull ×2", "损耗×2");
  if (key === "radiation_storm") return tr("-20% · Loot×1.5", "-20%·爆率×1.5");
  if (key === "emp_blackout") return tr("EMP · SF+15%", "EMP·农夫+15%");
  if (key === "parasite_swarm") return tr("-35% Res", "资源-35%");
  return `×${w?.multiplier ?? 1.15}`;
}

function translateBonusCategory(cat, tr) {
  const normalized = String(cat || "all").toLowerCase();
  if (normalized === "all") return tr("all", "全部");
  if (normalized === "astro_plot") return tr("astro plot", "Astro-Plot");
  if (normalized === "astro_rover") return tr("astro rover", "Astro-Rover");
  if (normalized === "space_farmer") return tr("space farmer", "Space-Farmer");
  if (normalized === "capsule") return tr("capsule", "Escape Capsule");
  if (normalized === "hull") return tr("hull wear", "船体损耗");
  if (normalized === "mixed") return tr("mixed", "混合影响");
  if (normalized === "resources") return tr("resources & exploration", "资源与探索");
  return normalized.replace("_", " ");
}

function translateRarity(rarity, tr) {
  if (rarity === "Epic") return tr("Epic", "史诗");
  if (rarity === "Rare") return tr("Rare", "稀有");
  if (rarity === "Common") return tr("Common", "普通");
  return rarity || "";
}

function translatePosture(posture, tr) {
  const key = String(posture || "").toLowerCase();
  if (key === "production") return tr("Production", "生产模式");
  if (key === "exploration") return tr("Exploration", "探索模式");
  if (key === "maintenance") return tr("Maintenance", "维护模式");
  if (key === "mission") return tr("Orbital Mission", "轨道锻造任务");
  return posture || "";
}

function translateChapterTitle(title, tr) {
  if (!title || title === "Chapter 1 — First Orbit") {
    return tr("Chapter 1 — First Orbit", "第一章 — 初次入轨");
  }
  return title;
}

function computeSimScore({ plots, rovers, farmers, capsules, epicGear, rareGear, commonGear, weather }) {
  const S = Math.min(plots, rovers, farmers);
  const remP = plots - S;
  const remR = rovers - S;
  const remF = farmers - S;
  const dAuto = Math.min(remP, remR);
  const dMan = Math.min(remP - dAuto, remF);

  const mCat = (cat) => {
    if (!weather) return 1.0;
    const catMap = weather.category_multipliers || weather.categoryMultipliers;
    if (catMap && catMap[cat] != null) return Number(catMap[cat]);
    const bc = weather.bonus_category || weather.bonusCategory;
    if (bc === "all") return Number(weather.multiplier ?? 1.15);
    return bc === cat ? Number(weather.multiplier ?? 1.25) : 1.0;
  };
  const mP = mCat("astro_plot");
  const mR = mCat("astro_rover");
  const mF = mCat("space_farmer");
  const mC = mCat("capsule");
  const synM = Number(weather?.synergy_multiplier ?? weather?.synergyMult ?? 1.0);
  const resM = Number(weather?.resource_multiplier ?? weather?.resMult ?? 1.0);

  const gearList = [
    ...Array(epicGear).fill(0.35),
    ...Array(rareGear).fill(0.25),
    ...Array(commonGear).fill(0.15),
  ].slice(0, S);

  const oneSetPts = 100 * mP + 120 * mR + 250 * mF + 150 * synM;
  let setsScore = 0;
  for (let k = 1; k <= S; k++) {
    const w = k <= 5 ? 1 : k <= 15 ? 0.75 : k <= 30 ? 0.5 : 0.25;
    const g = gearList[k - 1] || 0;
    setsScore += w * oneSetPts * (1 + g);
  }
  const curW = S <= 5 ? 1 : S <= 15 ? 0.75 : S <= 30 ? 0.5 : 0.25;
  const offPts =
    (remP * 100 * mP + remR * 120 * mR + remF * 250 * mF + capsules * 25 * mC + (dAuto + dMan) * 50 * synM) * curW;

  const gearSum = gearList.reduce((a, b) => a + b, 0);
  const eng = Math.floor(
    (rovers * 10 * mR + farmers * 6 * mF + capsules * mC + (S * 4 + dAuto * 2 + dMan * 1) * synM + gearSum * (10 * mR + 6 * mF + 4 * synM)) * resM
  );
  const bio = Math.floor(
    (plots * 14 * mP + farmers * 4 * mF + capsules * mC + (S * 2 + dAuto * 2 + dMan * 2) * synM + gearSum * (14 * mP + 4 * mF + 2 * synM)) * resM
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
  const { isZh, tr } = useI18n();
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
  const [postureFeedback, setPostureFeedback] = useState(null);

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
      throw new Error(
        tr(
          "Connect your Sage Wallet first to sign this Commander action.",
          "请先连接您的 Sage Wallet 以签署此指挥官操作。"
        )
      );
    }
    const nonceResp = await fetch(`${API_BASE_URL}/api/chapter/nonce`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wallet_address: walletAddress, action }),
    });
    const nonceData = await nonceResp.json();
    if (!nonceResp.ok || !nonceData.nonce) {
      throw new Error(
        nonceData.error || tr("Could not create signing challenge.", "无法创建签名验证挑战。")
      );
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
      if (!resp.ok) throw new Error(data.error || tr("Registration failed.", "注册失败。"));
      const v1Left = data?.fleet?.v1_eligible?.total || 0;
      const v2Now = data?.fleet?.v2_total_owned || 0;
      setBannerMsg({
        type: "success",
        text:
          statusData?.chapter?.status === "pre_launch"
            ? v2Now === 0 && v1Left > 0
              ? tr(
                  `Commander wallet pre-registered! You have ${v1Left} legacy V1/XPLOT NFT(s) ready to migrate — migrate them before Friday Dec 4 · 13:00 Paris (12:00 UTC) so your Space Farm clears the 24h cooldown for Day 1!`,
                  `指挥官钱包已完成预注册！您有 ${v1Left} 个旧版 V1/XPLOT NFT 待迁移 — 请在 12 月 4 日周五巴黎时间 13:00（12:00 UTC）前完成迁移，以确保您的太空农场在首日通过 24 小时冷却期！`
                )
              : v1Left > 0
                ? tr(
                    `Commander wallet pre-registered! Your Space Farm is locked in for Saturday 13:00 Paris (12:00 UTC) — and you still have ${v1Left} legacy NFT(s) you can migrate to boost your daily $CRED and Expedition Gear odds.`,
                    `指挥官钱包已完成预注册！您的太空农场已锁定参与周六巴黎时间 13:00（12:00 UTC）的启动 — 您还有 ${v1Left} 个旧版 NFT 可迁移，以提升每日 $CRED 收益与 Expedition Gear 掉落概率。`
                  )
                : tr(
                    "Commander wallet pre-registered for Chapter 1! Your Space Farm & starting posture are locked in for Saturday Dec 5 · 13:00 Paris (12:00 UTC).",
                    "指挥官钱包已完成第一章预注册！您的太空农场与初始姿态已锁定，静待 12 月 5 日周六巴黎时间 13:00（12:00 UTC）开启。"
                  )
            : tr(
                "Commander wallet registered for Chapter 1! You will be included in the next daily random snapshot.",
                "指挥官钱包已完成第一章注册！您将被计入下一次每日随机快照。"
              ),
      });
      await Promise.all([fetchPublicData(), fetchPlayer(walletAddress, true)]);
    } catch (err) {
      setBannerMsg({
        type: "error",
        text: err?.message || tr("Wallet signature cancelled or failed.", "钱包签名已取消或失败。"),
      });
    } finally {
      setBusyAction("");
    }
  }

  async function handlePostureChange(newPosture) {
    if (!playerData?.registered) {
      const msg = tr(
        "Register your Commander wallet first before choosing a posture.",
        "请先注册您的指挥官钱包，再选择舰队姿态。"
      );
      setBannerMsg({ type: "error", text: msg });
      setPostureFeedback({ type: "error", text: msg });
      return;
    }
    if ((playerData?.player?.posture || "production") === newPosture) {
      return;
    }
    setBusyAction(`posture:${newPosture}`);
    setBannerMsg(null);
    setPostureFeedback(null);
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
      if (!resp.ok) throw new Error(data.error || tr("Failed to update posture.", "更新姿态失败。"));
      const okMsg = tr(
        `Posture switched to ${newPosture.toUpperCase()}!`,
        `姿态已切换为「${translatePosture(newPosture, tr)}」！`
      );
      setBannerMsg({ type: "success", text: okMsg });
      setPostureFeedback({ type: "success", text: okMsg });
      await Promise.all([fetchPlayer(walletAddress), fetchPublicData()]);
    } catch (err) {
      const errMsg = err?.message || tr("Could not change posture.", "无法切换姿态。");
      setBannerMsg({ type: "error", text: errMsg });
      setPostureFeedback({ type: "error", text: errMsg });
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
      if (!resp.ok) throw new Error(data.error || tr("Quick Repair failed.", "快速维修失败。"));
      setBannerMsg({
        type: "success",
        text: tr("Hull restored to 100% condition!", "船体状态已恢复至 100%！"),
      });
      await fetchPlayer(walletAddress);
    } catch (err) {
      setBannerMsg({
        type: "error",
        text: err?.message || tr("Quick Repair cancelled or failed.", "快速维修已取消或失败。"),
      });
    } finally {
      setBusyAction("");
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!playerData?.registered) {
      setBannerMsg({
        type: "error",
        text: tr(
          "Register your Commander wallet first before customizing your profile.",
          "请先注册您的指挥官钱包，再自定义个人资料。"
        ),
      });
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
      if (!resp.ok)
        throw new Error(data.error || tr("Failed to update Commander profile.", "更新指挥官资料失败。"));
      setBannerMsg({
        type: "success",
        text: data?.profile?.display_name
          ? tr(
              `Commander profile updated! You now appear as "${data.profile.display_name}" on the leaderboard.`,
              `指挥官资料已更新！您现在将在排行榜上显示为「${data.profile.display_name}」。`
            )
          : tr("Commander profile updated!", "指挥官资料已更新！"),
      });
      setProfileEditorOpen(false);
      await Promise.all([fetchPublicData(), fetchPlayer(walletAddress, true)]);
    } catch (err) {
      setBannerMsg({
        type: "error",
        text: err?.message || tr("Profile update cancelled or failed.", "资料更新已取消或失败。"),
      });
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
      if (!resp.ok)
        throw new Error(
          data.error || tr("Could not generate 0-XCH claim offer.", "无法生成 0 XCH 领取报价单（Offer）。")
        );
      if (data.already_claimed) {
        setBannerMsg({
          type: "success",
          text: tr(
            `${data.gear_name || "Expedition Gear"} is already claimed on-chain! Refreshing your fleet.`,
            `${data.gear_name || "Expedition Gear"} 已在链上领取！正在刷新您的舰队。`
          ),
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
        text: tr(
          `Private 0-XCH Chia Offer ready for ${data.gear_name || "your Expedition Gear"}! Click "Accept in Sage Wallet" (or copy the offer into Sage) within 40 minutes.`,
          `${data.gear_name || "您的 Expedition Gear"} 的专属 0 XCH Chia Offer 已生成！请在 40 分钟内点击「在 Sage 中接受（0 XCH）」（或复制报价单到 Sage Wallet）。`
        ),
      });
    } catch (err) {
      setBannerMsg({
        type: "error",
        text: err?.message || tr("Claim offer signature cancelled or failed.", "领取报价单签名已取消或失败。"),
      });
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
        text: tr(
          "Offer submitted in Sage Wallet! Wait ~30–60s for Chia block confirmation, then click Verify On-Chain Claim.",
          "报价单已在 Sage Wallet 提交！请等待约 30–60 秒 Chia 区块确认后，点击「验证链上领取」。"
        ),
      });
    } catch (err) {
      setBannerMsg({
        type: "error",
        text:
          err?.message ||
          tr(
            "Sage Wallet offer acceptance cancelled or failed. You can also copy the offer string manually.",
            "Sage Wallet 接受报价单已取消或失败。您也可以手动复制报价单字符串。"
          ),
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
      if (!resp.ok) throw new Error(data.error || tr("Verification failed.", "验证失败。"));
      if (data.claimed) {
        setClaimOffers((prev) => {
          const next = { ...prev };
          delete next[voucher.id];
          return next;
        });
        setBannerMsg({
          type: "success",
          text: tr(
            `${voucher.gear_name || "Expedition Gear"} confirmed on-chain in your wallet! It will auto-equip onto your Full Set after the 24h cooldown.`,
            `${voucher.gear_name || "Expedition Gear"} 已确认链上到账！通过 24 小时冷却期后将自动装备至您的 Full Set（完整套装）。`
          ),
        });
        await Promise.all([fetchPublicData(), fetchPlayer(activeWallet, true)]);
      } else {
        setBannerMsg({
          type: "error",
          text: tr(
            "Not confirmed on-chain yet. If you just accepted the offer in Sage Wallet, wait ~30–60s for the next Chia block and retry.",
            "链上尚未确认。如果您刚刚在 Sage Wallet 接受了报价单，请等待约 30–60 秒待下一个 Chia 区块出块后重试。"
          ),
        });
      }
    } catch (err) {
      setBannerMsg({
        type: "error",
        text: err?.message || tr("Could not verify on-chain claim.", "无法验证链上领取状态。"),
      });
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
                  ? tr("Pre-Launch · Registration Open", "预启动 · 开放注册")
                  : isActive
                    ? tr(
                        `Live · Day ${chapter.current_day} / ${chapter.duration_days}`,
                        `进行中 · 第 ${chapter.current_day} / ${chapter.duration_days} 天`
                      )
                    : tr("Chapter 1 Completed", "第一章已结束")}
              </span>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300">
                {tr("100% Soft-Staking · 0 XCH Entry", "100% 软质押 · 0 XCH 参与")}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {translateChapterTitle(chapter?.title, tr)}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {isPreLaunch
                ? tr(
                    "Welcome to Farmers Universe! Migrate your legacy NFTs to grow your Space Farm, pre-register your Commander wallet below, and pick your starting posture. Emissions, hull wear, and daily random snapshots start automatically on Saturday, Dec 5 at 13:00 Paris (12:00 UTC).",
                    "欢迎来到 Farmers Universe！先迁移您的旧版 NFT 扩建太空农场，在下方预注册您的指挥官钱包并选择初始姿态。产出发放、船体损耗与每日随机快照将于 12 月 5 日周六巴黎时间 13:00（12:00 UTC）自动开启。"
                  )
                : isActive
                  ? tr(
                      "Daily random snapshots are live! Adapt your posture to Chia on-chain weather, maintain your hull above 80%, equip Expedition Gear on your Full Sets, and earn your share of the fixed 1,000 $CRED daily pool.",
                      "每日随机快照现已上线！根据 Chia 链上天气调整姿态，保持船体状态在 80% 以上，为您的 Full Set（完整套装）装备 Expedition Gear，瓜分每日固定 1,000 $CRED 奖励池。"
                    )
                  : tr(
                      "Chapter 1 has concluded after 30 days of orbital farming. Final balances and Expedition Gear vouchers remain secured for Chapter 2.",
                      "经过 30 天的轨道耕作，第一章已圆满结束。最终余额与 Expedition Gear 凭证均已安全保留至第二章。"
                    )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="rounded-2xl bg-white/85 dark:bg-space-950/75 border border-slate-200/80 dark:border-white/10 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                {tr("Daily Pool", "每日奖励池")}
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {(chapter?.daily_cred_pool || 1000).toLocaleString()}
              </div>
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                {tr("$CRED / day", "$CRED / 天")}
              </div>
            </div>
            <div className="rounded-2xl bg-white/85 dark:bg-space-950/75 border border-slate-200/80 dark:border-white/10 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                {tr("Commanders", "指挥官")}
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-sky-600 dark:text-cyan-300">
                {chapter?.registered_commanders ?? 0}
              </div>
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                {tr("Registered", "已注册")}
              </div>
            </div>
            <div className="rounded-2xl bg-white/85 dark:bg-space-950/75 border border-slate-200/80 dark:border-white/10 p-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                {tr("Duration", "持续时长")}
              </div>
              <div className="text-lg sm:text-xl font-black font-mono text-amber-600 dark:text-amber-300">
                {tr(`${chapter?.duration_days || 30}d`, `${chapter?.duration_days || 30}天`)}
              </div>
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                {isPreLaunch
                  ? tr("Standby", "待命")
                  : tr(`Day ${chapter?.current_day || 0}`, `第 ${chapter?.current_day || 0} 天`)}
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
                  <span>{tr("Automatic Launch Countdown", "自动启动倒计时")}</span>
                </div>
                <div className="text-base sm:text-lg font-extrabold text-white">
                  {tr(
                    "Saturday, Dec 5 · 13:00 Paris (12:00 UTC)",
                    "12 月 5 日周六 · 巴黎时间 13:00（12:00 UTC）"
                  )}
                </div>
                <div className="text-xs text-slate-300">
                  {isZh ? (
                    <>
                      请在{" "}
                      <span className="font-bold text-amber-300">
                        12 月 4 日周五 · 巴黎时间 13:00（12:00 UTC）
                      </span>{" "}
                      前完成迁移，以确保首日通过 24 小时防借贷冷却期。
                    </>
                  ) : (
                    <>
                      Migrate before{" "}
                      <span className="font-bold text-amber-300">
                        Friday, Dec 4 · 13:00 Paris (12:00 UTC)
                      </span>{" "}
                      to clear the 24h anti-loan cooldown for Day 1.
                    </>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 shrink-0">
                {[
                  { key: "days", label: tr("Days", "天"), val: String(cdDays).padStart(2, "0") },
                  { key: "hours", label: tr("Hours", "时"), val: String(cdHours).padStart(2, "0") },
                  { key: "mins", label: tr("Min", "分"), val: String(cdMins).padStart(2, "0") },
                  { key: "secs", label: tr("Sec", "秒"), val: String(cdSecs).padStart(2, "0") },
                ].map((u) => (
                  <div
                    key={u.key}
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
                    <span>{tr("Step 1 · Migrate First", "第 1 步 · 先迁移资产")}</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black leading-snug">
                    {tr(
                      "Build a Bigger Space Farm, Aim for Exclusive Expedition Gear NFTs",
                      "扩建更大的太空农场，赢取限定 Expedition Gear NFT"
                    )}
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-50 leading-relaxed">
                    {isZh ? (
                      <>
                        请先迁移您的旧版 Plots、XPlots、Tractors 与 Farmers。您的太空农场与 Full Set（完整套装）规模越大，每日瓜分的{" "}
                        <span className="font-bold text-white">1,000 $CRED</span> 份额就越高，每日掉落{" "}
                        <span className="font-bold text-amber-200">104 件限定 Expedition Gear NFT</span>
                        （永久加成 +15% 至 +35%）的概率也越大。
                      </>
                    ) : (
                      <>
                        Migrate your legacy Plots, XPlots, Tractors &amp; Farmers first. The larger your Space Farm &amp; Full Sets, the bigger your daily share of{" "}
                        <span className="font-bold text-white">1,000 $CRED</span> and the higher your daily odds of looting the{" "}
                        <span className="font-bold text-amber-200">104 exclusive Expedition Gear NFTs</span> (+15% to +35% permanent boost).
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {onNavigateMigrate && (
                    <button
                      onClick={onNavigateMigrate}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 text-xs sm:text-sm font-black transition shadow-sm"
                    >
                      <span>{tr("Migrate My NFTs Now", "立即迁移我的 NFT")}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => setSubTab("gear")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-950/35 hover:bg-emerald-950/50 border border-white/25 text-white text-xs font-bold transition"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>{tr("See 104 Gear NFTs", "查看 104 件装备 NFT")}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-white/95 dark:bg-space-950/85 border border-amber-300/80 dark:border-amber-400/35 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3.5">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                    <span>{tr("Step 2 · Pre-Register (0 XCH)", "第 2 步 · 预注册（0 XCH）")}</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
                    {tr(
                      "Lock In Your Commander Wallet Before Saturday",
                      "在周六启动前锁定您的指挥官钱包"
                    )}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isZh ? (
                      <>
                        仅限持有至少{" "}
                        <span className="font-bold text-slate-900 dark:text-white">
                          1 个符合条件的旧版 V1 / XPLOT NFT 或 1 个 Farmers Universe NFT
                        </span>{" "}
                        的钱包参与。使用 Sage Wallet 免费签署一条消息即可完成 — 100% 软质押，您的 NFT 始终留在自己钱包中。
                      </>
                    ) : (
                      <>
                        Open exclusively to wallets holding at least{" "}
                        <span className="font-bold text-slate-900 dark:text-white">
                          1 eligible legacy V1 / XPLOT NFT or 1 Farmers Universe NFT
                        </span>
                        . Sign a free message with Sage Wallet — 100% soft-staking, your NFTs never leave your wallet.
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {!walletConnected ? (
                    <button
                      onClick={onConnectWallet}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs sm:text-sm font-black transition shadow-sm"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>
                        {tr("Connect Sage Wallet & Pre-Register", "连接 Sage Wallet 并预注册")}
                      </span>
                    </button>
                  ) : playerData?.registered ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {tr("Commander Registered · Ready for Launch", "指挥官已注册 · 准备就绪")}
                      </span>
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
                          ? tr("Waiting for Sage signature...", "正在等待 Sage 签名...")
                          : hasFleetChecked && !isEligibleToRegister
                            ? tr(
                                "Requires ≥ 1 V1/XPLOT or Farmers Universe NFT",
                                "需持有 ≥ 1 个 V1/XPLOT 或 Farmers Universe NFT"
                              )
                            : tr("Sign & Pre-Register Now (0 XCH)", "立即签名预注册（0 XCH）")}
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
            { id: "mission", label: tr("Mission Control", "任务控制中心"), icon: Rocket },
            { id: "forge", label: tr("Orbital Forge & CATs", "轨道锻造与 CAT"), icon: Flame },
            {
              id: "gear",
              label: tr(
                `Expedition Gear (${gearItems.length || 15})`,
                `远征装备 (${gearItems.length || 15})`
              ),
              icon: Sparkles,
            },
            {
              id: "leaderboard",
              label: tr(`Leaderboard (${leaderboard.length})`, `排行榜 (${leaderboard.length})`),
              icon: Trophy,
            },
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
          <span>{tr("Refresh Live State", "刷新实时状态")}</span>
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
                  {weather?.preview_only
                    ? tr("Today's Weather Preview (Chia On-Chain)", "今日天气预览（Chia 链上）")
                    : tr("Active Daily Weather (00:00 UTC Lock)", "当前每日天气（00:00 UTC 锁定）")}
                </div>
                <span className="text-xs font-mono font-semibold text-sky-700 dark:text-cyan-300">
                  {tr(
                    `Block #${weather?.chia_block_height?.toLocaleString() || "..."}`,
                    `区块 #${weather?.chia_block_height?.toLocaleString() || "..."}`
                  )}
                </span>
              </div>

              <div
                className={`rounded-2xl border p-4 flex items-center gap-4 ${
                  weather?.hostile
                    ? "bg-gradient-to-br from-rose-50 to-amber-50/80 border-rose-300/90 dark:from-rose-950/50 dark:to-space-950 dark:border-rose-500/40"
                    : "bg-gradient-to-br from-sky-50 to-amber-50/70 border-sky-200/80 dark:from-space-950 dark:to-space-950 dark:border-white/10"
                }`}
              >
                <div className="text-4xl shrink-0">{weather?.icon || "🌌"}</div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-lg font-black text-slate-900 dark:text-white">
                      {weather?.name || weather?.key
                        ? translateWeatherName(weather, tr)
                        : loading
                          ? tr("Syncing Chia block...", "正在同步 Chia 区块...")
                          : tr("Cosmic Harmony", "宇宙谐振")}
                    </div>
                    {weather?.hostile ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-rose-600 text-white">
                        {tr("Hostile", "恶劣天气")}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                        {tr("Favorable", "利好天气")}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-xs font-bold mt-0.5 ${
                      weather?.hostile
                        ? "text-rose-700 dark:text-rose-300"
                        : "text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {translateWeatherSummary(weather, tr) || (
                      <>
                        {tr("Multiplier:", "倍率：")} ×{weather?.multiplier || 1.25} ·{" "}
                        {tr("Targeted Category:", "加成类别：")}{" "}
                        <span className="uppercase">
                          {translateBonusCategory(weather?.bonus_category || "all", tr)}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {tr(
                      "Locked once daily from the first confirmed Chia block after 00:00 UTC (4 favorable + 4 hostile).",
                      "每日根据 00:00 UTC 后首个已确认的 Chia 区块锁定一次（4 种利好 + 4 种恶劣天气）。"
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {(statusData?.weather_table || []).map((w) => {
                  const isToday = w.key === weather?.key;
                  const isHostile = Boolean(w.hostile);
                  return (
                    <div
                      key={w.key}
                      title={translateWeatherSummary(w, tr)}
                      className={`rounded-xl px-2.5 py-2 border flex items-center gap-1.5 min-w-0 ${
                        isToday
                          ? isHostile
                            ? "bg-rose-50 border-rose-400 text-rose-900 dark:bg-rose-500/20 dark:border-rose-400/50 dark:text-rose-200 font-bold"
                            : "bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-500/15 dark:border-emerald-400/40 dark:text-emerald-200 font-bold"
                          : isHostile
                            ? "bg-rose-50/40 border-rose-200/70 text-rose-800/90 dark:bg-rose-950/20 dark:border-rose-500/20 dark:text-rose-300/80"
                            : "bg-slate-50/80 border-slate-200/70 text-slate-600 dark:bg-space-950/60 dark:border-white/10 dark:text-slate-400"
                      }`}
                    >
                      <span className="shrink-0">{w.icon}</span>
                      <span className="truncate">{translateWeatherName(w, tr)}</span>
                      <span className="ml-auto font-mono text-[10px] shrink-0">
                        {formatWeatherShortBadge(w, tr)}
                      </span>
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
                    <span>{tr("Commander Registration", "指挥官注册")}</span>
                  </h3>
                  {playerData?.registered && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {tr("Registered", "已注册")}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  {isZh ? (
                    <>
                      使用 Sage Wallet 免费签署一次性验证挑战，以证明您的{" "}
                      <span className="font-mono">xch1</span> 地址归属权。您的 NFT 始终留在自己钱包中。
                    </>
                  ) : (
                    <>
                      Sign a free one-time challenge with Sage Wallet to prove ownership of your{" "}
                      <span className="font-mono">xch1</span> address. Your NFTs never leave your wallet.
                    </>
                  )}
                </p>

                {walletConnected && walletAddress ? (
                  <div className="rounded-2xl bg-slate-50 dark:bg-space-950 border border-slate-200 dark:border-white/10 p-3.5 space-y-2.5">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {tr("Connected Sage Wallet", "已连接的 Sage Wallet")}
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
                              <span>
                                {tr(
                                  `Eligible · ${v2OwnedTotal} Farmers Universe NFT(s) detected`,
                                  `符合条件 · 已检测到 ${v2OwnedTotal} 个 Farmers Universe NFT`
                                )}
                              </span>
                            </div>
                            {v1EligibleTotal > 0 && (
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span>
                                  {tr(
                                    `+ ${v1EligibleTotal} legacy V1/XPLOT NFT(s) still ready to migrate!`,
                                    `另有 ${v1EligibleTotal} 个旧版 V1/XPLOT NFT 可继续迁移！`
                                  )}
                                </span>
                                {onNavigateMigrate && (
                                  <button
                                    onClick={onNavigateMigrate}
                                    className="font-bold underline hover:text-emerald-700 dark:hover:text-emerald-100"
                                  >
                                    {tr("Migrate more →", "继续迁移 →")}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ) : v1EligibleTotal > 0 ? (
                          <div className="rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/35 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
                            <div className="font-bold flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {tr(
                                  `Eligible to Pre-Register · ${v1EligibleTotal} legacy V1/XPLOT NFT(s) detected`,
                                  `符合预注册条件 · 已检测到 ${v1EligibleTotal} 个旧版 V1/XPLOT NFT`
                                )}
                              </span>
                            </div>
                            <div className="text-[11px]">
                              {tr(
                                "You can pre-register now! Remember to migrate your legacy NFTs before Friday 13:00 Paris (12:00 UTC) so your Space Farm scores on Day 1.",
                                "您现在即可预注册！请记得在周五巴黎时间 13:00（12:00 UTC）前迁移您的旧版 NFT，以便您的太空农场在首日计分。"
                              )}
                            </div>
                            {onNavigateMigrate && (
                              <button
                                onClick={onNavigateMigrate}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 underline"
                              >
                                <span>{tr("Migrate my legacy NFTs now", "立即迁移我的旧版 NFT")}</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 px-3 py-2 text-xs text-rose-900 dark:text-rose-200 space-y-1">
                            <div className="font-bold flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {tr(
                                  "0 eligible V1/XPLOT or Farmers Universe NFTs detected",
                                  "未检测到符合条件的 V1/XPLOT 或 Farmers Universe NFT"
                                )}
                              </span>
                            </div>
                            <div className="text-[11px]">
                              {isZh ? (
                                <>
                                  预注册需要此 <span className="font-mono">xch1</span> 地址持有至少 1 个符合条件的旧版 V1 / XPLOT NFT 或 1 个 Farmers Universe NFT。
                                </>
                              ) : (
                                <>
                                  Pre-registration requires at least 1 eligible legacy V1 / XPLOT NFT or 1 Farmers Universe NFT on this{" "}
                                  <span className="font-mono">xch1</span> address.
                                </>
                              )}
                            </div>
                            <div className="text-[11px] text-rose-800/90 dark:text-rose-200/85 pt-0.5 border-t border-rose-200/70 dark:border-rose-500/25">
                              {isZh ? (
                                <>
                                  <strong>Sage Wallet HD 钱包提示：</strong>如果此处未显示您的 NFT，它们可能位于同一钱包的旧接收地址中。请在 MintGarden 上查看 NFT 的持有者{" "}
                                  <span className="font-mono">xch1</span> 地址，或将您的 NFT 归集到此主注册地址。
                                </>
                              ) : (
                                <>
                                  <strong>Sage Wallet HD tip:</strong> if your NFTs don&apos;t show up here, they may sit on an older receive address of the same wallet. Check an NFT&apos;s owner{" "}
                                  <span className="font-mono">xch1</span> address on MintGarden or consolidate your NFTs onto this main registered address.
                                </>
                              )}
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
                      <span>
                        {tr("Connect Sage Wallet to Register & Play", "连接 Sage Wallet 注册并开始游玩")}
                      </span>
                    </button>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={lookupWallet}
                        onChange={(e) => setLookupWallet(e.target.value)}
                        placeholder={tr(
                          "Or inspect any xch1... wallet (read-only)",
                          "或输入任意 xch1... 地址查看（只读）"
                        )}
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
                    ? tr("Waiting for Sage Wallet signature...", "正在等待 Sage Wallet 签名...")
                    : playerData?.registered
                      ? tr("Re-Verify & Sync My Fleet (0 XCH)", "重新验证并同步我的舰队（0 XCH）")
                      : hasFleetChecked && !isEligibleToRegister
                        ? tr(
                            "Requires ≥ 1 V1/XPLOT or Farmers Universe NFT",
                            "需持有 ≥ 1 个 V1/XPLOT 或 Farmers Universe NFT"
                          )
                        : tr("Sign & Pre-Register for Chapter 1 (0 XCH)", "签名并预注册第一章（0 XCH）")}
                </button>
              )}
            </div>
          </div>

          {/* Player Fleet, Hull Condition, Resources & Postures (when wallet selected) */}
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
                          alt={playerData.player?.display_name || tr("Commander Avatar", "指挥官头像")}
                          className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-emerald-400/70 shadow-sm shrink-0 bg-slate-100 dark:bg-space-950"
                        />
                      ) : (
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
                          <User className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          {tr("Commander Profile", "指挥官资料")}
                        </div>
                        <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                          {playerData.player?.display_name || tr("Unnamed Commander", "未命名指挥官")}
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
                        {profileEditorOpen
                          ? tr("Close Editor", "关闭编辑")
                          : tr("Customize Name & Avatar", "自定义名称与头像")}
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
                            {tr(
                              "Commander Name (public on Leaderboard)",
                              "指挥官名称（在排行榜公开显示）"
                            )}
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
                            placeholder={tr(
                              "e.g. AstroSam, OrbitKing (2-24 chars, optional)",
                              "例如 AstroSam、OrbitKing（2-24 个字符，选填）"
                            )}
                            className="w-full px-3.5 py-2.5 pr-9 rounded-xl bg-slate-50 dark:bg-space-950 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
                          />
                          {profileName && (
                            <button
                              type="button"
                              onClick={() => setProfileName("")}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                              aria-label={tr("Clear display name", "清空显示名称")}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {tr(
                            "Letters, numbers, spaces, _, -, and dots only. Leave blank to show your masked Chia address.",
                            "仅支持字母、数字、空格、_、- 和点号。留空则显示脱敏后的 Chia 地址。"
                          )}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            {tr(
                              "Avatar (pick from your owned Farmers Universe NFTs)",
                              "头像（从您持有的 Farmers Universe NFT 中选择）"
                            )}
                          </label>
                          {profileAvatarId && (
                            <button
                              type="button"
                              onClick={() => setProfileAvatarId("")}
                              className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400"
                            >
                              {tr("Remove avatar", "移除头像")}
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
                            {tr(
                              "No Farmers Universe Actor or Expedition Gear NFTs detected in this wallet yet. You can still set a Commander Name now and pick an NFT avatar as soon as you migrate!",
                              "此钱包暂未检测到 Farmers Universe 角色或 Expedition Gear NFT。您现在仍可设置指挥官名称，迁移后即可挑选 NFT 头像！"
                            )}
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
                            ? tr("Waiting for Sage Wallet signature...", "正在等待 Sage Wallet 签名...")
                            : tr("Save Profile (Sign in Sage · 0 XCH)", "保存资料（Sage 签名 · 0 XCH）")}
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
                          {tr("Cancel", "取消")}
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
                    <span>
                      {tr("Detected Orbital Fleet & Equipped Gear", "已检测的轨道舰队与已装备装备")}
                    </span>
                  </h3>
                  <div className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    {tr("Full Sets:", "Full Set（完整套装）：")} {displayProj?.fleet?.fullSets ?? 0} ·{" "}
                    {tr("Duos:", "双人组：")}{" "}
                    {(displayProj?.fleet?.duoAuto ?? 0) + (displayProj?.fleet?.duoManual ?? 0) + (displayProj?.fleet?.duoMech ?? 0)}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { key: "astro_plot", label: "Astro-Plots", pts: tr("100 pts · 14 BIO", "100 分 · 14 BIO") },
                    { key: "astro_rover", label: "Astro-Rovers", pts: tr("120 pts · 10 ENG", "120 分 · 10 ENG") },
                    { key: "space_farmer", label: "Space-Farmers", pts: tr("250 pts · 6E / 4B", "250 分 · 6E / 4B") },
                    { key: "capsule", label: "Escape Capsules", pts: tr("25 pts · 1E / 1B", "25 分 · 1E / 1B") },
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
                          {elig < owned
                            ? tr(`${elig} eligible (24h cooldown)`, `${elig} 个生效中（24h 冷却）`)
                            : c.pts}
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
                      {tr(
                        "Auto-Equipped Expedition Gear (max 1 per Full Set)",
                        "自动装备的 Expedition Gear（每套 Full Set 最多 1 件）"
                      )}
                    </span>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {tr(
                        `${(displayProj?.equippedGear || []).length} / ${displayProj?.fleet?.fullSets ?? 0} slots active`,
                        `已启用 ${(displayProj?.equippedGear || []).length} / ${displayProj?.fleet?.fullSets ?? 0} 个槽位`
                      )}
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
                      {tr(
                        "No Expedition Gear equipped yet. Hold Expedition Gear NFTs in your wallet (or loot them in Exploration posture) to automatically boost your Full Sets by +15%, +25%, or +35%.",
                        "暂未装备 Expedition Gear。在钱包中持有 Expedition Gear NFT（或在探索模式下掉落获取）即可自动为您的 Full Set（完整套装）提供 +15%、+25% 或 +35% 加成。"
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Hull Condition + Chapter Resources Ledger */}
              <div className="grid lg:grid-cols-2 gap-5">
                {/* Hull Condition & Quick Repair */}
                <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Wrench className="w-5 h-5 text-amber-500" />
                      <span>{tr("Hull Condition & Quick Repair", "船体状态与快速维修")}</span>
                    </h3>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-black font-mono ${
                        hullGreen
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                      }`}
                    >
                      {hull}% ·{" "}
                      {hullGreen
                        ? tr("100% Efficiency", "100% 效率")
                        : tr(`${hull}% Efficiency`, `${hull}% 效率`)}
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
                    {tr(
                      "Green zone is 80%–100% (zero efficiency penalty). Run 4 days of Production (100→80%) then 1 day of free Maintenance (80→100%), or use Quick Repair anytime.",
                      "绿色健康区间为 80%–100%（无任何效率惩罚）。您可以连续 4 天运行生产模式（100→80%）后切换 1 天免费维护模式（80→100%），或随时使用快速维修。"
                    )}
                  </p>

                  {player && hull < 100 && walletConnected && walletAddress === activeWallet ? (
                    <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                      <button
                        onClick={() => handleQuickRepair("resources")}
                        disabled={busyAction.startsWith("repair:")}
                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold transition"
                      >
                        {tr(
                          `Repair (${playerData.repair_cost?.engCost} $ENG + ${playerData.repair_cost?.bioCost} $BIO)`,
                          `维修（${playerData.repair_cost?.engCost} $ENG + ${playerData.repair_cost?.bioCost} $BIO）`
                        )}
                      </button>
                      <button
                        onClick={() => handleQuickRepair("cred")}
                        disabled={busyAction.startsWith("repair:")}
                        className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-white dark:text-space-950 text-xs font-bold transition"
                      >
                        {tr(
                          `Repair (${playerData.repair_cost?.credCost} $CRED)`,
                          `维修（${playerData.repair_cost?.credCost} $CRED）`
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {tr(
                        "Hull integrity is at 100% — optimal orbital readiness.",
                        "船体完好度 100% — 处于最佳轨道战备状态。"
                      )}
                    </div>
                  )}
                </div>

                {/* Chapter Resources Ledger (Chapter N / N-1, No 7-Day Cap) */}
                <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Coins className="w-5 h-5 text-emerald-500" />
                        <span>{tr("Chapter Resources", "本章资源账户")}</span>
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-400/30">
                        {tr("Ch. N/N-1 · No Cap", "N/N-1 章 · 无上限")}
                      </span>
                    </div>
                    <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {(player?.cred_balance ?? 0).toFixed(2)} $CRED
                    </span>
                  </div>

                  {/* Uncapped $ENG & $BIO Balances */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-sky-200/80 dark:border-cyan-400/20 bg-sky-50/70 dark:bg-space-950/70 px-3.5 py-2.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-sky-700 dark:text-cyan-300">
                        <span className="inline-flex items-center gap-1">
                          <BatteryCharging className="w-3.5 h-3.5" /> $ENG
                        </span>
                        <span className="font-mono text-[11px] text-sky-600/90 dark:text-cyan-300/80">
                          {tr(
                            `+${displayProj?.engPotential ?? 0}/day`,
                            `+${displayProj?.engPotential ?? 0}/天`
                          )}
                        </span>
                      </div>
                      <div className="mt-1 text-lg font-black font-mono text-slate-900 dark:text-white">
                        {Number(player?.eng_silo ?? 0).toLocaleString()}
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-400/20 bg-emerald-50/70 dark:bg-space-950/70 px-3.5 py-2.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <span className="inline-flex items-center gap-1">
                          <Sprout className="w-3.5 h-3.5" /> $BIO
                        </span>
                        <span className="font-mono text-[11px] text-emerald-600/90 dark:text-emerald-300/80">
                          {tr(
                            `+${displayProj?.bioPotential ?? 0}/day`,
                            `+${displayProj?.bioPotential ?? 0}/天`
                          )}
                        </span>
                      </div>
                      <div className="mt-1 text-lg font-black font-mono text-slate-900 dark:text-white">
                        {Number(player?.bio_silo ?? 0).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        {tr("Projected Score:", "预计积分：")}{" "}
                        <strong className="font-mono text-slate-900 dark:text-white">
                          {(displayProj?.scoreFinal ?? 0).toLocaleString()} {tr("pts", "分")}
                        </strong>
                      </span>
                      <span>
                        {tr("Exploration Pity:", "探索保底进度：")}{" "}
                        <strong className="font-mono text-sky-700 dark:text-cyan-300">
                          {player?.exploration_pity ?? 0} / 14
                        </strong>
                      </span>
                      {Number(player?.starlight_dust ?? 0) > 0 && (
                        <span>
                          {tr("Starlight Dust:", "星尘：")}{" "}
                          <strong className="font-mono text-amber-600 dark:text-amber-300">
                            {Number(player?.starlight_dust ?? 0).toLocaleString()}
                          </strong>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubTab("forge")}
                      className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200 transition touch-manipulation"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>{tr("Claim CATs & Forge", "领取 CAT 与锻造")}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 3 Postures Selector */}
              <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 dark:border-white/10 dark:bg-space-900/80 p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {tr("Daily Fleet Posture", "每日舰队姿态")}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {tr(
                      "Switch anytime between snapshots (0 XCH Sage signature)",
                      "在两次快照之间随时可切换（需在 Sage 签名，0 XCH）"
                    )}
                  </span>
                </div>

                {(!walletConnected || walletAddress?.toLowerCase() !== activeWallet) && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-space-950/70 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      {tr(
                        "Connect your Sage Wallet to switch your Daily Fleet Posture.",
                        "请连接您的 Sage Wallet 以切换每日舰队姿态。"
                      )}
                    </span>
                  </div>
                )}

                {busyAction.startsWith("posture:") && (() => {
                  const targetKey = busyAction.slice("posture:".length);
                  const targetLabel = translatePosture(targetKey, tr);
                  return (
                    <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 dark:border-amber-400/60 dark:bg-amber-500/15 px-4 py-3 text-xs sm:text-sm text-amber-950 dark:text-amber-100 flex items-start sm:items-center gap-3 shadow-sm">
                      <RefreshCw className="w-5 h-5 text-amber-600 dark:text-amber-300 animate-spin shrink-0 mt-0.5 sm:mt-0" />
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-extrabold">
                          {tr(
                            `Open Sage Wallet to confirm switch to ${targetLabel.toUpperCase()}`,
                            `请打开 Sage Wallet 确认切换至「${targetLabel}」`
                          )}
                        </div>
                        <div className="text-xs text-amber-900/85 dark:text-amber-200/90">
                          {tr(
                            "A 0 XCH CHIP-0002 signature request is waiting in your Sage Wallet app. Approve it there to apply your new posture.",
                            "您的 Sage Wallet 中有一条 0 XCH 的 CHIP-0002 签名请求正在等待确认，批准后新姿态将立即生效。"
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {postureFeedback && !busyAction.startsWith("posture:") && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 ${
                      postureFeedback.type === "success"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                        : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {postureFeedback.type === "success" ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                      )}
                      <span className="break-words">{postureFeedback.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPostureFeedback(null)}
                      className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                      aria-label={tr("Dismiss", "关闭")}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {POSTURE_CARDS.map((p) => {
                    const Icon = p.icon;
                    const selected = (player?.posture || "production") === p.key;
                    const isPending = busyAction === `posture:${p.key}`;
                    const isAnyPostureBusy = busyAction.startsWith("posture:");
                    const canSwitch =
                      Boolean(playerData?.registered) &&
                      Boolean(walletConnected) &&
                      walletAddress?.toLowerCase() === activeWallet;
                    return (
                      <button
                        key={p.key}
                        type="button"
                        disabled={selected || !canSwitch || isAnyPostureBusy}
                        onClick={() => handlePostureChange(p.key)}
                        className={`text-left rounded-2xl p-4 border-2 transition flex flex-col justify-between gap-3 touch-manipulation ${
                          isPending
                            ? "bg-amber-50/95 border-amber-400 ring-2 ring-amber-400/40 dark:bg-amber-500/15 dark:border-amber-400 shadow-md"
                            : selected
                              ? "bg-emerald-50/90 border-emerald-400 ring-2 ring-emerald-400/30 dark:bg-emerald-500/15 dark:border-emerald-400"
                              : canSwitch && !isAnyPostureBusy
                                ? "bg-slate-50/80 border-slate-200 hover:border-emerald-400/70 hover:bg-white hover:shadow-md dark:bg-space-950/70 dark:border-white/10 dark:hover:border-emerald-400/50 dark:hover:bg-space-900 cursor-pointer"
                                : "bg-slate-50/60 border-slate-200/80 dark:bg-space-950/50 dark:border-white/10 opacity-75"
                        } disabled:cursor-default`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-slate-900 dark:text-white inline-flex items-center gap-2">
                              <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              {tr(p.title, p.titleZh)}
                            </span>
                            {isPending ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold uppercase inline-flex items-center gap-1">
                                <RefreshCw className="w-3 h-3 animate-spin" />
                                {tr("Sign in Sage", "去 Sage 签名")}
                              </span>
                            ) : selected ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase">
                                {tr("Active", "当前启用")}
                              </span>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                            <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
                              {tr(p.credText, p.credTextZh)}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
                              {tr(p.resText, p.resTextZh)}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
                              {tr(p.hullDelta, p.hullDeltaZh)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                            {tr(p.perk, p.perkZh)}
                          </p>
                        </div>

                        {!selected && canSwitch && (
                          <div
                            className={`pt-2 border-t text-[11px] font-bold flex items-center justify-between gap-2 ${
                              isPending
                                ? "border-amber-300/80 dark:border-amber-400/30 text-amber-800 dark:text-amber-200"
                                : "border-slate-200/80 dark:border-white/10 text-emerald-700 dark:text-emerald-300"
                            }`}
                          >
                            <span>
                              {isPending
                                ? tr("Waiting for Sage Wallet approval...", "正在等待 Sage Wallet 批准...")
                                : tr(
                                    `Switch to ${p.title} (Sign in Sage)`,
                                    `切换至${p.titleZh}（在 Sage 签名）`
                                  )}
                            </span>
                            {isPending ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                            ) : (
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            )}
                          </div>
                        )}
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
                    <span>
                      {tr(
                        "Expedition Gear Loot Vault (0 XCH Claim)",
                        "Expedition Gear 战利品金库（0 XCH 领取）"
                      )}
                    </span>
                  </h3>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200">
                    {tr("Private Sage Offer · 0 XCH Cost", "专属 Sage Offer · 0 XCH 费用")}
                  </span>
                </div>

                {(playerData.loot_vouchers || []).length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isZh ? (
                      <>
                        暂无探索掉落记录。第一章期间切换至{" "}
                        <span className="font-bold">探索模式</span>，即享每日掉落机会（含 14 天必出保底），赢取 104 件限定 Expedition Gear NFT 之一 — 每件掉落的 NFT 都会显示于此，可通过专属 Sage Wallet Chia Offer 实现即时{" "}
                        <span className="font-bold text-emerald-700 dark:text-emerald-300">
                          0 XCH 链上领取
                        </span>
                        （仅需自付 Chia 链上网络矿工费）。
                      </>
                    ) : (
                      <>
                        No Exploration loot dropped yet. Switch your posture to{" "}
                        <span className="font-bold">Exploration</span> during Chapter 1 for a daily chance (with a guaranteed 14-day pity) to win one of the 104 Expedition Gear NFTs — each looted NFT appears here for instant{" "}
                        <span className="font-bold text-emerald-700 dark:text-emerald-300">
                          0 XCH on-chain claim
                        </span>{" "}
                        via a private Sage Wallet Chia Offer (you only pay your own Chia network fee).
                      </>
                    )}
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
                                  {translateRarity(v.rarity, tr)}{" "}
                                  {v.yield_bonus_pct ? `+${v.yield_bonus_pct}%` : ""}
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
                                <span>{tr("Claimed On-Chain", "已在链上领取")}</span>
                              </span>
                              <span className="text-[11px] font-normal">
                                {tr("Auto-equips after 24h cooldown", "24 小时冷却后自动装备")}
                              </span>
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
                                    ? tr("Signing & preparing 0-XCH offer...", "正在签名并准备 0 XCH 报价单...")
                                    : walletConnected
                                      ? tr("Claim On-Chain (0 XCH Chia Offer)", "链上领取（0 XCH Chia Offer）")
                                      : tr("Connect Sage Wallet to Claim", "连接 Sage Wallet 领取")}
                                </span>
                              </button>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {tr(
                                  "Generates a private 0-XCH Chia Offer valid 40 min (never posted on Dexie). You only pay your Chia network fee in Sage.",
                                  "生成有效期 40 分钟的专属 0 XCH Chia Offer（绝不发布至 Dexie）。您仅需在 Sage 中支付 Chia 网络矿工费。"
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2.5 rounded-xl bg-slate-50 dark:bg-space-900 border border-emerald-300/70 dark:border-emerald-500/35 p-3">
                              <div className="flex items-center justify-between text-[11px] font-semibold">
                                <span className="text-emerald-700 dark:text-emerald-300">
                                  {tr("Private 0-XCH Offer Ready", "专属 0 XCH 报价单已就绪")}
                                </span>
                                <span className="font-mono text-amber-700 dark:text-amber-300">
                                  {tr(
                                    `Expires in ${Math.floor(offerRemSec / 60)}m ${String(offerRemSec % 60).padStart(2, "0")}s`,
                                    `剩余 ${Math.floor(offerRemSec / 60)}分 ${String(offerRemSec % 60).padStart(2, "0")}秒 过期`
                                  )}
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
                                  <span>
                                    {busyAction === `take:${v.id}`
                                      ? tr("Waiting for Sage...", "正在等待 Sage...")
                                      : tr("Accept in Sage (0 XCH)", "在 Sage 中接受（0 XCH）")}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopyClaimOffer(v.id)}
                                  className="py-2 px-3 rounded-xl bg-white dark:bg-space-950 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 hover:border-emerald-400 transition"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>
                                    {offerEntry.copied
                                      ? tr("Copied!", "已复制！")
                                      : tr("Copy Offer", "复制报价单")}
                                  </span>
                                </button>
                              </div>
                              <button
                                type="button"
                                disabled={busyAction === `verify:${v.id}`}
                                onClick={() => handleVerifyClaim(v)}
                                className="w-full py-1.5 px-3 rounded-lg bg-amber-100/80 dark:bg-amber-500/15 hover:bg-amber-200/80 dark:hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 transition"
                              >
                                <RefreshCw className={`w-3 h-3 ${busyAction === `verify:${v.id}` ? "animate-spin" : ""}`} />
                                <span>
                                  {busyAction === `verify:${v.id}`
                                    ? tr("Checking Chia blockchain...", "正在查询 Chia 区块链...")
                                    : tr("Verify On-Chain Claim", "验证链上领取")}
                                </span>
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
                <span>
                  {tr("Chapter 1 Fleet & Gear Yield Simulator", "第一章舰队与装备收益模拟器")}
                </span>
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {tr(
                  "Includes anti-whale tiers, targeted weather & auto-equipped gear",
                  "已计入防巨鲸阶梯权重、定向天气加成与自动装备加成"
                )}
              </span>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: "plots", label: "Astro-Plots" },
                  { key: "rovers", label: "Astro-Rovers" },
                  { key: "farmers", label: "Space-Farmers" },
                  { key: "capsules", label: "Escape Capsules" },
                  { key: "epicGear", label: tr("Epic Gear (+35%)", "史诗装备 (+35%)") },
                  { key: "rareGear", label: tr("Rare Gear (+25%)", "稀有装备 (+25%)") },
                  { key: "commonGear", label: tr("Common Gear (+15%)", "普通装备 (+15%)") },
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
                    <span className="text-slate-600 dark:text-slate-400">
                      {tr("Assembled Full Sets", "已组建的 Full Set（完整套装）")}
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {tr(
                        `${simOut.fullSets} sets (${simOut.equippedCount} gear equipped)`,
                        `${simOut.fullSets} 套（已装备 ${simOut.equippedCount} 件装备）`
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      {tr("Daily $ENG Production", "每日 $ENG 产出")}
                    </span>
                    <span className="font-mono font-bold text-sky-700 dark:text-cyan-300">
                      {tr(`+${simOut.eng} $ENG / day`, `+${simOut.eng} $ENG / 天`)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      {tr("Daily $BIO Production", "每日 $BIO 产出")}
                    </span>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      {tr(`+${simOut.bio} $BIO / day`, `+${simOut.bio} $BIO / 天`)}
                    </span>
                  </div>
                </div>
                <div className="pt-3 border-t border-emerald-200 dark:border-white/10 flex items-baseline justify-between">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {tr("Projected Daily Score", "预计每日积分")}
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
      {/* SUB-TAB 1B: ORBITAL FORGE & OFFICIAL CATS (CRED / ENG / BIO)      */}
      {/* ================================================================= */}
      {subTab === "forge" && (
        <OrbitalForgeTab
          walletAddress={walletAddress}
          playerData={playerData}
          requestSignedNonce={requestSignedNonce}
          onRefreshAll={() => {
            fetchPublicData();
            if (activeWallet) fetchPlayer(activeWallet, true);
          }}
          onOpenMissionControl={() => setSubTab("mission")}
        />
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
                <span>
                  {tr(
                    "Farmers Universe — Expedition Gear",
                    "Farmers Universe — 远征装备（Expedition Gear）"
                  )}
                </span>
              </h3>
              <span className="px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 text-xs font-bold">
                {tr("104 Limited On-Chain Relics & Gear", "限量 104 件链上遗物与装备")}
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {tr(
                "Independent official Chia collection minted under the verified Farmers Universe DID. Equip up to 1 Expedition Gear NFT per active Full Set (automatically assigned highest bonus first) to permanently boost both your $CRED score and $ENG/$BIO harvests. Earned exclusively through Exploration loot and Rescue Expeditions.",
                "由经过认证的 Farmers Universe 官方 DID 铸造的独立 Chia 合集。每套生效中的 Full Set（完整套装）最多可装备 1 件 Expedition Gear NFT（系统自动优先装配最高加成装备），永久提升您的 $CRED 积分与 $ENG/$BIO 产出。仅可通过探索模式掉落与救援远征获得。"
              )}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold">
              <span className="px-3 py-1 rounded-xl border bg-gradient-to-r from-amber-500/20 to-violet-500/20 border-amber-400/50 text-amber-800 dark:text-amber-300">
                {tr(
                  "Epic (+35%): 2 designs × 2 editions = 4 NFTs",
                  "史诗 (+35%)：2 款设计 × 2 份 = 4 个 NFT"
                )}
              </span>
              <span className="px-3 py-1 rounded-xl border bg-cyan-500/15 border-cyan-400/40 text-cyan-800 dark:text-cyan-300">
                {tr(
                  "Rare (+25%): 5 designs × 4 editions = 20 NFTs",
                  "稀有 (+25%)：5 款设计 × 4 份 = 20 个 NFT"
                )}
              </span>
              <span className="px-3 py-1 rounded-xl border bg-emerald-500/15 border-emerald-400/40 text-emerald-800 dark:text-emerald-300">
                {tr(
                  "Common (+15%): 8 designs × 10 editions = 80 NFTs",
                  "普通 (+15%)：8 款设计 × 10 份 = 80 个 NFT"
                )}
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
                        {translateRarity(item.rarity, tr)} · +{item.yield_bonus_pct}%
                      </span>
                    </div>
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-mono font-bold backdrop-blur-md">
                      {tr(
                        `${item.available_count}/${item.edition_total} in vault`,
                        `金库余量 ${item.available_count}/${item.edition_total}`
                      )}
                    </div>
                  </div>
                  <div className="p-4 space-y-1.5 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="font-black text-slate-900 dark:text-white text-base">
                        {item.name}
                      </h4>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {tr("Origin Sector:", "起源星区：")} {item.origin_sector}
                      </div>
                    </div>
                    <div className="pt-2 mt-2 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        {tr("Crew Bonus", "船员加成")}
                      </span>
                      <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                        {tr(`+${item.yield_bonus_pct}% Yield`, `+${item.yield_bonus_pct}% 产出`)}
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
              <span>{tr("Chapter 1 Commanders Leaderboard", "第一章指挥官排行榜")}</span>
            </h3>
            <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
              {isPreLaunch
                ? tr("Pre-Launch Roster", "预启动名单")
                : tr(
                    `Day ${chapter?.current_day || 0} / ${chapter?.duration_days || 30}`,
                    `第 ${chapter?.current_day || 0} / ${chapter?.duration_days || 30} 天`
                  )}
            </span>
          </div>

          {/* Community Dashboard Spotlight (@Ze_Dingue) */}
          <a
            href="https://farmersuniverse.vitrinesolaire.fr"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-300/70 dark:border-emerald-400/25 bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-cyan-50/80 dark:from-emerald-500/10 dark:via-teal-500/10 dark:to-cyan-500/10 px-4 py-3 hover:border-emerald-400 dark:hover:border-emerald-400/50 transition"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 dark:bg-emerald-400/15 border border-emerald-400/40 flex items-center justify-center shrink-0 text-emerald-700 dark:text-emerald-300">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                  <span>{tr("Community Analytics & History", "社区数据分析与历史趋势")}</span>
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-400/30">
                    {tr("by @Ze_Dingue", "由 @Ze_Dingue 打造")}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  {tr(
                    "Explore interactive Chapter 1 charts, daily commander progression & fleet statistics on the community hub.",
                    "在社区数据看板中查看第一章交互式图表、指挥官每日进度与舰队统计。"
                  )}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white dark:bg-emerald-400 dark:text-space-950 font-bold text-xs shrink-0 group-hover:brightness-105 transition">
              <span>{tr("Open Hub", "打开看板")}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </a>

          {leaderboard.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 dark:bg-space-950 border border-dashed border-slate-300 dark:border-white/15 p-8 text-center space-y-2">
              <Rocket className="w-8 h-8 text-emerald-500 mx-auto" />
              <div className="font-bold text-slate-900 dark:text-white">
                {tr("No Commanders registered yet", "暂无已注册的指挥官")}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {tr(
                  "Be the first Commander to sign in with Sage Wallet in Mission Control and claim Rank #1 ahead of Chapter 1 launch!",
                  "成为首位在任务控制中心使用 Sage Wallet 签名注册的指挥官，在第一章启动前抢占第 1 名！"
                )}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] uppercase text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3">#</th>
                    <th className="py-2.5 pr-3">{tr("Commander", "指挥官")}</th>
                    <th className="py-2.5 pr-3">{tr("Full Sets", "完整套装")}</th>
                    <th className="py-2.5 pr-3">{tr("Gear", "装备")}</th>
                    <th className="py-2.5 pr-3">{tr("Posture", "姿态")}</th>
                    <th className="py-2.5 pr-3">{tr("Hull", "船体")}</th>
                    <th className="py-2.5 pr-3 text-right">{tr("Last Score", "最近积分")}</th>
                    <th className="py-2.5 text-right">{tr("Total $CRED", "累计 $CRED")}</th>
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
                      <td
                        className={`py-3 pr-3 capitalize ${
                          row.posture === "mission"
                            ? "font-semibold text-purple-600 dark:text-purple-300"
                            : ""
                        }`}
                      >
                        {translatePosture(row.posture, tr)}
                      </td>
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

      {/* Floating Sage Wallet Signature Prompt Toast (visible regardless of scroll position) */}
      {busyAction && !busyAction.startsWith("verify:") && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-50 max-w-md w-auto rounded-2xl border-2 border-amber-400 bg-slate-950/95 text-white px-4 py-3 shadow-2xl shadow-amber-500/25 flex items-center gap-3 backdrop-blur-md"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shrink-0">
            <RefreshCw className="w-4 h-4 text-amber-300 animate-spin" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-extrabold text-amber-300 leading-tight">
              {tr("Action waiting in Sage Wallet", "等待 Sage Wallet 确认操作")}
            </div>
            <div className="text-[11px] sm:text-xs text-slate-200 leading-snug">
              {tr(
                "Open your Sage Wallet app now to approve the 0 XCH signature.",
                "请立即打开 Sage Wallet 应用并批准 0 XCH 签名请求。"
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
