import React, { useEffect, useMemo, useState } from "react";
import {
  Flame,
  Rocket,
  ShieldCheck,
  Sparkles,
  Wallet,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Search,
  ExternalLink,
  Copy,
  Trophy,
  Heart,
  RefreshCw,
  X,
  Sun,
  Moon,
  Download,
  Activity,
  Smartphone,
  BarChart3,
} from "lucide-react";
import QRCode from "qrcode";
import ExplorerTab from "./components/ExplorerTab.jsx";
import Chapter1Hub from "./components/Chapter1Hub.jsx";
import WhitelistTab from "./components/WhitelistTab.jsx";
import InstallAppModal, { usePwaInstall } from "./components/InstallAppModal.jsx";
import {
  API_BASE_URL,
  BURN_ADDRESS,
  DISTRIBUTOR_ADDRESS,
  MIGRATION_TRACKS,
  OFFICIAL_V2_DID,
  OFFICIAL_V2_DID_HEX,
  WHITELIST_CUTOFF,
  resolveAssetImage,
} from "./lib/config.js";
import {
  cancelSagePairing,
  connectSageWallet,
  createBurnToMintOffer,
  disconnectSageWallet,
  restoreSageSession,
  sendXchDonation,
  takeOfferInSage,
} from "./lib/sageWallet.js";
import { useI18n } from "./lib/i18n.jsx";

