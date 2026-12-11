import React, { useEffect, useState } from "react";
import {
  Camera,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Search,
  Tv,
  Volume2,
  VolumeX,
} from "lucide-react";
import { TV_AMBIENT_WALLPAPER } from "../data/defaultTvProfiles";
import { TvApp, TvDevice } from "../types/tv";

interface TvScreenPreviewProps {
  device: TvDevice;
  apps: TvApp[];
  flashCapture: boolean;
  onLaunchApp: (pkg: string) => void;
  onWakeTv: () => void;
  onReconnect: () => void;
  onCaptureScreenshot: () => void;
}

export const TvScreenPreview: React.FC<TvScreenPreviewProps> = ({
  device,
  apps,
  flashCapture,
  onLaunchApp,
  onWakeTv,
  onReconnect,
  onCaptureScreenshot,
}) => {
  const [showVolumeOsd, setShowVolumeOsd] = useState(false);

  useEffect(() => {
    setShowVolumeOsd(true);
    const timer = window.setTimeout(() => setShowVolumeOsd(false), 1800);
    return () => window.clearTimeout(timer);
  }, [device.volume, device.muted]);

  const launcherApps = apps.filter(
    (a) => a.isEnabled && a.packageName !== "com.google.android.tv.launcher"
  );
  const currentApp = apps.find((a) => a.packageName === device.currentAppPackage);
  const isHome =
    device.currentAppPackage === "com.google.android.tv.launcher" || !currentApp;

  const focusedApp =
    launcherApps[
      Math.max(0, Math.min(device.focusedIndex, Math.max(0, launcherApps.length - 1)))
    ];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Màn hình Tivi trực quan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {device.name} · {device.ip}:{device.port} · {device.resolution}
          </p>
        </div>
        <button
          type="button"
          onClick={onCaptureScreenshot}
          disabled={!device.isConnected || device.isAsleep}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 disabled:pointer-events-none rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Chụp màn hình</span>
        </button>
      </div>

      {/* Physical Dark TV Bezel */}
      <div className="relative rounded-xl bg-slate-950 p-2 sm:p-3 border border-slate-800 shadow-sm">
        <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 text-white select-none">
          {/* Fallback gradient + Ambient Wallpaper */}
          <img
            src={TV_AMBIENT_WALLPAPER}
            alt="Hình nền Android TV Vịnh Hạ Long"
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
              device.isAsleep || !device.isConnected ? "opacity-0" : "opacity-80"
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-slate-950/50" />

          {/* Disconnected State */}
          {!device.isConnected && (
            <div className="relative z-10 h-full flex flex-col items-center justify-center p-6 text-center">
              <Tv className="w-10 h-10 text-slate-400 mb-3" />
              <p className="text-base font-semibold text-white">
                Tivi đang ngắt kết nối
              </p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                Kiểm tra Tivi đã bật nguồn và kết nối cùng mạng Wi-Fi trước khi thử lại.
              </p>
              <button
                type="button"
                onClick={onReconnect}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Kết nối lại</span>
              </button>
            </div>
          )}

          {/* Standby / Sleep State */}
          {device.isConnected && device.isAsleep && (
            <div className="relative z-10 h-full flex flex-col items-center justify-center p-6 text-center bg-slate-950/90">
              <Moon className="w-9 h-9 text-slate-400 mb-3" />
              <p className="text-base font-semibold text-slate-100">
                Tivi đang ở chế độ ngủ
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Nhấn nút Nguồn hoặc đánh thức để tiếp tục điều khiển
              </p>
              <button
                type="button"
                onClick={onWakeTv}
                className="mt-4 px-4 py-2 text-xs font-medium bg-white text-slate-900 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Đánh thức Tivi
              </button>
            </div>
          )}

          {/* Active TV OS Content */}
          {device.isConnected && !device.isAsleep && (
            <div className="relative z-10 h-full flex flex-col justify-between p-4 sm:p-6">
              {/* TV Top Bar */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-medium text-slate-200 tracking-wide whitespace-nowrap">
                    Google TV
                  </span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-xs text-slate-300 truncate">
                    {isHome ? "Trang chủ" : currentApp?.name}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-200 tabular-nums shrink-0">
                  <span>Kênh {device.currentChannel}</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span>
                    {device.muted ? "Tắt tiếng" : `Âm lượng ${device.volume}%`}
                  </span>
                </div>
              </div>

              {/* Center Area: Home vs Running App */}
              {isHome ? (
                <div className="my-auto space-y-4">
                  {/* Search Query Bar on TV */}
                  <div className="max-w-md bg-slate-900/75 border border-white/15 rounded-lg px-3.5 py-2 flex items-center gap-2.5">
                    <Search className="w-4 h-4 text-slate-300 shrink-0" />
                    <span className="text-xs sm:text-sm text-slate-100 truncate">
                      {device.searchQuery ||
                        "Tìm phim, video YouTube hoặc ứng dụng..."}
                    </span>
                  </div>

                  {/* Hero Highlight */}
                  <div>
                    <p className="text-xs text-slate-300">
                      Đang chọn · {focusedApp?.category || "Ứng dụng"}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-bold text-white mt-0.5 text-balance">
                      {focusedApp?.name || "Tivi sẵn sàng"}
                    </h3>
                  </div>

                  {/* App Rail */}
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 pt-1">
                    {launcherApps.slice(0, 6).map((app, index) => {
                      const isFocused = index === device.focusedIndex % Math.min(6, launcherApps.length);
                      return (
                        <button
                          key={app.packageName}
                          type="button"
                          onClick={() => onLaunchApp(app.packageName)}
                          className={`group flex flex-col items-start justify-between p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                            isFocused
                              ? "bg-white text-slate-900 border-white scale-[1.03]"
                              : "bg-slate-900/75 text-white border-white/15 hover:bg-slate-800/90"
                          }`}
                        >
                          <span
                            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-bold text-white"
                            style={{ backgroundColor: app.accentHex }}
                          >
                            {app.shortCode}
                          </span>
                          <span className="text-xs font-medium mt-2 truncate w-full">
                            {app.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="my-auto flex flex-col items-start justify-center max-w-lg">
                  <div className="flex items-center gap-3 mb-2">
                    <span
                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-xs font-bold text-white"
                      style={{ backgroundColor: currentApp?.accentHex || "#2563EB" }}
                    >
                      {currentApp?.shortCode || "TV"}
                    </span>
                    <div>
                      <p className="text-xs text-slate-300">
                        Ứng dụng đang chạy
                      </p>
                      <h3 className="text-xl font-bold text-white">
                        {currentApp?.name}
                      </h3>
                    </div>
                  </div>

                  {device.searchQuery ? (
                    <div className="mt-2 bg-slate-900/80 border border-white/15 rounded-lg px-3.5 py-2 text-xs sm:text-sm text-slate-100">
                      Đang tìm kiếm: &ldquo;{device.searchQuery}&rdquo;
                    </div>
                  ) : null}

                  <div className="mt-4 flex items-center gap-3 text-xs text-slate-200 bg-slate-900/75 border border-white/15 rounded-lg px-3.5 py-2">
                    {device.isPlaying ? (
                      <Play className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    <span>
                      {device.isPlaying
                        ? `Đang phát nội dung trên ${currentApp?.name}`
                        : "Đã tạm dừng phát"}
                    </span>
                  </div>
                </div>
              )}

              {/* Bottom Status Strip inside TV */}
              <div className="flex items-center justify-between text-xs text-slate-300 pt-2 border-t border-white/10">
                <span className="truncate">{device.lastCommandLabel}</span>
                <span className="font-mono tabular-nums text-slate-400 shrink-0 ml-3">
                  {device.androidVersion}
                </span>
              </div>
            </div>
          )}

          {/* Volume OSD Overlay */}
          {showVolumeOsd && device.isConnected && !device.isAsleep && (
            <div className="absolute top-12 right-4 z-20 bg-slate-950/90 border border-white/15 rounded-lg px-3 py-2 flex items-center gap-2.5 text-white">
              {device.muted ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-blue-400" />
              )}
              <div className="w-20 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-150"
                  style={{ width: `${device.muted ? 0 : device.volume}%` }}
                />
              </div>
              <span className="text-xs font-mono tabular-nums w-8 text-right">
                {device.muted ? "0%" : `${device.volume}%`}
              </span>
            </div>
          )}

          {/* Screenshot Shutter Flash */}
          {flashCapture && (
            <div className="absolute inset-0 z-30 bg-white/80 pointer-events-none transition-opacity duration-150" />
          )}
        </div>

        {/* Minimal Hardware Stand Chin */}
        <div className="flex items-center justify-center pt-2 pb-0.5">
          <span className="text-[11px] font-medium tracking-wide text-slate-400">
            {device.brand}
          </span>
        </div>
      </div>
    </div>
  );
};
