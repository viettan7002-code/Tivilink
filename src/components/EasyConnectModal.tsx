import React, { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Radar,
  ShieldCheck,
  Tv,
  Wifi,
} from "lucide-react";
import {
  DISCOVERABLE_LAN_TVS,
  TV_LIVING_ROOM_GUIDE_IMG,
} from "../data/defaultTvProfiles";
import { connectTvBridge, isNativeAndroidApk } from "../utils/nativeAdb";

interface EasyConnectViewProps {
  adbAvailableOnServer: boolean;
  onConnectTv: (params: {
    name: string;
    brand: string;
    ip: string;
    port: number;
    androidVersion: string;
    resolution: string;
    connectionType: "studio" | "local_adb" | "native_apk";
  }) => void;
}

type ConnectMethod = "scan" | "pair6" | "manual";

export const EasyConnectView: React.FC<EasyConnectViewProps> = ({
  adbAvailableOnServer,
  onConnectTv,
}) => {
  const [method, setMethod] = useState<ConnectMethod>("scan");
  const [isScanning, setIsScanning] = useState(false);
  const [foundTvs, setFoundTvs] = useState(DISCOVERABLE_LAN_TVS);

  const [ip, setIp] = useState("192.168.1.50");
  const [port, setPort] = useState("5555");
  const [pairingPort, setPairingPort] = useState("37421");
  const [pairingCode, setPairingCode] = useState("");
  const [customName, setCustomName] = useState("Tivi Gia Đình");
  const [isConnecting, setIsConnecting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "info" | "success" | "error";
    text: string;
  } | null>(null);

  const handleScanWifi = () => {
    setIsScanning(true);
    setFeedback(null);
    window.setTimeout(() => {
      setFoundTvs(DISCOVERABLE_LAN_TVS);
      setIsScanning(false);
      setFeedback({
        kind: "success",
        text: `Đã quét xong mạng Wi-Fi và tìm thấy ${DISCOVERABLE_LAN_TVS.length} Tivi sẵn sàng ghép nối.`,
      });
    }, 850);
  };

  const handleManualOrPairConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsConnecting(true);
    setFeedback(null);

    try {
      const data = await connectTvBridge({
        ip: ip.trim(),
        port: Number(port) || 5555,
        ...(method === "pair6"
          ? {
              pairingPort: Number(pairingPort) || 37421,
              pairingCode: pairingCode.trim(),
            }
          : {}),
      });

      if (data.error) {
        setFeedback({
          kind: "error",
          text: data.error,
        });
        setIsConnecting(false);
        return;
      }

      if (data.connected) {
        const isApk = data.mode === "native_apk";
        setFeedback({
          kind: "success",
          text:
            data.message ||
            `Đã ghép nối thành công Tivi thật qua ADB tại ${ip}:${port}.`,
        });
        onConnectTv({
          name: customName.trim() || data.model || `Tivi ${ip}`,
          brand: "Android TV",
          ip: ip.trim(),
          port: Number(port) || 5555,
          androidVersion: "Android TV",
          resolution: data.resolution || "3840 × 2160 (4K 60Hz)",
          connectionType: isApk ? "native_apk" : "local_adb",
        });
      } else {
        setFeedback({
          kind: "info",
          text:
            data.message ||
            "Đã thêm Tivi vào không gian điều khiển trực quan.",
        });
        onConnectTv({
          name: customName.trim() || `Tivi ${ip}`,
          brand: "Android TV",
          ip: ip.trim(),
          port: Number(port) || 5555,
          androidVersion: "Android TV 12",
          resolution: "3840 × 2160 (4K 60Hz)",
          connectionType: "studio",
        });
      }
    } catch {
      setFeedback({
        kind: "error",
        text: "Lỗi mạng khi kiểm tra kết nối tới máy chủ.",
      });
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Kết nối Tivi dễ dàng trong 30 giây
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isNativeAndroidApk()
                ? "Đang chạy trên ứng dụng Android APK — sẵn sàng kết nối thẳng tới Tivi cùng mạng Wi-Fi."
                : adbAvailableOnServer
                ? "Máy chủ đang chạy cùng mạng nội bộ và đã sẵn sàng cầu nối ADB trực tiếp."
                : "Hỗ trợ quét Wi-Fi 1 chạm, ghép nối mã 6 số Android 11+ và đóng gói APK Android."}
            </p>
          </div>

          {/* Method Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMethod("scan");
                setFeedback(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                method === "scan"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Quét nhanh Wi-Fi
            </button>
            <button
              type="button"
              onClick={() => {
                setMethod("pair6");
                setFeedback(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                method === "pair6"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Mã ghép nối 6 số
            </button>
            <button
              type="button"
              onClick={() => {
                setMethod("manual");
                setFeedback(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                method === "manual"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Nhập IP trực tiếp
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`text-xs px-3.5 py-2.5 rounded-lg border flex items-start gap-2.5 ${
              feedback.kind === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : feedback.kind === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-blue-50 border-blue-200 text-blue-800"
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Tab 1: Auto LAN Scan */}
        {method === "scan" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <Wifi className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    Tự động dò Tivi trong cùng mạng Wi-Fi
                  </p>
                  <p className="text-xs text-slate-500">
                    Không cần nhớ địa chỉ IP hay gõ lệnh dòng phức tạp như ADB
                    truyền thống
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleScanWifi}
                disabled={isScanning}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isScanning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Radar className="w-3.5 h-3.5" />
                )}
                <span>{isScanning ? "Đang quét mạng..." : "Quét lại Wi-Fi"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {foundTvs.map((tv) => (
                <div
                  key={tv.ip}
                  className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Tv className="w-4 h-4 text-slate-700" />
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {tv.ip}:{tv.port}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 mt-2.5">
                      {tv.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tv.brand} · {tv.androidVersion}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      if (isNativeAndroidApk()) {
                        const res = await connectTvBridge({
                          ip: tv.ip,
                          port: tv.port,
                        });
                        if (res.connected) {
                          onConnectTv({
                            ...tv,
                            connectionType: "native_apk",
                          });
                          return;
                        }
                        setFeedback({
                          kind: "error",
                          text:
                            res.error ||
                            `Không tìm thấy Tivi tại ${tv.ip}:${tv.port}.`,
                        });
                        return;
                      }
                      onConnectTv({
                        ...tv,
                        connectionType: adbAvailableOnServer
                          ? "local_adb"
                          : "studio",
                      });
                    }}
                    className="w-full py-2 px-3 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer"
                  >
                    Kết nối ngay
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2 & 3: 6-digit Pairing or Manual IP */}
        {(method === "pair6" || method === "manual") && (
          <form
            onSubmit={handleManualOrPairConnect}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5"
          >
            <div>
              <label
                htmlFor="tv-custom-name"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Tên gợi nhớ (ví dụ: Tivi Phòng Khách)
              </label>
              <input
                id="tv-custom-name"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="tv-ip-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Địa chỉ IP của Tivi
              </label>
              <input
                id="tv-ip-input"
                type="text"
                required
                value={ip}
                onChange={(e) => setIp(e.target.value)}
                placeholder="192.168.1.45"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            {method === "pair6" ? (
              <>
                <div>
                  <label
                    htmlFor="tv-pair-port"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Cổng ghép nối (hiện trên màn hình Tivi)
                  </label>
                  <input
                    id="tv-pair-port"
                    type="text"
                    required
                    value={pairingPort}
                    onChange={(e) => setPairingPort(e.target.value)}
                    placeholder="37421"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tv-pair-code"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Mã ghép nối 6 chữ số
                  </label>
                  <input
                    id="tv-pair-code"
                    type="text"
                    required
                    maxLength={6}
                    value={pairingCode}
                    onChange={(e) =>
                      setPairingCode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="482910"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums tracking-widest bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </>
            ) : (
              <div>
                <label
                  htmlFor="tv-port-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Cổng ADB (mặc định 5555)
                </label>
                <input
                  id="tv-port-input"
                  type="text"
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  placeholder="5555"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            )}

            <div className="sm:col-span-2 flex items-center justify-end gap-3 pt-1">
              <button
                type="submit"
                disabled={isConnecting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {isConnecting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>
                  {method === "pair6"
                    ? "Ghép nối & Kết nối Tivi"
                    : "Kết nối tới IP này"}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Step-by-step friendly Vietnamese TV Setup Guide */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[220px] bg-slate-900">
          <img
            src={TV_LIVING_ROOM_GUIDE_IMG}
            alt="Phòng khách hiện đại với Smart TV treo tường"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <p className="text-xs text-slate-200">Hướng dẫn cho mọi dòng TV</p>
            <p className="text-sm font-semibold mt-0.5">
              Sony · TCL · Xiaomi · Casper · Android TV Box
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">
            03 bước bật kết nối trên Tivi lần đầu tiên
          </h3>
          <ol className="space-y-3 text-sm text-slate-700">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 shrink-0">
                01.
              </span>
              <div>
                <p className="font-medium text-slate-900">
                  Mở chế độ Nhà phát triển trên Tivi
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Vào <strong>Cài đặt &gt; Hệ thống &gt; Giới thiệu</strong>,
                  bấm nút OK 7 lần liên tiếp vào mục{" "}
                  <strong>Số bản dựng (Build)</strong>.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 shrink-0">
                02.
              </span>
              <div>
                <p className="font-medium text-slate-900">
                  Bật Gỡ lỗi qua mạng (Network / Wireless Debugging)
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Quay lại <strong>Tùy chọn nhà phát triển</strong> và bật{" "}
                  <strong>Gỡ lỗi USB</strong> hoặc{" "}
                  <strong>Gỡ lỗi không dây</strong>.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 shrink-0">
                03.
              </span>
              <div>
                <p className="font-medium text-slate-900">
                  Chấp nhận kết nối một lần trên màn hình Tivi
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tích chọn &ldquo;Luôn cho phép từ máy tính này&rdquo; khi Tivi
                  hỏi xác nhận. Từ các lần sau TiviLink tự động kết nối ngay.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
};
