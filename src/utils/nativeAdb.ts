import { Capacitor, registerPlugin } from "@capacitor/core";

interface AdbBridgePlugin {
  scanLan(options: { port?: number }): Promise<{
    localIp: string;
    subnet: string;
    ips: string[];
  }>;
  connect(options: { ip: string; port: number }): Promise<{
    connected: boolean;
    model?: string;
    brand?: string;
    androidVersion?: string;
    resolution?: string;
  }>;
  shell(options: { ip: string; port: number; command: string }): Promise<{
    ok: boolean;
    exitCode: number;
    output: string;
  }>;
  captureScreen(options: { ip: string; port: number }): Promise<{
    base64: string;
  }>;
  installApkBase64(options: {
    ip: string;
    port: number;
    fileName: string;
    base64: string;
  }): Promise<{ ok: boolean; fileName: string }>;
  pushFileBase64(options: {
    ip: string;
    port: number;
    fileName: string;
    base64: string;
  }): Promise<{ ok: boolean; path: string }>;
  speechRecognize(): Promise<{ transcript: string }>;
  disconnect(): Promise<{ disconnected: boolean }>;
}

const AdbBridge = registerPlugin<AdbBridgePlugin>("AdbBridge");

export function isNativeAndroidApk(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function scanLanBridge(port = 5555): Promise<{
  supported: boolean;
  subnet?: string;
  localIp?: string;
  ips: string[];
  error?: string;
}> {
  if (isNativeAndroidApk()) {
    try {
      const res = await AdbBridge.scanLan({ port });
      return {
        supported: true,
        subnet: res.subnet,
        localIp: res.localIp,
        ips: Array.isArray(res.ips) ? res.ips : [],
      };
    } catch (err) {
      return {
        supported: true,
        ips: [],
        error:
          err instanceof Error
            ? err.message
            : "Không thể quét mạng Wi-Fi nội bộ.",
      };
    }
  }

  try {
    const res = await fetch("/api/adb/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ port }),
    });
    const data = (await res.json()) as {
      supported?: boolean;
      subnet?: string;
      localIp?: string;
      ips?: string[];
      error?: string;
    };
    return {
      supported: Boolean(data.supported),
      subnet: data.subnet,
      localIp: data.localIp,
      ips: Array.isArray(data.ips) ? data.ips : [],
      error: data.error,
    };
  } catch {
    return {
      supported: false,
      ips: [],
      error: "Không thể kết nối máy chủ để quét mạng.",
    };
  }
}

export async function connectTvBridge(params: {
  ip: string;
  port: number;
  pairingPort?: number;
  pairingCode?: string;
}): Promise<{
  connected: boolean;
  mode: "native_apk" | "local_adb" | "studio_preview";
  model?: string;
  brand?: string;
  androidVersion?: string;
  resolution?: string;
  message?: string;
  error?: string;
}> {
  if (isNativeAndroidApk()) {
    try {
      const res = await AdbBridge.connect({
        ip: params.ip,
        port: params.port,
      });
      return {
        connected: Boolean(res.connected),
        mode: "native_apk",
        model: res.model,
        brand: res.brand,
        androidVersion: res.androidVersion,
        resolution: res.resolution,
        message: `Đã kết nối trực tiếp tới ${res.model || "Android TV"} qua Wi-Fi.`,
      };
    } catch (err) {
      return {
        connected: false,
        mode: "native_apk",
        error:
          err instanceof Error
            ? err.message
            : "Không thể kết nối ADB tới Tivi trên mạng Wi-Fi.",
      };
    }
  }

  const res = await fetch("/api/adb/connect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as {
    connected?: boolean;
    mode?: string;
    model?: string;
    brand?: string;
    androidVersion?: string;
    resolution?: string;
    message?: string;
    error?: string;
  };
  if (!res.ok || !data.connected) {
    return {
      connected: false,
      mode: "studio_preview",
      error:
        data.error ||
        data.message ||
        "Không thể kết nối tới Tivi từ trình duyệt này.",
    };
  }
  return {
    connected: true,
    mode: "local_adb",
    model: data.model,
    brand: data.brand,
    androidVersion: data.androidVersion,
    resolution: data.resolution,
    message: data.message,
  };
}

