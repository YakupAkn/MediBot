package com.yakupakn.medibot.provisioning

import android.bluetooth.BluetoothDevice
import android.content.Context
import com.espressif.provisioning.ESPConstants
import com.espressif.provisioning.ESPDevice
import com.espressif.provisioning.ESPProvisionManager
import com.espressif.provisioning.WiFiAccessPoint
import com.espressif.provisioning.listeners.BleScanListener
import com.espressif.provisioning.listeners.ProvisionListener
import com.espressif.provisioning.listeners.ResponseListener
import com.espressif.provisioning.listeners.WiFiScanListener
import com.yakupakn.medibot.data.BleDeviceItem
import com.yakupakn.medibot.data.ProvisioningError
import com.yakupakn.medibot.data.ProvisioningStep
import com.yakupakn.medibot.data.WifiNetworkItem
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

class MediBotProvisioner(private val context: Context) {

    private val provisionManager: ESPProvisionManager = ESPProvisionManager.getInstance(context.applicationContext)
    private var currentEspDevice: ESPDevice? = null

    private val _discoveredDevices = MutableStateFlow<List<BleDeviceItem>>(emptyList())
    val discoveredDevices: StateFlow<List<BleDeviceItem>> = _discoveredDevices.asStateFlow()

    private val _isScanning = MutableStateFlow(false)
    val isScanning: StateFlow<Boolean> = _isScanning.asStateFlow()

    private val _wifiList = MutableStateFlow<List<WifiNetworkItem>>(emptyList())
    val wifiList: StateFlow<List<WifiNetworkItem>> = _wifiList.asStateFlow()

    private val _isScanningWifi = MutableStateFlow(false)
    val isScanningWifi: StateFlow<Boolean> = _isScanningWifi.asStateFlow()

    private val _provisioningStep = MutableStateFlow(ProvisioningStep.IDLE)
    val provisioningStep: StateFlow<ProvisioningStep> = _provisioningStep.asStateFlow()

    private val _provisioningError = MutableStateFlow<ProvisioningError?>(null)
    val provisioningError: StateFlow<ProvisioningError?> = _provisioningError.asStateFlow()

    private var timeoutJob: Job? = null
    private val scope = CoroutineScope(Dispatchers.Main)

    fun startBleScan(prefix: String = "PROV_") {
        _discoveredDevices.value = emptyList()
        _isScanning.value = true

        provisionManager.searchBleEspDevices(prefix, object : BleScanListener {
            override fun PeripheralFound(device: BluetoothDevice, scanResult: Any?) {
                val name = device.name ?: "MediBot Cihazı"
                val mac = device.address
                val rssi = try {
                    val field = scanResult?.javaClass?.getMethod("getRssi")
                    (field?.invoke(scanResult) as? Int) ?: -60
                } catch (e: Exception) {
                    -60
                }

                val current = _discoveredDevices.value.toMutableList()
                if (current.none { it.macAddress == mac }) {
                    current.add(BleDeviceItem(name = name, macAddress = mac, bluetoothDevice = device, rssi = rssi))
                    _discoveredDevices.value = current
                }
            }

            override fun scanCompleted() {
                _isScanning.value = false
            }

            override fun onFailure(e: Exception?) {
                _isScanning.value = false
            }
        })
    }

    fun stopBleScan() {
        try {
            provisionManager.stopBleScan()
        } catch (ignored: Exception) {}
        _isScanning.value = false
    }

    fun scanWifiNetworks(
        deviceItem: BleDeviceItem,
        pop: String,
        onSuccess: (List<WifiNetworkItem>) -> Unit,
        onError: (ProvisioningError) -> Unit
    ) {
        _isScanningWifi.value = true
        _wifiList.value = emptyList()

        connectAndPrepareDevice(deviceItem, pop,
            onConnected = { espDevice ->
                espDevice.scanNetworks(object : WiFiScanListener {
                    override fun onWifiListReceived(wifiList: ArrayList<WiFiAccessPoint>?) {
                        _isScanningWifi.value = false
                        val list = wifiList?.map { ap ->
                            WifiNetworkItem(
                                ssid = ap.wifiName ?: "",
                                rssi = ap.rssi,
                                isProtected = ap.auth != ESPConstants.WifiAuthMode.AUTH_OPEN
                            )
                        }?.filter { it.ssid.isNotEmpty() }?.distinctBy { it.ssid } ?: emptyList()

                        _wifiList.value = list
                        onSuccess(list)
                    }

                    override fun onWiFiScanFailed(e: Exception?) {
                        _isScanningWifi.value = false
                        val err = mapExceptionToError(e)
                        onError(err)
                    }
                })
            },
            onError = { err ->
                _isScanningWifi.value = false
                onError(err)
            }
        )
    }

    private fun connectAndPrepareDevice(
        deviceItem: BleDeviceItem,
        pop: String,
        onConnected: (ESPDevice) -> Unit,
        onError: (ProvisioningError) -> Unit
    ) {
        stopBleScan()
        val espDevice = provisionManager.createESPDevice(
            ESPConstants.TransportType.TRANSPORT_BLE,
            ESPConstants.SecurityType.SECURITY_1
        )
        currentEspDevice = espDevice
        espDevice.setProofOfPossession(pop)

        val serviceUuid = "0000ffff-0000-1000-8000-00805f9b34fb"

        espDevice.connectBLEDevice(deviceItem.bluetoothDevice, serviceUuid)

        scope.launch {
            var checks = 0
            while (checks < 40) {
                delay(250)
                checks++
                if (espDevice.isConnected) {
                    onConnected(espDevice)
                    return@launch
                }
            }
            onError(ProvisioningError.Timeout)
        }
    }

