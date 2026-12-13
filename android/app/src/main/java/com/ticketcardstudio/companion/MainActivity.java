package com.ticketcardstudio.companion;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NfcWriterPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
