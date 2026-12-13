export type ImageAssetStatus = "generated" | "needs review" | "missing";

export type ImageManifestEntry = {
  key: string;
  sourcePath: string;
  path: string;
  webpPath: string;
  mobileSourcePath?: string;
  mobilePath?: string;
  mobileWebpPath?: string;
  mobileDimensions?: { width: number; height: number };
  alt: string;
  dimensions: { width: number; height: number };
  aspectRatio: string;
  page: string;
  section: string;
  prompt: string;
  model: string;
  attempts: number;
  status: ImageAssetStatus;
};

const REALISM_BLOCK =
  "Candid documentary photograph from a real assignment for a Nigerian courier company. Shot by a photojournalist on a Sony A7 IV with a 35mm f/1.8 lens, natural available light only, no studio lights. Real people with natural skin texture, visible pores, slight sweat, creased and lived-in clothing, relaxed everyday expressions, most people busy and not looking at the camera. Real Nigerian location with ordinary details: worn paint, uneven tarmac, dust, cables, handwritten notes, plastic chairs, generators, mixed shop signs too far away to read. Slightly imperfect handheld framing, mild lens vignetting, fine natural grain, true-to-life muted colours, no colour grading, no retouching. Looks like an unedited RAW photo, not an advert.";

const AVOID_LINE =
  "Avoid: CGI, 3D render, illustration, airbrushed or plastic skin, glossy look, perfect symmetry, perfect white teeth, model poses, everyone smiling at the camera, stock photo look, HDR, teal and orange grade, oversaturated colours, lens flare, glowing effects, readable text, logos, watermarks, extra fingers, warped hands, warped vehicles, floating objects.";

type DraftAsset = Omit<ImageManifestEntry, "prompt" | "model"> & { scenePrompt: string };

