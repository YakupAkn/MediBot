package com.yakupakn.medibot.ui

import android.app.Application
import android.content.Context
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.yakupakn.medibot.data.BleDeviceItem
import com.yakupakn.medibot.data.MediApi
import com.yakupakn.medibot.data.ProvisioningError
import com.yakupakn.medibot.data.ProvisioningStep
import com.yakupakn.medibot.data.WifiNetworkItem
import com.yakupakn.medibot.provisioning.MediBotProvisioner
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

sealed class Screen {
    object Permissions : Screen()
    object DeviceScan : Screen()
    object EnterPoP : Screen()
    object WifiSelect : Screen()
    object FindingServer : Screen()
    object ManualServer : Screen()
    object ProvisioningProgress : Screen()
    object Completion : Screen()
}

/** Sunucu keşfinin ekrana yansıyan durumu. */
data class DiscoveryState(
    val running: Boolean = false,
    val scanned: Int = 0,
    val total: Int = 0,
    val error: String? = null,
)

class ProvisioningViewModel(application: Application) : AndroidViewModel(application) {

    private val prefs = application.getSharedPreferences("medibot", Context.MODE_PRIVATE)

    val provisioner = MediBotProvisioner(application.applicationContext)

    private val _currentScreen = MutableStateFlow<Screen>(Screen.Permissions)
    val currentScreen: StateFlow<Screen> = _currentScreen.asStateFlow()

    private val _discovery = MutableStateFlow(DiscoveryState())
    val discovery: StateFlow<DiscoveryState> = _discovery.asStateFlow()

    private val _pairCode = MutableStateFlow<String?>(null)
    val pairCode: StateFlow<String?> = _pairCode.asStateFlow()

    var selectedDevice: BleDeviceItem? = null
        private set

    var popCode: String = ""
        private set

    var selectedWifiSsid: String = ""
        private set

    var selectedWifiPass: String = ""
        private set

    /** Son bilinen sunucu; Ayarlar'dan değiştirilebilir. */
    var serverUrl: String = prefs.getString("server", "") ?: ""
        private set

    var regKey: String = prefs.getString("key", MediApi.DEFAULT_REG_KEY) ?: MediApi.DEFAULT_REG_KEY
        private set

    /** Kurulum yapılan cihazın kimliği (MB-...). */
    val deviceId: String
        get() = selectedDevice?.name?.removePrefix("PROV_")?.trim() ?: ""

    val discoveredDevices: StateFlow<List<BleDeviceItem>> = provisioner.discoveredDevices
    val isScanningBle: StateFlow<Boolean> = provisioner.isScanning
    val wifiList: StateFlow<List<WifiNetworkItem>> = provisioner.wifiList
    val isScanningWifi: StateFlow<Boolean> = provisioner.isScanningWifi
    val wifiScanError: StateFlow<String?> = provisioner.wifiScanError
    val verifySkipped: StateFlow<Boolean> = provisioner.verifySkipped
    val provisioningStep: StateFlow<ProvisioningStep> = provisioner.provisioningStep
    val provisioningError: StateFlow<ProvisioningError?> = provisioner.provisioningError

    private var discoveryJob: Job? = null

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

    // ------------------------------------------------------------ sunucu keşfi

    fun setWifiCredentials(ssid: String, pass: String) {
        selectedWifiSsid = ssid.trim()
        selectedWifiPass = pass
        navigateTo(Screen.FindingServer)
        findServerAndStart()
    }

    fun findServerAndStart() {
        discoveryJob?.cancel()
        _discovery.value = DiscoveryState(running = true)
        discoveryJob = viewModelScope.launch {
            val url = MediApi.discover(serverUrl) { done, total ->
                _discovery.value = DiscoveryState(running = true, scanned = done, total = total)
            }
            if (url == null) {
                _discovery.value = DiscoveryState(
                    running = false,
                    error = "Aynı Wi-Fi'daki MediBot sunucusu bulunamadı. " +
                        "Bilgisayarda server.py açık mı?",
                )
            } else {
                serverUrl = url
                prefs.edit().putString("server", url).apply()
                _discovery.value = DiscoveryState(running = false, scanned = 1, total = 1)
                startProvisioning()
            }
        }
    }

    /** Manuel giriş: sunucu adresini/anahtarı kullanıcı verdi. */
    fun setServerConfig(url: String, key: String) {
        serverUrl = url.trim()
        regKey = key.trim().ifBlank { MediApi.DEFAULT_REG_KEY }
        prefs.edit().putString("server", serverUrl).putString("key", regKey).apply()
        startProvisioning()
    }

    // ------------------------------------------------------------ provisioning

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
        _pairCode.value = null
        // Filtrelenmiş ilaç listesi için cihaz kimliğini sakla.
        if (deviceId.isNotBlank()) prefs.edit().putString("device_id", deviceId).apply()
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

    /** Cihazın Telegram eşleştirme kodunu sunucudan ister (LCD gerekmez). */
    fun refreshPairCode() {
        val did = deviceId
        if (did.isBlank() || serverUrl.isBlank()) return
        viewModelScope.launch {
            val info = withContext(Dispatchers.IO) {
                MediApi.pairInfo(serverUrl, regKey, did)
            }
            _pairCode.value = if (info.paired) null else info.code
        }
    }

    fun resetFlow() {
        discoveryJob?.cancel()
        discoveryJob = null
        _discovery.value = DiscoveryState()
        provisioner.resetState()
        selectedDevice = null
        popCode = ""
        selectedWifiSsid = ""
        selectedWifiPass = ""
        _pairCode.value = null
        navigateTo(Screen.DeviceScan)
    }
}
