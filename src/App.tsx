import React, { useCallback, useEffect, useState } from "react";
import {
  AppWindow,
  FolderUp,
  Gamepad2,
  MonitorCog,
  Plus,
  Trash2,
  Tv,
} from "lucide-react";
import {
  DEFAULT_APPS,
  DEFAULT_DEVICES,
  DEFAULT_FILES,
} from "./data/defaultTvProfiles";
import {
  ActiveTab,
  CommandLogEntry,
  ParsedTvAction,
  TvApp,
  TvDevice,
  TvFileItem,
  TvScreenshot,
  VoiceHistoryEntry,
} from "./types/tv";
import { TvScreenPreview } from "./components/TvScreenPreview";
import { RemoteControlPad } from "./components/RemoteControlPad";
import { VoiceControlPanel } from "./components/VoiceControlPanel";
import { AppManagerView } from "./components/AppManagerView";
import { FilesAndApkView } from "./components/FilesAndApkView";
import { SystemAndScreensView } from "./components/SystemAndScreensView";
import { EasyConnectView } from "./components/EasyConnectModal";
import { renderTvScreenshotPng } from "./utils/screenshotCanvas";
import { execTvBridge } from "./utils/nativeAdb";

const STORAGE_KEYS = {
  devices: "tivilink_devices_v1",
  apps: "tivilink_apps_v1",
  files: "tivilink_files_v1",
  screenshots: "tivilink_screenshots_v1",
};

