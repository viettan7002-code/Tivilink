import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Radar,
  ShieldCheck,
  Tv,
  Wifi,
} from "lucide-react";
import { TV_LIVING_ROOM_GUIDE_IMG } from "../data/defaultTvProfiles";
import {
  connectTvBridge,
  isNativeAndroidApk,
  scanLanBridge,
} from "../utils/nativeAdb";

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

type ConnectMethod = "scan" | "manual";

export const EasyConnectView: React.FC<EasyConnectViewProps> = ({
  adbAvailableOnServer,
  onConnectTv,
}) => {
  const isApk = isNativeAndroidApk();
  const [method, setMethod] = useState<ConnectMethod>(isApk ? "scan" : "manual");
  const [isScanning, setIsScanning] = useState(false);
  const [scannedIps, setScannedIps] = useState<string[]>([]);
  const [scanSubnet, setScanSubnet] = useState<string>("");
  const [hasScanned, setHasScanned] = useState(false);

  const [ip, setIp] = useState("");
  const [port, setPort] = useState("5555");
  const [customName, setCustomName] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectingIp, setConnectingIp] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "info" | "success" | "error";
    text: string;
  } | null>(null);

  const handleScanWifi = async () => {
    setIsScanning(true);
    setFeedback(null);
    setHasScanned(false);

    const res = await scanLanBridge(Number(port) || 5555);
    setIsScanning(false);
    setHasScanned(true);
    setScannedIps(res.ips);
    setScanSubnet(res.subnet || "");

    if (res.error) {
      setFeedback({ kind: "error", text: res.error });
    } else if (!res.supported) {
      setFeedback({
        kind: "info",
        text: "Trình duyệt web không thể quét mạng Wi-Fi nội bộ. Hãy sử dụng bản APK trên điện thoại cùng Wi-Fi với Tivi.",
      });
    } else if (res.ips.length === 0) {
      setFeedback({
        kind: "info",
        text: `Đã quét ${res.subnet || "mạng Wi-Fi"} nhưng chưa thấy Tivi nào mở cổng ${Number(port) || 5555}. Hãy kiểm tra Gỡ lỗi qua mạng trên Tivi hoặc nhập IP thủ công.`,
      });
    } else {
      setFeedback({
        kind: "success",
        text: `Tìm thấy ${res.ips.length} thiết bị đang mở cổng ADB trên mạng ${res.subnet || "Wi-Fi"}. Bấm "Kết nối" và xác nhận trên màn hình Tivi.`,
      });
    }
  };

  const connectByIp = async (targetIp: string, targetPort: number, labelName?: string) => {
    setIsConnecting(true);
    setConnectingIp(targetIp);
    setFeedback({
      kind: "info",
      text: `Đang kết nối tới ${targetIp}:${targetPort}... Nếu Tivi hiện hộp thoại "Cho phép gỡ lỗi USB", hãy bấm Cho phép trên Tivi.`,
    });

    try {
      const data = await connectTvBridge({
        ip: targetIp,
        port: targetPort,
      });

      if (!data.connected) {
        setFeedback({
          kind: "error",
          text:
            data.error ||
            `Không thể kết nối tới ${targetIp}:${targetPort}. Kiểm tra lại IP và mục Gỡ lỗi ADB trên Tivi.`,
        });
        return;
      }

      setFeedback({
        kind: "success",
        text:
          data.message ||
          `Đã kết nối thành công tới ${data.model || targetIp}.`,
      });

      onConnectTv({
        name: labelName?.trim() || data.model || `Tivi ${targetIp}`,
        brand: data.brand || "Android TV",
        ip: targetIp,
        port: targetPort,
        androidVersion: data.androidVersion || "Android TV",
        resolution: data.resolution || "1920x1080",
        connectionType: data.mode === "native_apk" ? "native_apk" : "local_adb",
      });
    } catch {
      setFeedback({
        kind: "error",
        text: "Lỗi khi kết nối tới Tivi.",
      });
    } finally {
      setIsConnecting(false);
      setConnectingIp(null);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ip.trim()) return;
    await connectByIp(ip.trim(), Number(port) || 5555, customName);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Kết nối Tivi thật trong mạng Wi-Fi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isApk
                ? "Điện thoại và Tivi cần chung một mạng Wi-Fi và Tivi đã bật Gỡ lỗi ADB."
                : adbAvailableOnServer
                ? "Máy chủ nội bộ sẵn sàng kết nối trực tiếp tới Tivi trong mạng LAN."
                : "Để điều khiển Tivi thật ở nhà, hãy dùng bản APK cài trên điện thoại cùng Wi-Fi với Tivi."}
            </p>
          </div>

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
              Quét Wi-Fi tìm Tivi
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
            {feedback.kind === "error" ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Real LAN Scanner */}
        {method === "scan" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <Wifi className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    Quét thiết bị đang mở cổng ADB ({port || "5555"}) trong Wi-Fi
                  </p>
                  <p className="text-xs text-slate-500">
                    Chỉ hiển thị các thiết bị thật đang phản hồi trong mạng nội bộ
                    của bạn
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleScanWifi()}
                disabled={isScanning || isConnecting}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isScanning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Radar className="w-3.5 h-3.5" />
                )}
                <span>{isScanning ? "Đang quét mạng..." : "Quét Wi-Fi ngay"}</span>
              </button>
            </div>

            {hasScanned && scannedIps.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {scannedIps.map((foundIp) => (
                  <div
                    key={foundIp}
                    className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Tv className="w-4 h-4 text-slate-700" />
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {foundIp}:{Number(port) || 5555}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-2.5">
                        Thiết bị Android TV
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Mạng {scanSubnet || "Wi-Fi nội bộ"}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isConnecting}
                      onClick={() =>
                        void connectByIp(foundIp, Number(port) || 5555)
                      }
                      className="w-full py-2 px-3 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {connectingIp === foundIp
                        ? "Đang kết nối..."
                        : "Kết nối ngay"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {hasScanned && scannedIps.length === 0 && !isScanning && (
              <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl">
                <p className="text-sm font-medium text-slate-700">
                  Chưa tìm thấy thiết bị mở cổng {Number(port) || 5555}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Nếu Tivi nhà bạn dùng cổng khác hoặc chưa hiện khi quét, hãy
                  chuyển sang mục <strong>Nhập IP trực tiếp</strong> và điền IP
                  xem trong phần Cài đặt mạng trên Tivi.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Manual IP + Port Form */}
        {method === "manual" && (
          <form
            onSubmit={(e) => void handleManualSubmit(e)}
            className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5"
          >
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
                placeholder="192.168.1.xxx"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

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
                onChange={(e) => setPort(e.target.value.replace(/\D/g, ""))}
                placeholder="5555"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="tv-custom-name"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Tên gợi nhớ (tùy chọn)
              </label>
              <input
                id="tv-custom-name"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Tivi Phòng Khách"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="sm:col-span-3 flex items-center justify-end gap-3 pt-1">
              <button
                type="submit"
                disabled={isConnecting || !ip.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {isConnecting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>
                  {isConnecting ? "Đang kết nối tới Tivi..." : "Kết nối Tivi"}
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
                  Bật Gỡ lỗi USB / Gỡ lỗi qua mạng (ADB)
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Quay lại <strong>Tùy chọn nhà phát triển</strong> và bật{" "}
                  <strong>Gỡ lỗi USB</strong> hoặc{" "}
                  <strong>Gỡ lỗi không dây</strong>. Xem IP của Tivi trong{" "}
                  <strong>Cài đặt &gt; Mạng &amp; Internet</strong>.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 shrink-0">
                03.
              </span>
              <div>
                <p className="font-medium text-slate-900">
                  Chấp nhận kết nối trên màn hình Tivi
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nhìn lên Tivi và tích chọn &ldquo;Luôn cho phép từ thiết bị
                  này&rdquo; rồi bấm OK.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
};
