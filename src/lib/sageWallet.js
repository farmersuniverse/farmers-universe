/**
 * Exclusive Sage Wallet connector via WalletConnect v2 / CHIP-0002.
 */
import SignClient from "@walletconnect/sign-client";
import QRCode from "qrcode";
import { WALLETCONNECT_PROJECT_ID } from "./config.js";

const CHIA_CHAIN = "chia:mainnet";
// Sage Wallet approves only requiredNamespaces.chia.methods when requiredNamespaces.chia is set
// (ignoring optionalNamespaces.chia.methods), so every WalletConnect method we use must be required.
const REQUIRED_METHODS = [
  "chia_takeOffer",
  "chia_createOffer",
  "chia_getAddress",
  "chia_send",
  "chia_getNfts",
  "chia_signMessageByAddress",
];
const OPTIONAL_METHODS = [...REQUIRED_METHODS];

function sessionHasRequiredMethods(session) {
  const approved = new Set(session?.namespaces?.chia?.methods || []);
  return REQUIRED_METHODS.every((m) => approved.has(m));
}

// Minimal Bech32m encoder (BIP-350) so 64-hex NFT launcher IDs can always be encoded to nft1...
// Sage Wallet's `chia_createOffer` treats 64-hex as a CAT assetId and requires `nft1...` for NFTs.
const BECH32M_CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BECH32M_CONST = 0x2bc830a3;

function bech32Polymod(values) {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const b = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) {
      if ((b >>> i) & 1) chk ^= GEN[i];
    }
  }
  return chk >>> 0;
}

function bech32HrpExpand(hrp) {
  const out = [];
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) >> 5);
  out.push(0);
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) & 31);
  return out;
}

export function toNftEncodedId(id) {
  const clean = String(id || "").trim().toLowerCase();
  if (clean.startsWith("nft1")) return clean;
  const hex = clean.replace(/^0x/, "");
  if (!/^[0-9a-f]{64}$/.test(hex)) {
    throw new Error(`Invalid NFT identifier: ${id}`);
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  // Convert 8-bit bytes to 5-bit words with zero padding
  const words = [];
  let acc = 0;
  let bits = 0;
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      words.push((acc >>> bits) & 31);
    }
  }
  if (bits > 0) {
    words.push((acc << (5 - bits)) & 31);
  }
  const hrp = "nft";
  const polymod = bech32Polymod([...bech32HrpExpand(hrp), ...words, 0, 0, 0, 0, 0, 0]) ^ BECH32M_CONST;
  const checksum = [];
  for (let i = 0; i < 6; i++) {
    checksum.push((polymod >>> (5 * (5 - i))) & 31);
  }
  return `${hrp}1${[...words, ...checksum].map((v) => BECH32M_CHARSET[v]).join("")}`;
}

function utf8ToHex(str) {
  return Array.from(new TextEncoder().encode(str))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

let signClient = null;
let activeSession = null;
let relayerListenersAttached = false;
let cancelActivePairing = null;

export function cancelSagePairing() {
  if (typeof cancelActivePairing === "function") {
    const fn = cancelActivePairing;
    cancelActivePairing = null;
    fn();
  }
}

function attachRelayerRecovery(client) {
  if (relayerListenersAttached || typeof window === "undefined") return;
  relayerListenersAttached = true;

  const recoverTransport = () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    try {
      const relayer = client?.core?.relayer;
      if (relayer && !relayer.connected && typeof relayer.restartTransport === "function") {
        relayer.restartTransport().catch(() => {});
      }
    } catch {
      // ignore transport recovery errors
    }
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", recoverTransport);
  }
  window.addEventListener("focus", recoverTransport);
  window.addEventListener("online", recoverTransport);
}

async function resolveSessionAddress(session) {
  const accounts = session?.namespaces?.chia?.accounts || [];
  const fingerprint = accounts[0]?.split(":")[2] || null;
  let address = null;

  for (const [method, params] of [
    ["chia_getAddress", {}],
    ["chia_getNextAddress", { walletId: 1, newAddress: false }],
    ["chia_getCurrentAddress", { walletId: 1 }],
  ]) {
    try {
      const addrRes = await signClient.request({
        topic: session.topic,
        chainId: CHIA_CHAIN,
        request: { method, params },
      });
      const candidate = typeof addrRes === "string" ? addrRes : addrRes?.address || null;
      if (candidate && candidate.startsWith("xch1")) {
        address = candidate;
        break;
      }
    } catch {
      // Try next CHIP-0002 address method variant
    }
  }

  return { session, fingerprint, address };
}

