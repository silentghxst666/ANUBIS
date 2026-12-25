import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { isLocale } from "@/i18n/config";
import { getProduct } from "@/lib/products";
import { SITE_URL } from "@/lib/site";

// The picture messengers show for a product link: the piece itself, front and back.
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

const font = (file: string) => readFile(join(process.cwd(), "src/assets/fonts", file));

/** A product photo as PNG (the renderer can't read WebP). Null if it can't be loaded. */
async function photo(src: string): Promise<string | null> {
  try {
    const file = src.startsWith("/products/")
      ? await readFile(join(process.cwd(), "public/products", src.slice("/products/".length))).catch(() => null)
      : null;
    const data = file ?? Buffer.from(await (await fetch(new URL(src, SITE_URL))).arrayBuffer());
    // Trimming the empty margin lets the garment fill its half of the picture.
    const png = await sharp(data).trim().resize(620, 1000, { fit: "inside" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  const product = await getProduct(slug);
  const photos = product ? (await Promise.all(product.images.slice(0, 2).map(photo))).filter((p) => p !== null) : [];
  if (!product || photos.length === 0) return Response.redirect(new URL("/brand/og-image.png", SITE_URL));

  const [latin, cyrillic] = await Promise.all([
    font("commissioner-latin-200.ttf"),
    font("commissioner-cyrillic-200.ttf"),
  ]);

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "36px 56px 40px",
          background: "#ececea",
          color: "#050505",
          fontFamily: "Latin, Cyrillic",
        }}
      >
        <div style={{ display: "flex", height: 456, alignItems: "center", justifyContent: "space-around" }}>
          {photos.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into an image, not a page
            <img key={src.length} src={src} style={{ maxWidth: 520, height: 456, objectFit: "contain" }} />
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ fontSize: 52, lineHeight: 1.1, letterSpacing: -1.5, maxWidth: 820 }}>
            {product.name[isLocale(lang) ? lang : "en"]}
          </div>
          <div style={{ fontSize: 36, lineHeight: 1.3, letterSpacing: 3 }}>ANUBIS</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Latin", data: latin, weight: 200 },
        { name: "Cyrillic", data: cyrillic, weight: 200 },
      ],
    },
  );
  // JPEG keeps the file small: some messengers skip previews that are too heavy.
  const jpeg = await sharp(Buffer.from(await image.arrayBuffer())).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    // Drawn at most once an hour, so a new photo reaches the preview soon after it is saved.
    headers: { "Content-Type": contentType, "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
