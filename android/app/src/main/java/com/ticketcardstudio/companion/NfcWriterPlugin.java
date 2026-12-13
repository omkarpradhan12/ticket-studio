package com.ticketcardstudio.companion;

import android.app.Activity;
import android.nfc.FormatException;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;

@CapacitorPlugin(name = "NfcWriter")
public class NfcWriterPlugin extends Plugin {
    private PluginCall pendingCall;

    private int readerFlags() {
        return NfcAdapter.FLAG_READER_NFC_A
            | NfcAdapter.FLAG_READER_NFC_B
            | NfcAdapter.FLAG_READER_NFC_F
            | NfcAdapter.FLAG_READER_NFC_V;
    }

    private void disableReaderModeSafely() {
        Activity activity = getActivity();
        if (activity == null) return;
        NfcAdapter adapter = NfcAdapter.getDefaultAdapter(activity);
        if (adapter == null) return;
        activity.runOnUiThread(() -> {
            try {
                adapter.disableReaderMode(activity);
            } catch (Exception ignored) {}
        });
    }

    @PluginMethod
    public void isSupported(PluginCall call) {
        NfcAdapter adapter = NfcAdapter.getDefaultAdapter(getContext());
        JSObject res = new JSObject();
        res.put("supported", adapter != null);
        res.put("enabled", adapter != null && adapter.isEnabled());
        call.resolve(res);
    }

    @PluginMethod
    public void writeUri(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || url.trim().isEmpty()) {
            call.reject("URL is empty.");
            return;
        }
        String cleanUrl = url.trim();
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable.");
            return;
        }
        NfcAdapter adapter = NfcAdapter.getDefaultAdapter(activity);
        if (adapter == null) {
            call.reject("This Android device does not have NFC hardware.");
            return;
        }
        if (!adapter.isEnabled()) {
            call.reject("NFC is turned off in Android settings. Enable NFC and try again.");
            return;
        }

        synchronized (this) {
            if (pendingCall != null) {
                pendingCall.reject("Superseded by a newer NFC write request.");
            }
            pendingCall = call;
        }

        activity.runOnUiThread(() -> adapter.enableReaderMode(activity, tag -> handleDiscoveredTag(tag, cleanUrl), readerFlags(), null));
    }

    private void handleDiscoveredTag(Tag tag, String url) {
        PluginCall active;
        synchronized (this) {
            active = pendingCall;
            pendingCall = null;
        }
        disableReaderModeSafely();
        if (active == null) return;

        try {
            NdefMessage message = new NdefMessage(new NdefRecord[]{ NdefRecord.createUri(url) });
            Ndef ndef = Ndef.get(tag);
            if (ndef != null) {
                ndef.connect();
                try {
                    if (!ndef.isWritable()) {
                        active.reject("NFC tag is write-protected / read-only.");
                        return;
                    }
                    int payloadSize = message.toByteArray().length;
                    if (ndef.getMaxSize() < payloadSize) {
                        active.reject("URL exceeds tag memory (" + ndef.getMaxSize() + " bytes max).");
                        return;
                    }
                    ndef.writeNdefMessage(message);
                } finally {
                    try {
                        ndef.close();
                    } catch (IOException ignored) {}
                }
            } else {
                NdefFormatable formatable = NdefFormatable.get(tag);
                if (formatable == null) {
                    active.reject("Tag is not NDEF compatible (expected NTAG213/215/216).");
                    return;
                }
                formatable.connect();
                try {
                    formatable.format(message);
                } finally {
                    try {
                        formatable.close();
                    } catch (IOException ignored) {}
                }
            }

            JSObject res = new JSObject();
            res.put("ok", true);
            res.put("url", url);
            active.resolve(res);
        } catch (IOException | FormatException | RuntimeException ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "NFC write failed. Hold card steady against phone.";
            active.reject(msg);
        }
    }

    @PluginMethod
    public void cancelWrite(PluginCall call) {
        PluginCall active;
        synchronized (this) {
            active = pendingCall;
            pendingCall = null;
        }
        disableReaderModeSafely();
        if (active != null) {
            active.reject("Cancelled.");
        }
        call.resolve();
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        disableReaderModeSafely();
    }
}
