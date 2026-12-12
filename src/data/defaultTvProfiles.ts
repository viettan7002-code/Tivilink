import { AppCategory, TvApp, TvDevice, TvFileItem } from "../types/tv";

export const TV_AMBIENT_WALLPAPER =
  "/src/assets/images/tv_ambient_halong_1797000781386.jpg";

export const TV_LIVING_ROOM_GUIDE_IMG =
  "/src/assets/images/tv_cinema_backdrop_1797000782860.jpg";

// No pre-seeded fake/demo TVs or fake files
export const DEFAULT_DEVICES: TvDevice[] = [];
export const DEFAULT_FILES: TvFileItem[] = [];

export const KNOWN_TV_APP_META: Record<
  string,
  { name: string; category: AppCategory; shortCode: string; accentHex: string }
> = {
  "com.google.android.youtube.tv": {
    name: "YouTube TV",
    category: "Giải trí",
    shortCode: "YT",
    accentHex: "#DC2626",
  },
  "com.liskovsoft.smarttubetv.beta": {
    name: "SmartTube",
    category: "Giải trí",
    shortCode: "ST",
    accentHex: "#DC2626",
  },
  "com.teamsmart.videomanager.tv": {
    name: "SmartTube Next",
    category: "Giải trí",
    shortCode: "ST",
    accentHex: "#DC2626",
  },
  "com.fptplay.activity": {
    name: "FPT Play",
    category: "Giải trí",
    shortCode: "FP",
    accentHex: "#EA580C",
  },
  "vn.vieon.tv": {
    name: "VieON TV",
    category: "Giải trí",
    shortCode: "VO",
    accentHex: "#0284C7",
  },
  "com.netflix.ninja": {
    name: "Netflix",
    category: "Giải trí",
    shortCode: "NF",
    accentHex: "#B91C1C",
  },
  "vn.vtv.vtvgo": {
    name: "VTVgo",
    category: "Giải trí",
    shortCode: "VTV",
    accentHex: "#1D4ED8",
  },
  "com.viettel.tv360": {
    name: "TV360",
    category: "Giải trí",
    shortCode: "360",
    accentHex: "#E11D48",
  },
  "com.spotify.tv.android": {
    name: "Spotify",
    category: "Âm nhạc",
    shortCode: "SP",
    accentHex: "#16A34A",
  },
  "org.xbmc.kodi": {
    name: "Kodi Media Center",
    category: "Tiện ích",
    shortCode: "KD",
    accentHex: "#0369A1",
  },
  "org.videolan.vlc": {
    name: "VLC for Android TV",
    category: "Tiện ích",
    shortCode: "VL",
    accentHex: "#D97706",
  },
  "com.android.tv.settings": {
    name: "Cài đặt hệ thống",
    category: "Hệ thống",
    shortCode: "CĐ",
    accentHex: "#475569",
  },
  "com.google.android.tv.launcher": {
    name: "Màn hình chính Google TV",
    category: "Hệ thống",
    shortCode: "TV",
    accentHex: "#334155",
  },
};

export function mapPackagesToTvApps(packages: string[]): TvApp[] {
  const unique = Array.from(new Set(packages.map((p) => p.trim()).filter(Boolean)));
  return unique.map((pkg) => {
    const known = KNOWN_TV_APP_META[pkg];
    if (known) {
      return {
        packageName: pkg,
        name: known.name,
        category: known.category,
        version: "-",
        sizeMb: 0,
        isSystem: known.category === "Hệ thống",
        isEnabled: true,
        isRunning: false,
        shortCode: known.shortCode,
        accentHex: known.accentHex,
      };
    }
    const parts = pkg.split(".");
    const rawTail = parts[parts.length - 1] || pkg;
    const prettyName = rawTail
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      packageName: pkg,
      name: prettyName,
      category: "Tiện ích",
      version: "-",
      sizeMb: 0,
      isSystem: false,
      isEnabled: true,
      isRunning: false,
      shortCode: prettyName.slice(0, 2).toUpperCase() || "TV",
      accentHex: "#2563EB",
    };
  });
}

export const SAMPLE_VOICE_COMMANDS: string[] = [
  "Mở YouTube và tìm nhạc bolero",
  "Tăng âm lượng lên 5 nấc",
  "Chuyển sang FPT Play",
  "Tắt tiếng tivi",
  "Chụp ảnh màn hình tivi",
  "Quay về màn hình chính",
];
