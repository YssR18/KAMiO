package com.daftar.almabiat;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.location.LocationManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.OutputStream;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Bluetooth printing for the printer screen, built the way the KARNI app prints (it prints reliably on cheap thermal printers):
 *  - the phone's PAIRED devices are listed (no scan needed: pair the printer once in the phone's Bluetooth settings),
 *  - print() opens one RFCOMM/SPP socket, writes the bytes in 1 KB pieces, WAITS for the printer to empty its buffer, then closes,
 *  - an optional background scan of nearby devices never blocks anything and always ends.
 * Permissions are asked up front: "Nearby devices" on Android 12+ (connect only for printing, scan too for the nearby search),
 * location on Android 11 and older (only for the nearby search).
 */
@CapacitorPlugin(
    name = "PairedDevices",
    permissions = {
        @Permission(alias = "connect31", strings = { Manifest.permission.BLUETOOTH_CONNECT }),
        @Permission(alias = "scan31", strings = { Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN }),
        @Permission(alias = "scanLegacy", strings = { Manifest.permission.ACCESS_FINE_LOCATION })
    }
)
public class PairedDevicesPlugin extends Plugin {

    private final Handler handler = new Handler(Looper.getMainLooper());
    private BroadcastReceiver receiver;
    private PluginCall discoverCall;
    private Map<String, JSObject> found;
    private Runnable stopTask;
    private Runnable forceTask;

    private static final Object PRINT_LOCK = new Object();
    private static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");

