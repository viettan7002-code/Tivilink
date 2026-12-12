package vn.tivilink.app;

import android.app.Activity;
import android.content.Intent;
import android.speech.RecognizerIntent;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import dadb.AdbKeyPair;
import dadb.AdbShellResponse;
import dadb.Dadb;
import dadb.InstallResult;

@CapacitorPlugin(name = "AdbBridge")
public class AdbBridgePlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private Dadb activeDadb = null;
    private String activeKey = "";

    private synchronized Dadb getOrConnect(String ip, int port) throws Exception {
        String targetKey = ip + ":" + port;
        if (activeDadb != null && targetKey.equals(activeKey)) {
            return activeDadb;
        }
        if (activeDadb != null) {
            try {
                activeDadb.close();
            } catch (Exception ignored) {
            }
            activeDadb = null;
        }

        File filesDir = getContext().getFilesDir();
        System.setProperty("user.home", filesDir.getAbsolutePath());
        File androidDir = new File(filesDir, ".android");
        if (!androidDir.exists()) {
            androidDir.mkdirs();
        }

        // Give user 25s on socketTimeout to accept "Allow USB debugging?" on TV screen
        AdbKeyPair keyPair = AdbKeyPair.readDefault();
        Dadb dadb = Dadb.create(ip, port, keyPair, 5000, 25000);
        activeDadb = dadb;
        activeKey = targetKey;
        return dadb;
    }

    private String findLocalWifiIpv4() {
        try {
            List<NetworkInterface> interfaces = Collections.list(NetworkInterface.getNetworkInterfaces());
            for (NetworkInterface nif : interfaces) {
                if (!nif.isUp() || nif.isLoopback() || nif.isVirtual()) continue;
                List<InetAddress> addrs = Collections.list(nif.getInetAddresses());
                for (InetAddress addr : addrs) {
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress() && addr.isSiteLocalAddress()) {
                        return addr.getHostAddress();
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    @PluginMethod
    public void scanLan(PluginCall call) {
        Integer portObj = call.getInt("port", 5555);
        int port = portObj != null ? portObj : 5555;

        executor.execute(() -> {
            String localIp = findLocalWifiIpv4();
            if (localIp == null || !localIp.contains(".")) {
                call.reject("Không xác định được mạng Wi-Fi nội bộ của điện thoại.");
                return;
            }
            int lastDot = localIp.lastIndexOf('.');
            String prefix = localIp.substring(0, lastDot + 1);

            ExecutorService pool = Executors.newFixedThreadPool(32);
            List<Callable<String>> tasks = new ArrayList<>();
            for (int i = 1; i <= 254; i++) {
                final String candidate = prefix + i;
                if (candidate.equals(localIp)) continue;
                tasks.add(() -> {
                    try (Socket socket = new Socket()) {
                        socket.connect(new InetSocketAddress(candidate, port), 260);
                        return candidate;
                    } catch (Exception e) {
                        return null;
                    }
                });
            }

            JSArray foundIps = new JSArray();
            try {
                List<Future<String>> futures = pool.invokeAll(tasks);
                for (Future<String> f : futures) {
                    String hit = f.get();
                    if (hit != null) {
                        foundIps.put(hit);
                    }
                }
            } catch (Exception e) {
                pool.shutdownNow();
                call.reject("Lỗi khi quét mạng Wi-Fi: " + e.getMessage());
                return;
            }
            pool.shutdown();

            JSObject ret = new JSObject();
            ret.put("localIp", localIp);
            ret.put("subnet", prefix + "0/24");
            ret.put("ips", foundIps);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void connect(PluginCall call) {
        String ip = call.getString("ip", "");
        Integer portObj = call.getInt("port", 5555);
        int port = portObj != null ? portObj : 5555;

        if (ip == null || ip.trim().isEmpty()) {
            call.reject("Địa chỉ IP không hợp lệ.");
            return;
        }

        executor.execute(() -> {
            try {
                Dadb dadb = getOrConnect(ip.trim(), port);
                AdbShellResponse modelRes = dadb.shell("getprop ro.product.model");
                AdbShellResponse brandRes = dadb.shell("getprop ro.product.manufacturer");
                AdbShellResponse verRes = dadb.shell("getprop ro.build.version.release");
                AdbShellResponse sizeRes = dadb.shell("wm size");

                String model = modelRes.getAllOutput().trim();
                String brand = brandRes.getAllOutput().trim();
                String androidVer = verRes.getAllOutput().trim();
                String size = sizeRes.getAllOutput().trim().replace("Physical size:", "").trim();

                JSObject ret = new JSObject();
                ret.put("connected", true);
                ret.put("model", model.isEmpty() ? "Android TV" : model);
                ret.put("brand", brand.isEmpty() ? "Android TV" : brand);
                ret.put("androidVersion", androidVer.isEmpty() ? "Android TV" : "Android TV " + androidVer);
                ret.put("resolution", size.isEmpty() ? "1920x1080" : size);
                call.resolve(ret);
            } catch (Exception e) {
                activeDadb = null;
                activeKey = "";
                call.reject("Không thể kết nối tới " + ip + ":" + port + ". Hãy kiểm tra TV đã bật Gỡ lỗi ADB qua mạng và bấm Cho phép trên màn hình TV. (" + e.getMessage() + ")");
            }
        });
    }

    @PluginMethod
    public void shell(PluginCall call) {
        String ip = call.getString("ip", "");
        Integer portObj = call.getInt("port", 5555);
        int port = portObj != null ? portObj : 5555;
        String command = call.getString("command", "");

        if (ip == null || ip.trim().isEmpty() || command == null || command.trim().isEmpty()) {
            call.reject("Thiếu địa chỉ IP hoặc lệnh ADB.");
            return;
        }

        executor.execute(() -> {
            try {
                Dadb dadb = getOrConnect(ip.trim(), port);
                AdbShellResponse res = dadb.shell(command.trim());
                JSObject ret = new JSObject();
                ret.put("ok", res.getExitCode() == 0);
                ret.put("exitCode", res.getExitCode());
                ret.put("output", res.getAllOutput().trim());
                call.resolve(ret);
            } catch (Exception e) {
                activeDadb = null;
                activeKey = "";
                call.reject("Thực thi lệnh ADB thất bại: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void captureScreen(PluginCall call) {
        String ip = call.getString("ip", "");
        Integer portObj = call.getInt("port", 5555);
        int port = portObj != null ? portObj : 5555;

        executor.execute(() -> {
            try {
                Dadb dadb = getOrConnect(ip.trim(), port);
                AdbShellResponse res = dadb.shell("screencap -p | base64");
                String b64 = res.getAllOutput().replaceAll("\\s+", "");
                if (b64.isEmpty()) {
                    call.reject("Tivi không trả về dữ liệu ảnh chụp màn hình.");
                    return;
                }
                JSObject ret = new JSObject();
                ret.put("base64", b64);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Không thể chụp màn hình TV: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void installApkBase64(PluginCall call) {
        String ip = call.getString("ip", "");
        Integer portObj = call.getInt("port", 5555);
        int port = portObj != null ? portObj : 5555;
        String fileName = call.getString("fileName", "app.apk");
        String base64 = call.getString("base64", "");

        if (base64 == null || base64.isEmpty()) {
            call.reject("Thiếu dữ liệu tệp APK.");
            return;
        }

        executor.execute(() -> {
            File tmp = null;
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                tmp = new File(getContext().getCacheDir(), "sideload_" + System.currentTimeMillis() + ".apk");
                try (FileOutputStream fos = new FileOutputStream(tmp)) {
                    fos.write(bytes);
                }
                Dadb dadb = getOrConnect(ip.trim(), port);
                InstallResult res = dadb.install(tmp);
                if (res instanceof InstallResult.Failure) {
                    call.reject("Cài đặt APK thất bại: " + ((InstallResult.Failure) res).getReason());
                    return;
                }
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("fileName", fileName);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Lỗi khi cài đặt APK: " + e.getMessage());
            } finally {
                if (tmp != null && tmp.exists()) {
                    tmp.delete();
                }
            }
        });
    }

    @PluginMethod
    public void pushFileBase64(PluginCall call) {
        String ip = call.getString("ip", "");
        Integer portObj = call.getInt("port", 5555);
        int port = portObj != null ? portObj : 5555;
        String fileName = call.getString("fileName", "file.bin");
        String base64 = call.getString("base64", "");

        if (base64 == null || base64.isEmpty()) {
            call.reject("Thiếu dữ liệu tệp.");
            return;
        }

        executor.execute(() -> {
            File tmp = null;
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                String safeName = fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
                tmp = new File(getContext().getCacheDir(), "push_" + System.currentTimeMillis() + "_" + safeName);
                try (FileOutputStream fos = new FileOutputStream(tmp)) {
                    fos.write(bytes);
                }
                Dadb dadb = getOrConnect(ip.trim(), port);
                String remotePath = "/sdcard/Download/" + safeName;
                dadb.push(tmp, remotePath, 420, System.currentTimeMillis());

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("path", remotePath);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Lỗi khi gửi tệp sang TV: " + e.getMessage());
            } finally {
                if (tmp != null && tmp.exists()) {
                    tmp.delete();
                }
            }
        });
    }

    @PluginMethod
    public void speechRecognize(PluginCall call) {
        try {
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "vi-VN");
            intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Nói lệnh điều khiển Tivi...");
            startActivityForResult(call, intent, "handleSpeechResult");
        } catch (Exception e) {
            call.reject("Thiết bị chưa cài dịch vụ nhận diện giọng nói Google: " + e.getMessage());
        }
    }

    @ActivityCallback
    private void handleSpeechResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (matches != null && !matches.isEmpty()) {
                JSObject ret = new JSObject();
                ret.put("transcript", matches.get(0));
                call.resolve(ret);
                return;
            }
        }
        call.reject("Không nghe rõ câu lệnh giọng nói.");
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        executor.execute(() -> {
            if (activeDadb != null) {
                try {
                    activeDadb.close();
                } catch (Exception ignored) {
                }
                activeDadb = null;
                activeKey = "";
            }
            JSObject ret = new JSObject();
            ret.put("disconnected", true);
            call.resolve(ret);
        });
    }
}
