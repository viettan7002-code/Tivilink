import dotenv from "dotenv";
dotenv.config();

import express from "express";
import path from "path";
import net from "net";
import { execFile } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_GEMINI_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function checkLocalAdb(): Promise<boolean> {
  try {
    await execFileAsync("adb", ["version"], { timeout: 1500 });
    return true;
  } catch {
    return false;
  }
}

function isValidHostPort(ip: string, port: number): boolean {
  const ipRegex =
    /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
  const hostRegex = /^[a-zA-Z0-9.-]{1,128}$/;
  return (ipRegex.test(ip) || hostRegex.test(ip)) && Number.isInteger(port) && port >= 1 && port <= 65535;
}

function checkTcpPort(ip: string, port: number, timeoutMs = 1500): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const done = (ok: boolean) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(ok);
      }
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
    socket.connect(port, ip);
  });
}

interface InstalledAppInput {
  name: string;
  packageName: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  // Allow Capacitor APK WebView origin to reach voice endpoints
  app.use("/api/voice", (req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get("/api/health", async (_req, res) => {
    const adbAvailable = await checkLocalAdb();
    res.json({
      ok: true,
      adbAvailable,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Transcribe Vietnamese audio recording via Gemini
  app.post("/api/voice/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64 || typeof audioBase64 !== "string") {
        res.status(400).json({ error: "Thiếu dữ liệu âm thanh để nhận diện." });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || "audio/webm",
                data: audioBase64,
              },
            },
            {
              text: "Chép lại chính xác câu lệnh giọng nói tiếng Việt điều khiển Tivi. Chỉ trả về văn bản lời nói, không thêm giải thích.",
            },
          ],
        },
      });

      const transcript = (response.text ?? "").trim();
      res.json({ transcript });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "MISSING_GEMINI_API_KEY") {
        res.status(503).json({
          error:
            "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong phần Secrets.",
        });
        return;
      }
      res.status(500).json({
        error: "Không thể nhận diện giọng nói lúc này. Vui lòng thử lại.",
        details: message,
      });
    }
  });

  // Parse Vietnamese natural speech into structured TV actions via Gemini
  app.post("/api/voice/parse", async (req, res) => {
    try {
      const { text, deviceName, installedApps } = req.body as {
        text?: string;
        deviceName?: string;
        installedApps?: InstalledAppInput[];
      };

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Vui lòng nói hoặc nhập câu lệnh điều khiển." });
        return;
      }

      const ai = getAiClient();
      const appsContext = (installedApps ?? [])
        .map((a) => `${a.name} (${a.packageName})`)
        .join(", ");

      const systemInstruction = `Bạn là bộ xử lý lệnh giọng nói thông minh cho ứng dụng điều khiển Android TV tên là TiviLink.
Người dùng đang điều khiển thiết bị: "${deviceName || "Tivi Phòng Khách"}".
Danh sách ứng dụng đã cài trên Tivi: ${appsContext || "YouTube (com.google.android.youtube.tv), Netflix (com.netflix.ninja), FPT Play (com.fptplay.activity), VieON (vn.vieon.tv), Spotify (com.spotify.tv.android), VTVgo (vn.vtv.vtvgo), Cài đặt (com.android.tv.settings)"}.

Nhiệm vụ: Chuyển câu nói tự nhiên bằng tiếng Việt thành danh sách hành động ADB TV chính xác (1 hoặc nhiều bước tuần tự).

Các loại action.type hợp lệ:
- KEYEVENT: điều hướng/nút bấm. Giá trị value hợp lệ: KEYCODE_DPAD_UP, KEYCODE_DPAD_DOWN, KEYCODE_DPAD_LEFT, KEYCODE_DPAD_RIGHT, KEYCODE_DPAD_CENTER, KEYCODE_BACK, KEYCODE_HOME, KEYCODE_MENU, KEYCODE_MEDIA_PLAY_PAUSE, KEYCODE_MEDIA_NEXT, KEYCODE_MEDIA_PREVIOUS, KEYCODE_CHANNEL_UP, KEYCODE_CHANNEL_DOWN, KEYCODE_SEARCH.
- LAUNCH_APP: mở ứng dụng. Giá trị value là packageName khớp nhất từ danh sách ứng dụng (vd: com.google.android.youtube.tv).
- INPUT_TEXT: nhập chữ vào ô tìm kiếm trên Tivi. Giá trị value là chuỗi văn bản cần gõ (không gồm từ khóa thừa như "gõ chữ", "tìm kiếm").
- SET_VOLUME: điều chỉnh âm lượng. Giá trị value là "+2", "-2", "+5", "-5", hoặc số tuyệt đối "0".."100". Nếu người dùng nói "tăng âm lượng" chung chung dùng "+3", "giảm âm lượng" dùng "-3".
- MUTE_TOGGLE: bật/tắt tiếng. Giá trị value là "TOGGLE".
- TAKE_SCREENSHOT: chụp ảnh màn hình Tivi. Giá trị value là "CAPTURE".
- POWER_SLEEP: tắt màn hình / chế độ ngủ. Giá trị value là "SLEEP".
- POWER_REBOOT: khởi động lại Tivi. Giá trị value là "REBOOT".
- OPEN_URL: mở trang web hoặc tìm kiếm trên YouTube nếu người dùng yêu cầu tìm video cụ thể.

Quy tắc:
- Nếu câu nói là lệnh ghép (vd: "Mở YouTube và tìm nhạc bolero"), hãy tách thành 2 actions: [LAUNCH_APP, INPUT_TEXT].
- adbCommand phải là câu lệnh ADB hợp lệ tương ứng (vd: "adb shell input keyevent KEYCODE_HOME", "adb shell monkey -p com.google.android.youtube.tv 1").
- replyVi phải ngắn gọn, thân thiện, tự nhiên bằng tiếng Việt (tối đa 1 câu).
- Nếu câu nói hoàn toàn không liên quan đến điều khiển Tivi, đặt understood = false, actions = [], và replyVi giải thích lịch sự.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: text.trim(),
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              understood: { type: Type.BOOLEAN },
              replyVi: { type: Type.STRING },
              actions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    value: { type: Type.STRING },
                    adbCommand: { type: Type.STRING },
                    labelVi: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "MISSING_GEMINI_API_KEY") {
        res.status(503).json({
          error:
            "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong phần Secrets.",
        });
        return;
      }
      res.status(500).json({
        error: "Không thể phân tích câu lệnh giọng nói. Vui lòng thử lại.",
        details: message,
      });
    }
  });

  // Scan local subnet / adb devices when local ADB is available
  app.post("/api/adb/scan", async (req, res) => {
    const port = Number((req.body as { port?: number })?.port) || 5555;
    const adbAvailable = await checkLocalAdb();
    if (!adbAvailable) {
      res.json({
        supported: false,
        ips: [],
        error:
          "Trình duyệt web trên đám mây không thể quét mạng Wi-Fi ở nhà bạn. Hãy cài bản APK lên điện thoại cùng Wi-Fi với Tivi.",
      });
      return;
    }

    try {
      const { stdout } = await execFileAsync("adb", ["devices"], { timeout: 3000 });
      const ips = stdout
        .split(/\r?\n/)
        .slice(1)
        .map((line) => line.trim().split(/\s+/)[0] || "")
        .filter((id) => id.includes(":"))
        .map((id) => id.split(":")[0]);

      res.json({
        supported: true,
        ips: Array.from(new Set(ips)),
        subnet: `Port ${port}`,
      });
    } catch {
      res.json({ supported: true, ips: [] });
    }
  });

  // Probe & connect to real Android TV over LAN when local ADB is present
  app.post("/api/adb/connect", async (req, res) => {
    const { ip, port = 5555, pairingPort, pairingCode } = req.body as {
      ip?: string;
      port?: number;
      pairingPort?: number;
      pairingCode?: string;
    };

    if (!ip || !isValidHostPort(ip, Number(port))) {
      res.status(400).json({ error: "Địa chỉ IP hoặc cổng kết nối không hợp lệ." });
      return;
    }

    const adbAvailable = await checkLocalAdb();
    if (!adbAvailable) {
      res.status(503).json({
        connected: false,
        adbAvailable: false,
        mode: "studio_preview",
        error:
          "Không thể kết nối Tivi nội bộ từ máy chủ đám mây. Hãy cài ứng dụng APK lên điện thoại cùng mạng Wi-Fi với Tivi.",
      });
      return;
    }

    try {
      if (pairingPort && pairingCode) {
        if (!isValidHostPort(ip, Number(pairingPort)) || !/^\d{6}$/.test(pairingCode)) {
          res.status(400).json({ error: "Mã ghép nối 6 chữ số hoặc cổng không hợp lệ." });
          return;
        }
        await execFileAsync("adb", ["pair", `${ip}:${pairingPort}`, pairingCode], {
          timeout: 6000,
        });
      }

      const reachable = await checkTcpPort(ip, Number(port), 2000);
      if (!reachable) {
        res.status(404).json({
          connected: false,
          adbAvailable: true,
          error: `Không tìm thấy Tivi tại ${ip}:${port}. Hãy kiểm tra Gỡ lỗi mạng (ADB) trên Tivi đã bật chưa.`,
        });
        return;
      }

      const target = `${ip}:${port}`;
      const { stdout } = await execFileAsync("adb", ["connect", target], {
        timeout: 8000,
      });
      const ok = stdout.includes("connected") || stdout.includes("already");
      let model = "Android TV";
      let brand = "Android TV";
      let androidVersion = "Android TV";
      let resolution = "1920x1080";
      if (ok) {
        try {
          const [m, b, v, s] = await Promise.all([
            execFileAsync("adb", ["-s", target, "shell", "getprop", "ro.product.model"], { timeout: 3000 }),
            execFileAsync("adb", ["-s", target, "shell", "getprop", "ro.product.manufacturer"], { timeout: 3000 }),
            execFileAsync("adb", ["-s", target, "shell", "getprop", "ro.build.version.release"], { timeout: 3000 }),
            execFileAsync("adb", ["-s", target, "shell", "wm", "size"], { timeout: 3000 }),
          ]);
          model = m.stdout.trim() || model;
          brand = b.stdout.trim() || brand;
          androidVersion = v.stdout.trim() ? `Android TV ${v.stdout.trim()}` : androidVersion;
          resolution = s.stdout.replace("Physical size:", "").trim() || resolution;
        } catch {
          // Keep defaults if getprop is blocked before authorization
        }
      }
      res.json({
        connected: ok,
        adbAvailable: true,
        mode: "local_adb",
        model,
        brand,
        androidVersion,
        resolution,
        output: stdout.trim(),
      });
    } catch (err) {
      res.status(500).json({
        connected: false,
        adbAvailable: true,
        error: err instanceof Error ? err.message : "Lỗi kết nối ADB.",
      });
    }
  });

  app.post("/api/adb/packages", async (req, res) => {
    const { ip, port = 5555 } = req.body as { ip?: string; port?: number };
    if (!ip || !isValidHostPort(ip, Number(port)) || !(await checkLocalAdb())) {
      res.json({ packages: [] });
      return;
    }
    try {
      const { stdout } = await execFileAsync(
        "adb",
        ["-s", `${ip}:${port}`, "shell", "pm", "list", "packages", "-3"],
        { timeout: 6000 }
      );
      const packages = stdout
        .split(/\r?\n/)
        .map((l) => l.replace(/^package:/, "").trim())
        .filter(Boolean);
      res.json({ packages });
    } catch {
      res.json({ packages: [] });
    }
  });

  app.post("/api/adb/screencap", async (req, res) => {
    const { ip, port = 5555 } = req.body as { ip?: string; port?: number };
    if (!ip || !isValidHostPort(ip, Number(port)) || !(await checkLocalAdb())) {
      res.status(404).json({ error: "Không có cầu nối ADB cục bộ." });
      return;
    }
    try {
      const { stdout } = await execFileAsync(
        "adb",
        ["-s", `${ip}:${port}`, "exec-out", "screencap", "-p"],
        { encoding: "buffer", maxBuffer: 15 * 1024 * 1024, timeout: 8000 }
      );
      res.json({ base64: stdout.toString("base64") });
    } catch {
      res.status(500).json({ error: "Không thể chụp màn hình TV." });
    }
  });

  // Execute safe whitelisted ADB action when local ADB is connected
  app.post("/api/adb/exec", async (req, res) => {
    const { ip, port = 5555, actionType, value } = req.body as {
      ip?: string;
      port?: number;
      actionType?: string;
      value?: string;
    };

    if (!ip || !isValidHostPort(ip, Number(port))) {
      res.status(400).json({ error: "Địa chỉ thiết bị không hợp lệ." });
      return;
    }

    const adbAvailable = await checkLocalAdb();
    if (!adbAvailable) {
      res.json({ executedOnHardware: false, mode: "studio_preview" });
      return;
    }

    const target = `${ip}:${port}`;
    try {
      let args: string[] = [];
      if (actionType === "KEYEVENT" && value && /^[A-Z0-9_]+$/.test(value)) {
        args = ["-s", target, "shell", "input", "keyevent", value];
      } else if (actionType === "LAUNCH_APP" && value && /^[a-zA-Z0-9._]+$/.test(value)) {
        args = ["-s", target, "shell", "monkey", "-p", value, "-c", "android.intent.category.LAUNCHER", "1"];
      } else if (actionType === "FORCE_STOP" && value && /^[a-zA-Z0-9._]+$/.test(value)) {
        args = ["-s", target, "shell", "am", "force-stop", value];
      } else if (actionType === "DISABLE_APP" && value && /^[a-zA-Z0-9._]+$/.test(value)) {
        args = ["-s", target, "shell", "pm", "disable-user", "--user", "0", value];
      } else if (actionType === "ENABLE_APP" && value && /^[a-zA-Z0-9._]+$/.test(value)) {
        args = ["-s", target, "shell", "pm", "enable", value];
      } else if (actionType === "UNINSTALL_APP" && value && /^[a-zA-Z0-9._]+$/.test(value)) {
        args = ["-s", target, "shell", "pm", "uninstall", "--user", "0", value];
      } else if (actionType === "INPUT_TEXT" && value) {
        const sanitized = value.replace(/["'\\$`;&|<>]/g, " ").trim().replace(/\s+/g, "%s");
        args = ["-s", target, "shell", "input", "text", sanitized];
      } else if (actionType === "POWER_REBOOT") {
        args = ["-s", target, "reboot"];
      } else if (actionType === "POWER_SLEEP") {
        args = ["-s", target, "shell", "input", "keyevent", "KEYCODE_SLEEP"];
      } else if (actionType === "POWER_WAKE") {
        args = ["-s", target, "shell", "input", "keyevent", "KEYCODE_WAKEUP"];
      } else if (actionType === "MUTE_TOGGLE") {
        args = ["-s", target, "shell", "input", "keyevent", "KEYCODE_VOLUME_MUTE"];
      } else if (actionType === "CLEAR_CACHE") {
        args = ["-s", target, "shell", "pm", "trim-caches", "512M"];
      } else {
        res.json({ executedOnHardware: false, mode: "local_adb_unsupported_op" });
        return;
      }

      const { stdout } = await execFileAsync("adb", args, { timeout: 5000 });
      res.json({ executedOnHardware: true, output: stdout.trim() });
    } catch (err) {
      res.status(500).json({
        executedOnHardware: false,
        error: err instanceof Error ? err.message : "Thực thi lệnh ADB thất bại.",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TiviLink server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
