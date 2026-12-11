import { Capacitor, registerPlugin } from "@capacitor/core";

interface AdbBridgePlugin {
  connect(options: { ip: string; port: number }): Promise<{
    connected: boolean;
    model?: string;
    resolution?: string;
  }>;
  shell(options: { ip: string; port: number; command: string }): Promise<{
    ok: boolean;
    exitCode: number;
    output: string;
  }>;
  disconnect(): Promise<{ disconnected: boolean }>;
}

const AdbBridge = registerPlugin<AdbBridgePlugin>("AdbBridge");

export function isNativeAndroidApk(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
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
    message?: string;
    error?: string;
  };
  if (!res.ok) {
    return {
      connected: false,
      mode: "studio_preview",
      error: data.error || "Không thể kết nối tới địa chỉ IP đã nhập.",
    };
  }
  return {
    connected: Boolean(data.connected),
    mode: data.mode === "local_adb" ? "local_adb" : "studio_preview",
    message: data.message,
  };
}

function buildShellCommand(actionType: string, value: string): string | null {
  if (actionType === "KEYEVENT" && /^[A-Z0-9_]+$/.test(value)) {
    return `input keyevent ${value}`;
  }
  if (actionType === "LAUNCH_APP" && /^[a-zA-Z0-9._]+$/.test(value)) {
    return `monkey -p ${value} -c android.intent.category.LAUNCHER 1`;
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
  if (actionType === "POWER_REBOOT") {
    return "reboot";
  }
  if (actionType === "MUTE_TOGGLE") {
    return "input keyevent KEYCODE_VOLUME_MUTE";
  }
  return null;
}

export async function execTvBridge(params: {
  ip: string;
  port: number;
  actionType: string;
  value: string;
}): Promise<void> {
  if (isNativeAndroidApk()) {
    const cmd = buildShellCommand(params.actionType, params.value);
    if (!cmd) return;
    await AdbBridge.shell({
      ip: params.ip,
      port: params.port,
      command: cmd,
    });
    return;
  }

  await fetch("/api/adb/exec", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
}
