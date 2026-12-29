import QRCode from "qrcode";

export async function downloadQrPhoto(params: {
  qrPayload: string;
  qrCodeLabel: string;
  header?: string;
  title: string;
  subtitle?: string;
  fileName?: string;
}) {
  const qrDataUrl = await QRCode.toDataURL(params.qrPayload, {
    width: 440,
    margin: 2,
    color: { dark: "#0f172a", light: "#ffffff" },
  });

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("No se pudo renderizar QR"));
    img.src = qrDataUrl;
  });

  const width = 520;
  const height = 610;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  ctx.fillStyle = "#0f766e";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText((params.header || "SIGA-QR DEMO").slice(0, 44), width / 2, 46);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(params.title.slice(0, 38), width / 2, 80);

  if (params.subtitle) {
    ctx.fillStyle = "#b45309";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(params.subtitle.slice(0, 44), width / 2, 106);
  }

  ctx.drawImage(img, (width - 410) / 2, 120, 410, 410);

  ctx.fillStyle = "#334155";
  ctx.font = "bold 18px monospace";
  ctx.fillText(params.qrCodeLabel.slice(0, 42), width / 2, 566);

  const safeSlug = (params.fileName || params.qrCodeLabel)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 60);
  const link = document.createElement("a");
  link.download = `qr-${safeSlug}.png`;
  link.href = canvas.toDataURL("image/png");
  document.body.appendChild(link);
  link.click();
  link.remove();
}
