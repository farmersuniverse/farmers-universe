import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Layers,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
} from "lucide-react";
import {
  API_BASE_URL,
  BURN_ADDRESS,
  OFFICIAL_V2_DID,
  resolveAssetImage,
} from "../lib/config.js";

const CATEGORY_META = {
  astro_plot: {
    label: "Astro-Plot V2",
    short: "Plot V2",
    badge:
      "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  astro_rover: {
    label: "Astro-Rover V2",
    short: "Rover V2",
    badge:
      "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  },
  capsule: {
    label: "Escape Capsule V2",
    short: "Capsule V2",
    badge:
      "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  space_farmer: {
    label: "Space-Farmer V2",
    short: "Farmer V2",
    badge:
      "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
  },
};

const SOURCE_BADGE = {
  Plots:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  Tractors: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  Farmers: "bg-orange-100 text-orange-800 dark:bg-amber-500/15 dark:text-amber-300",
  "Escape Capsule V2":
    "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
};

function isHex64(val) {
  return typeof val === "string" && /^[0-9a-f]{64}$/i.test(val.replace(/^0x/i, ""));
}

function formatShortId(id, head = 10, tail = 6) {
  if (!id) return "—";
  if (id.length <= head + tail + 3) return id;
  return `${id.slice(0, head)}…${id.slice(-tail)}`;
}

function formatTimeAgo(epochSec, nowSec) {
  if (!epochSec) return "—";
  const diff = Math.max(0, nowSec - Number(epochSec));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function formatDateTime(epochSec) {
  if (!epochSec) return "";
  try {
    return new Date(Number(epochSec) * 1000).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function formatCountdown(secondsLeft) {
  const s = Math.max(0, secondsLeft);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function mintGardenNftUrl(encodedId, launcherId) {
  return `https://mintgarden.io/nfts/${encodedId || launcherId}`;
}

function txExplorerUrl(txId) {
  if (!isHex64(txId)) return null;
  const clean = txId.replace(/^0x/i, "").toLowerCase();
  return `https://www.spacescan.io/tx/0x${clean}`;
}

export default function ExplorerTab({ nowSec, onCopy }) {
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState("swaps"); // swaps | distributed | burned
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSwaps, setExpandedSwaps] = useState({});
  const [copiedId, setCopiedId] = useState("");
  const lastFetchRef = useRef(0);

  const fetchActivity = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const r = await fetch(`${API_BASE_URL}/api/activity`);
      if (!r.ok) throw new Error(`Failed to load explorer data (${r.status})`);
      const d = await r.json();
      setActivity(d);
      setError("");
      lastFetchRef.current = Date.now();
    } catch (err) {
      setError(err?.message || "Unable to load live activity.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchActivity(false);
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchActivity(false);
    }, 60000);
    const onVisibilityChange = () => {
      if (!document.hidden && Date.now() - lastFetchRef.current >= 60000) {
        fetchActivity(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [fetchActivity]);

  async function handleCopy(val) {
    if (!val) return;
    const ok = await onCopy(val);
    if (ok) {
      setCopiedId(val);
      setTimeout(() => setCopiedId((prev) => (prev === val ? "" : prev)), 1800);
    }
  }

  function toggleExpand(launcherId) {
    setExpandedSwaps((prev) => ({ ...prev, [launcherId]: !prev[launcherId] }));
  }

  const q = searchQuery.trim().toLowerCase();

  const matchesSearchAndCat = useCallback(
    (itemCategory, fields) => {
      if (categoryFilter !== "all" && itemCategory !== categoryFilter) return false;
      if (!q) return true;
      return fields.some((f) => String(f || "").toLowerCase().includes(q));
    },
    [categoryFilter, q]
  );

  const filteredPending = useMemo(() => {
    return (activity?.pending || []).filter((item) =>
      matchesSearchAndCat(item.category, [
        item.name,
        item.encoded_id,
        item.launcher_id,
        item.tx_id,
        ...(item.inputs || []).flatMap((inp) => [inp.name, inp.encoded_id, inp.launcher_id]),
      ])
    );
  }, [activity, matchesSearchAndCat]);

  const filteredDistributed = useMemo(() => {
    return (activity?.distributed || []).filter((item) =>
      matchesSearchAndCat(item.category, [
        item.name,
        item.encoded_id,
        item.launcher_id,
        item.tx_id,
        ...(item.inputs || []).flatMap((inp) => [inp.name, inp.encoded_id, inp.launcher_id]),
      ])
    );
  }, [activity, matchesSearchAndCat]);

  const filteredBurned = useMemo(() => {
    return (activity?.burned || []).filter((item) =>
      matchesSearchAndCat(item.target_category, [
        item.name,
        item.encoded_id,
        item.launcher_id,
        item.source_category,
        item.target_v2_name,
        item.target_v2_encoded_id,
        item.tx_id,
      ])
    );
  }, [activity, matchesSearchAndCat]);

  const summary = activity?.summary || {
    active_reservations: 0,
    pending_confirmations: 0,
    in_progress: 0,
    total_distributed: 0,
    total_burned: 0,
    total_available: 0,
  };

  return (
    <section className="space-y-5 sm:space-y-6">
      {/* Header Bar */}
      <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 shadow-lg shadow-emerald-900/5 dark:border-white/10 dark:bg-space-900/80 dark:shadow-none p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Farmers Universe V1 ↔ V2 Explorer</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live Chia Mainnet tracker for in-progress swaps, distributed V2 NFTs, and permanently
              burned V1 assets. Auto-refreshes every 15s.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://mintgarden.io/profile/${OFFICIAL_V2_DID}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 dark:border-emerald-500/30 dark:text-emerald-300 text-xs font-semibold transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              V2 Collection on MintGarden
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={`https://mintgarden.io/addresses/${BURN_ADDRESS}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 dark:border-amber-500/30 dark:text-amber-300 text-xs font-semibold transition"
            >
              <Flame className="w-3.5 h-3.5" />
              Burn Address
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              onClick={() => fetchActivity(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 dark:text-slate-200 text-xs font-semibold transition disabled:opacity-50 touch-manipulation"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* 4 Live KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="rounded-2xl bg-sky-50/80 border border-sky-200/80 dark:bg-space-950/80 dark:border-sky-500/25 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              <span>In Progress</span>
              {summary.in_progress > 0 && (
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-sky-500" />
                </span>
              )}
            </div>
            <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">
              {loading ? "…" : summary.in_progress}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {summary.pending_confirmations} confirming · {summary.active_reservations} reserved
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200/80 dark:bg-space-950/80 dark:border-emerald-500/25 p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              V2 Distributed
            </div>
            <div className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400">
              {loading ? "…" : summary.total_distributed.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Confirmed on Chia Mainnet
            </div>
          </div>

          <div className="rounded-2xl bg-orange-50/80 border border-orange-200/80 dark:bg-space-950/80 dark:border-amber-500/25 p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-orange-700 dark:text-amber-300">
              V1 Permanently Burned
            </div>
            <div className="text-2xl font-black font-mono text-orange-600 dark:text-amber-400">
              {loading ? "…" : summary.total_burned.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Sent to official burn address
            </div>
          </div>

          <div className="rounded-2xl bg-violet-50/80 border border-violet-200/80 dark:bg-space-950/80 dark:border-violet-500/25 p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-violet-700 dark:text-violet-300">
              V2 Available Stock
            </div>
            <div className="text-2xl font-black font-mono text-violet-700 dark:text-violet-300">
              {loading ? "…" : summary.total_available.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Ready for instant Burn-to-Mint
            </div>
          </div>
        </div>

        {/* Sub-view Tabs + Search + Category Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 dark:bg-space-950 p-1 rounded-xl border border-slate-200/80 dark:border-white/10">
            {[
              {
                key: "swaps",
                label: "Live Swaps",
                count: filteredPending.length + filteredDistributed.length,
              },
              {
                key: "distributed",
                label: "Distributed V2",
                count: filteredDistributed.length,
              },
              {
                key: "burned",
                label: "Burned V1",
                count: filteredBurned.length,
              },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setView(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 touch-manipulation ${
                  view === tab.key
                    ? "bg-white text-emerald-700 shadow-sm border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30 dark:shadow-none"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <span>{tab.label}</span>
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-slate-200/70 dark:bg-white/10">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search NFT name, nft1..., launcher ID, or TX..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white dark:bg-space-950 dark:border-white/10 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-emerald-400 transition"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "all", label: "All Categories" },
            { key: "astro_plot", label: "Astro-Plot V2" },
            { key: "astro_rover", label: "Astro-Rover V2" },
            { key: "capsule", label: "Escape Capsule V2" },
            { key: "space_farmer", label: "Space-Farmer V2" },
          ].map((cat) => (
            <button
              key={cat.key}
              onClick={() => setCategoryFilter(cat.key)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition touch-manipulation ${
                categoryFilter === cat.key
                  ? "bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-space-950 dark:border-emerald-500"
                  : "bg-white text-slate-600 border-slate-200 hover:border-emerald-300 dark:bg-space-950 dark:text-slate-400 dark:border-white/10 dark:hover:border-white/25"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl p-3 text-xs border bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-500/15 dark:border-rose-500/40 dark:text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* VIEW 1: LIVE SWAPS (In Progress Queue + Confirmed History) */}
      {view === "swaps" && (
        <div className="space-y-5">
          {/* Active / Pending Transactions */}
          <div className="rounded-2xl sm:rounded-3xl border border-sky-200/80 bg-white/90 shadow-md shadow-sky-900/5 dark:border-sky-500/25 dark:bg-space-900/80 dark:shadow-none p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Transactions in Progress</span>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                  {filteredPending.length}
                </span>
              </h3>
            </div>

            {filteredPending.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/10 p-5 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                No active reservations or pending transactions right now. New Burn-to-Mint swaps
                appear here immediately with live status.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredPending.map((item) => {
                  const meta = CATEGORY_META[item.category] || CATEGORY_META.capsule;
                  const isPendingTx = item.state === "pending_confirmation";
                  const secsLeft = item.reserved_until
                    ? Math.max(0, Number(item.reserved_until) - nowSec)
                    : item.seconds_left || 0;
                  const txUrl = txExplorerUrl(item.tx_id);
                  const expanded = Boolean(expandedSwaps[`pending_${item.launcher_id}`]);

                  return (
                    <div
                      key={item.launcher_id}
                      className="rounded-2xl border border-sky-200 bg-sky-50/40 dark:border-sky-500/30 dark:bg-space-950/70 p-3.5 sm:p-4 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={resolveAssetImage(item.image_uri)}
                            alt={item.name}
                            className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"
                            loading="lazy"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isPendingTx ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40">
                                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                                  Confirming on Chia Mainnet
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-300 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/40">
                                  <Clock className="w-3 h-3" />
                                  Reserved · {formatCountdown(secsLeft)}
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badge}`}
                              >
                                {meta.label}
                              </span>
                            </div>

                            <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                              {item.name}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1 font-semibold text-orange-600 dark:text-amber-400">
                                <Flame className="w-3 h-3" />
                                {item.inputs_count} V1 NFT{item.inputs_count > 1 ? "s" : ""}
                              </span>
                              <ArrowRight className="w-3 h-3" />
                              <a
                                href={mintGardenNftUrl(item.encoded_id, item.launcher_id)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-emerald-700 dark:text-emerald-300 hover:underline"
                              >
                                {formatShortId(item.encoded_id, 12, 6)}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {item.tx_id && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 dark:bg-white/5 dark:border-white/10 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                              {txUrl ? (
                                <a
                                  href={txUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="hover:underline inline-flex items-center gap-1 text-sky-700 dark:text-cyan-300"
                                >
                                  TX {formatShortId(item.tx_id, 8, 6)}
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span>{item.tx_id}</span>
                              )}
                              <button
                                onClick={() => handleCopy(item.tx_id)}
                                className="p-0.5 hover:text-emerald-600 dark:hover:text-emerald-400"
                                title="Copy TX ID"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {item.inputs?.length > 0 && (
                            <button
                              onClick={() => toggleExpand(`pending_${item.launcher_id}`)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-300 transition"
                            >
                              {expanded ? "Hide V1 Inputs" : `Show ${item.inputs.length} V1 Inputs`}
                              {expanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {expanded && item.inputs?.length > 0 && (
                        <div className="pt-2.5 border-t border-sky-200/70 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {item.inputs.map((inp) => (
                            <a
                              key={inp.launcher_id}
                              href={mintGardenNftUrl(inp.encoded_id, inp.launcher_id)}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/90 hover:bg-emerald-50 border border-slate-200 dark:bg-space-900 dark:hover:bg-white/5 dark:border-white/10 text-xs transition"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-800 dark:text-white truncate">
                                  {inp.name}
                                </div>
                                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                  {formatShortId(inp.encoded_id || inp.launcher_id, 10, 6)}
                                </div>
                              </div>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Confirmed Swaps History */}
          <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 shadow-lg shadow-emerald-900/5 dark:border-white/10 dark:bg-space-900/80 dark:shadow-none p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Confirmed Burn-to-Mint Swaps</span>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                  {filteredDistributed.length}
                </span>
              </h3>
            </div>

            {loading ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading on-chain swaps…
              </div>
            ) : filteredDistributed.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/10 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No confirmed swaps match the current filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredDistributed.map((swap) => {
                  const meta = CATEGORY_META[swap.category] || CATEGORY_META.capsule;
                  const txUrl = txExplorerUrl(swap.tx_id);
                  const expanded = Boolean(expandedSwaps[swap.launcher_id]);

                  return (
                    <div
                      key={swap.launcher_id}
                      className="rounded-2xl border border-slate-200/90 bg-slate-50/60 hover:border-emerald-300 dark:border-white/10 dark:bg-space-950/70 dark:hover:border-emerald-500/30 p-3.5 sm:p-4 space-y-3 transition"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <a
                            href={mintGardenNftUrl(swap.encoded_id, swap.launcher_id)}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 group relative"
                          >
                            <img
                              src={resolveAssetImage(swap.image_uri)}
                              alt={swap.name}
                              className="w-16 h-16 rounded-xl object-cover border border-emerald-200 dark:border-white/15 group-hover:scale-105 transition"
                              loading="lazy"
                            />
                          </a>

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3" />
                                Confirmed
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badge}`}
                              >
                                {meta.label}
                              </span>
                              {swap.swapped_at && (
                                <span
                                  className="text-[11px] text-slate-500 dark:text-slate-400"
                                  title={formatDateTime(swap.swapped_at)}
                                >
                                  {formatTimeAgo(swap.swapped_at, nowSec)} ·{" "}
                                  {formatDateTime(swap.swapped_at)}
                                </span>
                              )}
                            </div>

                            <a
                              href={mintGardenNftUrl(swap.encoded_id, swap.launcher_id)}
                              target="_blank"
                              rel="noreferrer"
                              className="font-bold text-sm sm:text-base text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-300 transition flex items-center gap-1.5 truncate"
                            >
                              <span className="truncate">{swap.name}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-60" />
                            </a>

                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1 font-semibold text-orange-600 dark:text-amber-400">
                                <Flame className="w-3 h-3" />
                                {swap.inputs_count} V1 burned
                              </span>
                              <ArrowRight className="w-3 h-3" />
                              <span className="font-mono">
                                {formatShortId(swap.encoded_id, 12, 6)}
                              </span>
                              <button
                                onClick={() => handleCopy(swap.encoded_id)}
                                className="hover:text-emerald-600 dark:hover:text-emerald-300"
                                title="Copy V2 NFT ID"
                              >
                                {copiedId === swap.encoded_id ? (
                                  <span className="text-emerald-600 dark:text-emerald-400 font-sans font-semibold">
                                    Copied
                                  </span>
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {swap.tx_id && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 dark:bg-white/5 dark:border-white/10 text-[11px] font-mono">
                              {txUrl ? (
                                <a
                                  href={txUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-teal-700 dark:text-cyan-300 hover:underline"
                                >
                                  TX {formatShortId(swap.tx_id, 8, 6)}
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-slate-600 dark:text-slate-300">
                                  {swap.tx_id}
                                </span>
                              )}
                              <button
                                onClick={() => handleCopy(swap.tx_id)}
                                className="text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300"
                                title="Copy TX ID"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {swap.inputs?.length > 0 && (
                            <button
                              onClick={() => toggleExpand(swap.launcher_id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:border-amber-500/30 dark:text-amber-200 text-xs font-semibold transition touch-manipulation"
                            >
                              <Flame className="w-3.5 h-3.5" />
                              <span>
                                {expanded
                                  ? "Hide Burned V1"
                                  : `${swap.inputs.length} Burned V1`}
                              </span>
                              {expanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {expanded && swap.inputs?.length > 0 && (
                        <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2">
                          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                            <Flame className="w-3.5 h-3.5 text-orange-500 dark:text-amber-400" />
                            Burned V1 NFTs sent to official burn address:
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {swap.inputs.map((inp) => (
                              <a
                                key={inp.launcher_id}
                                href={mintGardenNftUrl(inp.encoded_id, inp.launcher_id)}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white hover:bg-orange-50/70 border border-slate-200 dark:bg-space-900 dark:hover:bg-white/5 dark:border-white/10 text-xs transition"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-semibold text-slate-800 dark:text-white truncate">
                                      {inp.name}
                                    </span>
                                    {inp.source_category && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                                          SOURCE_BADGE[inp.source_category] ||
                                          "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300"
                                        }`}
                                      >
                                        {inp.source_category}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                    {formatShortId(inp.encoded_id || inp.launcher_id, 12, 6)}
                                  </div>
                                </div>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                              </a>
                            ))}
                          </div>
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

      {/* VIEW 2: DISTRIBUTED V2 NFT GALLERY (MintGarden Style) */}
      {view === "distributed" && (
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 shadow-lg shadow-emerald-900/5 dark:border-white/10 dark:bg-space-900/80 dark:shadow-none p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Rocket className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Distributed V2 Orbital NFTs</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                {filteredDistributed.length}
              </span>
            </h3>
          </div>

          {filteredDistributed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/10 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No distributed V2 NFTs match your filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredDistributed.map((nft) => {
                const meta = CATEGORY_META[nft.category] || CATEGORY_META.capsule;
                const txUrl = txExplorerUrl(nft.tx_id);
                return (
                  <div
                    key={nft.launcher_id}
                    className="group rounded-2xl overflow-hidden border border-slate-200/90 bg-white shadow-sm hover:shadow-md hover:border-emerald-300 dark:border-white/10 dark:bg-space-950 dark:hover:border-emerald-500/40 transition flex flex-col"
                  >
                    <a
                      href={mintGardenNftUrl(nft.encoded_id, nft.launcher_id)}
                      target="_blank"
                      rel="noreferrer"
                      className="relative aspect-square overflow-hidden bg-slate-100 dark:bg-space-900 block"
                    >
                      <img
                        src={resolveAssetImage(nft.image_uri)}
                        alt={nft.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        loading="lazy"
                      />
                      <span
                        className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border backdrop-blur-md ${meta.badge}`}
                      >
                        {meta.short}
                      </span>
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600/90 text-white shadow">
                        <CheckCircle2 className="w-3 h-3" />
                        Claimed
                      </span>
                    </a>

                    <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-1">
                        <div className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                          {nft.name}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          <span className="truncate">{formatShortId(nft.encoded_id, 10, 6)}</span>
                          <button
                            onClick={() => handleCopy(nft.encoded_id)}
                            className="shrink-0 hover:text-emerald-600 dark:hover:text-emerald-300"
                            title="Copy nft1 ID"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between pt-1">
                          <span className="inline-flex items-center gap-1 text-orange-600 dark:text-amber-400 font-semibold">
                            <Flame className="w-3 h-3" />
                            {nft.inputs_count} V1 burned
                          </span>
                          <span>{formatTimeAgo(nft.swapped_at, nowSec)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
                        <a
                          href={mintGardenNftUrl(nft.encoded_id, nft.launcher_id)}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 transition"
                        >
                          MintGarden
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {txUrl && (
                          <a
                            href={txUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-300 text-xs font-semibold flex items-center gap-1 transition"
                          >
                            TX
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: BURNED V1 NFTs LEDGER (MintGarden Style) */}
      {view === "burned" && (
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white/90 shadow-lg shadow-emerald-900/5 dark:border-white/10 dark:bg-space-900/80 dark:shadow-none p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-500 dark:text-amber-400" />
              <span>Permanently Burned V1 NFTs</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-orange-100 text-orange-800 dark:bg-amber-500/20 dark:text-amber-300">
                {filteredBurned.length}
              </span>
            </h3>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Burn target: {formatShortId(BURN_ADDRESS, 12, 8)}
            </span>
          </div>

          {filteredBurned.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/10 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No burned V1 NFTs match your filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredBurned.map((item) => {
                const txUrl = txExplorerUrl(item.tx_id);
                return (
                  <div
                    key={item.launcher_id}
                    className="rounded-2xl border border-slate-200/90 bg-slate-50/70 hover:border-orange-300 dark:border-white/10 dark:bg-space-950/70 dark:hover:border-amber-500/35 p-3.5 flex flex-col justify-between gap-2.5 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              SOURCE_BADGE[item.source_category] ||
                              "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300"
                            }`}
                          >
                            {item.source_category}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                            <Flame className="w-2.5 h-2.5" />
                            Burned
                          </span>
                          {item.burned_at && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {formatTimeAgo(item.burned_at, nowSec)}
                            </span>
                          )}
                        </div>

                        <a
                          href={mintGardenNftUrl(item.encoded_id, item.launcher_id)}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-sm text-slate-900 dark:text-white hover:text-orange-600 dark:hover:text-amber-300 inline-flex items-center gap-1 transition"
                        >
                          <span className="truncate">{item.name}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                        </a>

                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          <span className="truncate">
                            {formatShortId(item.encoded_id || item.launcher_id, 14, 8)}
                          </span>
                          <button
                            onClick={() => handleCopy(item.encoded_id || item.launcher_id)}
                            className="hover:text-emerald-600 dark:hover:text-emerald-300 shrink-0"
                            title="Copy NFT ID"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {txUrl && (
                        <a
                          href={txUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 text-[11px] font-mono text-teal-700 dark:text-cyan-300 inline-flex items-center gap-1 shrink-0 transition"
                        >
                          TX
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {/* Linked V2 NFT forged */}
                    {item.target_v2_name && (
                      <a
                        href={mintGardenNftUrl(
                          item.target_v2_encoded_id,
                          item.target_v2_launcher_id
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 transition"
                      >
                        {item.target_v2_image_uri ? (
                          <img
                            src={resolveAssetImage(item.target_v2_image_uri)}
                            alt={item.target_v2_name}
                            className="w-7 h-7 rounded-lg object-cover border border-emerald-200 dark:border-white/15 shrink-0"
                            loading="lazy"
                          />
                        ) : (
                          <Layers className="w-4 h-4 shrink-0 text-emerald-500" />
                        )}
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                          Forged →
                        </span>
                        <span className="font-semibold truncate">{item.target_v2_name}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 opacity-60 ml-auto" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
