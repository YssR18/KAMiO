package com.daftar.almabiat;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PairedDevicesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