export async function initSageWalletClient() {
  if (signClient) return signClient;
  if (!WALLETCONNECT_PROJECT_ID) {
    throw new Error(
      "WalletConnect Project ID is not configured. You can still use Option 1 (Generate & Copy Offer) without WalletConnect."
    );
  }
  signClient = await SignClient.init({
    projectId: WALLETCONNECT_PROJECT_ID,
    metadata: {
      name: "Farmers Universe",
      description: "Farmers Universe — Orbital Survival, Chapter 1 & Burn-to-Mint on Chia Network",
      url: "https://farmersuniverse.com",
      icons: [
        "https://farmersuniverse.com/images/icon.png",
      ],
    },
  });
  signClient.on("session_delete", ({ topic }) => {
    if (activeSession?.topic === topic) {
      activeSession = null;
    }
  });
  attachRelayerRecovery(signClient);
  return signClient;
}

/**
 * Restore an existing persisted WalletConnect v2 Sage session on page reload / mobile app switch.
 */
export async function restoreSageSession() {
  if (!WALLETCONNECT_PROJECT_ID) return null;
  try {
    const client = await initSageWalletClient();
    const sessions = client.session.getAll();
    const chiaSessions = sessions.filter((s) => (s?.namespaces?.chia?.accounts || []).length > 0);
    if (chiaSessions.length === 0) return null;

    const validSessions = chiaSessions.filter(sessionHasRequiredMethods);
    const staleSessions = chiaSessions.filter((s) => !sessionHasRequiredMethods(s));

    for (const stale of staleSessions) {
      client
        .disconnect({
          topic: stale.topic,
          reason: { code: 6000, message: "Upgrading WalletConnect permissions" },
        })
        .catch(() => {});
    }

    if (validSessions.length === 0) {
      activeSession = null;
      return null;
    }

    const latest = validSessions[validSessions.length - 1];
    activeSession = latest;
    const accounts = latest?.namespaces?.chia?.accounts || [];
    const fingerprint = accounts[0]?.split(":")[2] || null;
    return { session: latest, fingerprint, address: null };
  } catch {
    return null;
  }
}

export async function connectSageWallet(onPairingUri) {
  const client = await initSageWalletClient();

  // Ensure the WalletConnect relay transport is alive before creating a new pairing URI
  try {
    if (client?.core?.relayer && !client.core.relayer.connected) {
      await client.core.relayer.restartTransport();
    }
  } catch {
    // proceed to connect
  }

  const { uri, approval } = await client.connect({
    requiredNamespaces: {
      chia: {
        methods: REQUIRED_METHODS,
        chains: [CHIA_CHAIN],
        events: [],
      },
    },
    optionalNamespaces: {
      chia: {
        methods: OPTIONAL_METHODS,
        chains: [CHIA_CHAIN],
        events: [],
      },
    },
  });

  if (uri && onPairingUri) {
    const qrDataUrl = await QRCode.toDataURL(uri, { width: 280, margin: 2 });
    onPairingUri({ uri, qrDataUrl });
  }

  // Wait for either direct approval() OR a session established while browser tab was backgrounded
  cancelSagePairing();
  const existingTopics = new Set(client.session.getAll().map((s) => s.topic));
  activeSession = await new Promise((resolve, reject) => {
    let settled = false;
    const finish = (sess) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(sess);
    };
    const fail = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const checkForNewSession = () => {
      if (settled) return;
      try {
        if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
        const relayer = client?.core?.relayer;
        if (relayer && !relayer.connected && typeof relayer.restartTransport === "function") {
          relayer.restartTransport().catch(() => {});
        }
        const newer = client.session
          .getAll()
          .find(
            (s) =>
              !existingTopics.has(s.topic) && (s?.namespaces?.chia?.accounts || []).length > 0
          );
        if (newer) finish(newer);
      } catch {
        // ignore transient checks
      }
    };

    const onVisibility = () => checkForNewSession();
    const pollId = setInterval(checkForNewSession, 2000);
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }
    if (typeof window !== "undefined") {
      window.addEventListener("focus", onVisibility);
    }

    function cleanup() {
      if (cancelActivePairing === cancelFn) cancelActivePairing = null;
      clearInterval(pollId);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", onVisibility);
      }
    }

    const cancelFn = () => {
      const err = new Error("Connection cancelled.");
      err.cancelled = true;
      fail(err);
    };
    cancelActivePairing = cancelFn;

    approval().then(finish, fail);
  });

  return resolveSessionAddress(activeSession);
}

