package com.yakupakn.medibot.provisioning

import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanResult
import android.content.Context
import android.util.Log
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
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import kotlin.coroutines.resume

class MediBotProvisioner(private val context: Context) {

    private val TAG_SELFTEST = "MediBotSelfTest"
    private val WIFI_SCAN_TIMEOUT_MS = 25_000L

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

    /** Son Wi-Fi taramasının kullanıcıya gösterilecek hata mesajı (yoksa null). */
    private val _wifiScanError = MutableStateFlow<String?>(null)
    val wifiScanError: StateFlow<String?> = _wifiScanError.asStateFlow()

    /** Sunucu bilgisi olmadığı için doğrulama atlandıysa true. */
    private val _verifySkipped = MutableStateFlow(false)
    val verifySkipped: StateFlow<Boolean> = _verifySkipped.asStateFlow()

    private val _provisioningStep = MutableStateFlow(ProvisioningStep.IDLE)
    val provisioningStep: StateFlow<ProvisioningStep> = _provisioningStep.asStateFlow()

    private val _provisioningError = MutableStateFlow<ProvisioningError?>(null)
    val provisioningError: StateFlow<ProvisioningError?> = _provisioningError.asStateFlow()

    private var timeoutJob: Job? = null
    private var connectJob: Job? = null
    private var wifiScanJob: Job? = null
    private val scope = CoroutineScope(Dispatchers.Main)

    private var verifyStarted = false
    private var provisionStartEpoch = 0L
    private var provisionDeviceId = ""
    private var provisionServerUrl = ""
    private var provisionRegKey = ""

