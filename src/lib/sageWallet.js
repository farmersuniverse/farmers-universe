/**
 * Exclusive Sage Wallet connector via WalletConnect v2 / CHIP-0002.
 */
import SignClient from "@walletconnect/sign-client";
import QRCode from "qrcode";
import { WALLETCONNECT_PROJECT_ID } from "./config.js";

const CHIA_CHAIN = "chia:mainnet";
const REQUIRED_METHODS = ["chia_takeOffer"];
const OPTIONAL_METHODS = [
  "chia_takeOffer",
  "chia_createOfferForIds",
  "chia_createOffer",
  "chia_getAddress",
  "chia_getNextAddress",
  "chia_getCurrentAddress",
  "chia_send",
  "chia_getNFTs",
  "chia_getSyncStatus",
];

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
      name: "Farmers Universe V2",
      description: "Farmers Universe V1 -> V2 Burn-to-Mint & Season 0 on Chia Network",
      url: "https://farmersuniverse.com",
      icons: [
        "https://gateway.pinata.cloud/ipfs/bafybeih76fyqqgjiyrlkyqyhedxzkwijq7aadh3wib53eu5brj2bjsdlfi/astro_plot_01.png",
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
    const latest = chiaSessions[chiaSessions.length - 1];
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
 * Option 3 via WalletConnect: Request Sage Wallet (CHIP-0002) to sign a partial Offer sending
 * exact V1 NFT launcher_ids in exchange for the atomically reserved V2 NFT launcher_id.
 */
export async function createBurnToMintOffer({ v1LauncherIds, targetV2LauncherId }) {
  const walletIdsAndAmounts = {};
  for (const id of v1LauncherIds) {
    walletIdsAndAmounts[id] = -1; // Offer V1 NFT(s) out
  }
  walletIdsAndAmounts[targetV2LauncherId] = 1; // Request exact reserved V2 NFT in

  const res = await sageRequest("chia_createOfferForIds", {
    walletIdsAndAmounts,
    driverDict: {},
    fee: 0,
    validateOnly: false,
  });

  const offer = typeof res === "string" ? res : res?.offer;
  if (!offer || !offer.startsWith("offer1")) {
    throw new Error("Sage Wallet did not return a valid offer1 string.");
  }
  return offer;
}

/**
 * Send an XCH donation directly to the V2 distributor wallet via Sage Wallet (CHIP-0002 chia_send).
 */
export async function sendXchDonation({ address, amountXch }) {
  const num = Number(amountXch);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error("Enter a valid positive XCH amount.");
  }
  const amountMojos = Math.round(num * 1e12);
  return sageRequest("chia_send", {
    walletId: 1,
    address,
    amount: amountMojos,
    fee: 0,
    memos: ["Farmers Universe V2 XCH Support"],
  });
}
