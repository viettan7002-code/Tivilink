export type ActiveTab = "remote" | "apps" | "files" | "system" | "connect";

export type AppCategory = "Giải trí" | "Âm nhạc" | "Tiện ích" | "Hệ thống";

export interface TvApp {
  packageName: string;
  name: string;
  category: AppCategory;
  version: string;
  sizeMb: number;
  isSystem: boolean;
  isEnabled: boolean;
  isRunning: boolean;
  shortCode: string;
  accentHex: string;
}

export interface TvDevice {
  id: string;
  name: string;
  model: string;
  brand: string;
  ip: string;
  port: number;
  androidVersion: string;
  resolution: string;
  ramTotalGb: number;
  ramUsedGb: number;
  storageTotalGb: number;
  storageUsedGb: number;
  isConnected: boolean;
  connectionType: "studio" | "local_adb" | "native_apk";
  isAsleep: boolean;
  volume: number;
  muted: boolean;
  currentAppPackage: string;
  isPlaying: boolean;
  currentChannel: number;
  searchQuery: string;
  focusedIndex: number;
  lastCommandLabel: string;
}

export interface TvFileItem {
  id: string;
  name: string;
  path: string;
  sizeLabel: string;
  kind: "apk" | "media" | "document";
  addedAt: string;
}

export interface TvScreenshot {
  id: string;
  capturedAt: string;
  appName: string;
  appPackage: string;
  resolution: string;
  volume: number;
  muted: boolean;
  searchQuery: string;
  dataUrl?: string;
}

export interface ParsedTvAction {
  type:
    | "KEYEVENT"
    | "LAUNCH_APP"
    | "INPUT_TEXT"
    | "SET_VOLUME"
    | "MUTE_TOGGLE"
    | "TAKE_SCREENSHOT"
    | "POWER_SLEEP"
    | "POWER_REBOOT"
    | "OPEN_URL"
    | "ADB_SHELL";
  value: string;
  adbCommand: string;
  labelVi: string;
}

export interface VoiceHistoryEntry {
  id: string;
  transcript: string;
  replyVi: string;
  actions: ParsedTvAction[];
  timestamp: string;
  ok: boolean;
}

export interface CommandLogEntry {
  id: string;
  timestamp: string;
  source: "remote" | "voice" | "apps" | "files" | "system";
  descriptionVi: string;
  adbCommand: string;
  status: "ok" | "error";
}
