package com.yakupakn.medibot.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import com.yakupakn.medibot.data.BleDeviceItem
import com.yakupakn.medibot.data.ProvisioningError
import com.yakupakn.medibot.data.ProvisioningStep
import com.yakupakn.medibot.data.WifiNetworkItem
import com.yakupakn.medibot.provisioning.MediBotProvisioner
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

sealed class Screen {
    object Permissions : Screen()
    object DeviceScan : Screen()
    object EnterPoP : Screen()
    object WifiSelect : Screen()
    object ServerConfig : Screen()
    object ProvisioningProgress : Screen()
    object Completion : Screen()
}

class ProvisioningViewModel(application: Application) : AndroidViewModel(application) {

    val provisioner = MediBotProvisioner(application.applicationContext)

    private val _currentScreen = MutableStateFlow<Screen>(Screen.Permissions)
    val currentScreen: StateFlow<Screen> = _currentScreen.asStateFlow()

    var selectedDevice: BleDeviceItem? = null
        private set

    var popCode: String = ""
        private set

    var selectedWifiSsid: String = ""
        private set

    var selectedWifiPass: String = ""
        private set

    var serverUrl: String = "http://192.168.1.103:8000"
        private set

    var regKey: String = ""
        private set

    val discoveredDevices: StateFlow<List<BleDeviceItem>> = provisioner.discoveredDevices
    val isScanningBle: StateFlow<Boolean> = provisioner.isScanning
    val wifiList: StateFlow<List<WifiNetworkItem>> = provisioner.wifiList
    val isScanningWifi: StateFlow<Boolean> = provisioner.isScanningWifi
    val provisioningStep: StateFlow<ProvisioningStep> = provisioner.provisioningStep
    val provisioningError: StateFlow<ProvisioningError?> = provisioner.provisioningError

    fun navigateTo(screen: Screen) {
        _currentScreen.value = screen
    }

    fun selectDevice(device: BleDeviceItem) {
        selectedDevice = device
        navigateTo(Screen.EnterPoP)
    }

    fun setPoP(pop: String) {
        popCode = pop.trim()
        navigateTo(Screen.WifiSelect)
        scanWifi()
    }

    fun setWifiCredentials(ssid: String, pass: String) {
        selectedWifiSsid = ssid.trim()
        selectedWifiPass = pass
        navigateTo(Screen.ServerConfig)
    }

    fun setServerConfig(url: String, key: String) {
        serverUrl = url.trim()
        regKey = key.trim()
        startProvisioning()
    }

    fun scanWifi() {
        val device = selectedDevice ?: return
        provisioner.scanWifiNetworks(
            deviceItem = device,
            pop = popCode,
            onSuccess = {},
            onError = {}
        )
    }

    fun startProvisioning() {
        val device = selectedDevice ?: return
        navigateTo(Screen.ProvisioningProgress)
        provisioner.startFullProvisioning(
            deviceItem = device,
            pop = popCode,
            wifiSsid = selectedWifiSsid,
            wifiPass = selectedWifiPass,
            serverUrl = serverUrl,
            regKey = regKey
        )
    }

    fun retryProvisioning() {
        startProvisioning()
    }

    fun resetFlow() {
        provisioner.disconnect()
        selectedDevice = null
        popCode = ""
        selectedWifiSsid = ""
        selectedWifiPass = ""
        regKey = ""
        navigateTo(Screen.DeviceScan)
    }
}
