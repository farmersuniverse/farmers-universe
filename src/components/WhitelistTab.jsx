import React, { useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  CheckCircle2,
  ExternalLink,
  AlertTriangle,
  Loader2,
  X,
  Info,
} from "lucide-react";
import { useI18n } from "../lib/i18n.jsx";

function parseNftQuery(rawInput, tr) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) {
    return {
      error: tr(
        "Please enter an NFT ID (nft1...), Launcher ID, or MintGarden link.",
        "请输入 NFT ID（nft1...）、Launcher ID 或 MintGarden 链接。"
      ),
    };
  }

  // Extract nft1... bech32m ID from raw text or URL (MintGarden, Dexie, Spacescan, etc.)
  const nft1Match = trimmed.match(/nft1[a-z0-9]{50,70}/i);
  if (nft1Match) {
    return { query: nft1Match[0].toLowerCase(), type: "encoded_id" };
  }

  // Extract 64-hex launcher_id (with or without 0x prefix)
  const hexMatch = trimmed.match(/(?:0x)?([0-9a-fA-F]{64})/);
  if (hexMatch) {
    return { query: hexMatch[1].toLowerCase(), type: "launcher_id" };
  }

  return {
    error: tr(
      "Invalid format. Paste a Chia NFT ID (nft1...), a 64-character hex Launcher ID, or a MintGarden / Dexie NFT link.",
      "格式无效。请粘贴 Chia NFT ID（nft1...）、64 位十六进制 Launcher ID，或 MintGarden / Dexie NFT 链接。"
    ),
  };
}

function ipfsToHttp(uri) {
  if (!uri || typeof uri !== "string") return "";
  if (uri.startsWith("ipfs://")) {
    return `https://ipfs.mintgarden.io/ipfs/${uri.slice("ipfs://".length)}`;
  }
  return uri;
}

function extractImageCandidates(mg) {
  const urls = [];
  const pushUnique = (u) => {
    const clean = ipfsToHttp(u);
    if (clean && /^https?:\/\//i.test(clean) && !urls.includes(clean)) {
      urls.push(clean);
    }
  };

  pushUnique(mg?.data?.preview_uri);
  pushUnique(mg?.data?.thumbnail_uri);
  pushUnique(mg?.preview_uri);
  pushUnique(mg?.thumbnail_uri);

  const dataUris = Array.isArray(mg?.data?.data_uris) ? mg.data.data_uris : [];
  for (const u of dataUris) {
    if (typeof u === "string" && u.startsWith("ipfs://")) pushUnique(u);
  }
  for (const u of dataUris) {
    pushUnique(u);
  }
  return urls;
}

