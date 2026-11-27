# Farmers Universe V2 — Web Portal

Official React + Vite + TailwindCSS front-end for **Farmers Universe V2** on Chia Network (`https://farmersuniverse.com`).

## Features
- **Exclusive Sage Wallet Integration** (WalletConnect v2 / CHIP-0002)
- **2-Step Atomic Burn-to-Mint Migration** with Auto-Batch (`2 Plots → 1 Astro-Plot V2`, `2 Tractors → 1 Astro-Rover V2`, `10 Farmers → 1 Escape Capsule V2`, `2 Escape Capsules → 1 Space-Farmer V2`)
- **Verified V1 Snapshot** (`public/farmers_universe_V1_whitelist.json`, cutoff `2025-09-25T00:00:00Z`)
- **Season 0** deterministic on-chain yield dashboard (0 XCH free registration)

## Build & Deploy (Cloudflare Pages)
```bash
npm install
npm run build
```
Configure optional environment variables in Cloudflare Pages:
- `VITE_API_BASE_URL` (defaults to `https://api.farmersuniverse.com`)
- `VITE_WALLETCONNECT_PROJECT_ID` (WalletConnect Cloud Project ID for Sage Wallet QR pairing)
