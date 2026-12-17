import React, { useCallback, useEffect, useState } from "react";
import { Smartphone, X, Share, PlusSquare, Download, CheckCircle2, Wallet } from "lucide-react";
import { useI18n } from "../lib/i18n.jsx";

function detectStandalone() {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true
    );
  } catch {
    return false;
  }
}

function detectPlatform() {
  if (typeof navigator === "undefined") return { isIos: false, isAndroid: false, isMobile: false };
  const ua = navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  return { isIos, isAndroid, isMobile: isIos || isAndroid };
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(detectStandalone);
  const [showGuide, setShowGuide] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);
  const platform = detectPlatform();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mq = window.matchMedia("(display-mode: standalone)");
    const onDisplayChange = () => setIsStandalone(detectStandalone());
    mq.addEventListener?.("change", onDisplayChange);

    const onBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setJustInstalled(true);
      setShowGuide(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      mq.removeEventListener?.("change", onDisplayChange);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === "accepted") {
          setDeferredPrompt(null);
          setJustInstalled(true);
        }
        return;
      } catch {
        // Fallback to manual install guide modal
      }
    }
    setShowGuide(true);
  }, [deferredPrompt]);

  return {
    isStandalone,
    isIos: platform.isIos,
    isAndroid: platform.isAndroid,
    isMobile: platform.isMobile,
    hasNativePrompt: Boolean(deferredPrompt),
    canShowHeaderBtn: !isStandalone && (Boolean(deferredPrompt) || platform.isMobile),
    showGuide,
    setShowGuide,
    justInstalled,
    triggerInstall,
  };
}

export default function InstallAppModal({ open, onClose, isIos, isAndroid }) {
  const { tr } = useI18n();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-emerald-200/80 dark:border-white/15 bg-white dark:bg-space-900 shadow-2xl p-5 sm:p-6 space-y-4 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="Farmers Universe"
              className="w-12 h-12 rounded-2xl shadow-md border border-emerald-500/30 shrink-0"
            />
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight">
                {tr("Install Farmers Universe", "安装 Farmers Universe 应用")}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tr(
                  "Add the Web App to your home screen — no store, always up to date.",
                  "将 Web 应用添加到手机主屏幕 — 无需商店，自动保持最新版本。"
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition"
            aria-label={tr("Close", "关闭")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIos ? (
          <div className="space-y-2.5 rounded-2xl bg-slate-50 dark:bg-space-950/80 border border-slate-200/80 dark:border-white/10 p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
            <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4" />
              <span>{tr("iPhone & iPad (Safari)", "iPhone 与 iPad (Safari)")}</span>
            </div>
            <ol className="space-y-2 list-decimal list-inside">
              <li className="leading-snug">
                {tr("Tap the", "点击浏览器底部的")}{" "}
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 font-semibold text-xs">
                  <Share className="w-3 h-3" /> {tr("Share", "分享")}
                </span>{" "}
                {tr("button in Safari.", "按钮。")}
              </li>
              <li className="leading-snug">
                {tr("Scroll down and tap", "向下滑动并选择")}{" "}
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 font-semibold text-xs">
                  <PlusSquare className="w-3 h-3" /> {tr("Add to Home Screen", "添加到主屏幕")}
                </span>
                .
              </li>
              <li className="leading-snug">
                {tr("Tap Add — launch full-screen anytime from your home screen.", "点击“添加”即可随时从主屏幕全屏启动。")}
              </li>
            </ol>
          </div>
        ) : (
          <div className="space-y-2.5 rounded-2xl bg-slate-50 dark:bg-space-950/80 border border-slate-200/80 dark:border-white/10 p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
            <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <Download className="w-4 h-4" />
              <span>
                {isAndroid
                  ? tr("Android (Chrome / Brave / Edge)", "Android (Chrome / Brave / Edge)")
                  : tr("Install as Web App", "安装为 Web 应用")}
              </span>
            </div>
            <ol className="space-y-2 list-decimal list-inside">
              <li className="leading-snug">
                {tr(
                  "Open your browser menu (⋮) in the top-right corner.",
                  "打开浏览器右上角菜单 (⋮)。"
                )}
              </li>
              <li className="leading-snug">
                {tr(
                  'Tap "Install app" or "Add to Home screen".',
                  "选择“安装应用”或“添加到主屏幕”。"
                )}
              </li>
              <li className="leading-snug">
                {tr(
                  "Confirm to place Farmers Universe on your home screen in full-screen mode.",
                  "确认后即可在主屏幕上全屏打开 Farmers Universe。"
                )}
              </li>
            </ol>
          </div>
        )}

        <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
          <Wallet className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-300" />
          <span>
            {isIos
              ? tr(
                  "Sage Wallet tip on iOS: the installed app has its own private storage, so you will simply reconnect Sage once on first launch.",
                  "iOS Sage 钱包提示：安装后的应用拥有独立存储空间，首次打开时只需重新连接一次 Sage 钱包即可。"
                )
              : tr(
                  "Full-screen app experience with live Chia Network data and seamless Sage Wallet (WalletConnect) signing.",
                  "全屏应用体验，实时同步 Chia 链上数据，并无缝支持 Sage Wallet (WalletConnect) 签名。"
                )}
          </span>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 dark:from-emerald-500 dark:to-cyan-500 text-white dark:text-space-950 font-bold text-sm hover:brightness-105 transition flex items-center justify-center gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{tr("Got it", "知道了")}</span>
        </button>
      </div>
    </div>
  );
}