export async function disconnectSageWallet() {
  if (signClient && activeSession) {
    try {
      await signClient.disconnect({
        topic: activeSession.topic,
        reason: { code: 6000, message: "User disconnected" },
      });
    } catch {
      // ignore disconnect errors
    }
  }
  activeSession = null;
}

export async function sageRequest(method, params = {}) {
  if (!signClient || !activeSession) {
    throw new Error("Sage Wallet is not connected.");
  }
  const approvedMethods = activeSession?.namespaces?.chia?.methods || [];
  if (approvedMethods.length > 0 && !approvedMethods.includes(method)) {
    throw new Error(
      `Your Sage Wallet session is missing permission for ${method}. Please click Disconnect and reconnect Sage Wallet once.`
    );
  }
  return signClient.request({
    topic: activeSession.topic,
    chainId: CHIA_CHAIN,
    request: { method, params },
  });
}

/**
 * Option 1 via WalletConnect: Ask Sage Wallet to accept the generated Burn-to-Mint Offer in 1 click.
 */
export async function takeOfferInSage({ offer, feeMojos = 0 }) {
  if (!offer || !offer.startsWith("offer1")) {
    throw new Error("Invalid Chia offer string.");
  }
  return sageRequest("chia_takeOffer", {
    offer,
    fee: Number(feeMojos) || 0,
  });
}

/**
 * Option 3 via WalletConnect: Request Sage Wallet (`chia_createOffer`) to sign a partial Offer
 * sending exact V1 NFTs (`nft1...`) in exchange for the atomically reserved V2 NFT (`nft1...`).
 * Note: Sage Wallet's WalletConnect API uses `chia_createOffer` (NOT `chia_createOfferForIds`)
 * and requires bech32m `nft1...` IDs (64-char hex is parsed as a CAT assetId by Sage).
 */
export async function createBurnToMintOffer({
  v1EncodedIds,
  v1LauncherIds,
  targetV2EncodedId,
  targetV2LauncherId,
  feeMojos = 0,
}) {
  const offeredSource = v1EncodedIds?.length ? v1EncodedIds : v1LauncherIds || [];
  const requestedSource = targetV2EncodedId || targetV2LauncherId;

  if (!offeredSource.length || !requestedSource) {
    throw new Error("Missing V1 or target V2 NFT IDs for Sage Wallet offer creation.");
  }

  const offerAssets = offeredSource.map((id) => ({
    assetId: toNftEncodedId(id),
    amount: 1,
  }));
  const requestAssets = [
    {
      assetId: toNftEncodedId(requestedSource),
      amount: 1,
    },
  ];

  const res = await sageRequest("chia_createOffer", {
    offerAssets,
    requestAssets,
    fee: Math.max(0, Math.round(Number(feeMojos) || 0)),
  });

  const offer = typeof res === "string" ? res : res?.offer;
  if (!offer || !offer.startsWith("offer1")) {
    throw new Error("Sage Wallet did not return a valid offer1 string.");
  }
  return offer;
}

/**
 * Send an XCH donation directly to the V2 distributor wallet via Sage Wallet (`chia_send`).
 * Note: Sage Wallet expects hex-encoded memos and omits `assetId` for XCH transfers.
 */
export async function sendXchDonation({ address, amountXch }) {
  const num = Number(amountXch);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error("Enter a valid positive XCH amount.");
  }
  const amountMojos = Math.round(num * 1e12);
  return sageRequest("chia_send", {
    address,
    amount: amountMojos,
    fee: 0,
    memos: [utf8ToHex("Farmers Universe XCH Support")],
  });
}

/**
 * Request Sage Wallet (`chia_signMessageByAddress`) to sign an anti-replay Commander challenge.
 */
export async function signCommanderMessage({ address, message }) {
  if (!address || !address.startsWith("xch1")) {
    throw new Error("Connect Sage Wallet with a valid xch1 address first.");
  }
  const res = await sageRequest("chia_signMessageByAddress", {
    address,
    message,
  });
  const signature = typeof res === "string" ? res : res?.signature || null;
  const pubkey = typeof res === "object" ? res?.publicKey || res?.pubkey || "" : "";
  if (!signature) {
    throw new Error("Sage Wallet did not return a signature.");
  }
  return { signature, pubkey };
}
