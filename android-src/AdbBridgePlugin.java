package vn.tivilink.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import dadb.AdbShellResponse;
import dadb.Dadb;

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

        Dadb dadb = Dadb.create(ip, port);
        activeDadb = dadb;
        activeKey = targetKey;
        return dadb;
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
                AdbShellResponse sizeRes = dadb.shell("wm size");

                JSObject ret = new JSObject();
                ret.put("connected", true);
                ret.put("model", modelRes.getAllOutput().trim().isEmpty() ? "Android TV" : modelRes.getAllOutput().trim());
                ret.put("resolution", sizeRes.getAllOutput().trim().isEmpty() ? "1920x1080" : sizeRes.getAllOutput().trim());
                call.resolve(ret);
            } catch (Exception e) {
                activeDadb = null;
                activeKey = "";
                call.reject("Không thể kết nối tới " + ip + ":" + port + " (" + e.getMessage() + ")");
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
