import type { Product } from "./products";

// Added to the database once, hidden. Price, stock, material and care are left for the owner
// to fill in at /admin; a product without a price cannot be published.
export const HOODIE_DRAFT: Product = {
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
  published: false,
  position: -1,
};
