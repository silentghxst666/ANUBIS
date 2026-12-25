import type { Product } from "./products";

// Each is added to the database once. Shown right away at the owner's request as "price coming soon" and
// sold out; price, stock, material and care are filled in at /admin.
const HOODIE: Product = {
  slug: "fraternite-de-sang-hoodie",
  sku: "ANB-TP-004",
  collection: "001 / ORIGINS",
  name: { en: "Fraternité de Sang Hoodie", ru: "Худи Fraternité de Sang" },
  description: {
    en: "Black hoodie. “Fraternité de Sang” on the chest, a crucifix across the back.",
    ru: "Чёрное худи. Надпись «Fraternité de Sang» на груди, распятие на спине.",
  },
  material: { en: "", ru: "" },
  features: [],
  care: { en: "", ru: "" },
  category: "tops",
  color: "black",
  price: 0,
  stock: { S: 0, M: 0, L: 0, XL: 0 },
  images: ["/products/fraternite-de-sang/front.webp", "/products/fraternite-de-sang/back.webp"],
  model: "/models/fraternite-de-sang.glb",
  isNew: true,
  published: true,
  position: -1,
};

const OCULUS_TEE: Product = {
  slug: "oculus-1618-tee",
  sku: "ANB-TP-005",
  collection: "001 / ORIGINS",
  name: { en: "Oculus 1.618 Tee", ru: "Футболка Oculus 1.618" },
  description: {
    en: "Black oversized T-shirt. The Eye of Horus drawn inside the golden ratio on the chest; a sun of signs and its number, 1.618, on the back.",
    ru: "Чёрная футболка оверсайз. На груди Око Гора, вписанное в золотое сечение; на спине солнце из знаков и его число — 1.618.",
  },
  material: { en: "", ru: "" },
  features: [],
  care: { en: "", ru: "" },
  category: "tops",
  color: "black",
  price: 0,
  stock: { S: 0, M: 0, L: 0, XL: 0 },
  images: ["/products/oculus-1618/oversize-front.webp", "/products/oculus-1618/clean-back.webp"],
  model: "/models/oculus-1618-clean.glb",
  isNew: true,
  published: true,
  position: -1,
};

/** What earlier versions of the tee were stored with; replaced once, unless edited in the admin since. */
const OCULUS_TEE_V1 = {
  marker: "update:oculus-oversize",
  model: "/models/oculus-1618.glb",
  images: ["/products/oculus-1618/front.webp", "/products/oculus-1618/back.webp"],
  description: {
    en: "Black T-shirt. The Eye of Horus drawn inside the golden ratio on the chest; a sun of signs and its number, 1.618, on the back.",
    ru: "Чёрная футболка. На груди Око Гора, вписанное в золотое сечение; на спине солнце из знаков и его число — 1.618.",
  },
};

/** The oversized cut, still with the old label under the back print. */
const OCULUS_TEE_V2 = {
  marker: "update:oculus-anubis",
  model: "/models/oculus-1618-oversize.glb",
  images: ["/products/oculus-1618/oversize-front.webp", "/products/oculus-1618/oversize-back.webp"],
  description: OCULUS_TEE.description,
};

/** With the ANUBIS wordmark under the back print. */
const OCULUS_TEE_V3 = {
  marker: "update:oculus-clean",
  model: "/models/oculus-1618-anubis.glb",
  images: ["/products/oculus-1618/oversize-front.webp", "/products/oculus-1618/anubis-back.webp"],
  description: OCULUS_TEE.description,
};

export const OCULUS_TEE_VERSIONS = [OCULUS_TEE_V1, OCULUS_TEE_V2, OCULUS_TEE_V3];
export { OCULUS_TEE };
export const DRAFTS = [HOODIE, OCULUS_TEE];