    @SuppressLint("MissingPermission")
    fun startBleScan(prefix: String = "PROV_") {
        _discoveredDevices.value = emptyList()
        _isScanning.value = true

        provisionManager.searchBleEspDevices(prefix, object : BleScanListener {
            override fun scanStartFailed() {
                _isScanning.value = false
            }

            override fun onPeripheralFound(device: BluetoothDevice, scanResult: ScanResult?) {
                val name = try { device.name ?: "MediBot Cihazı" } catch (e: Exception) { "MediBot Cihazı" }
                val mac = device.address
                val rssi = scanResult?.rssi ?: -60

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
        // Aynı anda iki tarama/bağlantı denemesi GATT 133 üretir; öncekini kapat.
        wifiScanJob?.cancel()
        connectJob?.cancel()
        disconnect()
        stopBleScan()

        _isScanningWifi.value = true
        _wifiScanError.value = null
        _wifiList.value = emptyList()

        var finished = false

        fun fail(err: ProvisioningError) {
            if (finished) return
            finished = true
            _isScanningWifi.value = false
            _wifiScanError.value = err.message
            onError(err)
        }

        fun succeed(list: List<WifiNetworkItem>) {
            if (finished) return
            finished = true
            _isScanningWifi.value = false
            _wifiScanError.value = if (list.isEmpty()) ProvisioningError.NoWifiFound.message else null
            _wifiList.value = list
            onSuccess(list)
        }

        connectAndPrepareDevice(deviceItem, pop,
            onConnected = { espDevice ->
                if (finished) {
                    try { espDevice.disconnectDevice() } catch (_: Exception) {}
                    return@connectAndPrepareDevice
                }
                espDevice.scanNetworks(object : WiFiScanListener {
                    override fun onWifiListReceived(wifiList: ArrayList<WiFiAccessPoint>?) {
                        val list = wifiList?.map { ap ->
                            val ssidStr = try { ap.wifiName ?: "" } catch (e: Exception) { "" }
                            val rssiVal = try { ap.rssi } catch (e: Exception) { -60 }
                            // wifi_auth_mode_t: 0 = OPEN. Önceden wifiName doluluğu
                            // kontrol ediliyordu; bu yüzden açık ağlar da kilitli görünüyordu.
                            val isSec = try { ap.security != 0 } catch (e: Exception) { true }
                            WifiNetworkItem(
                                ssid = ssidStr,
                                rssi = rssiVal,
                                isProtected = isSec
                            )
                        }?.filter { it.ssid.isNotEmpty() }?.distinctBy { it.ssid } ?: emptyList()

                        succeed(list)
                    }

                    override fun onWiFiScanFailed(e: Exception?) {
                        fail(mapExceptionToError(e))
                    }
                })

                // ESP32 yanıt vermezse ekran sonsuza kadar "tarıyor" kalmasın.
                wifiScanJob = scope.launch {
                    delay(WIFI_SCAN_TIMEOUT_MS)
                    fail(ProvisioningError.Timeout)
                }
            },
            onError = { err -> fail(err) }
        )
    }

    @SuppressLint("MissingPermission")
    fun runSelfTest(
        pop: String,
        ssid: String? = null,
        wifiPass: String? = null,
        serverUrl: String? = null,
        regKey: String? = null
    ) {
        scope.launch {
            val log = StringBuilder()
            fun line(s: String) {
                Log.i(TAG_SELFTEST, s)
                log.appendLine(s)
            }

            line("SELFTEST_START")
            _discoveredDevices.value = emptyList()
            startBleScan()
            val scanDeadline = System.currentTimeMillis() + 15000
            while (_discoveredDevices.value.isEmpty() && System.currentTimeMillis() < scanDeadline) delay(300)
            stopBleScan()

            val dev = _discoveredDevices.value.firstOrNull()
            if (dev == null) {
                line("NO_DEVICE")
                writeSelfTest(log)
                return@launch
            }
            line("DEVICE ${dev.name} ${dev.macAddress}")

            val services = dumpGattServices(dev.bluetoothDevice, 12000)
            line("GATT_SERVICES ${services.joinToString("|")}")

            scanWifiNetworks(dev, pop,
                onSuccess = { list ->
                    line("WIFI_SCAN_OK count=${list.size}")
                    list.forEach { line("WIFI ${it.ssid} ${it.rssi} ${if (it.isProtected) "SIFRELI" else "ACIK"}") }

                    if (!ssid.isNullOrEmpty() && wifiPass != null) {
                        scope.launch {
                            line("PROVISION_START ssid=$ssid")
                            startFullProvisioning(
                                deviceItem = dev,
                                pop = pop,
                                wifiSsid = ssid,
                                wifiPass = wifiPass,
                                serverUrl = serverUrl ?: "",
                                regKey = regKey ?: ""
                            )
                            var last: ProvisioningStep? = null
                            val provDeadline = System.currentTimeMillis() + 60000
                            while (System.currentTimeMillis() < provDeadline) {
                                val step = _provisioningStep.value
                                if (step != last) {
                                    line("PROVISION_STEP $step")
                                    last = step
                                }
                                if (step == ProvisioningStep.SUCCESS || step == ProvisioningStep.FAILED) break
                                delay(500)
                            }
                            _provisioningError.value?.let { line("PROVISION_ERROR $it") }
                            writeSelfTest(log)
                        }
                    } else {
                        writeSelfTest(log)
                    }
                },
                onError = { e ->
                    line("WIFI_SCAN_FAIL $e")
                    writeSelfTest(log)
                }
            )
        }
    }

    @SuppressLint("MissingPermission")
    private suspend fun dumpGattServices(device: BluetoothDevice, timeoutMs: Long): List<String> =
        suspendCancellableCoroutine { cont ->
            var gatt: BluetoothGatt? = null
            var done = false
            fun finish(list: List<String>) {
                if (done) return
                done = true
                try { gatt?.disconnect(); gatt?.close() } catch (_: Exception) {}
                if (cont.isActive) cont.resume(list)
            }
            try {
                gatt = device.connectGatt(context, false, object : BluetoothGattCallback() {
                    override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
                        Log.i(TAG_SELFTEST, "GATT_STATE status=$status newState=$newState")
                        if (newState == BluetoothProfile.STATE_CONNECTED) {
                            // Android'in bayat GATT onbellegini temizle (gizli refresh()).
                            try { g.javaClass.getMethod("refresh").invoke(g) } catch (_: Exception) {}
                            g.discoverServices()
                        } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                            finish(emptyList())
                        }
                    }

                    override fun onServicesDiscovered(g: BluetoothGatt, status: Int) {
                        val uuids = g.services?.map { it.uuid.toString() } ?: emptyList()
                        Log.i(TAG_SELFTEST, "GATT_DISCOVERED status=$status ${uuids.joinToString("|")}")
                        finish(uuids)
                    }
                }, BluetoothDevice.TRANSPORT_LE)
            } catch (e: Exception) {
                Log.e(TAG_SELFTEST, "GATT_DUMP_EX", e)
                finish(emptyList())
            }
            scope.launch {
                delay(timeoutMs)
                finish(emptyList())
            }
        }

    private fun writeSelfTest(log: StringBuilder) {
        try {
            val dir = context.getExternalFilesDir(null) ?: context.filesDir
            File(dir, "selftest.txt").writeText(log.toString())
            Log.i(TAG_SELFTEST, "RESULT_WRITTEN ${File(dir, "selftest.txt").absolutePath}")
        } catch (e: Exception) {
            Log.e(TAG_SELFTEST, "RESULT_WRITE_FAIL", e)
        }
    }

    @SuppressLint("MissingPermission")
    private fun connectAndPrepareDevice(
        deviceItem: BleDeviceItem,
        pop: String,
        onConnected: (ESPDevice) -> Unit,
        onError: (ProvisioningError) -> Unit
    ) {
        stopBleScan()
        // Önceki denemeden kalan cihazı kapat: aksi halde iki GATT istemcisi
        // aynı anda açık kalır ve 133/GATT_ERROR riski doğar.
        disconnect()
        connectJob?.cancel()

        // ONEMLI: ESP32 Arduino WiFiProv, UUID'yi 128-bit dizi olarak little-endian
        // veriyor; IDF bunu ters cevirip 021a9004-0382-4aea-bff4-6b3f1c5adfb4 olarak
        // yayinliyor. (b4df5a1c... UUID'sinin bayt tersi.) Gercek servis budur.
        val candidateServiceUuids = listOf(
            "021a9004-0382-4aea-bff4-6b3f1c5adfb4",
            "b4df5a1c-3f6b-f4bf-ea4a-820304901a02",
            "0000ffff-0000-1000-8000-00805f9b34fb"
        )

        connectJob = scope.launch {
            // Tarama tamamen dursun; tarama acikken connect denemesi 133 veriyor.
            delay(800)

            // Telefonun bayat GATT onbellegini temizle ve servisleri dogrula.
            try {
                val services = dumpGattServices(deviceItem.bluetoothDevice, 5000)
                Log.i(TAG_SELFTEST, "PRECHECK_SERVICES ${services.joinToString("|")}")
            } catch (_: Exception) {}
            delay(900)

            for (serviceUuid in candidateServiceUuids) {
                // Xiaomi/MediaTek cihazlarda ilk deneme sikca 133 (GATT_ERROR) doner.
                // Ayni UUID'yi kisa araliklarla birkac kez denemek gerekiyor.
                repeat(3) { attempt ->
                    val device = provisionManager.createESPDevice(
                        ESPConstants.TransportType.TRANSPORT_BLE,
                        ESPConstants.SecurityType.SECURITY_1
                    )
                    currentEspDevice = device
                    device.setProofOfPossession(pop)
                    device.connectBLEDevice(deviceItem.bluetoothDevice, serviceUuid)

                    // Sabit bekleme yerine servis kesfi + proto-ver okunmasini bekle.
                    // getVersionInfo() null iken scanNetworks cagirilirsa
                    // ESPDevice.initSession() JSONObject(null) ile NPE verip uygulamayi cokertiyor.
                    val deadline = System.currentTimeMillis() + 6000
                    while (device.getVersionInfo() == null && System.currentTimeMillis() < deadline) {
                        delay(200)
                    }

                    if (device.getVersionInfo() != null) {
                        onConnected(device)
                        return@launch
                    }

                    try { device.disconnectDevice() } catch (_: Exception) {}
                    if (attempt < 2) delay(1200)
                }
            }

            _isScanningWifi.value = false
            onError(ProvisioningError.Custom(
                "Cihazla BLE bağlantısı kurulamadı. Cihazın kurulum modunda olduğundan ve yakında olduğundan emin olun."
            ))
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
        _wifiScanError.value = null
        _verifySkipped.value = false
        wifiScanJob?.cancel()
        wifiScanJob = null
        _isScanningWifi.value = false
        verifyStarted = false
        provisionStartEpoch = System.currentTimeMillis() / 1000
        provisionDeviceId = deviceItem.name.removePrefix("PROV_").trim()
        provisionServerUrl = serverUrl.trim().trimEnd('/')
        provisionRegKey = regKey.trim()

        startTimeoutTimer(150000L)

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

    /**
     * Provisioning "basarili" dese bile cihaz gercekten Wi-Fi'ye baglanip
     * sunucuya ulasti mi? Yanlis sifrede cihaz sunucuda gorunmez; bu yuzden
     * sunucudan dogrulanir. Boylece yanlis sifre basari gibi gosterilmez.
     */
    private fun startVerifyThen(failError: ProvisioningError) {
        if (verifyStarted) return
        verifyStarted = true
        _provisioningStep.value = ProvisioningStep.APPLYING_CONFIG

        if (provisionServerUrl.isBlank() || provisionRegKey.isBlank()) {
            // Sunucu bilgisi yoksa doğrulama yapılamaz. Bu durumu "doğrulandı"
            // gibi gösterme; tamamlanma ekranında ayrıca uyarıyoruz.
            _verifySkipped.value = true
            finishSuccess()
            return
        }

        scope.launch {
            // Cihaz Wi-Fi'ye bağlanıp ilk /poll isteğini atana kadar bekle.
            // 25 sn, yavaş DHCP + ESP.restart durumlarında yetersiz kalıyordu.
            val deadline = System.currentTimeMillis() + 45_000
            var serverReachable = false
            while (System.currentTimeMillis() < deadline) {
                if (!serverReachable && checkServerHealth()) serverReachable = true
                if (checkServerOnline()) {
                    finishSuccess()
                    return@launch
                }
                delay(2000)
            }
            // Şifre doğru ama sunucuya hiç ulaşılamadıysa "şifre hatalı" demek
            // yanıltıcı olur; ayrı hata göster.
            if (!serverReachable) failProvisioning(ProvisioningError.ServerUnreachable)
            else failProvisioning(failError)
        }
    }

    /** Sunucu ayakta mı? (reg_key'den bağımsız, ağ erişimi testi) */
    private suspend fun checkServerHealth(): Boolean = withContext(Dispatchers.IO) {
        try {
            val conn = (URL("$provisionServerUrl/health").openConnection() as HttpURLConnection)
            conn.connectTimeout = 3000
            conn.readTimeout = 3000
            val code = conn.responseCode
            val body = if (code == 200) conn.inputStream.bufferedReader().readText() else ""
            conn.disconnect()
            code == 200 && JSONObject(body).optBoolean("ok", false)
        } catch (_: Exception) {
            false
        }
    }

    private fun finishSuccess() {
        cancelTimeoutTimer()
        _provisioningStep.value = ProvisioningStep.SUCCESS
        disconnect()
    }

    private suspend fun checkServerOnline(): Boolean = withContext(Dispatchers.IO) {
        try {
            val q = URLEncoder.encode(provisionDeviceId, "UTF-8")
            val conn = (URL("$provisionServerUrl/device_status?device_id=$q").openConnection() as HttpURLConnection)
            conn.connectTimeout = 4000
            conn.readTimeout = 4000
            conn.setRequestProperty("X-Reg-Key", provisionRegKey)
            val code = conn.responseCode
            if (code != 200) {
                conn.disconnect()
                return@withContext false
            }
            val body = conn.inputStream.bufferedReader().readText()
            conn.disconnect()
            val o = JSONObject(body)
            val online = o.optBoolean("online", false)
            val seen = o.optLong("last_seen", 0)
            // Cihaz provisioning'den SONRA gorulmus olmali (eski kaydi sayma).
            online && seen >= provisionStartEpoch - 5
        } catch (_: Exception) {
            false
        }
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
                failProvisioning(ProvisioningError.WrongPoP)
            }

            override fun wifiConfigSent() {
                _provisioningStep.value = ProvisioningStep.APPLYING_CONFIG
                // Cihaz bilgileri aldi; gercekten baglanip sunucuya ulasti mi
                // hemen dogrulamaya basla. Yanlis sifrede cihaz sunucuda
                // gorunmeyecek ve hata donecek.
                startVerifyThen(ProvisioningError.WrongWifiPassword)
            }

            override fun wifiConfigFailed(e: Exception?) {
                startVerifyThen(ProvisioningError.WrongWifiPassword)
            }

            override fun wifiConfigApplied() {
                _provisioningStep.value = ProvisioningStep.APPLYING_CONFIG
            }

            override fun wifiConfigApplyFailed(e: Exception?) {
                startVerifyThen(ProvisioningError.WrongWifiPassword)
            }

            override fun provisioningFailedFromDevice(failureReason: ESPConstants.ProvisionFailureReason?) {
                val err = when (failureReason) {
                    ESPConstants.ProvisionFailureReason.NETWORK_NOT_FOUND ->
                        ProvisioningError.Custom("Seçilen Wi-Fi ağı bulunamadı.")
                    else -> ProvisioningError.WrongWifiPassword
                }
                startVerifyThen(err)
            }

            override fun deviceProvisioningSuccess() {
                // Cihaz "basarili" diyor ama gercekten sunucuya ulasti mi?
                startVerifyThen(ProvisioningError.WrongWifiPassword)
            }

            override fun onProvisioningFailed(e: Exception?) {
                val step = _provisioningStep.value
                if (step == ProvisioningStep.APPLYING_CONFIG ||
                    step == ProvisioningStep.SENDING_WIFI_CREDENTIALS
                ) {
                    startVerifyThen(ProvisioningError.WrongWifiPassword)
                } else {
                    failProvisioning(mapExceptionToError(e))
                }
            }
        })
    }

    private fun failProvisioning(error: ProvisioningError) {
        cancelTimeoutTimer()
        _provisioningError.value = error
        _provisioningStep.value = ProvisioningStep.FAILED
        disconnect()
    }

    /** Akış sıfırlanırken tüm akış durumunu temizler (eski hata/ liste kalmasın). */
    fun resetState() {
        cancelTimeoutTimer()
        wifiScanJob?.cancel()
        wifiScanJob = null
        connectJob?.cancel()
        connectJob = null
        disconnect()
        verifyStarted = false
        _provisioningStep.value = ProvisioningStep.IDLE
        _provisioningError.value = null
        _verifySkipped.value = false
        _isScanningWifi.value = false
        _wifiScanError.value = null
        _wifiList.value = emptyList()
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