const serviceDrafts = [
  {
    key: "service-local-pickup-delivery",
    sourcePath: "public/images/generated/services/local-pickup-delivery.jpg",
    path: "/images/services/local-pickup-delivery.avif",
    webpPath: "/images/services/local-pickup-delivery.webp",
    alt: "A Calabar dispatch rider collecting a parcel from a customer.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "generated",
    scenePrompt:
      "A dispatch rider in a plain royal blue polo and unbranded helmet pauses beside an unmarked motorcycle with a simple blue delivery box on a neighbourhood street in Calabar. A customer hands him a small taped parcel. Ordinary street details, candid eye-level framing, rider and handoff on the right. Create a single 3:2 landscape photograph for a service card. Keep packaging blank and all signs, clothing and vehicles free of readable text, numbers and logos.",
  },
  {
    key: "service-nationwide-parcel-delivery",
    sourcePath: "public/images/generated/services/nationwide-parcel-delivery.jpg",
    path: "/images/services/nationwide-parcel-delivery.avif",
    webpPath: "/images/services/nationwide-parcel-delivery.webp",
    alt: "Workers loading parcels into a long-haul delivery truck at a Nigerian depot.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "generated",
    scenePrompt:
      "At a modest Nigerian transport depot, two workers load plain taped cartons into an unbranded white long-haul truck before a nationwide journey. Dusty yard, road receding behind the truck, ordinary depot activity and soft morning light. Keep the truck and workers on the right. Create a single 3:2 landscape photograph for a service card. Cartons, truck and clothing have no readable text, numbers, labels or logos.",
  },
  {
    key: "service-international-shipping",
    sourcePath: "public/images/generated/services/international-shipping.jpg",
    path: "/images/services/international-shipping.avif",
    webpPath: "/images/services/international-shipping.webp",
    alt: "Airport ground handlers moving a wrapped cargo pallet for international shipping.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "generated",
    scenePrompt:
      "At a Nigerian airport cargo apron in daylight, ground handlers in plain workwear move a securely wrapped pallet on a cargo loader beside an unbranded white aircraft. A few metal cargo dollies and the open hangar add ordinary operational detail. Keep the pallet and handlers on the right. Create a single 3:2 landscape photograph for a service card. No airline markings, readable labels, numbers or logos anywhere.",
  },
  {
    key: "service-door-to-door-logistics",
    sourcePath: "public/images/generated/services/door-to-door-logistics.jpg",
    path: "/images/services/door-to-door-logistics.avif",
    webpPath: "/images/services/door-to-door-logistics.webp",
    alt: "A courier completing a parcel handoff at a home gate in Nigeria.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "needs review",
    scenePrompt:
      "A courier in a plain royal blue polo hands a small blank parcel to a woman at the painted gate of a Nigerian bungalow compound. Potted plants and a parked car are visible inside; late afternoon light and everyday residential details. Keep both people and the handoff on the right. Create a single 3:2 landscape photograph for a service card. No lettering on clothing, gates, packages, vehicles or signs.",
  },
  {
    key: "service-business-corporate-deliveries",
    sourcePath: "public/images/generated/services/business-corporate-deliveries.jpg",
    path: "/images/services/business-corporate-deliveries.avif",
    webpPath: "/images/services/business-corporate-deliveries.webp",
    alt: "A small business team preparing parcels for courier collection.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "generated",
    scenePrompt:
      "Inside a practical Nigerian small-business storeroom, a shop owner and a staff member prepare several plain cartons for a courier pickup. One person checks a parcel while the other stacks boxes near an open roller door; shelves, a fan and a worn worktable give the room ordinary detail. Keep people and parcels on the right. Create a single 3:2 landscape service-card photograph. All cartons and clothing are unbranded, with no readable writing, labels or logos.",
  },
  {
    key: "service-package-collection-dispatch",
    sourcePath: "public/images/generated/services/package-collection-dispatch.jpg",
    path: "/images/services/package-collection-dispatch.avif",
    webpPath: "/images/services/package-collection-dispatch.webp",
    alt: "A parcel worker scanning a package at a local dispatch desk.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "generated",
    scenePrompt:
      "Inside a small local courier office in Calabar, a woman in a plain royal blue polo scans a parcel with a handheld scanner at a cluttered sorting table. Shelves of blank cartons, a ceiling fan, an old printer and stacked plastic chairs make the room feel lived in. Worker and scanner on the right. Create a single 3:2 landscape photograph for a service card. Keep every parcel blank and all labels, clothing and equipment free of readable text or logos.",
  },
  {
    key: "service-express-delivery",
    sourcePath: "public/images/generated/services/express-delivery.jpg",
    path: "/images/services/express-delivery.avif",
    webpPath: "/images/services/express-delivery.webp",
    alt: "A dispatch rider securing an urgent parcel before setting off in Calabar.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "generated",
    scenePrompt:
      "At a busy but ordinary Calabar junction in midday light, a dispatch rider in a plain blue shirt and unbranded helmet secures a small parcel in the back box of an unmarked motorcycle before setting off. A few pedestrians and keke tricycles pass in the background. Keep rider, bike and parcel on the right. Create a single 3:2 landscape photograph for a service card. No readable words, numbers, logos or labels.",
  },
  {
    key: "service-freight-cargo",
    sourcePath: "public/images/generated/services/freight-cargo.jpg",
    path: "/images/services/freight-cargo.avif",
    webpPath: "/images/services/freight-cargo.webp",
    alt: "Warehouse workers guiding a pallet into an unmarked freight truck.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "generated",
    scenePrompt:
      "In a dusty Nigerian warehouse yard, two workers and a forklift move a wrapped pallet toward the open cargo bay of a plain white freight truck. Corrugated walls, a roller door and stacked goods provide everyday detail. Keep the pallet, forklift and workers on the right. Create a single 3:2 landscape photograph for a service card. Use unbranded vehicles and blank cartons with no readable labels, writing or logos.",
  },
  {
    key: "service-ecommerce-delivery",
    sourcePath: "public/images/generated/services/ecommerce-delivery.jpg",
    path: "/images/services/ecommerce-delivery.avif",
    webpPath: "/images/services/ecommerce-delivery.webp",
    alt: "A Nigerian shop owner passing an online order to a courier.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "generated",
    scenePrompt:
      "At a small Nigerian shop with open shutters, a shop owner passes a plain parcel to a courier waiting beside an unmarked motorcycle. A phone and a few blank cartons sit on the counter; the street is softly out of focus behind them. Keep the people and parcel on the right. Create a single 3:2 landscape service-card photograph. No readable signs, package labels, phone text, logos or branded clothing.",
  },
  {
    key: "service-buy-and-ship",
    sourcePath: "public/images/generated/services/buy-and-ship.jpg",
    path: "/images/services/buy-and-ship.avif",
    webpPath: "/images/services/buy-and-ship.webp",
    alt: "A customer opening an overseas parcel at home in Nigeria.",
    dimensions: { width: 1200, height: 800 },
    aspectRatio: "3:2",
    page: "/",
    section: "services-carousel",
    attempts: 1,
    status: "generated",
    scenePrompt:
      "In a modest Nigerian home, a woman opens a plain brown parcel on a table beside her phone and checks a neatly folded item inside. Natural window light, lived-in room, a plastic chair and ordinary household details. Keep the customer and parcel on the right. Create a single 3:2 landscape photograph for a service card. The phone screen and packaging are blank; no readable text, labels, brand marks or logos.",
  },
] as const satisfies readonly DraftAsset[];

export const imageManifest: readonly ImageManifestEntry[] = serviceDrafts.map(({ scenePrompt, ...asset }) => ({
  ...asset,
  prompt: `${scenePrompt}\n\n${REALISM_BLOCK}\n\n${AVOID_LINE}`,
  model: "Arena image generation tool",
}));