async function copyTextToClipboard(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for mobile Safari/Chrome/WebViews where clipboard API rejects
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function formatCountdown(secondsLeft) {
  const s = Math.max(0, secondsLeft);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

const TRACK_ACCENTS = {
  emerald: {
    activeLight: "bg-emerald-50/90 border-emerald-400 shadow-lg shadow-emerald-500/15 ring-1 ring-emerald-400/40",
    badgeLight: "bg-emerald-100 text-emerald-800",
    availLight: "text-emerald-700",
  },
  sky: {
    activeLight: "bg-sky-50/90 border-sky-400 shadow-lg shadow-sky-500/15 ring-1 ring-sky-400/40",
    badgeLight: "bg-sky-100 text-sky-800",
    availLight: "text-sky-700",
  },
  amber: {
    activeLight: "bg-amber-50/90 border-amber-400 shadow-lg shadow-amber-500/15 ring-1 ring-amber-400/40",
    badgeLight: "bg-amber-100 text-amber-800",
    availLight: "text-amber-700",
  },
  violet: {
    activeLight: "bg-violet-50/90 border-violet-400 shadow-lg shadow-violet-500/15 ring-1 ring-violet-400/40",
    badgeLight: "bg-violet-100 text-violet-800",
    availLight: "text-violet-700",
  },
};

const TRACK_ZH = {
  astro_plot: {
    title: "Astro-Plot（星际农田）",
    ratioLabel: "4 块 V1 农田、8 块 XPLOTS，或任意 8 分组合 → 1 块 Astro-Plot",
    shortRatioLabel: "4 V1 农田 / 8 XPLOTS → 1 Astro-Plot",
    inputCategoryLabel: "Plots / XPLOTS",
    description:
      "轨道生态穹顶农田，需凑满 8 分铸造：4 块符合条件的 V1 农田（每块 2 分）、8 块符合条件的 XPLOTS（每块 1 分），或任意 8 分组合（例如 2 块农田 + 4 块 XPLOTS）。",
  },
  astro_rover: {
    title: "Astro-Rover（星际漫游车）",
    ratioLabel: "4 台 V1 拖拉机 → 1 台 Astro-Rover",
    shortRatioLabel: "4 台 V1 拖拉机 → 1 台 Astro-Rover",
    inputCategoryLabel: "Tractors（拖拉机）",
    description:
      "由 4 台符合条件的 V1 拖拉机铸造而成的重型太空收割车，用于耕作轨道风化层。",
  },
  capsule: {
    title: "Escape Capsule（逃生舱）",
    ratioLabel: "步骤 A：10 分（10 名农夫、2 块 XPLOTS、1 块 V1 农田、1 台 V1 拖拉机或任意 10 分组合）→ 1 个逃生舱",
    shortRatioLabel: "10 分通用 V1 组合 → 1 个逃生舱",
    inputCategoryLabel: "Farmers / XPLOTS / Plots / Tractors",
    description:
      "通用 V1 撤离求生舱（精准 10 分）：V1 农夫 = 1 分、XPLOT = 5 分、V1 农田 = 10 分、V1 拖拉机 = 10 分。支持任意 10 分混搭以拯救零散孤儿 V1 NFT，集齐 4 个逃生舱即可铸造 1 名太空农夫。",
  },
  space_farmer: {
    title: "Space-Farmer（太空农夫）",
    ratioLabel: "步骤 B：4 个逃生舱 → 1 名 Space-Farmer（太空农夫）",
    shortRatioLabel: "4 个逃生舱 → 1 名太空农夫",
    inputCategoryLabel: "Escape Capsules（逃生舱）",
    description:
      "随着时间所剩无几，撤离越发险象环生：如今每 40 名 V1 农夫中仅有 1 人能幸存穿越。合并 4 个 Escape Capsule（逃生舱，共 40 名 V1 农夫）即可唤醒 1 名 Space-Farmer（太空农夫）。",
  },
};

function localizeTrack(t, tr) {
  const zh = TRACK_ZH[t.key];
  const enShortRatio = t.ratioLabel.replace("Step A: ", "").replace("Step B: ", "");
  const enInputCategory = t.categoryWeights ? Object.keys(t.categoryWeights).join(" / ") : t.inputCategory;
  return {
    title: tr(t.title, zh?.title || t.title),
    ratioLabel: tr(t.ratioLabel, zh?.ratioLabel || t.ratioLabel),
    shortRatioLabel: tr(enShortRatio, zh?.shortRatioLabel || enShortRatio),
    inputCategoryLabel: tr(enInputCategory, zh?.inputCategoryLabel || enInputCategory),
    description: tr(t.description, zh?.description || t.description),
  };
}

export default function App() {
  const { lang, isZh, toggleLang, tr } = useI18n();
  const pwa = usePwaInstall();
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("fu-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const path = window.location.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
      if (path === "migrate" || path === "explorer" || path === "chapter1" || path === "whitelist") {
        return path;
      }
      const params = new URLSearchParams(window.location.search);
      const q = (params.get("tab") || window.location.hash.replace(/^#/, "") || "").toLowerCase();
      if (q === "migrate" || q === "explorer" || q === "chapter1" || q === "whitelist") return q;
    } catch {
      // ignore
    }
    return "chapter1";
  });
  const [selectedTrack, setSelectedTrack] = useState("astro_plot");

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "dark" ? "#060812" : "#f6fbf4");
    }
    try {
      localStorage.setItem("fu-theme", theme);
    } catch {
      // ignore storage restrictions
    }
  }, [theme]);

  function toggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

  // Live API states
  const [stats, setStats] = useState(null);
  const [weather, setWeather] = useState(null);
  const [whitelistIndex, setWhitelistIndex] = useState(null);
  const [whitelistLoading, setWhitelistLoading] = useState(true);

  // Sage Wallet state
  const [wallet, setWallet] = useState({ connected: false, address: "", fingerprint: null });
  const [pairingModal, setPairingModal] = useState(null);
  const [pairingUriCopied, setPairingUriCopied] = useState(false);
  const [walletError, setWalletError] = useState("");

  // Whitelist lookup & Auto-Batch state
  const [lookupAddress, setLookupAddress] = useState("");
  const [userNfts, setUserNfts] = useState({ Plots: [], XPlots: [], Tractors: [], Farmers: [], capsule: [] });
  const [scanLoading, setScanLoading] = useState(false);
  const [lastScannedInfo, setLastScannedInfo] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);

  // 2-step Burn-to-Mint reservation state
  const [reservation, setReservation] = useState(null);
  const [generatedOffer, setGeneratedOffer] = useState(null);
  const [offerCopied, setOfferCopied] = useState(false);
  const [checkingSettlement, setCheckingSettlement] = useState(false);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [migrateStatus, setMigrateStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [mempoolState, setMempoolState] = useState(null);
  const [swapFeeXch, setSwapFeeXch] = useState("0");

  // Season 0 state
  const [s0Address, setS0Address] = useState("");
  const [s0Status, setS0Status] = useState(null);
  const [simCounts, setSimCounts] = useState({ astro_plot: 1, astro_rover: 1, space_farmer: 1 });

  // Donate XCH modal state
  const [donateOpen, setDonateOpen] = useState(false);
  const [donateQr, setDonateQr] = useState("");
  const [donateAmount, setDonateAmount] = useState("0.5");
  const [donateStatus, setDonateStatus] = useState(null);
  const [donateCopied, setDonateCopied] = useState(false);
  const [treasury, setTreasury] = useState(null);
  const [treasuryLoading, setTreasuryLoading] = useState(false);

  const track = useMemo(
    () => MIGRATION_TRACKS.find((t) => t.key === selectedTrack) || MIGRATION_TRACKS[0],
    [selectedTrack]
  );
  const trackLoc = useMemo(() => localizeTrack(track, tr), [track, tr]);

  // Tick timer for 5-minute reservation countdown
  useEffect(() => {
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  // Poll live Chia Mainnet mempool congestion when on the Migration tab (client-side only, 0 Worker/D1 load)
  useEffect(() => {
    if (activeTab !== "migrate") return;
    let cancelled = false;
    const fetchMempool = async () => {
      try {
        const r = await fetch("https://api.coinset.org/get_blockchain_state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        if (!r.ok || cancelled) return;
        const d = await r.json();
        const bs = d?.blockchain_state;
        if (!bs || cancelled) return;
        const maxCost = Number(bs.mempool_max_total_cost || 0);
        const cost = Number(bs.mempool_cost || 0);
        const fillPct = maxCost > 0 ? Math.min(100, Math.round((cost / maxCost) * 100)) : 0;
        setMempoolState({
          fillPct,
          txCount: Number(bs.mempool_size || 0),
          congested: fillPct >= 75,
        });
      } catch {
        // ignore transient Coinset errors
      }
    };
    fetchMempool();
    const timer = setInterval(fetchMempool, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeTab]);

  // Poll on-chain settlement every 10s while an Option 1 Offer is active
  useEffect(() => {
    if (!generatedOffer?.target_v2_launcher_id) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const r = await fetch(`${API_BASE_URL}/api/offer/status`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target_v2_launcher_id: generatedOffer.target_v2_launcher_id }),
        });
        if (!r.ok || cancelled) return;
        const d = await r.json();
        if (d.settled && !cancelled) {
          setMigrateStatus({
            type: "success",
            text: tr(
              `Burn-to-Mint confirmed on Chia Mainnet! (${generatedOffer.target_v2_name || "V2 NFT"} received & V1 burned)`,
              `Chia 主网销毁铸造已确认！（已收到 ${generatedOffer.target_v2_name || "V2 NFT"}，V1 已销毁）`
            ),
          });
          setGeneratedOffer(null);
          setReservation(null);
          setSelectedIds([]);
          fetch(`${API_BASE_URL}/api/stats`)
            .then((sr) => (sr.ok ? sr.json() : null))
            .then((sd) => sd && setStats(sd))
            .catch(() => {});
        }
      } catch {
        // ignore transient poll errors
      }
    };
    const timer = setInterval(poll, 10000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [generatedOffer, tr]);

  // Load read-only whitelist snapshot + live Worker stats & Season 0 weather
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const [wlResp, statsResp, weatherResp] = await Promise.allSettled([
          fetch("/farmers_universe_V1_whitelist.json"),
          fetch(`${API_BASE_URL}/api/stats`),
          fetch(`${API_BASE_URL}/api/season0/weather`),
        ]);

        if (!cancelled && wlResp.status === "fulfilled" && wlResp.value.ok) {
          const wl = await wlResp.value.json();
          const byId = new Map();
          const byEncodedId = new Map();
          for (const [cat, items] of Object.entries(wl)) {
            for (const item of items) {
              const entry = { ...item, category: cat };
              if (item.launcher_id) {
                byId.set(item.launcher_id.toLowerCase(), entry);
              }
              if (item.encoded_id) {
                byEncodedId.set(item.encoded_id.toLowerCase(), entry);
              }
            }
          }
          setWhitelistIndex({ raw: wl, byId, byEncodedId, total: byId.size });
        }
        if (!cancelled && statsResp.status === "fulfilled" && statsResp.value.ok) {
          setStats(await statsResp.value.json());
        }
        if (!cancelled && weatherResp.status === "fulfilled" && weatherResp.value.ok) {
          setWeather(await weatherResp.value.json());
        }
      } finally {
        if (!cancelled) setWhitelistLoading(false);
      }
    }

    boot();
    restoreSageSession().then((restored) => {
      if (!cancelled && restored?.session) {
        let cachedAddr = "";
        try {
          cachedAddr = localStorage.getItem("fu-sage-address") || "";
        } catch {
          // ignore
        }
        const addr = restored.address || cachedAddr;
        setWallet((prev) =>
          prev.connected
            ? prev
            : {
                connected: true,
                address: addr,
                fingerprint: restored.fingerprint,
              }
        );
        if (addr) {
          setLookupAddress((prev) => prev || addr);
          setS0Address((prev) => prev || addr);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleConnectSage() {
    setWalletError("");
    try {
      const res = await connectSageWallet((pairing) => setPairingModal(pairing));
      setPairingModal(null);
      setWallet({
        connected: true,
        address: res.address || "",
        fingerprint: res.fingerprint,
      });
      if (res.address) {
        try {
          localStorage.setItem("fu-sage-address", res.address);
        } catch {
          // ignore
        }
        setLookupAddress(res.address);
        setS0Address(res.address);
        handleScanWallet(res.address);
      }
    } catch (err) {
      setPairingModal(null);
      if (!err?.cancelled) {
        setWalletError(
          err?.message || tr("Sage Wallet connection failed.", "Sage Wallet 连接失败。")
        );
      }
    }
  }

  async function handleDisconnectSage() {
    await disconnectSageWallet();
    try {
      localStorage.removeItem("fu-sage-address");
    } catch {
      // ignore
    }
    setWallet({ connected: false, address: "", fingerprint: null });
  }

  // Scan an xch1 address via MintGarden public API and filter strictly against farmers_universe_V1_whitelist.json
  async function handleScanWallet(addrInput) {
    const addr = (addrInput || lookupAddress).trim().toLowerCase();
    if (!/^xch1[0-9a-z]{58}$/.test(addr)) {
      setWalletError(
        tr(
          "Enter a valid Chia xch1 address to scan eligible V1 NFTs.",
          "请输入有效的 Chia xch1 地址以扫描符合条件的 V1 NFT。"
        )
      );
      return;
    }
    if (!whitelistIndex) {
      setWalletError(
        tr("Whitelist snapshot is still loading.", "白名单快照仍在加载中。")
      );
      return;
    }
    setWalletError("");
    setScanLoading(true);
    setLastScannedInfo(null);
    setSelectedIds([]);
    setReservation(null);

    try {
      const grouped = { Plots: [], XPlots: [], Tractors: [], Farmers: [], capsule: [] };
      let page = null;
      let unknownAddress = false;
      for (let i = 0; i < 15; i++) {
        const url = new URL(`https://api.mintgarden.io/address/${addr}/nfts`);
        url.searchParams.set("type", "owned");
        url.searchParams.set("size", "100");
        if (page) url.searchParams.set("page", page);

        const r = await fetch(url.toString());
        if (r.status === 404 && i === 0) {
          unknownAddress = true;
          break;
        }
        if (!r.ok) break;
        const d = await r.json();
        const items = d.items || [];
        for (const nft of items) {
          const lid = (nft.id || nft.launcher_id || "").toLowerCase();
          const match = whitelistIndex.byId.get(lid);
          if (match) {
            if (!grouped[match.category]) grouped[match.category] = [];
            grouped[match.category].push({
              launcher_id: lid,
              encoded_id: nft.encoded_id || match.encoded_id,
              name: nft.name || match.name,
              thumbnail: nft.thumbnail_uri,
              category: match.category,
            });
            continue;
          }
          // Step B: detect official Escape Capsules minted under our verified Minter DID
          // MintGarden returns creator_id (hex DID), creator_encoded_id (did:chia:1...), and collection_id
          const creatorIdHex = String(nft.creator_id || "").trim().toLowerCase().replace(/^0x/, "");
          const creatorEncoded = String(
            nft.creator_encoded_id || nft.minter_did || nft.minter_did_encoded_id || ""
          ).trim().toLowerCase();
          const colId = String(nft.collection_id || "").trim().toLowerCase();
          const isOfficialV2 =
            creatorIdHex === OFFICIAL_V2_DID_HEX.toLowerCase() ||
            creatorEncoded === OFFICIAL_V2_DID.toLowerCase() ||
            creatorEncoded === "did:chia:1wajl7rpt2frjvkrvf4tcuqswa9tzlu4lfmk60akwakx9mtgjlkwqquhwvj" ||
            colId === "col1aayhnez2aw7ezu66kraeyjzpg7zevs3rs2hrtnhklwv9u295uf0shgrn90";
          if (isOfficialV2 && String(nft.name || "").toLowerCase().includes("capsule")) {
            grouped.capsule.push({
              launcher_id: lid,
              encoded_id: nft.encoded_id || lid,
              name: nft.name || "Escape Capsule",
              thumbnail: nft.thumbnail_uri,
            });
          }
        }
        if (!d.next) break;
        page = d.next;
      }
      setUserNfts(grouped);
      const totalFound =
        grouped.Plots.length +
        grouped.XPlots.length +
        grouped.Tractors.length +
        grouped.Farmers.length +
        grouped.capsule.length;
      setLastScannedInfo({ address: addr, totalFound, unknownAddress });
    } catch (err) {
      setWalletError(
        tr(
          `Wallet scan failed: ${err?.message || err}`,
          `钱包扫描失败：${err?.message || err}`
        )
      );
    } finally {
      setScanLoading(false);
    }
  }

  const eligibleForCurrentTrack = track.categoryWeights
    ? Object.keys(track.categoryWeights).flatMap((cat) =>
        (userNfts[cat] || []).map((n) => ({
          ...n,
          category: n.category || cat,
          weight: track.categoryWeights[cat] || 1,
        }))
      )
    : userNfts[track.inputCategory] || [];

  const weightById = new Map(
    eligibleForCurrentTrack.map((n) => [n.launcher_id, n.weight || 1])
  );
  const selectedWeight = track.categoryWeights
    ? selectedIds.reduce((sum, id) => sum + (weightById.get(id) || 1), 0)
    : selectedIds.length;
  const requiredTarget = track.requiredWeight || track.requiredCount;
  const isSelectionComplete = selectedWeight === requiredTarget;

  function computeAutoBatch() {
    if (track.key === "capsule" && track.categoryWeights) {
      // Prefer Farmers first, then XPlots+Farmers, only touching Tractors/Plots when needed
      const farmers = (userNfts.Farmers || []).map((n) => n.launcher_id);
      const xplots = (userNfts.XPlots || []).map((n) => n.launcher_id);
      const tractors = (userNfts.Tractors || []).map((n) => n.launcher_id);
      const plots = (userNfts.Plots || []).map((n) => n.launcher_id);
      if (farmers.length >= 10) return farmers.slice(0, 10);
      if (xplots.length >= 1 && farmers.length >= 5) return [xplots[0], ...farmers.slice(0, 5)];
      if (xplots.length >= 2) return xplots.slice(0, 2);
      if (tractors.length >= 1) return [tractors[0]];
      if (plots.length >= 1) return [plots[0]];
      return [];
    }
    if (track.categoryWeights) {
      const plots = (userNfts.Plots || []).map((n) => n.launcher_id);
      const xplots = (userNfts.XPlots || []).map((n) => n.launcher_id);
      const target = track.requiredWeight || 8;
      const maxPlots = Math.min(plots.length, Math.floor(target / 2));
      for (let p = maxPlots; p >= 0; p--) {
        const neededX = target - p * 2;
        if (xplots.length >= neededX) {
          return [...plots.slice(0, p), ...xplots.slice(0, neededX)];
        }
      }
      return [];
    }
    return eligibleForCurrentTrack.length >= track.requiredCount
      ? eligibleForCurrentTrack.slice(0, track.requiredCount).map((n) => n.launcher_id)
      : [];
  }

  const autoBatchIds = computeAutoBatch();

  // Auto-Batch: selects exact required batch (8 pts Plots/XPLOTS, 4 Tractors, 10 Farmers, or 4 Capsules)
  function handleAutoBatch() {
    if (!autoBatchIds.length) return;
    setSelectedIds(autoBatchIds);
    setReservation(null);
    setGeneratedOffer(null);
    setMigrateStatus(null);
  }

  function toggleNft(id) {
    setReservation(null);
    setGeneratedOffer(null);
    setMigrateStatus(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (track.categoryWeights) {
        const currentW = prev.reduce((s, x) => s + (weightById.get(x) || 1), 0);
        const addW = weightById.get(id) || 1;
        if (currentW + addW > track.requiredWeight) return prev;
        return [...prev, id];
      }
      if (prev.length >= track.requiredCount) return prev;
      return [...prev, id];
    });
  }

  // Step 1: Atomic D1 Reservation (POST /api/reserve)
  async function handleReserve() {
    setBusy(true);
    setMigrateStatus(null);
    setGeneratedOffer(null);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/reserve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_category: track.key,
          launcher_ids: selectedIds,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || tr("Reservation failed.", "预订失败。"));
      setReservation(data);
    } catch (err) {
      setMigrateStatus({ type: "error", text: err?.message || String(err) });
    } finally {
      setBusy(false);
    }
  }

  // Option 1: Generate Distributor Maker Offer (POST /api/offer) — accept in 1 click in Sage Wallet (no WalletConnect required!)
  async function handleGenerateOffer() {
    if (!reservation) return;
    setBusy(true);
    setMigrateStatus(null);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/offer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_v2_launcher_id: reservation.target_v2_launcher_id,
          launcher_ids: selectedIds,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.offer)
        throw new Error(data.error || tr("Offer generation failed.", "Offer 生成失败。"));
      setGeneratedOffer(data);
    } catch (err) {
      setMigrateStatus({ type: "error", text: err?.message || String(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyOffer() {
    if (!generatedOffer?.offer) return;
    const ok = await copyTextToClipboard(generatedOffer.offer);
    if (ok) {
      setOfferCopied(true);
      setTimeout(() => setOfferCopied(false), 2000);
    }
  }

  function handleDownloadOffer() {
    if (!generatedOffer?.offer) return;
    const blob = new Blob([generatedOffer.offer], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `farmers-universe-${track.key}-${(generatedOffer.target_v2_encoded_id || "v2").slice(0, 12)}.offer`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleTakeGeneratedOfferViaSage() {
    if (!generatedOffer?.offer) return;
    if (!wallet.connected) {
      setWalletError(
        tr(
          "Connect Sage Wallet first, or use Copy / Download .offer to accept manually in Sage.",
          "请先连接 Sage Wallet，或使用复制 / 下载 .offer 文件在 Sage 中手动接受。"
        )
      );
      return;
    }
    setBusy(true);
    setMigrateStatus(null);
    try {
      const feeMojos = Math.max(0, Math.round((Number(swapFeeXch) || 0) * 1e12));
      await takeOfferInSage({ offer: generatedOffer.offer, feeMojos });
      setMigrateStatus({
        type: "success",
        text: tr(
          "Offer accepted in Sage Wallet! Waiting for Chia Mainnet block confirmation...",
          "已在 Sage Wallet 中接受 Offer！正在等待 Chia 主网区块确认..."
        ),
      });
    } catch (err) {
      setMigrateStatus({ type: "error", text: err?.message || String(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckOfferStatus() {
    if (!generatedOffer?.target_v2_launcher_id) return;
    setCheckingSettlement(true);
    try {
      const r = await fetch(`${API_BASE_URL}/api/offer/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_v2_launcher_id: generatedOffer.target_v2_launcher_id }),
      });
      const d = await r.json();
      if (d.settled) {
        setMigrateStatus({
          type: "success",
          text: tr(
            `Burn-to-Mint confirmed on Chia Mainnet! (${generatedOffer.target_v2_name || "V2 NFT"} received & V1 burned)`,
            `Chia 主网销毁铸造已确认！（已收到 ${generatedOffer.target_v2_name || "V2 NFT"}，V1 已销毁）`
          ),
        });
        setGeneratedOffer(null);
        setReservation(null);
        setSelectedIds([]);
        fetch(`${API_BASE_URL}/api/stats`)
          .then((sr) => (sr.ok ? sr.json() : null))
          .then((sd) => sd && setStats(sd))
          .catch(() => {});
      } else {
        setMigrateStatus({
          type: "info",
          text: tr(
            "Offer still pending on-chain. Accept it in Sage Wallet and wait ~30-60s for block confirmation.",
            "Offer 仍在链上待确认。请在 Sage Wallet 中接受并等待约 30-60 秒以待区块确认。"
          ),
        });
      }
    } catch (err) {
      setMigrateStatus({ type: "error", text: err?.message || String(err) });
    } finally {
      setCheckingSettlement(false);
    }
  }

  // Option 3: Sage Wallet CHIP-0002 Partial Offer Signature + Signer Broadcast (POST /api/migrate)
  async function handleSignAndMigrate() {
    if (!reservation) return;
    if (!wallet.connected) {
      setWalletError(
        tr(
          "Connect Sage Wallet via WalletConnect v2 first — or use Option 1 (Generate Offer) without connecting.",
          "请先通过 WalletConnect v2 连接 Sage Wallet——或无需连接直接使用方案 1（生成 Offer）。"
        )
      );
      return;
    }
    setBusy(true);
    setMigrateStatus(null);
    try {
      const encodedByLauncher = new Map(
        eligibleForCurrentTrack.map((nft) => [nft.launcher_id, nft.encoded_id])
      );
      const v1EncodedIds = selectedIds.map(
        (id) => encodedByLauncher.get(id) || whitelistIndex?.byId?.get(id)?.encoded_id || id
      );

      const feeMojos = Math.max(0, Math.round((Number(swapFeeXch) || 0) * 1e12));
      const offer = await createBurnToMintOffer({
        v1EncodedIds,
        v1LauncherIds: selectedIds,
        targetV2EncodedId: reservation.target_v2_encoded_id,
        targetV2LauncherId: reservation.target_v2_launcher_id,
        feeMojos,
      });

      const resp = await fetch(`${API_BASE_URL}/api/migrate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offer,
          target_v2_launcher_id: reservation.target_v2_launcher_id,
          launcher_ids: selectedIds,
        }),
      });
      const data = await resp.json();
      if (!resp.ok)
        throw new Error(data.error || tr("Migration broadcast failed.", "迁移广播失败。"));

      setMigrateStatus({
        type: "success",
        text: tr(
          `Burn-to-Mint broadcast on Chia Mainnet! TX: ${data.tx_id} — track confirmation live in the Explorer tab.`,
          `销毁铸造交易已广播至 Chia 主网！交易 ID：${data.tx_id} — 可在“浏览器”标签页实时追踪确认进度。`
        ),
        showExplorerLink: true,
      });
      setGeneratedOffer(null);
      setReservation(null);
      setSelectedIds([]);
      fetch(`${API_BASE_URL}/api/stats`)
        .then((sr) => (sr.ok ? sr.json() : null))
        .then((sd) => sd && setStats(sd))
        .catch(() => {});
    } catch (err) {
      setMigrateStatus({ type: "error", text: err?.message || String(err) });
    } finally {
      setBusy(false);
    }
  }

  async function refreshTreasury() {
    setTreasuryLoading(true);
    try {
      const r = await fetch(`${API_BASE_URL}/api/treasury`);
      if (r.ok) setTreasury(await r.json());
    } catch {
      // ignore transient errors
    } finally {
      setTreasuryLoading(false);
    }
  }

  async function openDonateModal() {
    setDonateOpen(true);
    setDonateStatus(null);
    refreshTreasury();
    if (!donateQr) {
      try {
        const url = await QRCode.toDataURL(DISTRIBUTOR_ADDRESS, { width: 220, margin: 2 });
        setDonateQr(url);
      } catch {
        // ignore QR error
      }
    }
  }

  async function copyDistributorAddress() {
    const ok = await copyTextToClipboard(DISTRIBUTOR_ADDRESS);
    if (ok) {
      setDonateCopied(true);
      setTimeout(() => setDonateCopied(false), 2000);
    }
  }

  async function handleDonateViaSage(amountOverride) {
    const amt = amountOverride ?? donateAmount;
    if (!wallet.connected) {
      setDonateStatus({
        type: "info",
        text: tr(
          "Scan the QR code or copy the XCH address in Sage Wallet — or connect Sage Wallet first to send in 1 click.",
          "请在 Sage Wallet 中扫描二维码或复制 XCH 地址——或先连接 Sage Wallet 一键发送。"
        ),
      });
      return;
    }
    setBusy(true);
    setDonateStatus(null);
    try {
      await sendXchDonation({ address: DISTRIBUTOR_ADDRESS, amountXch: amt });
      setDonateStatus({
        type: "success",
        text: tr(
          `Thank you! Sent ${amt} XCH to the V2 distributor wallet.`,
          `感谢支持！已向 V2 分发钱包发送 ${amt} XCH。`
        ),
      });
      setTimeout(refreshTreasury, 4000);
    } catch (err) {
      setDonateStatus({ type: "error", text: err?.message || String(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleSeason0Register(e) {
    e.preventDefault();
    setS0Status(null);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/season0/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet_address: s0Address }),
      });
      const data = await resp.json();
      if (!resp.ok)
        throw new Error(data.error || tr("Registration failed.", "注册失败。"));
      setS0Status({
        type: "success",
        text: tr(
          `Registered ${data.wallet_address} for Season 0 (0 XCH fee)!`,
          `已为 ${data.wallet_address} 注册第 0 赛季（0 XCH 手续费）！`
        ),
      });
    } catch (err) {
      setS0Status({ type: "error", text: err?.message || String(err) });
    }
  }

  const simulatedSeason0Score = useMemo(() => {
    const base =
      simCounts.astro_plot * 100 +
      simCounts.astro_rover * 120 +
      simCounts.space_farmer * 250;
    const fullSets = Math.min(
      simCounts.astro_plot,
      simCounts.astro_rover,
      simCounts.space_farmer
    );
    const synergy = fullSets * 150;
    const mult = weather?.weather?.multiplier || 1.25;
    return { base, synergy, total: Math.round((base + synergy) * mult), fullSets };
  }, [simCounts, weather]);

  const reservationSecondsLeft = reservation
    ? Math.max(0, reservation.reserved_until - nowSec)
    : 0;

  return (
    <div className="min-h-[100dvh] flex flex-col overflow-x-clip">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-emerald-200/70 bg-white/85 dark:border-white/10 dark:bg-space-950/90 backdrop-blur-md shadow-sm shadow-emerald-900/5 dark:shadow-none transition-colors">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-xl bg-gradient-to-br from-emerald-500 via-teal-400 to-amber-400 dark:from-emerald-400 dark:to-cyan-500 flex items-center justify-center text-white dark:text-space-950 font-black text-xs sm:text-sm shadow-md shadow-emerald-500/25">
              FU
            </div>
            <div className="min-w-0">
              <div className="font-bold tracking-tight text-slate-900 dark:text-white leading-tight text-sm sm:text-base truncate">
                Farmers <span className="text-emerald-600 dark:text-emerald-400">Universe</span>
              </div>
              <div className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {tr("Chia Network · Exclusive Sage Wallet CHIP-0002", "Chia 网络 · Sage Wallet CHIP-0002 专属")}
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 shrink-0 bg-emerald-50/90 dark:bg-space-900/90 p-1 rounded-xl border border-emerald-200/80 dark:border-white/10">
            <button
              onClick={() => setActiveTab("chapter1")}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition inline-flex items-center gap-1.5 ${
                activeTab === "chapter1"
                  ? "bg-white text-amber-700 border border-amber-200 shadow-sm dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30 dark:shadow-none"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span>{tr("Chapter 1", "第 1 章")}</span>
            </button>
            <button
              onClick={() => setActiveTab("migrate")}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition ${
                activeTab === "migrate"
                  ? "bg-white text-emerald-700 border border-emerald-200 shadow-sm dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30 dark:shadow-none"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {tr("Migration", "迁移")}
            </button>
            <button
              onClick={() => setActiveTab("whitelist")}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition inline-flex items-center gap-1.5 ${
                activeTab === "whitelist"
                  ? "bg-white text-rose-700 border border-rose-200 shadow-sm dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/30 dark:shadow-none"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{tr("Whitelist", "白名单")}</span>
            </button>
            <button
              onClick={() => setActiveTab("explorer")}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition inline-flex items-center gap-1.5 ${
                activeTab === "explorer"
                  ? "bg-white text-sky-700 border border-sky-200 shadow-sm dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/30 dark:shadow-none"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{tr("Explorer", "浏览器")}</span>
              {(stats?.pending_confirmation || 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-amber-500 text-white">
                  {stats.pending_confirmation}
                </span>
              )}
            </button>
            <a
              href={isZh ? "/whitepaper.html?lang=zh" : "/whitepaper.html"}
              className="px-4 py-1.5 rounded-lg text-sm font-semibold text-slate-600 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-300 transition"
            >
              {tr("Whitepaper", "白皮书")}
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Install Web App (PWA) button when installable / on mobile */}
            {pwa.canShowHeaderBtn && (
              <button
                onClick={pwa.triggerInstall}
                className="flex items-center gap-1 px-2 sm:px-2.5 py-2 rounded-xl bg-cyan-100/80 hover:bg-cyan-200/80 border border-cyan-300/70 text-cyan-800 dark:bg-cyan-500/15 dark:hover:bg-cyan-500/25 dark:border-cyan-400/35 dark:text-cyan-300 text-xs font-bold leading-4 transition touch-manipulation shrink-0"
                title={tr("Install Farmers Universe App", "安装 Farmers Universe 应用")}
                aria-label={tr("Install Farmers Universe App", "安装 Farmers Universe 应用")}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">{tr("Install App", "安装应用")}</span>
              </button>
            )}

            {/* Language Toggle (EN <-> 中文) */}
            <button
              onClick={toggleLang}
              className="px-2.5 py-2 rounded-xl bg-emerald-100/80 hover:bg-emerald-200/80 border border-emerald-300/70 text-emerald-800 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 dark:text-emerald-300 text-xs font-bold leading-4 transition touch-manipulation shrink-0"
              title={tr("Switch to Simplified Chinese (中文)", "切换为英文 (EN)")}
              aria-label={tr("Switch to Simplified Chinese", "切换为英文")}
            >
              {isZh ? "EN" : "中文"}
            </button>

            {/* Theme Toggle (Light Sunny Default <-> Dark Space) */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-amber-100/80 hover:bg-amber-200/80 border border-amber-300/70 text-amber-700 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 dark:text-amber-300 transition touch-manipulation"
              title={
                theme === "dark"
                  ? tr("Switch to Sunny Light theme", "切换为明亮主题")
                  : tr("Switch to Dark Space theme", "切换为深空暗色主题")
              }
              aria-label={
                theme === "dark"
                  ? tr("Switch to Sunny Light theme", "切换为明亮主题")
                  : tr("Switch to Dark Space theme", "切换为深空暗色主题")
              }
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={openDonateModal}
              className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-amber-100/80 border border-amber-300 text-amber-800 hover:bg-amber-200/80 dark:bg-amber-500/15 dark:border-amber-400/40 dark:text-amber-300 dark:hover:bg-amber-500/25 text-xs sm:text-sm font-semibold transition touch-manipulation whitespace-nowrap"
            >
              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-amber-500/30 dark:fill-amber-400/30 shrink-0" />
              <span className="hidden sm:inline">{tr("Donate XCH", "捐赠 XCH")}</span>
              <span className="sm:hidden">XCH</span>
            </button>

            {wallet.connected ? (
              <button
                onClick={handleDisconnectSage}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-800 hover:bg-emerald-200/80 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/25 text-xs sm:text-sm font-semibold transition touch-manipulation whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden sm:inline">
                  Sage #{wallet.fingerprint || tr("Connected", "已连接")}
                </span>
                <span className="sm:hidden">Sage ✓</span>
              </button>
            ) : (
              <button
                onClick={handleConnectSage}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 dark:from-emerald-500 dark:to-cyan-500 text-white dark:text-space-950 font-semibold text-xs sm:text-sm hover:brightness-105 transition shadow-md shadow-emerald-500/25 touch-manipulation whitespace-nowrap"
              >
                <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden sm:inline">{tr("Connect Sage Wallet", "连接 Sage Wallet")}</span>
                <span className="sm:hidden">{tr("Connect", "连接")}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 py-5 sm:py-8 space-y-5 sm:space-y-8">
        {/* Global Alert Banner (always visible at top on mobile!) */}
        {walletError && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 px-4 py-3 text-sm flex items-start sm:items-center justify-between gap-2 shadow-sm">
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-amber-600 dark:text-amber-300" />
              <span className="break-words min-w-0">{walletError}</span>
            </div>
            <button
              onClick={() => setWalletError("")}
              className="p-1 rounded-lg hover:bg-amber-200/60 dark:hover:bg-white/10 shrink-0"
              aria-label={tr("Dismiss alert", "关闭提示")}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Mobile Tab Switcher */}
        <div className="grid grid-cols-3 sm:grid-cols-5 md:hidden gap-1.5">
          <button
            onClick={() => setActiveTab("chapter1")}
            className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold border transition touch-manipulation truncate ${
              activeTab === "chapter1"
                ? "bg-amber-100 border-amber-400 text-amber-800 dark:bg-amber-500/20 dark:border-amber-500/40 dark:text-amber-300"
                : "bg-white/90 border-slate-200 text-slate-600 dark:bg-space-900 dark:border-white/10 dark:text-slate-400"
            }`}
          >
            {tr("Chapter 1", "第 1 章")}
          </button>
          <button
            onClick={() => setActiveTab("migrate")}
            className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold border transition touch-manipulation truncate ${
              activeTab === "migrate"
                ? "bg-emerald-100 border-emerald-400 text-emerald-800 dark:bg-emerald-500/20 dark:border-emerald-500/40 dark:text-emerald-300"
                : "bg-white/90 border-slate-200 text-slate-600 dark:bg-space-900 dark:border-white/10 dark:text-slate-400"
            }`}
          >
            {tr("Migration", "迁移")}
          </button>
          <button
            onClick={() => setActiveTab("whitelist")}
            className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold border transition touch-manipulation truncate ${
              activeTab === "whitelist"
                ? "bg-rose-100 border-rose-400 text-rose-800 dark:bg-rose-500/20 dark:border-rose-500/40 dark:text-rose-300"
                : "bg-white/90 border-slate-200 text-slate-600 dark:bg-space-900 dark:border-white/10 dark:text-slate-400"
            }`}
          >
            {tr("Whitelist", "白名单")}
          </button>
          <button
            onClick={() => setActiveTab("explorer")}
            className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold border transition touch-manipulation flex items-center justify-center gap-1 truncate ${
              activeTab === "explorer"
                ? "bg-sky-100 border-sky-400 text-sky-800 dark:bg-sky-500/20 dark:border-sky-500/40 dark:text-sky-300"
                : "bg-white/90 border-slate-200 text-slate-600 dark:bg-space-900 dark:border-white/10 dark:text-slate-400"
            }`}
          >
            <span>{tr("Explorer", "浏览器")}</span>
            {(stats?.pending_confirmation || 0) > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-amber-500 text-white">
                {stats.pending_confirmation}
              </span>
            )}
          </button>
          <a
            href={isZh ? "/whitepaper.html?lang=zh" : "/whitepaper.html"}
            className="py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold border transition touch-manipulation truncate text-center bg-white/90 border-slate-200 text-slate-600 hover:border-emerald-400 hover:text-emerald-700 dark:bg-space-900 dark:border-white/10 dark:text-slate-400 dark:hover:text-emerald-300"
          >
            {tr("Whitepaper", "白皮书")}
          </a>
        </div>

        {/* Migration Hero (only shown on Migration tab) */}
        {activeTab === "migrate" && (
        <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/70 to-amber-50/80 shadow-xl shadow-emerald-900/5 dark:border-white/10 dark:bg-gradient-to-br dark:from-space-900 dark:via-space-900 dark:to-space-800 dark:shadow-none p-4 sm:p-6 md:p-10 transition-colors">
          <div className="grid md:grid-cols-2 gap-6 md:gap-8 items-center">
            <div className="space-y-3.5 sm:space-y-4 min-w-0">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 max-w-full px-2.5 sm:px-3 py-1 rounded-full bg-emerald-100/90 border border-emerald-300/80 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-300 text-[11px] sm:text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {tr("V1 Cutoff:", "V1 快照截止：")} {WHITELIST_CUTOFF}
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                {tr("Evacuate V1.", "撤离 V1。")}{" "}
                <span className="bg-gradient-to-r from-emerald-600 via-teal-500 to-amber-500 dark:from-emerald-400 dark:via-cyan-300 dark:to-amber-300 bg-clip-text text-transparent">
                  {tr("Rebuild in Orbit.", "轨道重建。")}
                </span>
              </h1>
              <p className="text-slate-600 dark:text-slate-300 text-sm md:text-base leading-relaxed">
                {tr(
                  "Atomic 2-step Burn-to-Mint powered by Chia Offers & Sage Wallet (CHIP-0002). Burn eligible V1 NFTs directly to the official Chia burn address and claim your HD orbital V2 fleet for Chapter 1.",
                  "基于 Chia Offers 与 Sage Wallet（CHIP-0002）的原子化两步销毁铸造。将符合条件的 V1 NFT 直接销毁至官方 Chia 销毁地址，即可领取你的高清轨道 V2 舰队，备战第 1 章。"
                )}
              </p>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1 sm:pt-2">
                <div className="rounded-xl sm:rounded-2xl bg-white/90 border border-emerald-200/70 shadow-sm dark:bg-space-950/70 dark:border-white/10 dark:shadow-none p-2.5 sm:p-3 min-w-0">
                  <div className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                    {tr("Whitelisted V1", "白名单 V1")}
                  </div>
                  <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    {whitelistLoading
                      ? "..."
                      : (whitelistIndex?.total || 14204).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl sm:rounded-2xl bg-white/90 border border-amber-200/70 shadow-sm dark:bg-space-950/70 dark:border-white/10 dark:shadow-none p-2.5 sm:p-3 min-w-0">
                  <div className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                    {tr("V1 Burned", "已销毁 V1")}
                  </div>
                  <div className="text-base sm:text-lg font-bold text-amber-600 dark:text-amber-400">
                    {stats
                      ? Object.values(stats.burned || {})
                          .reduce((a, b) => a + b, 0)
                          .toLocaleString()
                      : "0"}
                  </div>
                </div>
                <div className="rounded-xl sm:rounded-2xl bg-white/90 border border-teal-200/70 shadow-sm dark:bg-space-950/70 dark:border-white/10 dark:shadow-none p-2.5 sm:p-3 min-w-0">
                  <div className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                    {tr("Chapter 1", "第 1 章")}
                  </div>
                  <div className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    0 XCH
                  </div>
                </div>
              </div>
            </div>

            {/* 2x2 Live IPFS Artwork Showcase */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {MIGRATION_TRACKS.map((t) => {
                const loc = localizeTrack(t, tr);
                return (
                <div
                  key={t.key}
                  className="group relative rounded-xl sm:rounded-2xl overflow-hidden border-2 border-white shadow-md shadow-emerald-900/10 bg-emerald-50 dark:border dark:border-white/10 dark:bg-space-950 dark:shadow-none aspect-square"
                >
                  <img
                    src={t.previewImage}
                    alt={loc.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent p-2 sm:p-2.5">
                    <div className="text-[11px] sm:text-xs font-bold text-white leading-tight truncate">
                      {loc.title}
                    </div>
                    <div className="text-[10px] text-emerald-300 font-medium truncate">
                      {loc.shortRatioLabel}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {/* TAB 1: BURN-TO-MINT MIGRATION */}
        {activeTab === "migrate" && (
          <section className="space-y-5 sm:space-y-6">
            {/* Live Chia Mempool Congestion Alert (shown automatically when >= 75% full) */}
            {mempoolState?.congested && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50/95 dark:border-amber-500/40 dark:bg-amber-500/10 p-3.5 sm:p-4 flex items-start gap-3 shadow-sm">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs sm:text-sm text-amber-950 dark:text-amber-100 min-w-0">
                  <div className="font-bold flex flex-wrap items-center gap-2">
                    <span>
                      {tr(
                        `Chia Network Mempool Congested (${mempoolState.fillPct}% full)`,
                        `Chia 网络内存池拥堵（已占用 ${mempoolState.fillPct}%）`
                      )}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-200/80 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                      {tr(`${mempoolState.txCount} pending txs`, `${mempoolState.txCount} 笔待确认交易`)}
                    </span>
                  </div>
                  <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                    {isZh ? (
                      <>
                        Chia 主网当前交易繁忙。<strong>0 XCH 兑换</strong>（尤其是 10 名农夫兑换 Escape Capsule 逃生舱的批量交易）可能会卡顿或被 Chia 节点丢弃，并在约 10 分钟后自动解锁（你的 NFT 绝不会丢失）。
                      </>
                    ) : (
                      <>
                        Chia Mainnet is currently experiencing heavy traffic. <strong>0 XCH swaps</strong> (especially 10-Farmer Escape Capsule batches) may stall or be dropped by Chia nodes and automatically unlock after ~10 min (your NFTs are never lost).
                      </>
                    )}
                  </p>
                  <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                    {isZh ? (
                      <>
                        <strong>快速确认建议：</strong>每次仅提交 <strong>1 笔兑换</strong>（等待区块确认后再进行下一笔），并在下方选择少量 Chia 网络手续费（<strong>0.002–0.008 XCH</strong>）通过 Sage Wallet 提交。
                      </>
                    ) : (
                      <>
                        <strong>Tip for instant confirmation:</strong> submit <strong>1 swap at a time</strong> (wait for block confirmation before starting the next) and select a small Chia network fee below (<strong>0.002–0.008 XCH</strong>) in Sage Wallet.
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}

            {/* Migration Track Selector */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {MIGRATION_TRACKS.map((t) => {
                const active = selectedTrack === t.key;
                const inv = stats?.inventory?.[t.key];
                const acc = TRACK_ACCENTS[t.accent] || TRACK_ACCENTS.emerald;
                const loc = localizeTrack(t, tr);
                return (
                  <button
                    key={t.key}
                    onClick={() => {
                      setSelectedTrack(t.key);
                      setSelectedIds([]);
                      setReservation(null);
                      setGeneratedOffer(null);
                      setMigrateStatus(null);
                    }}
                    className={`text-left p-3 sm:p-4 rounded-2xl border transition touch-manipulation min-w-0 ${
                      active
                        ? `${acc.activeLight} dark:bg-space-800 dark:border-emerald-400/60 dark:ring-0 dark:shadow-lg dark:shadow-emerald-500/10`
                        : "bg-white/90 border-slate-200/80 shadow-sm hover:border-emerald-300 hover:shadow-md dark:bg-space-900/70 dark:border-white/10 dark:shadow-none dark:hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5 mb-1.5 sm:mb-2">
                      <span className="font-bold text-xs sm:text-base text-slate-900 dark:text-white leading-snug">
                        {loc.title}
                      </span>
                      <span
                        className={`text-[10px] sm:text-[11px] shrink-0 font-semibold px-1.5 sm:px-2 py-0.5 rounded-full ${acc.badgeLight} dark:bg-white/10 dark:text-slate-200`}
                      >
                        {t.ratioBadge || `${t.requiredCount}:1`}
                      </span>
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 mb-1.5 sm:mb-2 leading-snug">
                      {loc.ratioLabel}
                    </div>
                    <div className={`text-[11px] font-semibold ${acc.availLight} dark:text-emerald-300`}>
                      {tr("Available V2:", "可用 V2：")} {inv ? inv.available : tr("Pending Mint", "待铸造")}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Wallet Scanner & Auto-Batch Console */}
            <div className="grid lg:grid-cols-3 gap-5 sm:gap-6">
              <div className="lg:col-span-2 min-w-0 rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 shadow-lg shadow-emerald-900/5 dark:border-white/10 dark:bg-space-900/80 dark:shadow-none p-4 sm:p-6 space-y-4 sm:space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Layers className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="truncate">
                        {trackLoc.title} — {tr("Eligible Assets", "符合条件的资产")}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {trackLoc.description}
                    </p>
                  </div>
                  <button
                    onClick={handleAutoBatch}
                    disabled={autoBatchIds.length === 0}
                    className="px-3.5 py-2 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-800 hover:bg-emerald-200/80 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/25 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition touch-manipulation"
                  >
                    {track.categoryWeights
                      ? tr(`Auto-Batch (${requiredTarget} pts)`, `一键配组（${requiredTarget} 分）`)
                      : tr(`Auto-Batch (${track.requiredCount})`, `一键配组（${track.requiredCount}）`)}
                  </button>
                </div>

                {/* xch1 Address Lookup Bar */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={lookupAddress}
                      onChange={(e) => setLookupAddress(e.target.value)}
                      placeholder={tr("Paste Chia xch1... address to scan V1 NFTs", "粘贴 Chia xch1... 地址以扫描 V1 NFT")}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white dark:bg-space-950 dark:border-white/10 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-emerald-400 dark:focus:bg-space-950 transition"
                    />
                  </div>
                  <button
                    onClick={() => handleScanWallet()}
                    disabled={scanLoading}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-white/10 dark:hover:bg-white/15 text-sm font-semibold transition disabled:opacity-50 shrink-0 touch-manipulation"
                  >
                    {scanLoading ? tr("Scanning...", "扫描中...") : tr("Scan V1", "扫描 V1")}
                  </button>
                </div>

                {lastScannedInfo && lastScannedInfo.totalFound === 0 && (
                  <div className="rounded-2xl border border-amber-300/90 bg-amber-50/90 dark:border-amber-500/35 dark:bg-amber-500/10 p-4 text-xs sm:text-sm text-amber-950 dark:text-amber-200 space-y-1.5">
                    <div className="font-bold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
                      <span>
                        {lastScannedInfo.unknownAddress
                          ? tr(
                              "This xch1 address has no NFTs on-chain yet.",
                              "该 xch1 地址链上尚无任何 NFT。"
                            )
                          : tr(
                              "0 eligible V1/XPLOT or Escape Capsule NFTs found on this xch1 address.",
                              "该 xch1 地址未找到符合条件的 V1/XPLOT 或 Escape Capsule（逃生舱）NFT。"
                            )}
                      </span>
                    </div>
                    <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                      {isZh ? (
                        <>
                          <strong>正在使用 Sage Wallet 或 Chia Wallet？</strong>Chia 钱包采用 HD 地址轮换机制，你的旧版 V1 NFT 通常位于同一钱包的<strong>较早收款地址</strong>上。请在 Sage Wallet（或{" "}
                          <a
                            href="https://mintgarden.io"
                            target="_blank"
                            rel="noreferrer"
                            className="underline font-semibold"
                          >
                            MintGarden.io
                          </a>
                          ）中打开任意一个 V1 NFT，复制其实际持有者 <code className="font-mono">xch1...</code> 地址，再在上方扫描该地址。
                        </>
                      ) : (
                        <>
                          <strong>Using Sage Wallet or Chia Wallet?</strong> Chia wallets use HD address rotation, so your
                          legacy V1 NFTs often sit on an <strong>older receive address</strong> of the same wallet. Open any
                          of your V1 NFTs in Sage Wallet (or on{" "}
                          <a
                            href="https://mintgarden.io"
                            target="_blank"
                            rel="noreferrer"
                            className="underline font-semibold"
                          >
                            MintGarden.io
                          </a>
                          ), copy its exact owner <code className="font-mono">xch1...</code> address, and scan that address
                          above.
                        </>
                      )}
                    </p>
                    <p className="text-[11px] text-amber-800/90 dark:text-amber-300/80">
                      {isZh ? (
                        <>
                          第 1 章提示：请将你所有已迁移的 Farmers Universe NFT 集中保存在你在任务控制中心注册的同一个{" "}
                          <code className="font-mono">xch1...</code> 地址下。
                        </>
                      ) : (
                        <>
                          Tip for Chapter 1: keep all your migrated Farmers Universe NFTs on the single{" "}
                          <code className="font-mono">xch1...</code> address you register in Mission Control.
                        </>
                      )}
                    </p>
                  </div>
                )}

                {/* Eligible NFT Grid */}
                {eligibleForCurrentTrack.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-emerald-300/90 bg-emerald-50/40 dark:border-white/15 dark:bg-transparent p-5 sm:p-8 text-center text-sm text-slate-600 dark:text-slate-400 break-words">
                    {isZh ? (
                      <>
                        扫描你的{" "}
                        <code className="text-emerald-700 dark:text-emerald-300 font-semibold">
                          xch1...
                        </code>{" "}
                        地址或连接{" "}
                        <strong className="text-slate-900 dark:text-white">Sage Wallet</strong>，以加载经{" "}
                        <a
                          href="/farmers_universe_V1_whitelist.json"
                          target="_blank"
                          rel="noreferrer"
                          className="text-teal-700 dark:text-cyan-300 underline font-medium break-all"
                        >
                          farmers_universe_V1_whitelist.json
                        </a>{" "}
                        验证、符合条件的{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {trackLoc.inputCategoryLabel}
                        </strong>
                        。
                      </>
                    ) : (
                      <>
                        Scan your{" "}
                        <code className="text-emerald-700 dark:text-emerald-300 font-semibold">
                          xch1...
                        </code>{" "}
                        address or connect{" "}
                        <strong className="text-slate-900 dark:text-white">Sage Wallet</strong> to load
                        eligible{" "}
                        <strong className="text-slate-900 dark:text-white">
                          {track.categoryWeights ? Object.keys(track.categoryWeights).join(" / ") : track.inputCategory}
                        </strong>{" "}
                        verified against{" "}
                        <a
                          href="/farmers_universe_V1_whitelist.json"
                          target="_blank"
                          rel="noreferrer"
                          className="text-teal-700 dark:text-cyan-300 underline font-medium break-all"
                        >
                          farmers_universe_V1_whitelist.json
                        </a>
                        .
                      </>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3 max-h-96 overflow-y-auto pr-1">
                    {eligibleForCurrentTrack.map((nft) => {
                      const picked = selectedIds.includes(nft.launcher_id);
                      return (
                        <button
                          key={nft.launcher_id}
                          onClick={() => toggleNft(nft.launcher_id)}
                          className={`rounded-2xl overflow-hidden border text-left transition touch-manipulation ${
                            picked
                              ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400/50 dark:border-emerald-400 dark:bg-emerald-500/15 dark:ring-emerald-400/40"
                              : "border-slate-200 bg-white hover:border-emerald-300 dark:border-white/10 dark:bg-space-950 dark:hover:border-white/25"
                          }`}
                        >
                          {nft.thumbnail ? (
                            <img
                              src={resolveAssetImage(nft.thumbnail)}
                              alt={nft.name}
                              className="w-full aspect-square object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full aspect-square bg-slate-100 dark:bg-space-800 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                              NFT
                            </div>
                          )}
                          <div className="p-2">
                            <div className="flex items-center justify-between gap-1">
                              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {nft.name}
                              </div>
                              {track.categoryWeights && (
                                <span
                                  className={`text-[9px] shrink-0 font-bold px-1.5 py-0.5 rounded-full ${
                                    nft.weight >= 10
                                      ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                                      : nft.weight >= 5
                                      ? "bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300"
                                      : nft.weight >= 2
                                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                                      : "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                                  }`}
                                >
                                  {nft.weight === 1
                                    ? tr("1 pt", "1 分")
                                    : tr(`${nft.weight} pts`, `${nft.weight} 分`)}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">
                              {nft.launcher_id.slice(0, 12)}...
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Column: Atomic 2-Step Burn-to-Mint Panel */}
              <div className="min-w-0 rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/95 shadow-lg shadow-emerald-900/5 dark:border-white/10 dark:bg-space-900/90 dark:shadow-none p-4 sm:p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-4 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Flame className="w-5 h-5 shrink-0 text-orange-500 dark:text-amber-400" />
                      <span>{tr("2-Step Burn-to-Mint", "两步销毁铸造")}</span>
                    </h3>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                      {track.categoryWeights
                        ? tr(
                            `${selectedWeight} / ${requiredTarget} pts (${selectedIds.length} NFTs)`,
                            `${selectedWeight} / ${requiredTarget} 分（${selectedIds.length} 个 NFT）`
                          )
                        : tr(
                            `${selectedIds.length} / ${track.requiredCount} selected`,
                            `已选 ${selectedIds.length} / ${track.requiredCount}`
                          )}
                    </span>
                  </div>

                  {/* Step 1: Reserve */}
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 dark:bg-space-950 dark:border-white/10 p-4 space-y-3">
                    <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                      {tr("Step 1 · Atomic Reservation (5 min)", "第 1 步 · 原子预订（5 分钟）")}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {isZh ? (
                        <>
                          为你的钱包专属锁定 1 个精确的{" "}
                          <strong className="text-slate-900 dark:text-white">{trackLoc.title}</strong>
                          ，确保签名期间不会被其他玩家抢先领取。
                        </>
                      ) : (
                        <>
                          Locks 1 exact{" "}
                          <strong className="text-slate-900 dark:text-white">{track.title}</strong>{" "}
                          exclusively for your wallet so no other player can claim it during signing.
                        </>
                      )}
                    </p>
                    <button
                      onClick={handleReserve}
                      disabled={busy || !isSelectionComplete}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white dark:bg-emerald-500 dark:from-emerald-500 dark:to-emerald-500 dark:text-space-950 font-bold text-sm hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-sm shadow-emerald-500/20 touch-manipulation"
                    >
                      {busy && !reservation
                        ? tr("Reserving...", "预订中...")
                        : tr(`Reserve 1 ${track.title}`, `预订 1 个 ${trackLoc.title}`)}
                    </button>
                  </div>

                  {/* Active Reservation Preview */}
                  {reservation && (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-300 dark:bg-emerald-500/10 dark:border-emerald-500/40 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-emerald-800 dark:text-emerald-300 truncate">
                          {tr("Reserved:", "已预订：")} {reservation.target_v2_name}
                        </span>
                        <span className="flex items-center gap-1 font-mono font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                          <Clock className="w-3.5 h-3.5" />
                          {formatCountdown(reservationSecondsLeft)}
                        </span>
                      </div>
                      {reservation.image_uri && (
                        <img
                          src={resolveAssetImage(reservation.image_uri)}
                          alt={reservation.target_v2_name}
                          className="w-full rounded-xl aspect-square object-cover border border-emerald-200 dark:border-white/10"
                        />
                      )}
                      <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300 break-all">
                        {tr("Target V2:", "目标 V2：")} {reservation.target_v2_encoded_id}
                      </div>

                      {/* Optional Chia Network Fee Selector (paid directly to Chia farmers, 0 goes to Farmers Universe) */}
                      <div className="rounded-xl bg-white/80 dark:bg-space-950/70 border border-emerald-200/80 dark:border-white/10 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {tr("Chia Network Fee (Sage)", "Chia 网络手续费（Sage）")}
                          </span>
                          {mempoolState?.congested && (
                            <span className="font-semibold text-amber-700 dark:text-amber-300">
                              {tr(
                                `Mempool ${mempoolState.fillPct}% · Fee recommended`,
                                `内存池 ${mempoolState.fillPct}% · 建议附加手续费`
                              )}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[
                            { val: "0", label: "0 XCH" },
                            { val: "0.002", label: "0.002" },
                            { val: "0.005", label: "0.005" },
                            { val: "0.008", label: "0.008" },
                          ].map((opt) => {
                            const selected = swapFeeXch === opt.val;
                            const isSuggested =
                              mempoolState?.congested &&
                              ((track.key === "capsule" && opt.val === "0.008") ||
                                (track.key !== "capsule" && opt.val === "0.002"));
                            return (
                              <button
                                key={opt.val}
                                type="button"
                                onClick={() => setSwapFeeXch(opt.val)}
                                className={`py-1.5 px-1 rounded-lg text-[11px] font-mono font-bold border transition touch-manipulation ${
                                  selected
                                    ? "bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-space-950 dark:border-emerald-400"
                                    : isSuggested
                                    ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/40"
                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300 dark:bg-space-900 dark:text-slate-300 dark:border-white/10"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {tr(
                            "100% goes to Chia blockchain farmers. Use 0 XCH when mempool is calm, or 0.002–0.008 XCH during congestion.",
                            "100% 归 Chia 区块链矿工所有。网络空闲时可用 0 XCH，拥堵时建议 0.002–0.008 XCH。"
                          )}
                        </div>
                      </div>

                      {/* Option 1: One-Click Generated Offer (works with OR without WalletConnect!) */}
                      {!generatedOffer ? (
                        <div className="space-y-2 pt-1">
                          <button
                            onClick={handleGenerateOffer}
                            disabled={busy || reservationSecondsLeft === 0}
                            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-white dark:text-space-950 font-bold text-sm hover:brightness-105 disabled:opacity-40 transition flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 touch-manipulation"
                          >
                            <Rocket className="w-4 h-4" />
                            {busy
                              ? tr("Generating Offer...", "正在生成 Offer...")
                              : tr("Generate Burn-to-Mint Offer", "生成销毁铸造 Offer")}
                          </button>

                          {wallet.connected && (
                            <button
                              onClick={handleSignAndMigrate}
                              disabled={busy || reservationSecondsLeft === 0}
                              className="w-full py-2 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 dark:bg-white/10 dark:hover:bg-white/15 dark:border-white/15 dark:text-emerald-200 font-semibold text-xs disabled:opacity-40 transition flex items-center justify-center gap-1.5 touch-manipulation"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              {tr("Or Sign Partial Offer via WalletConnect", "或通过 WalletConnect 签署部分 Offer")}
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-1 border-t border-emerald-200 dark:border-white/10">
                          <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                            {tr("Offer ready! Accept in Sage Wallet:", "Offer 已就绪！请在 Sage Wallet 中接受：")}
                          </div>

                          {wallet.connected && (
                            <button
                              onClick={handleTakeGeneratedOfferViaSage}
                              disabled={busy || reservationSecondsLeft === 0}
                              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-white dark:text-space-950 font-bold text-sm hover:brightness-105 disabled:opacity-40 transition flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 touch-manipulation"
                            >
                              <Wallet className="w-4 h-4" />
                              {busy
                                ? tr("Waiting for Sage...", "等待 Sage 确认...")
                                : tr("Accept in Sage (1-Click)", "在 Sage 中一键接受")}
                            </button>
                          )}

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              onClick={handleCopyOffer}
                              className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition touch-manipulation"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              {offerCopied ? tr("Copied!", "已复制！") : tr("Copy offer1...", "复制 offer1...")}
                            </button>
                            <button
                              onClick={handleDownloadOffer}
                              className="py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 dark:bg-white/10 dark:hover:bg-white/15 dark:border-white/10 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition touch-manipulation"
                            >
                              <Download className="w-3.5 h-3.5" />
                              {tr(".offer File", ".offer 文件")}
                            </button>
                          </div>

                          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                            {isZh ? (
                              <>
                                打开 <strong>Sage Wallet → Offers → Import</strong>，粘贴 Offer 并点击{" "}
                                <strong>Accept</strong>。你在收到 V2 NFT 的同时，V1 NFT 将原子化销毁。
                              </>
                            ) : (
                              <>
                                Open <strong>Sage Wallet → Offers → Import</strong>, paste the offer,
                                and tap <strong>Accept</strong>. Your V1 NFTs burn atomically as you
                                receive your V2 NFT.
                              </>
                            )}
                          </p>

                          <button
                            onClick={handleCheckOfferStatus}
                            disabled={checkingSettlement}
                            className="w-full py-1.5 rounded-xl bg-white/80 hover:bg-white border border-emerald-200 text-emerald-700 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 dark:text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition touch-manipulation"
                          >
                            <RefreshCw className={`w-3 h-3 ${checkingSettlement ? "animate-spin" : ""}`} />
                            {checkingSettlement
                              ? tr("Checking Chia Mainnet...", "正在查询 Chia 主网...")
                              : tr("Check On-Chain Status", "检查链上状态")}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {migrateStatus && (
                    <div
                      className={`rounded-2xl p-3.5 text-xs border font-medium break-words space-y-2 ${
                        migrateStatus.type === "success"
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-200"
                          : migrateStatus.type === "info"
                          ? "bg-sky-50 border-sky-300 text-sky-800 dark:bg-cyan-500/15 dark:border-cyan-500/40 dark:text-cyan-200"
                          : "bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-500/15 dark:border-rose-500/40 dark:text-rose-200"
                      }`}
                    >
                      <div>{migrateStatus.text}</div>
                      {migrateStatus.showExplorerLink && (
                        <button
                          onClick={() => setActiveTab("explorer")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition"
                        >
                          <Activity className="w-3 h-3" />
                          {tr("Open Live Explorer →", "打开实时浏览器 →")}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Official Burn Address Footer */}
                <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    {tr("Official Chia Burn Address", "官方 Chia 销毁地址")}
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <code className="text-[10px] text-slate-500 dark:text-slate-400 truncate flex-1 min-w-0">
                      {BURN_ADDRESS}
                    </code>
                    <button
                      onClick={() => navigator.clipboard?.writeText(BURN_ADDRESS)}
                      className="p-1.5 rounded-lg shrink-0 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-300 transition touch-manipulation"
                      title={tr("Copy burn address", "复制销毁地址")}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: LIVE V1/V2 EXPLORER */}
        {activeTab === "explorer" && (
          <ExplorerTab nowSec={nowSec} onCopy={copyTextToClipboard} />
        )}

        {/* TAB: WHITELIST SCANNER */}
        {activeTab === "whitelist" && (
          <WhitelistTab
            whitelistIndex={whitelistIndex}
            whitelistLoading={whitelistLoading}
          />
        )}

        {/* TAB 3: CHAPTER 1 HUB (Mission Control, Expedition Gear & Leaderboard) */}
        {activeTab === "chapter1" && (
          <Chapter1Hub
            walletAddress={wallet.address}
            walletConnected={wallet.connected}
            onConnectWallet={handleConnectSage}
            onNavigateMigrate={() => setActiveTab("migrate")}
          />
        )}
      </main>

      {/* Sage Wallet WalletConnect QR & URI Modal */}
      {pairingModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="max-w-sm w-full max-h-[90dvh] overflow-y-auto rounded-2xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl dark:bg-space-900 dark:border-white/15 p-5 sm:p-6 text-center space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {tr("Connect Sage Wallet", "连接 Sage Wallet")}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {tr(
                "Open Sage Wallet → WalletConnect → scan this QR code, copy the URI below, or launch Sage directly.",
                "打开 Sage Wallet → WalletConnect → 扫描此二维码、复制下方 URI，或直接启动 Sage。"
              )}
            </p>
            <img
              src={pairingModal.qrDataUrl}
              alt={tr("Sage WalletConnect QR", "Sage WalletConnect 二维码")}
              className="mx-auto w-52 h-52 sm:w-60 sm:h-60 rounded-2xl border border-slate-200 dark:border-white/10 bg-white p-1"
            />
            <div className="space-y-2 text-left">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                {tr("WalletConnect Pairing URI (tap to select):", "WalletConnect 配对 URI（点击全选）：")}
              </label>
              <input
                type="text"
                readOnly
                value={pairingModal.uri}
                onFocus={(e) => e.target.select()}
                onClick={(e) => e.target.select()}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-800 dark:bg-space-950 dark:border-white/10 dark:text-emerald-300 select-all"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  const ok = await copyTextToClipboard(pairingModal.uri);
                  if (ok) {
                    setPairingUriCopied(true);
                    setTimeout(() => setPairingUriCopied(false), 2500);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition touch-manipulation"
              >
                <Copy className="w-3.5 h-3.5" />
                {pairingUriCopied ? tr("Copied!", "已复制！") : tr("Copy URI", "复制 URI")}
              </button>
              <a
                href={pairingModal.uri}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition touch-manipulation"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {tr("Open Wallet", "打开钱包")}
              </a>
            </div>
            <button
              onClick={() => {
                cancelSagePairing();
                setPairingModal(null);
                setPairingUriCopied(false);
              }}
              className="w-full py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 dark:text-rose-200 text-xs font-semibold transition touch-manipulation"
            >
              {tr("Cancel", "取消")}
            </button>
          </div>
        </div>
      )}

      {/* Donate XCH Modal */}
      {donateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="max-w-md w-full max-h-[90dvh] overflow-y-auto rounded-2xl sm:rounded-3xl bg-white border border-amber-200 dark:bg-space-900 dark:border-amber-400/30 p-4 sm:p-6 space-y-3.5 sm:space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Heart className="w-5 h-5 shrink-0 text-amber-500 dark:text-amber-400 fill-amber-400/30" />
                <span>{tr("Support Farmers Universe (XCH)", "支持 Farmers Universe（XCH）")}</span>
              </h3>
              <button
                onClick={() => setDonateOpen(false)}
                className="p-2 rounded-lg shrink-0 bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-300 transition touch-manipulation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {tr(
                "Contributions directly fund the V2 distributor wallet for Chia mainnet NFT minting, zero-fee Burn-to-Mint swaps, and Chapter 1 operations.",
                "捐助将直接注入 V2 分发钱包，用于 Chia 主网 NFT 铸造、零手续费销毁铸造兑换以及第 1 章运营。"
              )}
            </p>

            {/* Live Distributor Balance */}
            <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 dark:bg-space-950 dark:border-white/10 p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {tr("Live V2 Distributor Balance", "V2 分发钱包实时余额")}
                </div>
                <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {treasury
                    ? `${treasury.balance_xch.toFixed(6)} XCH`
                    : tr("Loading...", "加载中...")}
                </div>
              </div>
              <button
                onClick={refreshTreasury}
                disabled={treasuryLoading}
                className="p-2 rounded-xl shrink-0 bg-white hover:bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-white/5 dark:hover:bg-white/10 dark:border-transparent dark:text-slate-300 transition touch-manipulation"
                title={tr("Refresh on-chain balance", "刷新链上余额")}
              >
                <RefreshCw className={`w-4 h-4 ${treasuryLoading ? "animate-spin" : ""}`} />
              </button>
            </div>

            {/* QR Code */}
            {donateQr && (
              <div className="flex flex-col items-center gap-1.5">
                <img
                  src={donateQr}
                  alt={tr("Distributor XCH Address QR", "分发钱包 XCH 地址二维码")}
                  className="w-44 h-44 sm:w-52 sm:h-52 rounded-2xl border border-slate-200 dark:border-white/10 bg-white p-1.5 shadow-sm"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                  {tr(
                    "Scan directly with Sage Wallet or copy address below",
                    "直接使用 Sage Wallet 扫码或复制下方地址"
                  )}
                </span>
              </div>
            )}

            {/* Address Copy Box */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 dark:bg-space-950 dark:border-white/10 p-2.5 flex items-center gap-2 min-w-0">
              <code className="text-[11px] text-emerald-700 dark:text-emerald-300 break-all flex-1 min-w-0">
                {DISTRIBUTOR_ADDRESS}
              </code>
              <button
                onClick={copyDistributorAddress}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-white/10 dark:hover:bg-white/15 text-xs font-semibold shrink-0 transition touch-manipulation"
              >
                {donateCopied ? tr("Copied!", "已复制！") : tr("Copy", "复制")}
              </button>
            </div>

            {/* Quick Sage Wallet Send */}
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {tr("Quick Donate via Sage Wallet (CHIP-0002)", "通过 Sage Wallet 快速捐赠（CHIP-0002）")}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {["0.1", "0.5", "1.0"].map((amt) => (
                  <button
                    key={amt}
                    onClick={() => {
                      setDonateAmount(amt);
                      handleDonateViaSage(amt);
                    }}
                    disabled={busy}
                    className="py-2 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 hover:bg-amber-200/80 dark:bg-amber-500/15 dark:border-amber-400/35 dark:text-amber-200 dark:hover:bg-amber-500/25 text-xs font-bold transition touch-manipulation"
                  >
                    {amt} XCH
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0.001"
                  step="0.05"
                  value={donateAmount}
                  onChange={(e) => setDonateAmount(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-base sm:text-sm font-mono text-slate-900 dark:bg-space-950 dark:border-white/10 dark:text-white"
                  placeholder={tr("Custom XCH", "自定义 XCH")}
                />
                <button
                  onClick={() => handleDonateViaSage()}
                  disabled={busy}
                  className="px-4 py-2 rounded-xl shrink-0 bg-gradient-to-r from-amber-400 to-orange-500 text-white dark:text-space-950 font-bold text-xs hover:brightness-105 transition shadow-sm shadow-orange-500/20 touch-manipulation"
                >
                  {tr("Send XCH", "发送 XCH")}
                </button>
              </div>
            </div>

            {donateStatus && (
              <div
                className={`rounded-xl p-3 text-xs border font-medium break-words ${
                  donateStatus.type === "success"
                    ? "bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-200"
                    : donateStatus.type === "info"
                    ? "bg-sky-50 border-sky-300 text-sky-800 dark:bg-cyan-500/15 dark:border-cyan-500/40 dark:text-cyan-200"
                    : "bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-500/15 dark:border-rose-500/40 dark:text-rose-200"
                }`}
              >
                {donateStatus.text}
              </div>
            )}

            <div className="text-center pt-1">
              <a
                href={`https://www.spacescan.io/address/${DISTRIBUTOR_ADDRESS}`}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-300 inline-flex items-center gap-1"
              >
                {tr("Verify address on Spacescan.io", "在 Spacescan.io 上验证地址")} <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-emerald-200/70 bg-white/60 dark:border-white/10 dark:bg-transparent py-5 sm:py-6 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>
            © {new Date().getFullYear()} Farmers Universe · {tr("Chia Network", "Chia 网络")}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {!pwa.isStandalone && (
              <button
                onClick={pwa.triggerInstall}
                className="text-cyan-700 hover:text-cyan-800 dark:text-cyan-300 dark:hover:text-cyan-200 font-semibold inline-flex items-center gap-1 touch-manipulation"
              >
                <Smartphone className="w-3 h-3" /> {tr("Install App", "安装应用")}
              </button>
            )}
            <a
              href="https://farmersuniverse.vitrinesolaire.fr"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-700 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200 font-semibold inline-flex items-center gap-1"
            >
              <BarChart3 className="w-3 h-3" /> {tr("Community Hub (@Ze_Dingue)", "社区看板 (@Ze_Dingue)")} <ExternalLink className="w-3 h-3" />
            </a>
            <button
              onClick={openDonateModal}
              className="text-amber-700 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200 font-semibold inline-flex items-center gap-1 touch-manipulation"
            >
              <Heart className="w-3 h-3 fill-amber-500/30 dark:fill-amber-400/30" /> {tr("Donate XCH", "捐赠 XCH")}
            </button>
            <a
              href="/farmers_universe_V1_whitelist.json"
              target="_blank"
              rel="noreferrer"
              className="hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-1"
            >
              {tr("V1 Whitelist JSON", "V1 白名单 JSON")} <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="mailto:contact@farmersuniverse.com"
              className="hover:text-emerald-700 dark:hover:text-emerald-300"
            >
              contact@farmersuniverse.com
            </a>
          </div>
        </div>
      </footer>

      <InstallAppModal
        open={pwa.showGuide}
        onClose={() => pwa.setShowGuide(false)}
        isIos={pwa.isIos}
        isAndroid={pwa.isAndroid}
      />
    </div>
  );
}
