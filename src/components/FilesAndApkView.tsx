import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  FileArchive,
  FileImage,
  PackagePlus,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { TvFileItem } from "../types/tv";

interface FilesAndApkViewProps {
  deviceName: string;
  files: TvFileItem[];
  onUploadFile: (file: File, installImmediately: boolean) => void;
  onInstallExistingApk: (file: TvFileItem) => void;
  onDeleteFile: (id: string) => void;
}

export const FilesAndApkView: React.FC<FilesAndApkViewProps> = ({
  deviceName,
  files,
  onUploadFile,
  onInstallExistingApk,
  onDeleteFile,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [autoInstallApk, setAutoInstallApk] = useState(true);
  const [recentNotice, setRecentNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSelectedFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    Array.from(fileList).forEach((file) => {
      const isApk = file.name.toLowerCase().endsWith(".apk");
      onUploadFile(file, isApk && autoInstallApk);
      setRecentNotice(
        isApk && autoInstallApk
          ? `Đã gửi và cài đặt "${file.name}" lên ${deviceName}.`
          : `Đã chuyển tệp "${file.name}" vào thư mục /sdcard/Download/ trên Tivi.`
      );
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Truyền tệp & Cài đặt APK từ xa
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kéo thả tệp APK, video, hình ảnh hoặc phụ đề từ máy tính sang{" "}
            {deviceName} không cần USB
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoInstallApk}
            onChange={(e) => setAutoInstallApk(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
          <span>Tự động cài đặt ngay khi tải lên tệp .apk</span>
        </label>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleSelectedFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
          isDragging
            ? "border-blue-600 bg-blue-50/60"
            : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
        }`}
      >
        <UploadCloud className="w-9 h-9 text-slate-400 mx-auto mb-3" />
        <p className="text-sm font-medium text-slate-900">
          Kéo thả tệp .apk hoặc đa phương tiện vào đây
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Hỗ trợ cài đặt trực tiếp tệp Android TV APK, video MP4/MKV, hình ảnh
          JPG/PNG
        </p>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".apk,.mp4,.mkv,.jpg,.jpeg,.png,.srt,.zip"
          className="hidden"
          onChange={(e) => {
            handleSelectedFiles(e.target.files);
            e.target.value = "";
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="mt-4 px-4 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer"
        >
          Chọn tệp từ thiết bị của bạn
        </button>
      </div>

      {recentNotice && (
        <div className="flex items-center gap-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{recentNotice}</span>
        </div>
      )}

      {/* Existing Files Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Tệp trên bộ nhớ Tivi ({files.length})
          </h3>
          <span className="text-xs font-mono text-slate-500">
            /sdcard/Download/
          </span>
        </div>

        {files.length === 0 ? (
          <div className="py-10 text-center border border-slate-200 rounded-xl text-xs text-slate-500">
            Chưa có tệp nào trong thư mục tải xuống của Tivi.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Tên tệp</th>
                  <th className="py-2.5 px-3 hidden md:table-cell">Đường dẫn</th>
                  <th className="py-2.5 px-3 text-right">Kích thước</th>
                  <th className="py-2.5 px-3 hidden sm:table-cell">Thời gian</th>
                  <th className="py-2.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {files.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.kind === "apk" ? (
                          <FileArchive className="w-4 h-4 text-blue-600 shrink-0" />
                        ) : (
                          <FileImage className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                        <span className="font-medium text-slate-900 truncate max-w-[220px]">
                          {item.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs font-mono text-slate-500 hidden md:table-cell truncate max-w-[240px]">
                      {item.path}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-600 text-right whitespace-nowrap">
                      {item.sizeLabel}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500 hidden sm:table-cell whitespace-nowrap">
                      {item.addedAt}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {item.kind === "apk" && (
                          <button
                            type="button"
                            onClick={() => {
                              onInstallExistingApk(item);
                              setRecentNotice(
                                `Đang cài đặt "${item.name}" lên ${deviceName}...`
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                          >
                            <PackagePlus className="w-3.5 h-3.5" />
                            <span>Cài đặt</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteFile(item.id)}
                          aria-label={`Xóa ${item.name}`}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
