package com.mpesatracker.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        // Register our custom SMS reader plugin BEFORE super.onCreate
        registerPlugin(SmsReaderPlugin.class);
        super.onCreate(savedInstanceState);
    }
}

