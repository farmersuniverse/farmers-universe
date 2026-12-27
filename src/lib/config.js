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
    ratioBadge: "4:1 / 8:1",
    ratioLabel: "4 Plots V1, 8 XPLOTS, or any 8-pt mix → 1 Astro-Plot",
    inputCategory: "Plots",
    categoryWeights: { Plots: 2, XPlots: 1 },
    requiredWeight: 8,
    requiredCount: 4,
    season0Power: 100,
    previewImage: "/images/actors/astro_plot_01.webp",
    accent: "emerald",
    description:
      "Orbital biodome farm plot forged from 8 points total: 4 eligible V1 Plots (2 pts each), 8 eligible XPLOTS (1 pt each), or any 8-point combination (e.g. 2 Plots + 4 XPLOTS).",
  },
  {
    key: "astro_rover",
    title: "Astro-Rover V2",
    ratioLabel: "4 Tractors V1 → 1 Astro-Rover",
    inputCategory: "Tractors",
    requiredCount: 4,
    season0Power: 120,
    previewImage: "/images/actors/astro_rover_01.webp",
    accent: "sky",
    description:
      "Heavy-duty space harvester forged from 4 eligible V1 Tractors to work orbital regolith.",
  },
  {
    key: "capsule",
    title: "Escape Capsule",
    ratioBadge: "10 pts",
    ratioLabel: "Step A: 10 pts (10 Farmers, 2 XPLOTS, 1 Plot, 1 Tractor, or mix) → 1 Escape Capsule",
    inputCategory: "Farmers",
    categoryWeights: { Farmers: 1, XPlots: 5, Plots: 10, Tractors: 10 },
    requiredWeight: 10,
    requiredCount: 10,
    season0Power: 25,
    previewImage: "/images/actors/capsule_01.webp",
    accent: "amber",
    description:
      "Universal V1 evacuation pod (10 pts exact): Farmer = 1 pt, XPLOT = 5 pts, Plot V1 = 10 pts, Tractor V1 = 10 pts. Rescues orphan V1 NFTs in any 10-point mix. Combine 4 Capsules to forge 1 Space-Farmer.",
  },
  {
    key: "space_farmer",
    title: "Space-Farmer",
    ratioLabel: "Step B: 4 Escape Capsules → 1 Space-Farmer",
    inputCategory: "capsule",
    requiredCount: 4,
    season0Power: 250,
    previewImage: "/images/actors/space_farmer_03.webp",
    accent: "violet",
    description:
      "As time runs out, evacuation grows ever more perilous: only 1 in 40 V1 Farmers now survives the crossing. Combine 4 Escape Capsules (40 V1 Farmers) to awaken 1 Space-Farmer.",
  },
];

const LOCAL_ACTOR_BASENAMES = new Set([
  "astro_plot_01", "astro_plot_02", "astro_plot_03", "astro_plot_04",
  "astro_plot_05", "astro_plot_06", "astro_plot_07", "astro_plot_08",
  "astro_rover_01", "astro_rover_02", "astro_rover_03", "astro_rover_04",
  "astro_rover_05", "astro_rover_06", "astro_rover_07", "astro_rover_08",
  "capsule_01", "capsule_02", "capsule_03", "capsule_04",
  "capsule_05", "capsule_06", "capsule_07", "capsule_08",
  "space_farmer_01", "space_farmer_02", "space_farmer_03", "space_farmer_04",
  "space_farmer_05", "space_farmer_06", "space_farmer_07", "space_farmer_08",
]);

const LOCAL_GEAR_BASENAMES = new Set([
  "epic_01_quantum_seed_vault",
  "epic_02_helios_core_reactor",
  "rare_01_ion_irrigation_drone",
  "rare_02_plasma_harvester_scythe",
  "rare_03_cryo_nutrient_matrix",
  "rare_04_orbital_solar_sail",
  "rare_05_nanobot_hull_welder",
  "common_01_regolith_fertilizer_pod",
  "common_02_hydro_sprayer_pack",
  "common_03_exo_gardening_gloves",
  "common_04_bioluminescent_spore_jar",
  "common_05_solar_charge_cell",
  "common_06_titanium_trowel_kit",
  "common_07_micro_dome_patch_kit",
  "common_08_asteroid_soil_sensor",
]);

export function resolveAssetImage(uri) {
  if (!uri || typeof uri !== "string") return "";
  if (uri.startsWith("/images/")) return uri;
  const clean = uri.split("?")[0].split("#")[0];
  const file = clean.slice(clean.lastIndexOf("/") + 1);
  const stem = file.replace(/\.(png|jpe?g|webp)$/i, "");
  if (LOCAL_ACTOR_BASENAMES.has(stem)) return `/images/actors/${stem}.webp`;
  if (LOCAL_GEAR_BASENAMES.has(stem)) return `/images/gear/${stem}.webp`;
  return uri;
}
