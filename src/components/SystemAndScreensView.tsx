import React from "react";
import {
  Camera,
  Download,
  Moon,
  RotateCcw,
  Trash2,
  Zap,
} from "lucide-react";
import { CommandLogEntry, TvDevice, TvScreenshot } from "../types/tv";

interface SystemAndScreensViewProps {
  device: TvDevice;
  screenshots: TvScreenshot[];
  logs: CommandLogEntry[];
  onCaptureScreenshot: () => void;
  onDeleteScreenshot: (id: string) => void;
  onRebootTv: () => void;
  onSleepTv: () => void;
  onClearCache: () => void;
  onClearLogs: () => void;
}

export const SystemAndScreensView: React.FC<SystemAndScreensViewProps> = ({
  device,
  screenshots,
  logs,
  onCaptureScreenshot,
  onDeleteScreenshot,
  onRebootTv,
  onSleepTv,
  onClearCache,
  onClearLogs,
}) => {
  const ramPct = Math.round((device.ramUsedGb / device.ramTotalGb) * 100);
  const storagePct = Math.round(
    (device.storageUsedGb / device.storageTotalGb) * 100
  );

  return (
    <div className="space-y-6">
      {/* Screenshots Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Ảnh chụp màn hình Tivi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {screenshots.length} ảnh đã chụp · Lưu dưới dạng PNG độ nét cao
            </p>
          </div>
          <button
            type="button"
            disabled={!device.isConnected || device.isAsleep}
            onClick={onCaptureScreenshot}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Chụp màn hình ngay</span>
          </button>
        </div>

        {screenshots.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
            <p className="text-sm font-medium text-slate-700">
              Chưa có ảnh chụp màn hình nào
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Nhấn &ldquo;Chụp màn hình ngay&rdquo; hoặc nói &ldquo;Chụp màn
              hình tivi&rdquo; để lưu lại khung hình hiện tại.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {screenshots.map((shot) => (
              <div
                key={shot.id}
                className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 flex flex-col"
              >
                <div className="aspect-video bg-slate-950 relative overflow-hidden">
                  {shot.dataUrl ? (
                    <img
                      src={shot.dataUrl}
                      alt={`Ảnh chụp ${shot.appName}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                      {shot.appName}
                    </div>
                  )}
                </div>

                <div className="p-3 flex items-center justify-between gap-2 bg-white border-t border-slate-200">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {shot.appName}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {shot.capturedAt} · {shot.resolution.split(" ")[0]}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {shot.dataUrl && (
                      <a
                        href={shot.dataUrl}
                        download={`TiviLink_${shot.id}.png`}
                        title="Tải ảnh PNG"
                        className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteScreenshot(shot.id)}
                      aria-label="Xóa ảnh chụp"
                      className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Hardware Info + Quick Power/Maintenance Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">
            Thông số phần cứng & Hệ thống
          </h3>

          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Thiết bị</dt>
              <dd className="font-medium text-slate-900 text-right">
                {device.model}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Địa chỉ mạng (ADB)</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                {device.ip}:{device.port}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Hệ điều hành</dt>
              <dd className="text-slate-900">{device.androidVersion}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Độ phân giải</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                {device.resolution}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Bộ nhớ RAM</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                {device.ramUsedGb.toFixed(1)} / {device.ramTotalGb.toFixed(1)} GB ({ramPct}%)
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Bộ nhớ lưu trữ</dt>
              <dd className="font-mono tabular-nums text-slate-900">
                {device.storageUsedGb.toFixed(1)} / {device.storageTotalGb.toFixed(1)} GB ({storagePct}%)
              </dd>
            </div>
          </dl>

          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onClearCache}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Dọn bộ nhớ đệm</span>
            </button>
            <button
              type="button"
              onClick={onSleepTv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <Moon className="w-3.5 h-3.5" />
              <span>{device.isAsleep ? "Đánh thức TV" : "Chế độ ngủ"}</span>
            </button>
            <button
              type="button"
              onClick={onRebootTv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Khởi động lại TV</span>
            </button>
          </div>
        </div>

        {/* ADB Command Log */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Nhật ký lệnh ADB
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Lịch sử thao tác từ điều khiển, giọng nói và ứng dụng
              </p>
            </div>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={onClearLogs}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Xóa nhật ký
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Chưa có lệnh nào được thực thi.
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-100 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800">
                      {entry.descriptionVi}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400 shrink-0">
                      {entry.timestamp}
                    </span>
                  </div>
                  <code className="block font-mono text-[11px] text-slate-500 mt-1 truncate">
                    {entry.adbCommand}
                  </code>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