export default function WhitelistTab({ whitelistIndex, whitelistLoading }) {
  const { tr } = useI18n();
  const [inputValue, setInputValue] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [imgIdx, setImgIdx] = useState(0);

  async function handleCheck(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    setImgIdx(0);

    if (whitelistLoading || !whitelistIndex) {
      setError(
        tr(
          "Whitelist snapshot is still loading. Please try again in a second.",
          "白名单快照正在加载中，请稍后再试。"
        )
      );
      return;
    }

    const parsed = parseNftQuery(inputValue, tr);
    if (parsed.error) {
      setError(parsed.error);
      return;
    }

    setScanning(true);
    try {
      let mgData = null;
      let mgNotFound = false;

      try {
        const resp = await fetch(
          `https://api.mintgarden.io/nfts/${encodeURIComponent(parsed.query)}`
        );
        if (resp.status === 404) {
          mgNotFound = true;
        } else if (resp.ok) {
          mgData = await resp.json();
        }
      } catch {
        // Network error talking to MintGarden: still allow local whitelist lookup below
      }

      const launcherId = String(
        mgData?.id || (parsed.type === "launcher_id" ? parsed.query : "")
      )
        .toLowerCase()
        .replace(/^0x/, "");

      const encodedId = String(
        mgData?.encoded_id || (parsed.type === "encoded_id" ? parsed.query : "")
      ).toLowerCase();

      const wlEntry =
        (launcherId && whitelistIndex.byId?.get(launcherId)) ||
        (encodedId && whitelistIndex.byEncodedId?.get(encodedId)) ||
        null;

      if (!wlEntry && mgNotFound) {
        setError(
          tr(
            "No NFT found on Chia Mainnet for this ID. Double-check the nft1... address or 64-character Launcher ID.",
            "在 Chia 主网上未找到此 ID 对应的 NFT。请核对 nft1... 地址或 64 位 Launcher ID。"
          )
        );
        return;
      }

      const imageCandidates = extractImageCandidates(mgData);
      const displayName =
        mgData?.data?.metadata_json?.name ||
        mgData?.name ||
        wlEntry?.name ||
        tr("Unknown NFT", "未知 NFT");
      const collectionName =
        mgData?.collection?.name ||
        mgData?.data?.metadata_json?.collection?.name ||
        "";

      const resolvedEncodedId = encodedId || wlEntry?.encoded_id || "";
      const resolvedLauncherId = launcherId || wlEntry?.launcher_id || "";

      setResult({
        valid: Boolean(wlEntry),
        name: displayName,
        category: wlEntry?.category || null,
        collectionName,
        encodedId: resolvedEncodedId,
        launcherId: resolvedLauncherId,
        imageCandidates,
        mintGardenFailed: !mgData && !mgNotFound,
      });
    } finally {
      setScanning(false);
    }
  }

  function handleClear() {
    setInputValue("");
    setError("");
    setResult(null);
    setImgIdx(0);
  }

  const currentImage =
    result && result.imageCandidates.length > imgIdx
      ? result.imageCandidates[imgIdx]
      : "";

  return (
    <div className="space-y-6">
      {/* Lore Header */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/60 to-rose-50/50 shadow-xl shadow-emerald-900/5 dark:border-white/10 dark:bg-gradient-to-br dark:from-space-900 dark:via-space-900 dark:to-rose-950/30 dark:shadow-none p-5 sm:p-8 transition-colors">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-100/90 border border-rose-300/80 text-rose-800 dark:bg-rose-500/15 dark:border-rose-500/35 dark:text-rose-300 text-xs font-semibold">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>
              {tr(
                "Orbital Quarantine · Old World Whitelist Scanner",
                "轨道检疫站 · 旧世界白名单扫描器"
              )}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
            {tr("Beware the ", "警惕")}{" "}
            <span className="bg-gradient-to-r from-rose-600 via-red-500 to-amber-500 dark:from-rose-400 dark:via-red-400 dark:to-amber-300 bg-clip-text text-transparent">
              {tr("Exodus Parasites", "大撤离寄生体")}
            </span>
          </h1>

          <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
            {tr(
              <>
                Among the salvaged resources of the Old World, an{" "}
                <strong className="text-slate-900 dark:text-white">
                  extraterrestrial race
                </strong>{" "}
                is trying to exploit the exodus to infiltrate the fleet and take
                advantage of the{" "}
                <strong className="text-emerald-700 dark:text-emerald-300">
                  Space-Farmers
                </strong>
                . Disguised as legacy assets, these alien parasites attempt to
                slip into orbital docks alongside authentic Old World NFTs. Scan
                any NFT below to check whether it belongs to the official
                Whitelist before trusting it.
              </>,
              <>
                在从旧世界抢救出的资源之中，一支
                <strong className="text-slate-900 dark:text-white">
                  外星种族
                </strong>
                正企图趁这场大撤离混入舰队，利用并欺骗{" "}
                <strong className="text-emerald-700 dark:text-emerald-300">
                  Space-Farmers（太空农夫）
                </strong>
                。这些外星寄生体伪装成旧世界遗留资产，试图与真正的旧世界 NFT
                一同潜入轨道船坞。在信任或交易任何 NFT 之前，请先在下方扫描确认它是否属于官方白名单。
              </>
            )}
          </p>

          {/* Rugpull creator blacklist note */}
          <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 dark:border-amber-500/30 dark:bg-amber-500/10 px-3.5 py-2.5 text-xs sm:text-sm text-amber-950 dark:text-amber-200 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-300" />
            <p className="leading-relaxed">
              {tr(
                <>
                  <strong className="font-semibold">Note:</strong> All legacy
                  NFTs that belonged to the creator of the rugpull have been
                  permanently{" "}
                  <strong className="font-semibold">blacklisted</strong> and
                  excluded from the Whitelist.
                </>,
                <>
                  <strong className="font-semibold">注意：</strong>
                  所有曾属于跑路（Rugpull）项目创始人的旧世界 NFT 均已被永久
                  <strong className="font-semibold">列入黑名单</strong>
                  ，并从官方白名单中剔除。
                </>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Scanner Input Card */}
      <section className="rounded-2xl sm:rounded-3xl border border-emerald-200/80 bg-white/95 shadow-lg shadow-emerald-900/5 dark:border-white/10 dark:bg-space-900/90 dark:shadow-none p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              {tr("Verify an NFT on the Whitelist", "验证 NFT 是否在白名单中")}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {tr(
                `Enter a Chia NFT ID (nft1...), hex Launcher ID, or MintGarden link to check against the ${
                  whitelistLoading
                    ? "..."
                    : (whitelistIndex?.total || 14204).toLocaleString()
                } whitelisted Old World NFTs.`,
                `输入 Chia NFT ID（nft1...）、十六进制 Launcher ID 或 MintGarden 链接，核验其是否位于 ${
                  whitelistLoading
                    ? "..."
                    : (whitelistIndex?.total || 14204).toLocaleString()
                } 枚旧世界官方白名单 NFT 之中。`
              )}
            </p>
          </div>
        </div>

        <form onSubmit={handleCheck} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={tr(
                "Paste nft1..., 64-hex Launcher ID, or MintGarden URL",
                "粘贴 nft1...、64 位十六进制 Launcher ID 或 MintGarden 链接"
              )}
              className="w-full pl-10 pr-10 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 dark:bg-space-950 dark:border-white/10 dark:text-white dark:placeholder:text-slate-500 text-sm font-mono"
              autoComplete="off"
              spellCheck="false"
            />
            {inputValue && (
              <button
                type="button"
                onClick={handleClear}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:hover:text-white dark:hover:bg-white/10 transition"
                aria-label={tr("Clear input", "清空输入")}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={scanning || whitelistLoading}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 dark:from-emerald-500 dark:to-cyan-500 text-white dark:text-space-950 font-bold text-sm hover:brightness-105 disabled:opacity-60 transition shadow-md shadow-emerald-500/20 inline-flex items-center justify-center gap-2 shrink-0 touch-manipulation"
          >
            {scanning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{tr("Scanning...", "扫描中...")}</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>{tr("Check Whitelist", "检查白名单")}</span>
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 px-4 py-3 text-sm flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-300" />
            <span>{error}</span>
          </div>
        )}

        {/* Verification Result */}
        {result && (
          <div className="pt-2 flex justify-center">
            <div
              className={`w-full max-w-md rounded-2xl sm:rounded-3xl p-4 sm:p-6 transition-all ${
                result.valid
                  ? "border-4 border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/25 shadow-xl shadow-emerald-500/15"
                  : "border-4 border-red-600 bg-red-50/70 dark:bg-red-950/30 shadow-xl shadow-red-600/20"
              }`}
            >
              {/* Status Header Pill */}
              <div className="flex items-center justify-center mb-4">
                {result.valid ? (
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-600 text-white font-extrabold tracking-wider text-sm uppercase shadow-md shadow-emerald-600/30">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{tr("Valid — Whitelisted", "有效 — 已列入白名单")}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-600 text-white font-extrabold tracking-wider text-sm uppercase shadow-md shadow-red-600/35">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{tr("Parasite", "寄生体 (PARASITE)")}</span>
                  </div>
                )}
              </div>

              {/* NFT Artwork Frame */}
              <div
                className={`relative aspect-square w-full max-w-[320px] mx-auto rounded-2xl overflow-hidden bg-slate-100 dark:bg-space-950 ${
                  result.valid
                    ? "border-4 border-emerald-500"
                    : "border-4 border-red-600"
                }`}
              >
                {currentImage ? (
                  <img
                    src={currentImage}
                    alt={result.name}
                    onError={() => setImgIdx((prev) => prev + 1)}
                    className="w-full h-full object-cover block"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-400 dark:text-slate-500 text-xs gap-2">
                    <ShieldAlert className="w-10 h-10 opacity-50" />
                    <span>
                      {tr("Artwork unavailable for this NFT", "无法加载该 NFT 的图像")}
                    </span>
                  </div>
                )}

                {/* Parasite overlay: semi-transparent red tint + fully opaque red X cross */}
                {!result.valid && (
                  <>
                    <div
                      className="absolute inset-0 bg-red-600/40 pointer-events-none"
                      aria-hidden="true"
                    />
                    <svg
                      viewBox="0 0 100 100"
                      className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                      aria-hidden="true"
                    >
                      <line
                        x1="14"
                        y1="14"
                        x2="86"
                        y2="86"
                        stroke="#dc2626"
                        strokeOpacity="1"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                      <line
                        x1="86"
                        y1="14"
                        x2="14"
                        y2="86"
                        stroke="#dc2626"
                        strokeOpacity="1"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                    </svg>
                  </>
                )}
              </div>

              {/* Verdict & Metadata */}
              <div className="mt-4 text-center space-y-2">
                {result.valid ? (
                  <div className="text-2xl font-black tracking-wide uppercase text-emerald-700 dark:text-emerald-400">
                    {tr("Valid", "有效")}
                  </div>
                ) : (
                  <div className="text-2xl font-black tracking-widest uppercase text-red-600 dark:text-red-400">
                    {tr("Parasite", "寄生体")}
                  </div>
                )}

                <div className="text-base font-bold text-slate-900 dark:text-white break-words">
                  {result.name}
                </div>

                {result.valid ? (
                  <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-200/90">
                    {tr(
                      `Authentic Old World asset (${result.category}) — confirmed on the official Whitelist.`,
                      `正版旧世界资产（${result.category}）— 已确认在官方白名单中。`
                    )}
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-red-800 dark:text-red-200/90">
                    {tr(
                      <>
                        This NFT is <strong>not</strong> on the Whitelist.
                        Rejected by Orbital Quarantine.
                      </>,
                      <>
                        该 NFT <strong>不在</strong>官方白名单中，已被轨道检疫站拦截。
                      </>
                    )}
                  </p>
                )}

                {result.collectionName && (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {tr("Collection:", "合集：")} {result.collectionName}
                  </div>
                )}

                {(result.encodedId || result.launcherId) && (
                  <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 space-y-1.5">
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all">
                      {result.encodedId || result.launcherId}
                    </div>
                    <a
                      href={`https://mintgarden.io/nfts/${result.encodedId || result.launcherId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-300 transition"
                    >
                      {tr("View on MintGarden", "在 MintGarden 查看")}{" "}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
