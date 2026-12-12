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

  // 1. Check app launch against real installed apps or common Vietnamese names
  const commonAliases: Array<{ keywords: string[]; pkg: string; label: string }> = [
    { keywords: ["youtube", "diu túp", "du túp", "du tup"], pkg: "com.google.android.youtube.tv", label: "YouTube" },
    { keywords: ["smarttube", "smart tube"], pkg: "com.liskovsoft.smarttubetv.beta", label: "SmartTube" },
    { keywords: ["fpt", "fpt play"], pkg: "com.fptplay.activity", label: "FPT Play" },
    { keywords: ["vieon", "vi on"], pkg: "vn.vieon.tv", label: "VieON" },
    { keywords: ["netflix", "nét flix"], pkg: "com.netflix.ninja", label: "Netflix" },
    { keywords: ["vtvgo", "vtv go", "vtv"], pkg: "vn.vtv.vtvgo", label: "VTVgo" },
    { keywords: ["tv360", "tv 360"], pkg: "com.viettel.tv360", label: "TV360" },
    { keywords: ["spotify"], pkg: "com.spotify.tv.android", label: "Spotify" },
    { keywords: ["cài đặt", "setting"], pkg: "com.android.tv.settings", label: "Cài đặt" },
  ];

  if (lower.includes("mở") || lower.includes("bật") || lower.includes("chuyển") || lower.includes("vào")) {
    let matchedPkg: { pkg: string; label: string } | null = null;
    for (const app of apps) {
      if (!app.isEnabled) continue;
      const appLower = app.name.toLowerCase();
      const shortName = appLower.replace(/\s+tv$/i, "").trim();
      if (lower.includes(appLower) || (shortName.length >= 2 && lower.includes(shortName))) {
        matchedPkg = { pkg: app.packageName, label: app.name };
        break;
      }
    }
    if (!matchedPkg) {
      for (const alias of commonAliases) {
        if (alias.keywords.some((kw) => lower.includes(kw))) {
          const installedMatch = apps.find(
            (a) =>
              a.packageName === alias.pkg ||
              a.name.toLowerCase().includes(alias.label.toLowerCase())
          );
          matchedPkg = {
            pkg: installedMatch ? installedMatch.packageName : alias.pkg,
            label: installedMatch ? installedMatch.name : alias.label,
          };
          break;
        }
      }
    }
    if (matchedPkg) {
      actions.push({
        type: "LAUNCH_APP",
        value: matchedPkg.pkg,
        adbCommand: `adb shell monkey -p ${matchedPkg.pkg} -c android.intent.category.LAUNCHER 1`,
        labelVi: `Mở ${matchedPkg.label}`,
      });
    }
  }

  // 2. Check search / input text
  const searchMatch = text.match(/(?:tìm kiếm|tìm|gõ chữ|gõ|nhập)\s+(.+)$/i);
  if (searchMatch && searchMatch[1]) {
    const query = searchMatch[1].trim();
    actions.push({
      type: "INPUT_TEXT",
      value: query,
      adbCommand: `adb shell input text "${query.replace(/\s+/g, "%s")}"`,
      labelVi: `Nhập chữ "${query}"`,
    });
  }

  // 3. Volume & Mute (with optional number of steps)
  const stepMatch = lower.match(/(\d+)/);
  const steps = stepMatch ? Math.min(20, Math.max(1, parseInt(stepMatch[1], 10))) : 3;

  if (lower.includes("tắt tiếng") || lower.includes("im lặng") || lower.includes("bật tiếng")) {
    actions.push({
      type: "MUTE_TOGGLE",
      value: "TOGGLE",
      adbCommand: "adb shell input keyevent KEYCODE_VOLUME_MUTE",
      labelVi: "Bật / Tắt tiếng",
    });
  } else if (lower.includes("tăng âm") || lower.includes("to lên") || lower.includes("lớn lên")) {
    actions.push({
      type: "SET_VOLUME",
      value: `+${steps}`,
      adbCommand: "adb shell input keyevent KEYCODE_VOLUME_UP",
      labelVi: `Tăng âm lượng (+${steps})`,
    });
  } else if (lower.includes("giảm âm") || lower.includes("nhỏ xuống") || lower.includes("nhỏ lại")) {
    actions.push({
      type: "SET_VOLUME",
      value: `-${steps}`,
      adbCommand: "adb shell input keyevent KEYCODE_VOLUME_DOWN",
      labelVi: `Giảm âm lượng (-${steps})`,
    });
  }

  // 4. D-Pad & Navigation
  if (lower.includes("trang chủ") || lower.includes("màn hình chính") || lower.includes("về home")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_HOME",
      adbCommand: "adb shell input keyevent KEYCODE_HOME",
      labelVi: "Về màn hình chính",
    });
  } else if (lower.includes("quay lại") || lower.includes("trở về") || lower.includes("thoát")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_BACK",
      adbCommand: "adb shell input keyevent KEYCODE_BACK",
      labelVi: "Quay lại",
    });
  } else if (lower.includes("sang trái") || lower.includes("qua trái") || lower === "trái") {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_DPAD_LEFT",
      adbCommand: "adb shell input keyevent KEYCODE_DPAD_LEFT",
      labelVi: "Sang trái",
    });
  } else if (lower.includes("sang phải") || lower.includes("qua phải") || lower === "phải") {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_DPAD_RIGHT",
      adbCommand: "adb shell input keyevent KEYCODE_DPAD_RIGHT",
      labelVi: "Sang phải",
    });
  } else if (lower.includes("đi lên") || lower.includes("di chuyển lên") || lower === "lên") {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_DPAD_UP",
      adbCommand: "adb shell input keyevent KEYCODE_DPAD_UP",
      labelVi: "Di chuyển lên",
    });
  } else if (lower.includes("đi xuống") || lower.includes("di chuyển xuống") || lower === "xuống") {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_DPAD_DOWN",
      adbCommand: "adb shell input keyevent KEYCODE_DPAD_DOWN",
      labelVi: "Di chuyển xuống",
    });
  } else if (lower === "ok" || lower.includes("chọn") || lower.includes("xác nhận")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_DPAD_CENTER",
      adbCommand: "adb shell input keyevent KEYCODE_DPAD_CENTER",
      labelVi: "Chọn OK",
    });
  } else if (lower.includes("menu")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_MENU",
      adbCommand: "adb shell input keyevent KEYCODE_MENU",
      labelVi: "Mở Menu",
    });
  }

  // 5. Media, Channels, Screenshot, Power
  if (lower.includes("tạm dừng") || lower.includes("phát tiếp") || lower.includes("dừng lại")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_MEDIA_PLAY_PAUSE",
      adbCommand: "adb shell input keyevent KEYCODE_MEDIA_PLAY_PAUSE",
      labelVi: "Phát / Tạm dừng",
    });
  } else if (lower.includes("bài tiếp") || lower.includes("qua bài") || lower.includes("chuyển bài")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_MEDIA_NEXT",
      adbCommand: "adb shell input keyevent KEYCODE_MEDIA_NEXT",
      labelVi: "Bài kế tiếp",
    });
  } else if (lower.includes("bài trước") || lower.includes("lùi bài")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_MEDIA_PREVIOUS",
      adbCommand: "adb shell input keyevent KEYCODE_MEDIA_PREVIOUS",
      labelVi: "Bài trước",
    });
  } else if (lower.includes("tăng kênh") || lower.includes("kênh tiếp")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_CHANNEL_UP",
      adbCommand: "adb shell input keyevent KEYCODE_CHANNEL_UP",
      labelVi: "Tăng kênh",
    });
  } else if (lower.includes("giảm kênh") || lower.includes("lùi kênh")) {
    actions.push({
      type: "KEYEVENT",
      value: "KEYCODE_CHANNEL_DOWN",
      adbCommand: "adb shell input keyevent KEYCODE_CHANNEL_DOWN",
      labelVi: "Lùi kênh",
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
  } else if (lower.includes("tắt tivi") || lower.includes("tắt màn hình") || lower.includes("chế độ ngủ")) {
    actions.push({
      type: "POWER_SLEEP",
      value: "SLEEP",
      adbCommand: "adb shell input keyevent KEYCODE_SLEEP",
      labelVi: "Đưa Tivi vào chế độ ngủ",
    });
  }

  if (actions.length === 0) {
    return {
      understood: false,
      replyVi:
        "Chưa nhận diện được lệnh này. Thử nói: 'Mở YouTube', 'Tăng âm lượng', 'Về trang chủ' hoặc 'Tìm kiếm nhạc trẻ'.",
      actions: [],
    };
  }

  return {
    understood: true,
    replyVi: `Đã thực hiện: ${actions.map((a) => a.labelVi).join(", ")}.`,
    actions,
  };
}
