import React, { useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Delete,
  Home,
  Menu,
  Pause,
  Play,
  Power,
  Send,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";

interface RemoteControlPadProps {
  disabled: boolean;
  isAsleep: boolean;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  onKeyEvent: (keycode: string, labelVi: string) => void;
  onVolumeDelta: (delta: number) => void;
  onVolumeSet: (value: number) => void;
  onMuteToggle: () => void;
  onPowerToggle: () => void;
  onSendText: (text: string) => void;
  onClearText: () => void;
}

export const RemoteControlPad: React.FC<RemoteControlPadProps> = ({
  disabled,
  isAsleep,
  isPlaying,
  volume,
  muted,
  onKeyEvent,
  onVolumeDelta,
  onVolumeSet,
  onMuteToggle,
  onPowerToggle,
  onSendText,
  onClearText,
}) => {
  const [textInput, setTextInput] = useState("");

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || disabled) return;
    onSendText(textInput.trim());
    setTextInput("");
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Điều khiển từ xa
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Phím bấm phản hồi tức thì · Hỗ trợ phím mũi tên bàn phím
          </p>
        </div>
        <button
          type="button"
          onClick={onPowerToggle}
          disabled={disabled}
          aria-label={isAsleep ? "Bật nguồn Tivi" : "Tắt màn hình Tivi"}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40 ${
            isAsleep
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-red-50 text-red-700 hover:bg-red-100 border border-red-200"
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          <span>{isAsleep ? "Bật TV" : "Ngủ"}</span>
        </button>
      </div>

      {/* Primary Navigation Row */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={disabled || isAsleep}
          onClick={() => onKeyEvent("KEYCODE_BACK", "Quay lại")}
          className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 active:scale-[0.98] text-slate-800 text-xs font-medium transition-all cursor-pointer disabled:opacity-40"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
        <button
          type="button"
          disabled={disabled || isAsleep}
          onClick={() => onKeyEvent("KEYCODE_HOME", "Trang chủ")}
          className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 active:scale-[0.98] text-slate-800 text-xs font-medium transition-all cursor-pointer disabled:opacity-40"
        >
          <Home className="w-4 h-4" />
          <span>Trang chủ</span>
        </button>
        <button
          type="button"
          disabled={disabled || isAsleep}
          onClick={() => onKeyEvent("KEYCODE_MENU", "Mở Menu")}
          className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 active:scale-[0.98] text-slate-800 text-xs font-medium transition-all cursor-pointer disabled:opacity-40"
        >
          <Menu className="w-4 h-4" />
          <span>Menu</span>
        </button>
      </div>

      {/* Tactile D-Pad */}
      <div className="flex flex-col items-center py-1">
        <div className="grid grid-cols-3 gap-2 w-52">
          <div />
          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onKeyEvent("KEYCODE_DPAD_UP", "Di chuyển lên")}
            aria-label="Lên"
            className="h-12 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-800 transition-colors cursor-pointer disabled:opacity-40"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <div />

          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onKeyEvent("KEYCODE_DPAD_LEFT", "Di chuyển sang trái")}
            aria-label="Trái"
            className="h-12 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-800 transition-colors cursor-pointer disabled:opacity-40"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onKeyEvent("KEYCODE_DPAD_CENTER", "Chọn OK")}
            className="h-12 flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-sm font-semibold transition-all cursor-pointer disabled:opacity-40"
          >
            OK
          </button>

          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onKeyEvent("KEYCODE_DPAD_RIGHT", "Di chuyển sang phải")}
            aria-label="Phải"
            className="h-12 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-800 transition-colors cursor-pointer disabled:opacity-40"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div />
          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onKeyEvent("KEYCODE_DPAD_DOWN", "Di chuyển xuống")}
            aria-label="Xuống"
            className="h-12 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-800 transition-colors cursor-pointer disabled:opacity-40"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
          <div />
        </div>
      </div>

      {/* Volume & Channel Controls */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700">Âm lượng TV</span>
          <span className="font-mono tabular-nums text-slate-600">
            {muted ? "Đã tắt tiếng" : `${volume}%`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onVolumeDelta(-5)}
            aria-label="Giảm âm lượng"
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Volume1 className="w-4 h-4" />
          </button>

          <input
            type="range"
            min={0}
            max={100}
            value={muted ? 0 : volume}
            disabled={disabled || isAsleep}
            onChange={(e) => onVolumeSet(Number(e.target.value))}
            aria-label="Thanh âm lượng"
            className="flex-1 accent-blue-600 cursor-pointer"
          />

          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onVolumeDelta(5)}
            aria-label="Tăng âm lượng"
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Volume2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={onMuteToggle}
            aria-label="Tắt hoặc bật tiếng"
            className={`p-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-40 ${
              muted
                ? "bg-amber-50 border-amber-300 text-amber-800"
                : "bg-slate-100 border-transparent hover:bg-slate-200 text-slate-700"
            }`}
          >
            <VolumeX className="w-4 h-4" />
          </button>
        </div>

        {/* Media Playback + Channel */}
        <div className="grid grid-cols-5 gap-1.5 pt-1">
          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onKeyEvent("KEYCODE_CHANNEL_DOWN", "Lùi kênh")}
            className="py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 transition-colors cursor-pointer disabled:opacity-40"
          >
            CH -
          </button>
          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onKeyEvent("KEYCODE_MEDIA_PREVIOUS", "Bài trước")}
            aria-label="Bài trước"
            className="py-2 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer disabled:opacity-40"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() =>
              onKeyEvent(
                "KEYCODE_MEDIA_PLAY_PAUSE",
                isPlaying ? "Tạm dừng phát" : "Tiếp tục phát"
              )
            }
            aria-label="Phát hoặc tạm dừng"
            className="py-2 flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer disabled:opacity-40"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onKeyEvent("KEYCODE_MEDIA_NEXT", "Bài kế tiếp")}
            aria-label="Bài kế tiếp"
            className="py-2 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer disabled:opacity-40"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={() => onKeyEvent("KEYCODE_CHANNEL_UP", "Tăng kênh")}
            className="py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 transition-colors cursor-pointer disabled:opacity-40"
          >
            CH +
          </button>
        </div>
      </div>

      {/* Direct Keyboard Text Input */}
      <form
        onSubmit={handleSubmitText}
        className="space-y-2 pt-2 border-t border-slate-100"
      >
        <div className="flex items-center justify-between">
          <label
            htmlFor="tv-keyboard-input"
            className="text-xs font-medium text-slate-700"
          >
            Bàn phím nhập chữ lên Tivi
          </label>
          <button
            type="button"
            disabled={disabled || isAsleep}
            onClick={onClearText}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer disabled:opacity-40"
          >
            <Delete className="w-3.5 h-3.5" />
            <span>Xóa ô tìm</span>
          </button>
        </div>
        <div className="flex items-center gap-2">
          <input
            id="tv-keyboard-input"
            type="text"
            value={textInput}
            disabled={disabled || isAsleep}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Nhập tên phim, bài hát tiếng Việt..."
            className="flex-1 min-w-0 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={disabled || isAsleep || !textInput.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Gửi</span>
          </button>
        </div>
      </form>
    </div>
  );
};
