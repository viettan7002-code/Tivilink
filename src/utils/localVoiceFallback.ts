import { Capacitor } from "@capacitor/core";
import { ParsedTvAction, TvApp } from "../types/tv";

const HOSTED_API_FALLBACK =
  "https://ais-pre-tiyztiwcpvwiybpcyiy536-539491880276.asia-southeast1.run.app";

export function getVoiceApiBaseUrl(): string {
  const envUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "";
  if (envUrl) return envUrl.replace(/\/$/, "");
  if (Capacitor.isNativePlatform()) {
    return HOSTED_API_FALLBACK;
  }
  return "";
}

export function parseVietnameseVoiceOffline(
  rawText: string,
  apps: TvApp[]
): { understood: boolean; replyVi: string; actions: ParsedTvAction[] } {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const actions: ParsedTvAction[] = [];

  // 1. Check app launch
  for (const app of apps) {
    if (!app.isEnabled) continue;
    const appLower = app.name.toLowerCase();
    const shortKeyword = appLower.replace(/\s+tv$/i, "").trim();
    if (
      (lower.includes("mở") || lower.includes("bật") || lower.includes("chuyển")) &&
      (lower.includes(appLower) ||
        (shortKeyword.length >= 3 && lower.includes(shortKeyword)) ||
        (shortKeyword.includes("youtube") && lower.includes("diu túp")))
    ) {
      actions.push({
        type: "LAUNCH_APP",
        value: app.packageName,
        adbCommand: `adb shell monkey -p ${app.packageName} -c android.intent.category.LAUNCHER 1`,
        labelVi: `Mở ${app.name}`,
      });
      break;
    }
  }

  // 2. Check search / input text
  const searchMatch = text.match(/(?:tìm kiếm|tìm|gõ chữ|gõ)\s+(.+)$/i);
  if (searchMatch && searchMatch[1]) {
    const query = searchMatch[1].trim();
    actions.push({
      type: "INPUT_TEXT",
      value: query,
      adbCommand: `adb shell input text "${query.replace(/\s+/g, "%s")}"`,
      labelVi: `Tìm kiếm "${query}"`,
    });
  }

  // 3. Volume & Mute
  if (lower.includes("tắt tiếng") || lower.includes("im lặng")) {
    actions.push({
      type: "MUTE_TOGGLE",
      value: "TOGGLE",
      adbCommand: "adb shell input keyevent KEYCODE_VOLUME_MUTE",
      labelVi: "Bật / Tắt tiếng",
    });
  } else if (lower.includes("tăng âm") || lower.includes("to lên")) {
    actions.push({
      type: "SET_VOLUME",
      value: "+3",
      adbCommand: "adb shell input keyevent KEYCODE_VOLUME_UP",
      labelVi: "Tăng âm lượng",
    });
  } else if (lower.includes("giảm âm") || lower.includes("nhỏ xuống")) {
    actions.push({
      type: "SET_VOLUME",
      value: "-3",
      adbCommand: "adb shell input keyevent KEYCODE_VOLUME_DOWN",
      labelVi: "Giảm âm lượng",
    });
  }

  // 4. Navigation / Screenshot / Power
  if (lower.includes("trang chủ") || lower.includes("màn hình chính")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_HOME",
      adbCommand: "adb shell input keyevent KEYCODE_HOME",
      labelVi: "Về màn hình chính",
    });
  } else if (lower.includes("quay lại") || lower.includes("trở về")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_BACK",
      adbCommand: "adb shell input keyevent KEYCODE_BACK",
      labelVi: "Quay lại",
    });
  } else if (lower.includes("chụp màn hình") || lower.includes("chụp ảnh")) {
    actions.push({
      type: "TAKE_SCREENSHOT",
      value: "CAPTURE",
      adbCommand: "adb exec-out screencap -p > screenshot.png",
      labelVi: "Chụp ảnh màn hình TV",
    });
  } else if (lower.includes("khởi động lại")) {
    actions.push({
      type: "POWER_REBOOT",
      value: "REBOOT",
      adbCommand: "adb reboot",
      labelVi: "Khởi động lại Tivi",
    });
  } else if (lower.includes("tắt tivi") || lower.includes("chế độ ngủ")) {
    actions.push({
      type: "POWER_SLEEP",
      value: "SLEEP",
      adbCommand: "adb shell input keyevent KEYCODE_SLEEP",
      labelVi: "Đưa Tivi vào chế độ ngủ",
    });
  } else if (lower.includes("tạm dừng") || lower.includes("phát tiếp")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_MEDIA_PLAY_PAUSE",
      adbCommand: "adb shell input keyevent KEYCODE_MEDIA_PLAY_PAUSE",
      labelVi: "Phát / Tạm dừng",
    });
  }

  if (actions.length === 0) {
    return {
      understood: false,
      replyVi:
        "Chưa nhận diện được lệnh ngoại tuyến này. Hãy thử nói rõ hơn như 'Mở YouTube' hoặc 'Tăng âm lượng'.",
      actions: [],
    };
  }

  return {
    understood: true,
    replyVi: `Đã thực hiện: ${actions.map((a) => a.labelVi).join(", ")}.`,
    actions,
  };
}
