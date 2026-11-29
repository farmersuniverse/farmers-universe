export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "https://api.farmersuniverse.com";

export const WALLETCONNECT_PROJECT_ID =
  import.meta.env.VITE_WALLETCONNECT_PROJECT_ID ||
  "bc6d2e6a558025a601c2c1a41216e1b3";

export const OFFICIAL_V2_DID =
  "did:chia1wajl7rpt2frjvkrvf4tcuqswa9tzlu4lfmk60akwakx9mtgjlkwqa27ke7";
export const OFFICIAL_V2_DID_HEX =
  "7765ff0c2b524726586c4d578e020ee9562ff2bf4eeda7f6ceed8c5dad12fd9c";

export const IPFS_IMAGES_CID =
  "bafybeih76fyqqgjiyrlkyqyhedxzkwijq7aadh3wib53eu5brj2bjsdlfi";

export const IPFS_METADATA_CID =
  "bafybeicrjd5mpyscbon4z3u43a2iy76r3772gagvgz4l3iubfdwoywm4ei";

export const BURN_ADDRESS =
  "xch1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqm6ks6e8mvy";

export const DISTRIBUTOR_ADDRESS =
  "xch1xhljmqtfu22yydh8wk777hmg0xwf734n9ms32rkek29t75mr3kxs54ccms";

export const WHITELIST_CUTOFF = "2025-09-25T00:00:00Z";

export const V1_COLLECTIONS = {
  Plots: "col14r2wulg445p8samn0fnwyjcl3ezm0nex930j9sez9rzen5fvlkcsd2uhwa",
  XPlots: "col1waw98xqcfp2e2q9445yh0fuqdxdwd3ssxs0h85sqhd7v78ndqggsq65d6w",
  Tractors: "col15mk0rct6ctzf4dtd8ppdkxr5rmqltspsmhcavajdakltz6muf2hs585u9e",
  Farmers: "col1mj392pfpsfhcyxaecscucld2w2ydn454k99xwpdfyfnwfz2632ashlsx4z",
};

export const MIGRATION_TRACKS = [
  {
    key: "astro_plot",
    title: "Astro-Plot V2",
    ratioBadge: "2:1 / 4:1",
    ratioLabel: "2 Plots V1, 4 XPLOTS, or 1 Plot + 2 XPLOTS → 1 Astro-Plot V2",
    inputCategory: "Plots",
    categoryWeights: { Plots: 2, XPlots: 1 },
    requiredWeight: 4,
    requiredCount: 2,
    season0Power: 100,
    previewImage: `https://gateway.pinata.cloud/ipfs/${IPFS_IMAGES_CID}/astro_plot_01.png`,
    accent: "emerald",
    description:
      "Orbital biodome farm plot forged from 2 eligible V1 Plots (2 pts each), 4 eligible XPLOTS (1 pt each), or 1 Plot + 2 XPLOTS (4 pts total). Core yield engine for Season 0.",
  },
  {
    key: "astro_rover",
    title: "Astro-Rover V2",
    ratioLabel: "2 Tractors V1 → 1 Astro-Rover V2",
    inputCategory: "Tractors",
    requiredCount: 2,
    season0Power: 120,
    previewImage: `https://gateway.pinata.cloud/ipfs/${IPFS_IMAGES_CID}/astro_rover_01.png`,
    accent: "sky",
    description:
      "Heavy-duty space harvester forged from 2 eligible V1 Tractors to work orbital regolith.",
  },
  {
    key: "capsule",
    title: "Escape Capsule V2",
    ratioLabel: "Step A: 10 Farmers V1 → 1 Escape Capsule V2",
    inputCategory: "Farmers",
    requiredCount: 10,
    season0Power: 25,
    previewImage: `https://gateway.pinata.cloud/ipfs/${IPFS_IMAGES_CID}/capsule_01.png`,
    accent: "amber",
    description:
      "Emergency survival pod evacuating 10 eligible V1 Farmers from the burning planet.",
  },
  {
    key: "space_farmer",
    title: "Space-Farmer V2",
    ratioLabel: "Step B: 2 Escape Capsules V2 → 1 Space-Farmer V2",
    inputCategory: "capsule",
    requiredCount: 2,
    season0Power: 250,
    previewImage: `https://gateway.pinata.cloud/ipfs/${IPFS_IMAGES_CID}/space_farmer_03.png`,
    accent: "violet",
    description:
      "Awaken 1 elite Space-Farmer V2 by combining 2 V2 Escape Capsules (20 V1 Farmers total).",
  },
];