    fun startFullProvisioning(
        deviceItem: BleDeviceItem,
        pop: String,
        wifiSsid: String,
        wifiPass: String,
        serverUrl: String,
        regKey: String
    ) {
        _provisioningStep.value = ProvisioningStep.CONNECTING_BLE
        _provisioningError.value = null

        startTimeoutTimer(45000L)

        connectAndPrepareDevice(deviceItem, pop,
            onConnected = { espDevice ->
                sendCustomConfig(espDevice, serverUrl, regKey,
                    onSuccess = {
                        sendWifiCredentials(espDevice, wifiSsid, wifiPass)
                    },
                    onError = { err ->
                        failProvisioning(err)
                    }
                )
            },
            onError = { err ->
                failProvisioning(err)
            }
        )
    }

    private fun sendCustomConfig(
        espDevice: ESPDevice,
        serverUrl: String,
        regKey: String,
        onSuccess: () -> Unit,
        onError: (ProvisioningError) -> Unit
    ) {
        _provisioningStep.value = ProvisioningStep.SENDING_CUSTOM_CONFIG

        val json = JSONObject().apply {
            put("server_url", serverUrl)
            put("reg_key", regKey)
        }
        val customData = json.toString().toByteArray(Charsets.UTF_8)

        espDevice.sendDataToCustomEndPoint("custom-config", customData, object : ResponseListener {
            override fun onSuccess(returnData: ByteArray?) {
                onSuccess()
            }

            override fun onFailure(e: Exception?) {
                onError(ProvisioningError.Custom("Sunucu ayarları cihaza iletilemedi: ${e?.localizedMessage ?: "Bilinmeyen hata"}"))
            }
        })
    }

    private fun sendWifiCredentials(espDevice: ESPDevice, wifiSsid: String, wifiPass: String) {
        _provisioningStep.value = ProvisioningStep.SENDING_WIFI_CREDENTIALS

        espDevice.provision(wifiSsid, wifiPass, object : ProvisionListener {
            override fun createSessionFailed(e: Exception?) {
                failProvisioning(mapExceptionToError(e))
            }

            override fun wifiConfigSent() {
                _provisioningStep.value = ProvisioningStep.APPLYING_CONFIG
            }

            override fun wifiConfigFailed(e: Exception?) {
                failProvisioning(ProvisioningError.WrongWifiPassword)
            }

            override fun wifiConfigApplied() {
                _provisioningStep.value = ProvisioningStep.APPLYING_CONFIG
            }

            override fun provisioningFailedFromDevice(failureReason: ESPConstants.ProvisionFailureReason?) {
                val err = when (failureReason) {
                    ESPConstants.ProvisionFailureReason.AUTH_FAILED -> ProvisioningError.WrongWifiPassword
                    ESPConstants.ProvisionFailureReason.NETWORK_NOT_FOUND -> ProvisioningError.Custom("Seçilen Wi-Fi ağı bulunamadı.")
                    else -> ProvisioningError.WrongWifiPassword
                }
                failProvisioning(err)
            }

            override fun deviceProvisioningSuccess() {
                cancelTimeoutTimer()
                _provisioningStep.value = ProvisioningStep.SUCCESS
                disconnect()
            }

            override fun onProvisioningFailed(e: Exception?) {
                failProvisioning(mapExceptionToError(e))
            }
        })
    }

    private fun failProvisioning(error: ProvisioningError) {
        cancelTimeoutTimer()
        _provisioningError.value = error
        _provisioningStep.value = ProvisioningStep.FAILED
        disconnect()
    }

    fun disconnect() {
        try {
            currentEspDevice?.disconnectDevice()
        } catch (ignored: Exception) {}
        currentEspDevice = null
    }

    private fun mapExceptionToError(e: Exception?): ProvisioningError {
        val msg = e?.localizedMessage ?: ""
        return when {
            msg.contains("pop", ignoreCase = true) || msg.contains("auth", ignoreCase = true) || msg.contains("session", ignoreCase = true) ->
                ProvisioningError.WrongPoP
            msg.contains("connect", ignoreCase = true) || msg.contains("gatt", ignoreCase = true) || msg.contains("disconnect", ignoreCase = true) ->
                ProvisioningError.BleDisconnected
            msg.contains("timeout", ignoreCase = true) ->
                ProvisioningError.Timeout
            else ->
                ProvisioningError.Custom(if (msg.isNotEmpty()) msg else "Bağlantı veya yetkilendirme hatası oluştu.")
        }
    }

    private fun startTimeoutTimer(timeoutMs: Long) {
        cancelTimeoutTimer()
        timeoutJob = scope.launch {
            delay(timeoutMs)
            if (_provisioningStep.value != ProvisioningStep.SUCCESS) {
                failProvisioning(ProvisioningError.Timeout)
            }
        }
    }

    private fun cancelTimeoutTimer() {
        timeoutJob?.cancel()
        timeoutJob = null
    }
}
