package com.daftar.almabiat;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.annotation.RequiresApi;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.IOException;
import java.io.OutputStream;

/**
 * Saves a file into the phone's public Downloads folder (Downloads/KAMiO/Backups), where the person can find it in any file manager.
 * Uses MediaStore, so no storage permission is needed (Android 10 and newer). On older phones it rejects and the app
 * falls back to the share sheet.
 */
@CapacitorPlugin(name = "KamioFiles")
public class KamioFilesPlugin extends Plugin {

    @PluginMethod
    public void saveToDownloads(final PluginCall call) {
        final String name = call.getString("name");
        final String data = call.getString("data");
        final String folder = call.getString("folder", "KAMiO");
        final String mime = call.getString("mime", "application/octet-stream");
        if (name == null || name.isEmpty() || data == null) {
            call.reject("missing name or data");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("unsupported");
            return;
        }
        new Thread(() -> {
            try {
                call.resolve(write(name, Base64.decode(data, Base64.DEFAULT), folder, mime));
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "failed" : e.getMessage());
            }
        }, "kamio-save").start();
    }

    @RequiresApi(api = Build.VERSION_CODES.Q)
    private JSObject write(String name, byte[] bytes, String folder, String mime) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + folder);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("could not create the file");
        try {
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new IOException("could not open the file");
                out.write(bytes);
                out.flush();
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
        } catch (IOException e) {
            resolver.delete(uri, null, null);
            throw e;
        }
        JSObject result = new JSObject();
        result.put("uri", uri.toString());
        result.put("path", Environment.DIRECTORY_DOWNLOADS + "/" + folder + "/" + name);
        return result;
    }
}