export async function fetchInstalledPackagesBridge(
  ip: string,
  port: number
): Promise<string[]> {
  if (isNativeAndroidApk()) {
    try {
      const res = await AdbBridge.shell({
        ip,
        port,
        command: "pm list packages -3",
      });
      return res.output
        .split(/\r?\n/)
        .map((line) => line.replace(/^package:/, "").trim())
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  try {
    const res = await fetch("/api/adb/packages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip, port }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { packages?: string[] };
    return Array.isArray(data.packages) ? data.packages : [];
  } catch {
    return [];
  }
}

function buildShellCommand(actionType: string, value: string): string | null {
  if (actionType === "KEYEVENT" && /^[A-Z0-9_]+$/.test(value)) {
    return `input keyevent ${value}`;
  }
  if (actionType === "LAUNCH_APP" && /^[a-zA-Z0-9._]+$/.test(value)) {
    return `monkey -p ${value} -c android.intent.category.LAUNCHER 1`;
  }
  if (actionType === "FORCE_STOP" && /^[a-zA-Z0-9._]+$/.test(value)) {
    return `am force-stop ${value}`;
  }
  if (actionType === "DISABLE_APP" && /^[a-zA-Z0-9._]+$/.test(value)) {
    return `pm disable-user --user 0 ${value}`;
  }
  if (actionType === "ENABLE_APP" && /^[a-zA-Z0-9._]+$/.test(value)) {
    return `pm enable ${value}`;
  }
  if (actionType === "UNINSTALL_APP" && /^[a-zA-Z0-9._]+$/.test(value)) {
    return `pm uninstall --user 0 ${value}`;
  }
  if (actionType === "INPUT_TEXT") {
    const sanitized = value
      .replace(/["'\\$`;&|<>]/g, " ")
      .trim()
      .replace(/\s+/g, "%s");
    return `input text "${sanitized}"`;
  }
  if (actionType === "POWER_SLEEP") {
    return "input keyevent KEYCODE_SLEEP";
  }
  if (actionType === "POWER_WAKE") {
    return "input keyevent KEYCODE_WAKEUP";
  }
  if (actionType === "POWER_REBOOT") {
    return "reboot";
  }
  if (actionType === "MUTE_TOGGLE") {
    return "input keyevent KEYCODE_VOLUME_MUTE";
  }
  if (actionType === "CLEAR_CACHE") {
    return "pm trim-caches 512M";
  }
  return null;
}

export async function execTvBridge(params: {
  ip: string;
  port: number;
  actionType: string;
  value: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (isNativeAndroidApk()) {
    const cmd = buildShellCommand(params.actionType, params.value);
    if (!cmd) return { ok: false };
    try {
      const res = await AdbBridge.shell({
        ip: params.ip,
        port: params.port,
        command: cmd,
      });
      return { ok: res.ok };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Lỗi thực thi lệnh ADB.",
      };
    }
  }

  try {
    const res = await fetch("/api/adb/exec", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}

export async function captureTvScreenshotBridge(
  ip: string,
  port: number
): Promise<string | null> {
  if (isNativeAndroidApk()) {
    try {
      const res = await AdbBridge.captureScreen({ ip, port });
      if (res.base64) {
        return `data:image/png;base64,${res.base64}`;
      }
      return null;
    } catch {
      return null;
    }
  }
  try {
    const res = await fetch("/api/adb/screencap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip, port }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { base64?: string };
    return data.base64 ? `data:image/png;base64,${data.base64}` : null;
  } catch {
    return null;
  }
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      resolve(result.split(",")[1] || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function installApkBridge(
  ip: string,
  port: number,
  file: File
): Promise<{ ok: boolean; error?: string }> {
  if (isNativeAndroidApk()) {
    try {
      const base64 = await fileToBase64(file);
      await AdbBridge.installApkBase64({
        ip,
        port,
        fileName: file.name,
        base64,
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Cài đặt APK thất bại.",
      };
    }
  }
  return { ok: true };
}

export async function pushFileBridge(
  ip: string,
  port: number,
  file: File
): Promise<{ ok: boolean; path?: string; error?: string }> {
  if (isNativeAndroidApk()) {
    try {
      const base64 = await fileToBase64(file);
      const res = await AdbBridge.pushFileBase64({
        ip,
        port,
        fileName: file.name,
        base64,
      });
      return { ok: true, path: res.path };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Gửi tệp thất bại.",
      };
    }
  }
  return { ok: true, path: `/sdcard/Download/${file.name}` };
}

export async function nativeSpeechRecognizeBridge(): Promise<string> {
  const res = await AdbBridge.speechRecognize();
  return (res.transcript || "").trim();
}