function formatTimeNow(): string {
  return new Date().toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("remote");
  const [devices, setDevices] = useState<TvDevice[]>(() =>
    loadFromStorage(STORAGE_KEYS.devices, DEFAULT_DEVICES)
  );
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    () => loadFromStorage(STORAGE_KEYS.devices, DEFAULT_DEVICES)[0]?.id || "tv-living-room"
  );
  const [apps, setApps] = useState<TvApp[]>(() =>
    loadFromStorage(STORAGE_KEYS.apps, DEFAULT_APPS)
  );
  const [files, setFiles] = useState<TvFileItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.files, DEFAULT_FILES)
  );
  const [screenshots, setScreenshots] = useState<TvScreenshot[]>(() =>
    loadFromStorage(STORAGE_KEYS.screenshots, [])
  );
  const [voiceHistory, setVoiceHistory] = useState<VoiceHistoryEntry[]>([]);
  const [logs, setLogs] = useState<CommandLogEntry[]>([]);
  const [adbAvailable, setAdbAvailable] = useState(false);
  const [flashCapture, setFlashCapture] = useState(false);

  const activeDevice =
    devices.find((d) => d.id === selectedDeviceId) || devices[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.devices, JSON.stringify(devices));
    } catch {
      // Ignore quota errors
    }
  }, [devices]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.apps, JSON.stringify(apps));
    } catch {
      // Ignore quota errors
    }
  }, [apps]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.files, JSON.stringify(files));
    } catch {
      // Ignore quota errors
    }
  }, [files]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.screenshots,
        JSON.stringify(screenshots.slice(0, 12))
      );
    } catch {
      // Ignore quota errors
    }
  }, [screenshots]);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data: { adbAvailable?: boolean }) => {
        setAdbAvailable(Boolean(data.adbAvailable));
      })
      .catch(() => setAdbAvailable(false));
  }, []);

  const appendLog = useCallback(
    (
      source: CommandLogEntry["source"],
      descriptionVi: string,
      adbCommand: string,
      status: "ok" | "error" = "ok"
    ) => {
      setLogs((prev) =>
        [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: formatTimeNow(),
            source,
            descriptionVi,
            adbCommand,
            status,
          },
          ...prev,
        ].slice(0, 60)
      );
    },
    []
  );

  const updateActiveDevice = useCallback(
    (updater: (prev: TvDevice) => TvDevice) => {
      setDevices((prev) =>
        prev.map((d) => (d.id === activeDevice.id ? updater(d) : d))
      );
    },
    [activeDevice.id]
  );

  const sendHardwareAdbIfConnected = useCallback(
    (actionType: string, value: string) => {
      if (
        activeDevice.connectionType !== "local_adb" &&
        activeDevice.connectionType !== "native_apk"
      ) {
        return;
      }
      void execTvBridge({
        ip: activeDevice.ip,
        port: activeDevice.port,
        actionType,
        value,
      }).catch(() => undefined);
    },
    [activeDevice.connectionType, activeDevice.ip, activeDevice.port]
  );

  const handleCaptureScreenshot = useCallback(async () => {
    if (!activeDevice.isConnected || activeDevice.isAsleep) return;
    setFlashCapture(true);
    window.setTimeout(() => setFlashCapture(false), 180);

    const currentApp = apps.find(
      (a) => a.packageName === activeDevice.currentAppPackage
    );
    const dataUrl = await renderTvScreenshotPng(activeDevice, currentApp);

    const shot: TvScreenshot = {
      id: `${Date.now()}`,
      capturedAt: formatTimeNow(),
      appName: currentApp?.name || "Màn hình chính Google TV",
      appPackage: activeDevice.currentAppPackage,
      resolution: activeDevice.resolution,
      volume: activeDevice.volume,
      muted: activeDevice.muted,
      searchQuery: activeDevice.searchQuery,
      dataUrl,
    };

    setScreenshots((prev) => [shot, ...prev].slice(0, 12));
    updateActiveDevice((d) => ({
      ...d,
      lastCommandLabel: "Đã chụp ảnh màn hình TV",
    }));
    appendLog(
      "system",
      `Chụp màn hình (${shot.appName})`,
      `adb -s ${activeDevice.ip}:${activeDevice.port} exec-out screencap -p > screenshot.png`
    );
  }, [activeDevice, apps, appendLog, updateActiveDevice]);

  const handleLaunchApp = useCallback(
    (pkg: string) => {
      const target = apps.find((a) => a.packageName === pkg);
      if (!target || !target.isEnabled) return;

      setApps((prev) =>
        prev.map((a) =>
          a.packageName === pkg ? { ...a, isRunning: true } : a
        )
      );
      updateActiveDevice((d) => ({
        ...d,
        isAsleep: false,
        currentAppPackage: pkg,
        isPlaying: true,
        lastCommandLabel: `Đã mở ${target.name}`,
      }));
      sendHardwareAdbIfConnected("LAUNCH_APP", pkg);
      appendLog(
        "apps",
        `Mở ứng dụng ${target.name}`,
        `adb shell monkey -p ${pkg} -c android.intent.category.LAUNCHER 1`
      );
    },
    [apps, appendLog, sendHardwareAdbIfConnected, updateActiveDevice]
  );

  const handleKeyEvent = useCallback(
    (keycode: string, labelVi: string) => {
      if (!activeDevice.isConnected || activeDevice.isAsleep) return;
      const launcherApps = apps.filter(
        (a) => a.isEnabled && a.packageName !== "com.google.android.tv.launcher"
      );
      const railCount = Math.min(6, Math.max(1, launcherApps.length));

      updateActiveDevice((d) => {
        let next = { ...d, lastCommandLabel: labelVi };

        if (keycode === "KEYCODE_HOME") {
          next.currentAppPackage = "com.google.android.tv.launcher";
        } else if (keycode === "KEYCODE_BACK") {
          if (d.currentAppPackage !== "com.google.android.tv.launcher") {
            next.currentAppPackage = "com.google.android.tv.launcher";
          } else {
            next.searchQuery = "";
          }
        } else if (keycode === "KEYCODE_DPAD_RIGHT") {
          next.focusedIndex = (d.focusedIndex + 1) % railCount;
        } else if (keycode === "KEYCODE_DPAD_LEFT") {
          next.focusedIndex = (d.focusedIndex - 1 + railCount) % railCount;
        } else if (keycode === "KEYCODE_DPAD_CENTER") {
          if (d.currentAppPackage === "com.google.android.tv.launcher") {
            const chosen = launcherApps[d.focusedIndex % railCount];
            if (chosen) {
              next.currentAppPackage = chosen.packageName;
              next.isPlaying = true;
              next.lastCommandLabel = `Đã mở ${chosen.name}`;
            }
          } else {
            next.isPlaying = !d.isPlaying;
          }
        } else if (keycode === "KEYCODE_MEDIA_PLAY_PAUSE") {
          next.isPlaying = !d.isPlaying;
        } else if (keycode === "KEYCODE_CHANNEL_UP") {
          next.currentChannel = d.currentChannel + 1;
        } else if (keycode === "KEYCODE_CHANNEL_DOWN") {
          next.currentChannel = Math.max(1, d.currentChannel - 1);
        } else if (keycode === "KEYCODE_MENU") {
          next.currentAppPackage = "com.android.tv.settings";
        }
        return next;
      });

      sendHardwareAdbIfConnected("KEYEVENT", keycode);
      appendLog(
        "remote",
        labelVi,
        `adb shell input keyevent ${keycode}`
      );
    },
    [
      activeDevice.isAsleep,
      activeDevice.isConnected,
      apps,
      appendLog,
      sendHardwareAdbIfConnected,
      updateActiveDevice,
    ]
  );

  const handleVolumeDelta = useCallback(
    (delta: number) => {
      updateActiveDevice((d) => {
        const nextVol = Math.max(0, Math.min(100, d.volume + delta));
        return {
          ...d,
          muted: false,
          volume: nextVol,
          lastCommandLabel: `Âm lượng ${nextVol}%`,
        };
      });
      sendHardwareAdbIfConnected(
        "KEYEVENT",
        delta >= 0 ? "KEYCODE_VOLUME_UP" : "KEYCODE_VOLUME_DOWN"
      );
      appendLog(
        "remote",
        delta >= 0 ? `Tăng âm lượng (+${delta})` : `Giảm âm lượng (${delta})`,
        `adb shell input keyevent ${delta >= 0 ? "KEYCODE_VOLUME_UP" : "KEYCODE_VOLUME_DOWN"}`
      );
    },
    [appendLog, sendHardwareAdbIfConnected, updateActiveDevice]
  );

  const handleVolumeSet = useCallback(
    (value: number) => {
      const clamped = Math.max(0, Math.min(100, value));
      updateActiveDevice((d) => ({
        ...d,
        muted: clamped === 0,
        volume: clamped,
        lastCommandLabel: `Âm lượng ${clamped}%`,
      }));
    },
    [updateActiveDevice]
  );

  const handleMuteToggle = useCallback(() => {
    updateActiveDevice((d) => ({
      ...d,
      muted: !d.muted,
      lastCommandLabel: !d.muted ? "Đã tắt tiếng Tivi" : "Đã bật tiếng Tivi",
    }));
    sendHardwareAdbIfConnected("MUTE_TOGGLE", "TOGGLE");
    appendLog(
      "remote",
      activeDevice.muted ? "Bật tiếng Tivi" : "Tắt tiếng Tivi",
      "adb shell input keyevent KEYCODE_VOLUME_MUTE"
    );
  }, [activeDevice.muted, appendLog, sendHardwareAdbIfConnected, updateActiveDevice]);

  const handlePowerToggle = useCallback(() => {
    const nextAsleep = !activeDevice.isAsleep;
    updateActiveDevice((d) => ({
      ...d,
      isAsleep: nextAsleep,
      lastCommandLabel: nextAsleep
        ? "Đã đưa Tivi vào chế độ ngủ"
        : "Đã bật màn hình Tivi",
    }));
    sendHardwareAdbIfConnected(
      "POWER_SLEEP",
      nextAsleep ? "SLEEP" : "WAKEUP"
    );
    appendLog(
      "system",
      nextAsleep ? "Đưa Tivi vào chế độ ngủ" : "Đánh thức Tivi",
      `adb shell input keyevent ${nextAsleep ? "KEYCODE_SLEEP" : "KEYCODE_WAKEUP"}`
    );
  }, [
    activeDevice.isAsleep,
    appendLog,
    sendHardwareAdbIfConnected,
    updateActiveDevice,
  ]);

  const handleSendText = useCallback(
    (text: string) => {
      updateActiveDevice((d) => ({
        ...d,
        searchQuery: text,
        lastCommandLabel: `Đã nhập: "${text}"`,
      }));
      sendHardwareAdbIfConnected("INPUT_TEXT", text);
      appendLog(
        "remote",
        `Nhập chữ lên Tivi: "${text}"`,
        `adb shell input text "${text.replace(/\s+/g, "%s")}"`
      );
    },
    [appendLog, sendHardwareAdbIfConnected, updateActiveDevice]
  );

  const handleExecuteVoiceActions = useCallback(
    (transcript: string, replyVi: string, actions: ParsedTvAction[]) => {
      actions.forEach((act) => {
        if (act.type === "LAUNCH_APP") {
          const found =
            apps.find((a) => a.packageName === act.value) ||
            apps.find((a) =>
              a.name.toLowerCase().includes(act.value.toLowerCase())
            );
          if (found) {
            handleLaunchApp(found.packageName);
          }
        } else if (act.type === "KEYEVENT") {
          handleKeyEvent(act.value, act.labelVi || act.value);
        } else if (act.type === "INPUT_TEXT" || act.type === "OPEN_URL") {
          handleSendText(act.value);
        } else if (act.type === "SET_VOLUME") {
          if (act.value.startsWith("+") || act.value.startsWith("-")) {
            const delta = parseInt(act.value, 10);
            if (!Number.isNaN(delta)) {
              handleVolumeDelta(delta * 4);
            }
          } else {
            const abs = parseInt(act.value, 10);
            if (!Number.isNaN(abs)) {
              handleVolumeSet(abs);
            }
          }
        } else if (act.type === "MUTE_TOGGLE") {
          handleMuteToggle();
        } else if (act.type === "TAKE_SCREENSHOT") {
          void handleCaptureScreenshot();
        } else if (act.type === "POWER_SLEEP") {
          updateActiveDevice((d) => ({
            ...d,
            isAsleep: true,
            lastCommandLabel: "Đã đưa Tivi vào chế độ ngủ",
          }));
          sendHardwareAdbIfConnected("POWER_SLEEP", "SLEEP");
        } else if (act.type === "POWER_REBOOT") {
          updateActiveDevice((d) => ({
            ...d,
            currentAppPackage: "com.google.android.tv.launcher",
            searchQuery: "",
            lastCommandLabel: "Đang khởi động lại Tivi...",
          }));
          sendHardwareAdbIfConnected("POWER_REBOOT", "REBOOT");
        }

        appendLog("voice", `Giọng nói: ${act.labelVi}`, act.adbCommand);
      });

      setVoiceHistory((prev) =>
        [
          {
            id: `${Date.now()}`,
            transcript,
            replyVi,
            actions,
            timestamp: formatTimeNow(),
            ok: actions.length > 0,
          },
          ...prev,
        ].slice(0, 15)
      );
    },
    [
      appendLog,
      apps,
      handleCaptureScreenshot,
      handleKeyEvent,
      handleLaunchApp,
      handleMuteToggle,
      handleSendText,
      handleVolumeDelta,
      handleVolumeSet,
      sendHardwareAdbIfConnected,
      updateActiveDevice,
    ]
  );

  // Keyboard arrow shortcuts when on Remote tab and not focused inside input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== "remote") return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "ArrowUp") {
        e.preventDefault();
        handleKeyEvent("KEYCODE_DPAD_UP", "Di chuyển lên");
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        handleKeyEvent("KEYCODE_DPAD_DOWN", "Di chuyển xuống");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleKeyEvent("KEYCODE_DPAD_LEFT", "Di chuyển sang trái");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleKeyEvent("KEYCODE_DPAD_RIGHT", "Di chuyển sang phải");
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleKeyEvent("KEYCODE_DPAD_CENTER", "Chọn OK");
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleKeyEvent("KEYCODE_BACK", "Quay lại");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, handleKeyEvent]);

  const handleInstallApkFile = (fileName: string, sizeMb: number) => {
    const cleanName = fileName
      .replace(/\.apk$/i, "")
      .replace(/[_-]+/g, " ")
      .trim();
    const pkg = `com.sideload.${cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 18) || "app"}`;

    setApps((prev) => {
      if (prev.some((a) => a.packageName === pkg)) {
        return prev.map((a) =>
          a.packageName === pkg ? { ...a, isEnabled: true } : a
        );
      }
      return [
        {
          packageName: pkg,
          name: cleanName || "Ứng dụng APK mới",
          category: "Tiện ích",
          version: "1.0.0",
          sizeMb: Math.max(1.2, sizeMb),
          isSystem: false,
          isEnabled: true,
          isRunning: false,
          shortCode: (cleanName.slice(0, 2) || "AP").toUpperCase(),
          accentHex: "#2563EB",
        },
        ...prev,
      ];
    });

    appendLog(
      "files",
      `Cài đặt APK "${cleanName}" lên ${activeDevice.name}`,
      `adb -s ${activeDevice.ip}:${activeDevice.port} install -r "/sdcard/Download/${fileName}"`
    );
  };

  const handleUploadFile = (file: File, installImmediately: boolean) => {
    const sizeMb = file.size / (1024 * 1024);
    const sizeLabel =
      sizeMb >= 1
        ? `${sizeMb.toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    const isApk = file.name.toLowerCase().endsWith(".apk");
    const isMedia = /\.(mp4|mkv|jpg|jpeg|png)$/i.test(file.name);

    const newItem: TvFileItem = {
      id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: file.name,
      path: `/sdcard/Download/${file.name}`,
      sizeLabel,
      kind: isApk ? "apk" : isMedia ? "media" : "document",
      addedAt: formatTimeNow(),
    };

    setFiles((prev) => [newItem, ...prev]);
    appendLog(
      "files",
      `Chuyển tệp "${file.name}" sang Tivi`,
      `adb -s ${activeDevice.ip}:${activeDevice.port} push "${file.name}" /sdcard/Download/`
    );

    if (isApk && installImmediately) {
      handleInstallApkFile(file.name, sizeMb);
    }
  };

  const navItems: Array<{
    id: Exclude<ActiveTab, "connect">;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "remote",
      label: "Điều khiển",
      icon: <Gamepad2 className="w-4 h-4" />,
    },
    {
      id: "apps",
      label: "Ứng dụng",
      icon: <AppWindow className="w-4 h-4" />,
    },
    {
      id: "files",
      label: "Tệp & APK",
      icon: <FolderUp className="w-4 h-4" />,
    },
    {
      id: "system",
      label: "Hệ thống",
      icon: <MonitorCog className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strictly 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab("remote")}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer font-display"
        >
          TiviLink
        </button>

        {/* Zone 2: 4 single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === item.id
                  ? "text-slate-900 border-blue-600"
                  : "text-slate-600 border-transparent hover:text-slate-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("connect")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Kết nối TV mới</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 pb-20 md:pb-8 flex flex-col lg:flex-row gap-6">
        {/* Left Sidebar: Saved TVs & Section Quick Access */}
        <aside className="w-full lg:w-[260px] shrink-0 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-500">
                Thiết bị đã lưu ({devices.length})
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab("connect")}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
              >
                Thêm Tivi
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {devices.map((tv) => {
                const isSelected = tv.id === activeDevice.id;
                return (
                  <div
                    key={tv.id}
                    className={`group flex items-start justify-between gap-2 p-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? "bg-blue-50/70 border-blue-300"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDeviceId(tv.id)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <Tv
                          className={`w-4 h-4 shrink-0 ${
                            isSelected ? "text-blue-700" : "text-slate-500"
                          }`}
                        />
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {tv.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums truncate pl-6">
                        {tv.ip} · {tv.isAsleep ? "Đang ngủ" : "Sẵn sàng"}
                      </p>
                    </button>

                    {devices.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const remaining = devices.filter(
                            (d) => d.id !== tv.id
                          );
                          setDevices(remaining);
                          if (selectedDeviceId === tv.id && remaining[0]) {
                            setSelectedDeviceId(remaining[0].id);
                          }
                        }}
                        aria-label={`Xóa ${tv.name}`}
                        className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Desktop Sidebar Navigation */}
          <div className="hidden lg:block bg-white border border-slate-200 rounded-xl p-2 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 space-y-6">
          {activeTab === "remote" && (
            <div className="space-y-6">
              <VoiceControlPanel
                device={activeDevice}
                apps={apps}
                onExecuteActions={handleExecuteVoiceActions}
                history={voiceHistory}
              />

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7">
                  <TvScreenPreview
                    device={activeDevice}
                    apps={apps}
                    flashCapture={flashCapture}
                    onLaunchApp={handleLaunchApp}
                    onWakeTv={handlePowerToggle}
                    onReconnect={() =>
                      updateActiveDevice((d) => ({
                        ...d,
                        isConnected: true,
                        lastCommandLabel: "Đã kết nối lại",
                      }))
                    }
                    onCaptureScreenshot={() => void handleCaptureScreenshot()}
                  />
                </div>

                <div className="xl:col-span-5">
                  <RemoteControlPad
                    disabled={!activeDevice.isConnected}
                    isAsleep={activeDevice.isAsleep}
                    isPlaying={activeDevice.isPlaying}
                    volume={activeDevice.volume}
                    muted={activeDevice.muted}
                    onKeyEvent={handleKeyEvent}
                    onVolumeDelta={handleVolumeDelta}
                    onVolumeSet={handleVolumeSet}
                    onMuteToggle={handleMuteToggle}
                    onPowerToggle={handlePowerToggle}
                    onSendText={handleSendText}
                    onClearText={() =>
                      updateActiveDevice((d) => ({
                        ...d,
                        searchQuery: "",
                        lastCommandLabel: "Đã xóa ô tìm kiếm",
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === "apps" && (
            <AppManagerView
              apps={apps}
              currentAppPackage={activeDevice.currentAppPackage}
              onLaunchApp={(pkg) => {
                handleLaunchApp(pkg);
                setActiveTab("remote");
              }}
              onForceStopApp={(pkg) => {
                const target = apps.find((a) => a.packageName === pkg);
                setApps((prev) =>
                  prev.map((a) =>
                    a.packageName === pkg ? { ...a, isRunning: false } : a
                  )
                );
                if (activeDevice.currentAppPackage === pkg) {
                  updateActiveDevice((d) => ({
                    ...d,
                    currentAppPackage: "com.google.android.tv.launcher",
                    lastCommandLabel: `Đã dừng ${target?.name || pkg}`,
                  }));
                }
                appendLog(
                  "apps",
                  `Buộc dừng ${target?.name || pkg}`,
                  `adb shell am force-stop ${pkg}`
                );
              }}
              onToggleEnableApp={(pkg) => {
                const target = apps.find((a) => a.packageName === pkg);
                const nextEnabled = !(target?.isEnabled ?? true);
                setApps((prev) =>
                  prev.map((a) =>
                    a.packageName === pkg
                      ? { ...a, isEnabled: nextEnabled, isRunning: false }
                      : a
                  )
                );
                appendLog(
                  "apps",
                  `${nextEnabled ? "Bật" : "Vô hiệu hóa"} ${target?.name || pkg}`,
                  `adb shell pm ${nextEnabled ? "enable" : "disable-user"} ${pkg}`
                );
              }}
              onUninstallApp={(pkg) => {
                const target = apps.find((a) => a.packageName === pkg);
                setApps((prev) => prev.filter((a) => a.packageName !== pkg));
                if (activeDevice.currentAppPackage === pkg) {
                  updateActiveDevice((d) => ({
                    ...d,
                    currentAppPackage: "com.google.android.tv.launcher",
                  }));
                }
                appendLog(
                  "apps",
                  `Gỡ cài đặt ${target?.name || pkg}`,
                  `adb uninstall ${pkg}`
                );
              }}
              onGoToApkUpload={() => setActiveTab("files")}
            />
          )}

          {activeTab === "files" && (
            <FilesAndApkView
              deviceName={activeDevice.name}
              files={files}
              onUploadFile={handleUploadFile}
              onInstallExistingApk={(item) => {
                const mb = parseFloat(item.sizeLabel) || 20;
                handleInstallApkFile(item.name, mb);
              }}
              onDeleteFile={(id) => {
                const target = files.find((f) => f.id === id);
                setFiles((prev) => prev.filter((f) => f.id !== id));
                if (target) {
                  appendLog(
                    "files",
                    `Xóa tệp ${target.name} khỏi Tivi`,
                    `adb shell rm "${target.path}"`
                  );
                }
              }}
            />
          )}

          {activeTab === "system" && (
            <SystemAndScreensView
              device={activeDevice}
              screenshots={screenshots}
              logs={logs}
              onCaptureScreenshot={() => void handleCaptureScreenshot()}
              onDeleteScreenshot={(id) =>
                setScreenshots((prev) => prev.filter((s) => s.id !== id))
              }
              onRebootTv={() => {
                updateActiveDevice((d) => ({
                  ...d,
                  isAsleep: false,
                  currentAppPackage: "com.google.android.tv.launcher",
                  searchQuery: "",
                  lastCommandLabel: "Đã khởi động lại Tivi",
                }));
                sendHardwareAdbIfConnected("POWER_REBOOT", "REBOOT");
                appendLog(
                  "system",
                  `Khởi động lại ${activeDevice.name}`,
                  `adb -s ${activeDevice.ip}:${activeDevice.port} reboot`
                );
              }}
              onSleepTv={handlePowerToggle}
              onClearCache={() => {
                updateActiveDevice((d) => ({
                  ...d,
                  ramUsedGb: Math.max(1.1, Number((d.ramUsedGb - 0.4).toFixed(1))),
                  lastCommandLabel: "Đã giải phóng bộ nhớ đệm",
                }));
                appendLog(
                  "system",
                  "Dọn bộ nhớ đệm ứng dụng",
                  "adb shell pm trim-caches 512M"
                );
              }}
              onClearLogs={() => setLogs([])}
            />
          )}

          {activeTab === "connect" && (
            <EasyConnectView
              adbAvailableOnServer={adbAvailable}
              onConnectTv={(params) => {
                const existing = devices.find((d) => d.ip === params.ip);
                if (existing) {
                  setSelectedDeviceId(existing.id);
                  setDevices((prev) =>
                    prev.map((d) =>
                      d.id === existing.id
                        ? {
                            ...d,
                            isConnected: true,
                            connectionType: params.connectionType,
                            lastCommandLabel: "Đã kết nối thành công",
                          }
                        : d
                    )
                  );
                } else {
                  const newTv: TvDevice = {
                    id: `tv-${Date.now()}`,
                    name: params.name,
                    model: params.name,
                    brand: params.brand,
                    ip: params.ip,
                    port: params.port,
                    androidVersion: params.androidVersion,
                    resolution: params.resolution,
                    ramTotalGb: 3.0,
                    ramUsedGb: 1.6,
                    storageTotalGb: 16.0,
                    storageUsedGb: 7.4,
                    isConnected: true,
                    connectionType: params.connectionType,
                    isAsleep: false,
                    volume: 30,
                    muted: false,
                    currentAppPackage: "com.google.android.tv.launcher",
                    isPlaying: true,
                    currentChannel: 1,
                    searchQuery: "",
                    focusedIndex: 0,
                    lastCommandLabel: "Mới ghép nối thành công",
                  };
                  setDevices((prev) => [newTv, ...prev]);
                  setSelectedDeviceId(newTv.id);
                }
                appendLog(
                  "system",
                  `Kết nối Tivi ${params.name} (${params.ip})`,
                  `adb connect ${params.ip}:${params.port}`
                );
                setActiveTab("remote");
              }}
            />
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation (well under 15% mobile viewport height) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-4 h-14">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === item.id ? "text-blue-600" : "text-slate-600"
            }`}
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
