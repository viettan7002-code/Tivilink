import React, { useMemo, useState } from "react";
import { Play, PowerOff, Search, Square, Trash2, Upload } from "lucide-react";
import { AppCategory, TvApp } from "../types/tv";

interface AppManagerViewProps {
  apps: TvApp[];
  currentAppPackage: string;
  onLaunchApp: (pkg: string) => void;
  onForceStopApp: (pkg: string) => void;
  onToggleEnableApp: (pkg: string) => void;
  onUninstallApp: (pkg: string) => void;
  onGoToApkUpload: () => void;
}

const CATEGORIES: Array<"Tất cả" | AppCategory> = [
  "Tất cả",
  "Giải trí",
  "Âm nhạc",
  "Tiện ích",
  "Hệ thống",
];

export const AppManagerView: React.FC<AppManagerViewProps> = ({
  apps,
  currentAppPackage,
  onLaunchApp,
  onForceStopApp,
  onToggleEnableApp,
  onUninstallApp,
  onGoToApkUpload,
}) => {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"Tất cả" | AppCategory>("Tất cả");
  const [confirmUninstallPkg, setConfirmUninstallPkg] = useState<string | null>(
    null
  );

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((app) => {
      const matchesCat = category === "Tất cả" || app.category === category;
      const matchesSearch =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.packageName.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [apps, category, search]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Quản lý ứng dụng trên Tivi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {apps.length} ứng dụng ·{" "}
            {apps.filter((a) => a.isEnabled).length} đang bật · Mở, dừng hoặc
            gỡ cài đặt từ xa
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToApkUpload}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Cài đặt file APK</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                category === cat
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên ứng dụng hoặc gói..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
      </div>

      {/* Apps Table */}
      {filteredApps.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl">
          <p className="text-sm font-medium text-slate-700">
            Không tìm thấy ứng dụng phù hợp
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Thử đổi từ khóa tìm kiếm hoặc chọn danh mục khác.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategory("Tất cả");
            }}
            className="mt-3 px-3.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            Xem tất cả ứng dụng
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Ứng dụng</th>
                <th className="py-2.5 px-3 hidden sm:table-cell">Danh mục</th>
                <th className="py-2.5 px-3 hidden md:table-cell">Phiên bản</th>
                <th className="py-2.5 px-3 text-right hidden sm:table-cell">
                  Dung lượng
                </th>
                <th className="py-2.5 px-3">Trạng thái</th>
                <th className="py-2.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredApps.map((app) => {
                const isForeground = currentAppPackage === app.packageName;
                const isConfirming = confirmUninstallPkg === app.packageName;

                return (
                  <tr
                    key={app.packageName}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                          style={{ backgroundColor: app.accentHex }}
                        >
                          {app.shortCode}
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">
                            {app.name}
                          </div>
                          <div className="text-xs font-mono text-slate-400 truncate max-w-[210px]">
                            {app.packageName}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-xs text-slate-600 hidden sm:table-cell whitespace-nowrap">
                      {app.category}
                      {app.isSystem ? " · Hệ thống" : ""}
                    </td>

                    <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-600 hidden md:table-cell whitespace-nowrap">
                      {app.version}
                    </td>

                    <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-600 text-right hidden sm:table-cell whitespace-nowrap">
                      {app.sizeMb.toFixed(1)} MB
                    </td>

                    <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                      {!app.isEnabled ? (
                        <span className="text-slate-500">Đã vô hiệu hóa</span>
                      ) : isForeground ? (
                        <span className="font-medium text-emerald-700">
                          Đang mở trên TV
                        </span>
                      ) : app.isRunning ? (
                        <span className="text-blue-700">Đang chạy nền</span>
                      ) : (
                        <span className="text-slate-600">Sẵn sàng</span>
                      )}
                    </td>

                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onUninstallApp(app.packageName);
                              setConfirmUninstallPkg(null);
                            }}
                            className="px-2.5 py-1 text-xs font-medium bg-red-600 hover:bg-red-700 text-white rounded-md cursor-pointer"
                          >
                            Xác nhận gỡ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmUninstallPkg(null)}
                            className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!app.isEnabled}
                            onClick={() => onLaunchApp(app.packageName)}
                            title="Mở ứng dụng trên Tivi"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Mở</span>
                          </button>

                          <button
                            type="button"
                            disabled={!app.isRunning && !isForeground}
                            onClick={() => onForceStopApp(app.packageName)}
                            title="Buộc dừng ứng dụng"
                            className="p-1.5 text-slate-600 hover:text-amber-700 hover:bg-amber-50 rounded-md transition-colors cursor-pointer disabled:opacity-30"
                          >
                            <Square className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={app.isSystem}
                            onClick={() => onToggleEnableApp(app.packageName)}
                            title={
                              app.isEnabled ? "Vô hiệu hóa" : "Kích hoạt lại"
                            }
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer disabled:opacity-30"
                          >
                            <PowerOff className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={app.isSystem}
                            onClick={() =>
                              setConfirmUninstallPkg(app.packageName)
                            }
                            title="Gỡ cài đặt"
                            className="p-1.5 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer disabled:opacity-30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