    /** The permission alias a call needs, or null when Android needs no runtime permission for it. */
    private String alias(boolean scan) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) return scan ? "scan31" : "connect31";
        return scan ? "scanLegacy" : null;
    }

    private boolean granted(boolean scan) {
        String a = alias(scan);
        return a == null || getPermissionState(a) == PermissionState.GRANTED;
    }

    private BluetoothAdapter adapter() {
        return BluetoothAdapter.getDefaultAdapter();
    }

    /** Asks for the permission when needed (the call's method then runs again from permissionCallback). */
    private boolean ensurePermission(PluginCall call, boolean scan) {
        if (granted(scan)) return true;
        requestPermissionForAlias(alias(scan), call, "permissionCallback");
        return false;
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        if (call == null) return;
        switch (call.getMethodName()) {
            case "discover":
                if (!granted(true)) {
                    call.reject("Bluetooth permission denied");
                    return;
                }
                discover(call);
                break;
            case "print":
                if (!granted(false)) {
                    call.reject("Bluetooth permission denied");
                    return;
                }
                print(call);
                break;
            default:
                if (!granted(false)) {
                    call.reject("Bluetooth permission denied");
                    return;
                }
                list(call);
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        BluetoothAdapter a = adapter();
        JSObject r = new JSObject();
        r.put("supported", a != null);
        r.put("enabled", a != null && a.isEnabled());
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("granted", granted(false));
        boolean locationOn = true;
        try {
            LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
            if (lm != null) {
                locationOn = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? lm.isLocationEnabled()
                    : lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
            }
        } catch (Exception ignored) {
        }
        r.put("locationOn", locationOn);
        call.resolve(r);
    }

    @PluginMethod
    public void list(PluginCall call) {
        if (!ensurePermission(call, false)) return;
        BluetoothAdapter a = adapter();
        if (a == null) {
            call.reject("Bluetooth not supported");
            return;
        }
        JSArray devices = new JSArray();
        try {
            for (BluetoothDevice d : a.getBondedDevices()) devices.put(describe(d, null));
        } catch (SecurityException e) {
            call.reject("Bluetooth permission denied");
            return;
        }
        JSObject result = new JSObject();
        result.put("devices", devices);
        call.resolve(result);
    }

    @SuppressLint("MissingPermission")
    private JSObject describe(BluetoothDevice d, String nameFromIntent) {
        JSObject o = new JSObject();
        String name = nameFromIntent;
        int major = -1;
        try {
            if (name == null) name = d.getName();
            BluetoothClass c = d.getBluetoothClass();
            if (c != null) major = c.getMajorDeviceClass();
        } catch (SecurityException ignored) {
        }
        o.put("name", name);
        o.put("address", d.getAddress());
        o.put("deviceClass", major);
        return o;
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void discover(PluginCall call) {
        if (!ensurePermission(call, true)) return;
        BluetoothAdapter a = adapter();
        JSObject empty = new JSObject();
        empty.put("devices", new JSArray());
        if (a == null || !a.isEnabled()) {
            empty.put("error", a == null ? "unsupported" : "disabled");
            call.resolve(empty);
            return;
        }
        finishDiscovery(); // a scan from an earlier call is over now

        final int duration = Math.max(3000, Math.min(30000, call.getInt("duration", 10000)));
        discoverCall = call;
        found = new LinkedHashMap<>();
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String action = intent.getAction();
                if (BluetoothDevice.ACTION_FOUND.equals(action)) {
                    BluetoothDevice d = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                    if (d == null || d.getAddress() == null || found == null || found.containsKey(d.getAddress())) return;
                    JSObject o = describe(d, intent.getStringExtra(BluetoothDevice.EXTRA_NAME));
                    found.put(d.getAddress(), o);
                    notifyListeners("found", o);
                } else if (BluetoothAdapter.ACTION_DISCOVERY_FINISHED.equals(action)) {
                    finishDiscovery();
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(BluetoothDevice.ACTION_FOUND);
        filter.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                getContext().registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED);
            } else {
                getContext().registerReceiver(receiver, filter);
            }
        } catch (Exception e) {
            receiver = null;
            discoverCall = null;
            empty.put("error", "failed");
            call.resolve(empty);
            return;
        }

        boolean started = false;
        try {
            if (a.isDiscovering()) a.cancelDiscovery();
            started = a.startDiscovery();
        } catch (SecurityException e) {
            started = false;
        }
        if (!started) {
            finishDiscovery("failed");
            return;
        }
        // Stop after the wanted time; if Android never reports the end, answer anyway a little later.
        stopTask = () -> {
            try {
                BluetoothAdapter b = adapter();
                if (b != null && b.isDiscovering()) b.cancelDiscovery();
            } catch (SecurityException ignored) {
            }
        };
        forceTask = () -> finishDiscovery();
        handler.postDelayed(stopTask, duration);
        handler.postDelayed(forceTask, duration + 3000);
    }

    /**
     * Prints raw bytes (ESC/POS for receipts, TSPL for labels) on a paired printer: the KARNI app's method, unchanged.
     * Options: address (MAC), data (base64). Answers when the printer has had time to print everything.
     */
    @SuppressLint("MissingPermission")
    @PluginMethod
    public void print(final PluginCall call) {
        if (!ensurePermission(call, false)) return;
        final String address = call.getString("address");
        final String b64 = call.getString("data");
        if (address == null || address.isEmpty() || b64 == null || b64.isEmpty()) {
            call.reject("No printer or no data");
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                synchronized (PRINT_LOCK) {
                    BluetoothSocket sock = null;
                    try {
                        BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
                        if (ad == null) {
                            call.reject("Bluetooth not supported");
                            return;
                        }
                        if (!ad.isEnabled()) {
                            call.reject("Bluetooth disabled");
                            return;
                        }
                        BluetoothDevice dev = ad.getRemoteDevice(address);
                        try { ad.cancelDiscovery(); } catch (Exception ce) { }
                        try {
                            sock = dev.createRfcommSocketToServiceRecord(SPP);
                            sock.connect();
                        } catch (Exception e1) {
                            try { if (sock != null) sock.close(); } catch (Exception e2) { }
                            sock = dev.createInsecureRfcommSocketToServiceRecord(SPP);
                            sock.connect();
                        }
                        OutputStream os = sock.getOutputStream();
                        byte[] data = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
                        int off = 0;
                        while (off < data.length) {
                            int n = Math.min(1024, data.length - off);
                            os.write(data, off, n);
                            off += n;
                            Thread.sleep(25);
                        }
                        os.flush();
                        // let the printer print what is in its buffer before the link is closed (an early close cuts the end off)
                        Thread.sleep(Math.min(6000, 1500 + data.length / 12));
                        call.resolve();
                    } catch (Exception e) {
                        call.reject("ERR " + e.getMessage());
                    } finally {
                        try { if (sock != null) sock.close(); } catch (Exception e3) { }
                    }
                }
            }
        }, "kamio-print").start();
    }

    @PluginMethod
    public void stopDiscovery(PluginCall call) {
        finishDiscovery();
        call.resolve();
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Cannot open settings");
        }
    }

    private void finishDiscovery() {
        finishDiscovery(null);
    }

    /** Ends the running scan (if any) and answers the waiting call with everything found so far. */
    @SuppressLint("MissingPermission")
    private synchronized void finishDiscovery(String error) {
        if (stopTask != null) handler.removeCallbacks(stopTask);
        if (forceTask != null) handler.removeCallbacks(forceTask);
        stopTask = null;
        forceTask = null;
        if (receiver != null) {
            try {
                getContext().unregisterReceiver(receiver);
            } catch (Exception ignored) {
            }
            receiver = null;
            try {
                BluetoothAdapter a = adapter();
                if (a != null && a.isDiscovering()) a.cancelDiscovery();
            } catch (SecurityException ignored) {
            }
        }
        PluginCall call = discoverCall;
        discoverCall = null;
        if (call != null) {
            JSArray devices = new JSArray();
            if (found != null) for (JSObject o : found.values()) devices.put(o);
            JSObject r = new JSObject();
            r.put("devices", devices);
            if (error != null) r.put("error", error);
            call.resolve(r);
        }
        found = null;
    }

    @Override
    protected void handleOnDestroy() {
        finishDiscovery();
    }
}
