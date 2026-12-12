import React, { useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, Send, Volume2, VolumeX } from "lucide-react";
import { SAMPLE_VOICE_COMMANDS } from "../data/defaultTvProfiles";
import { ParsedTvAction, TvApp, TvDevice, VoiceHistoryEntry } from "../types/tv";
import {
  getVoiceApiBaseUrl,
  parseVietnameseVoiceOffline,
} from "../utils/localVoiceFallback";
import {
  isNativeAndroidApk,
  nativeSpeechRecognizeBridge,
} from "../utils/nativeAdb";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceControlPanelProps {
  device: TvDevice;
  apps: TvApp[];
  onExecuteActions: (
    transcript: string,
    replyVi: string,
    actions: ParsedTvAction[]
  ) => void;
  history: VoiceHistoryEntry[];
}

export const VoiceControlPanel: React.FC<VoiceControlPanelProps> = ({
  device,
  apps,
  onExecuteActions,
  history,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [manualCommand, setManualCommand] = useState("");
  const [speakFeedback, setSpeakFeedback] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [captureMode, setCaptureMode] = useState<
    "native_android" | "speech_api" | "audio_recorder"
  >(() => (isNativeAndroidApk() ? "native_android" : "speech_api"));

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (isNativeAndroidApk()) {
      setCaptureMode("native_android");
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setCaptureMode("audio_recorder");
    }
    return () => {
      recognitionRef.current?.stop();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const speakVietnamese = (text: string) => {
    if (
      !speakFeedback ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "vi-VN";
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis failures on unsupported environments
    }
  };

  const processCommandText = async (spokenText: string) => {
    const clean = spokenText.trim();
    if (!clean) return;

    setIsProcessing(true);
    setErrorMsg(null);
    const apiBase = getVoiceApiBaseUrl();

    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3000);

      const res = await fetch(`${apiBase}/api/voice/parse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: clean,
          deviceName: device.name,
          installedApps: apps
            .filter((a) => a.isEnabled)
            .map((a) => ({ name: a.name, packageName: a.packageName })),
        }),
      });
      window.clearTimeout(timer);

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok || !contentType.includes("application/json")) {
        throw new Error("API_UNAVAILABLE");
      }

      const data = (await res.json()) as {
        understood?: boolean;
        replyVi?: string;
        actions?: ParsedTvAction[];
      };

      const replyVi =
        data.replyVi || "Đã thực hiện yêu cầu của bạn trên Tivi.";
      const actions = Array.isArray(data.actions) ? data.actions : [];

      onExecuteActions(clean, replyVi, actions);
      speakVietnamese(replyVi);
    } catch {
      // Seamless local Vietnamese command parser (works 100% inside standalone APK)
      const fallback = parseVietnameseVoiceOffline(clean, apps);
      if (fallback.understood) {
        onExecuteActions(clean, fallback.replyVi, fallback.actions);
        speakVietnamese(fallback.replyVi);
      } else {
        setErrorMsg(fallback.replyVi);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const startNativeAndroidSpeech = async () => {
    setErrorMsg(null);
    setLiveTranscript("");
    setIsListening(true);
    try {
      const transcript = await nativeSpeechRecognizeBridge();
      setIsListening(false);
      if (transcript) {
        setLiveTranscript(transcript);
        await processCommandText(transcript);
      } else {
        setErrorMsg("Chưa nghe thấy giọng nói. Hãy bấm lại Micro và nói rõ.");
      }
    } catch (err) {
      setIsListening(false);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể mở nhận diện giọng nói trên điện thoại."
      );
    }
  };

  const startBrowserSpeechRecognition = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      void startMediaRecorderFallback();
      return;
    }

    setErrorMsg(null);
    setLiveTranscript("");
    const rec = new SpeechRec();
    rec.lang = "vi-VN";
    rec.interimResults = true;
    rec.continuous = false;

    let finalText = "";
    rec.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i++) {
        const resItem = event.results[i];
        combined += resItem[0].transcript;
        if (resItem.isFinal) {
          finalText = combined;
        }
      }
      setLiveTranscript(combined);
    };

    rec.onerror = (event) => {
      setIsListening(false);
      if (event.error === "not-allowed") {
        setErrorMsg(
          "Chưa được cấp quyền Micro. Hãy cho phép quyền Micro trong cài đặt."
        );
      } else if (event.error === "no-speech") {
        setErrorMsg("Chưa nghe thấy giọng nói. Hãy bấm lại Micro và nói rõ.");
      } else {
        setCaptureMode("audio_recorder");
        setErrorMsg(
          "Trình duyệt không hỗ trợ nhận diện trực tiếp, đã chuyển sang Ghi âm. Hãy bấm lại Micro để nói."
        );
      }
    };

    rec.onend = () => {
      setIsListening(false);
      const textToRun = (finalText || liveTranscript).trim();
      if (textToRun) {
        void processCommandText(textToRun);
      }
    };

    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const startMediaRecorderFallback = async () => {
    setErrorMsg(null);
    setLiveTranscript("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 400) {
          setErrorMsg("Đoạn ghi âm quá ngắn. Vui lòng nói lại.");
          return;
        }

        setIsProcessing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = String(reader.result || "");
              resolve(result.split(",")[1] || "");
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          const transRes = await fetch(
            `${getVoiceApiBaseUrl()}/api/voice/transcribe`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ audioBase64: base64, mimeType }),
            }
          );
          const contentType = transRes.headers.get("content-type") || "";
          if (!transRes.ok || !contentType.includes("application/json")) {
            throw new Error("Không thể kết nối máy chủ phiên âm.");
          }
          const transData = (await transRes.json()) as {
            transcript?: string;
            error?: string;
          };
          const transcript = (transData.transcript || "").trim();
          if (!transcript) {
            setErrorMsg("Không nghe rõ nội dung câu lệnh. Vui lòng thử lại.");
            setIsProcessing(false);
            return;
          }
          setLiveTranscript(transcript);
          await processCommandText(transcript);
        } catch (err) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Không thể nhận diện âm thanh lúc này."
          );
          setIsProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
    } catch {
      setErrorMsg(
        "Không thể truy cập Micro. Hãy kiểm tra quyền Micro hoặc nhập lệnh văn bản bên dưới."
      );
      setIsListening(false);
    }
  };

  const handleToggleMic = () => {
    if (captureMode === "native_android") {
      if (!isListening && !isProcessing) {
        void startNativeAndroidSpeech();
      }
      return;
    }

    if (isListening) {
      if (captureMode === "speech_api") {
        recognitionRef.current?.stop();
      } else {
        mediaRecorderRef.current?.stop();
      }
      setIsListening(false);
      return;
    }

    if (captureMode === "speech_api") {
      startBrowserSpeechRecognition();
    } else {
      void startMediaRecorderFallback();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCommand.trim() || isProcessing) return;
    const cmd = manualCommand.trim();
    setLiveTranscript(cmd);
    setManualCommand("");
    void processCommandText(cmd);
  };

  const latestEntry = history[0];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Điều khiển bằng giọng nói tiếng Việt
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ra lệnh cho {device.name} ·{" "}
            {captureMode === "native_android"
              ? "Micro Google Android"
              : captureMode === "speech_api"
              ? "Nhận diện trực tiếp"
              : "Ghi âm thông minh"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {captureMode !== "native_android" && (
            <button
              type="button"
              onClick={() =>
                setCaptureMode((m) =>
                  m === "speech_api" ? "audio_recorder" : "speech_api"
                )
              }
              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {captureMode === "speech_api"
                ? "Dùng Ghi âm AI"
                : "Dùng Micro nhanh"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setSpeakFeedback((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              speakFeedback
                ? "bg-blue-50 text-blue-700 border border-blue-200"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {speakFeedback ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>{speakFeedback ? "Đọc phản hồi" : "Im lặng"}</span>
          </button>
        </div>
      </div>

      {/* Main Voice Trigger + Natural Text Input */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <button
          type="button"
          onClick={handleToggleMic}
          disabled={isProcessing}
          className={`inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
            isListening
              ? "bg-red-600 hover:bg-red-700 text-white"
              : "bg-blue-600 hover:bg-blue-700 text-white"
          } disabled:opacity-50`}
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang hiểu lệnh...</span>
            </>
          ) : isListening ? (
            <>
              <MicOff className="w-4 h-4" />
              <span>
                {captureMode === "audio_recorder"
                  ? "Bấm để gửi lệnh"
                  : "Đang nghe..."}
              </span>
            </>
          ) : (
            <>
              <Mic className="w-4 h-4" />
              <span>Nói lệnh điều khiển</span>
            </>
          )}
        </button>

        <form onSubmit={handleManualSubmit} className="flex-1 flex gap-2">
          <input
            type="text"
            value={manualCommand}
            onChange={(e) => setManualCommand(e.target.value)}
            placeholder='Hoặc nhập lệnh: "Mở YouTube và tìm nhạc trẻ"'
            className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={isProcessing || !manualCommand.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>Thực thi</span>
          </button>
        </form>
      </div>

      {/* Live Transcript / Error / Reply */}
      {liveTranscript && (
        <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span>
            Bạn nói:{" "}
            <strong className="text-slate-900">
              &ldquo;{liveTranscript}&rdquo;
            </strong>
          </span>
          {latestEntry && latestEntry.transcript === liveTranscript && (
            <span className="text-blue-700 font-medium">
              {latestEntry.replyVi}
            </span>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
          {errorMsg}
        </div>
      )}

      {/* Quick Clickable Vietnamese Voice Prompts */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500 mr-1">Thử nhanh:</span>
        {SAMPLE_VOICE_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            type="button"
            disabled={isProcessing}
            onClick={() => {
              setLiveTranscript(cmd);
              void processCommandText(cmd);
            }}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            {cmd}
          </button>
        ))}
      </div>

      {/* Latest Executed ADB Commands */}
      {latestEntry && latestEntry.actions.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Lệnh vừa thực thi ({latestEntry.actions.length} bước)</span>
            <span className="tabular-nums">{latestEntry.timestamp}</span>
          </div>
          <div className="space-y-1">
            {latestEntry.actions.map((act, idx) => (
              <div
                key={`${latestEntry.id}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 px-3 py-1.5 rounded-lg"
              >
                <span className="font-medium text-slate-800">{act.labelVi}</span>
                <code className="font-mono text-[11px] text-slate-500 truncate max-w-full">
                  {act.adbCommand}
                </code>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
