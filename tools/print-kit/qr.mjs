// QR codes for the print kit; utm_source shows up under "Откуда пришли" at /admin/stats.
import QR from "qrcode"; import fs from "fs"; import path from "path";
for (const name of ["tag", "card"]) {
  const m = QR.create(`https://sibuna.net/?utm_source=${name}`, { errorCorrectionLevel: "M" }).modules;
  fs.writeFileSync(path.join(process.argv[2], `qr-${name}.txt`), Array.from({ length: m.size }, (_, i) => Array.from({ length: m.size }, (_, j) => (m.get(i, j) ? 1 : 0)).join("")).join("\n"));
}
