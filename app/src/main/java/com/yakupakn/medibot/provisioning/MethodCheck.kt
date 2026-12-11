package com.yakupakn.medibot.provisioning

import com.espressif.provisioning.listeners.BleScanListener
import com.espressif.provisioning.listeners.ProvisionListener
import com.espressif.provisioning.WiFiAccessPoint

class TestBleScan : BleScanListener
class TestProv : ProvisionListener
class TestWifi {
    fun test(ap: WiFiAccessPoint) {
        val x = ap
    }
}
