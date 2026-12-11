import { TV_AMBIENT_WALLPAPER } from "../data/defaultTvProfiles";
import { TvApp, TvDevice } from "../types/tv";

export async function renderTvScreenshotPng(
  device: TvDevice,
  currentApp: TvApp | undefined
): Promise<string> {
  const width = 960;
  const height = 540;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, "#0f172a");
  grad.addColorStop(1, "#020617");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Try drawing wallpaper softly if loaded
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = TV_AMBIENT_WALLPAPER;
    });
    ctx.globalAlpha = 0.72;
    ctx.drawImage(img, 0, 0, width, height);
    ctx.globalAlpha = 1;
  } catch {
    // Keep gradient backdrop if image fails
  }

  // Contrast scrim
  const scrim = ctx.createLinearGradient(0, 0, 0, height);
  scrim.addColorStop(0, "rgba(2, 6, 23, 0.45)");
  scrim.addColorStop(0.5, "rgba(2, 6, 23, 0.55)");
  scrim.addColorStop(1, "rgba(2, 6, 23, 0.92)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  // Header metadata
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "600 18px sans-serif";
  ctx.fillText(`Google TV · ${device.name}`, 44, 48);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 16px monospace";
  const volText = device.muted ? "Tắt tiếng" : `Âm lượng ${device.volume}%`;
  ctx.fillText(`${device.ip} · ${volText}`, width - 310, 48);

  // App Title
  const title =
    !currentApp ||
    currentApp.packageName === "com.google.android.tv.launcher"
      ? "Màn hình chính Google TV"
      : currentApp.name;

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 42px sans-serif";
  ctx.fillText(title, 44, 290);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "400 20px sans-serif";
  const subtitle = device.searchQuery
    ? `Tìm kiếm: "${device.searchQuery}"`
    : device.lastCommandLabel || "Đang hoạt động bình thường";
  ctx.fillText(subtitle, 44, 332);

  // Footer line
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(44, height - 64, width - 88, 1);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "400 15px monospace";
  ctx.fillText(
    `${device.model} · ${device.resolution}`,
    44,
    height - 34
  );

  return canvas.toDataURL("image/png");
}
