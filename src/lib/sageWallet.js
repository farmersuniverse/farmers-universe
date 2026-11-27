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
  return signClient;
}

export async function connectSageWallet(onPairingUri) {
  const client = await initSageWalletClient();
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

  activeSession = await approval();
  const accounts = activeSession?.namespaces?.chia?.accounts || [];
  const fingerprint = accounts[0]?.split(":")[2] || null;

  let address = null;
  for (const [method, params] of [
    ["chia_getAddress", {}],
    ["chia_getNextAddress", { walletId: 1, newAddress: false }],
    ["chia_getCurrentAddress", { walletId: 1 }],
  ]) {
    try {
      const addrRes = await sageRequest(method, params);
      const candidate = typeof addrRes === "string" ? addrRes : addrRes?.address || null;
      if (candidate && candidate.startsWith("xch1")) {
        address = candidate;
        break;
      }
    } catch {
      // Try next CHIP-0002 address method variant
    }
  }

  return { session: activeSession, fingerprint, address };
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
