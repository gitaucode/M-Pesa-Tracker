package com.mpesatracker.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.util.Log;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.Calendar;

/**
 * SmsReaderPlugin — Capacitor plugin that reads M-Pesa SMS messages
 * from the Android SMS content provider.
 *
 * Permissions required:
 *   android.permission.READ_SMS
 */
@CapacitorPlugin(
    name = "SmsReader",
    permissions = {
        @Permission(
            alias = "readSms",
            strings = { Manifest.permission.READ_SMS }
        )
    }
)
public class SmsReaderPlugin extends Plugin {

    private static final String TAG = "SmsReaderPlugin";
    private static final String MPESA_SENDER = "MPESA";

    // ── Request SMS permission ────────────────────────────
    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (ContextCompat.checkSelfPermission(
                getContext(), Manifest.permission.READ_SMS)
                == PackageManager.PERMISSION_GRANTED) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
        } else {
            requestPermissionForAlias("readSms", call, "handlePermissionResult");
        }
    }

    @PermissionCallback
    private void handlePermissionResult(PluginCall call) {
        JSObject result = new JSObject();
        boolean granted = ContextCompat.checkSelfPermission(
                getContext(), Manifest.permission.READ_SMS)
                == PackageManager.PERMISSION_GRANTED;
        result.put("granted", granted);
        call.resolve(result);
    }

    // ── Read M-Pesa SMS messages ──────────────────────────
    @PluginMethod
    public void readMpesaSms(PluginCall call) {
        // Check permission first
        if (ContextCompat.checkSelfPermission(
                getContext(), Manifest.permission.READ_SMS)
                != PackageManager.PERMISSION_GRANTED) {
            call.reject("READ_SMS permission not granted");
            return;
        }

        int months = call.getInt("months", 12);
        long afterMs = call.getLong("after", 0L);

        try {
            JSArray messages = queryMpesaSms(months, afterMs);
            JSObject result  = new JSObject();
            result.put("messages", messages);
            result.put("count", messages.length());
            call.resolve(result);
        } catch (Exception e) {
            Log.e(TAG, "Error reading SMS", e);
            call.reject("Error reading SMS: " + e.getMessage());
        }
    }

    // ── SMS Content Provider Query ────────────────────────
    private JSArray queryMpesaSms(int monthsBack, long afterMs) throws Exception {
        JSArray results = new JSArray();

        // Calculate cutoff date (N months ago)
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.MONTH, -monthsBack);
        long cutoffMs = afterMs > 0 ? afterMs : cal.getTimeInMillis();

        Uri smsUri    = Uri.parse("content://sms/inbox");
        String[] proj = { "address", "body", "date" };

        // Sender IDs vary by device/SIM (for example MPESA, M-PESA, or MPESA-SAF).
        // Query the date window and normalize sender IDs in Java instead of relying
        // on an exact, case-sensitive provider comparison.
        String sel  = "(address LIKE ? OR address LIKE ?) AND date >= ?";
        String[] selArgs = { "%MPESA%", "%M-PESA%", String.valueOf(cutoffMs) };
        String orderBy = "date DESC";

        Cursor cursor = getContext().getContentResolver().query(
                smsUri, proj, sel, selArgs, orderBy);

        if (cursor == null) {
            Log.w(TAG, "SMS cursor is null — no messages returned");
            return results;
        }

        try {
            int idxAddr = cursor.getColumnIndexOrThrow("address");
            int idxBody = cursor.getColumnIndexOrThrow("body");
            int idxDate = cursor.getColumnIndexOrThrow("date");

            while (cursor.moveToNext()) {
                String address = cursor.getString(idxAddr);
                String normalizedAddress = address == null
                        ? ""
                        : address.toUpperCase().replaceAll("[^A-Z0-9]", "");
                if (!normalizedAddress.contains(MPESA_SENDER)) {
                    continue;
                }
                JSObject msg = new JSObject();
                msg.put("address", address);
                msg.put("body",    cursor.getString(idxBody));
                msg.put("date",    cursor.getLong(idxDate));
                results.put(msg);
            }
        } finally {
            cursor.close();
        }

        Log.i(TAG, "Found " + results.length() + " M-Pesa messages");
        return results;
    }

    // ── Get SMS count ─────────────────────────────────────
    @PluginMethod
    public void getMpesaSmsCount(PluginCall call) {
        if (ContextCompat.checkSelfPermission(
                getContext(), Manifest.permission.READ_SMS)
                != PackageManager.PERMISSION_GRANTED) {
            JSObject r = new JSObject();
            r.put("count", 0);
            r.put("permissionRequired", true);
            call.resolve(r);
            return;
        }
        try {
            JSArray msgs = queryMpesaSms(24, 0); // last 24 months
            JSObject r = new JSObject();
            r.put("count", msgs.length());
            r.put("permissionRequired", false);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Error counting SMS: " + e.getMessage());
        }
    }
}
