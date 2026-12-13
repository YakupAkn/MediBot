package com.yakupakn.medibot.data

import android.bluetooth.BluetoothDevice

data class BleDeviceItem(
    val name: String,
    val macAddress: String,
    val bluetoothDevice: BluetoothDevice,
    val rssi: Int
)

data class WifiNetworkItem(
    val ssid: String,
    val rssi: Int,
    val isProtected: Boolean
)

enum class ProvisioningStep {
    IDLE,
    CONNECTING_BLE,
    SENDING_CUSTOM_CONFIG,
    SENDING_WIFI_CREDENTIALS,
    APPLYING_CONFIG,
    SUCCESS,
    FAILED
}

sealed class ProvisioningError(val message: String) {
    object WrongPoP : ProvisioningError("Hatalı Proof of Possession (PoP) kodu. Lütfen cihazın seri logundaki PoP kodunu doğru girdiğinizden emin olun.")
    object WrongWifiPassword : ProvisioningError("Wi-Fi şifresi veya ağ bilgisi hatalı. Cihaz Wi-Fi ağına bağlanamadı.")
    object ServerUnreachable : ProvisioningError("Cihaz Wi-Fi'ye bağlandı ancak sunucuya ulaşamadı. Bilgisayarda server.py açık mı? Sunucu IP'si değişmiş olabilir; sunucu adresini güncelleyip tekrar deneyin.")
    object NoWifiFound : ProvisioningError("Wi-Fi ağı bulunamadı. Cihazın 2,4 GHz destekli bir ağa yakın olduğundan emin olun (ESP32 5 GHz ağları göremez).")
    object BleDisconnected : ProvisioningError("Cihaz ile Bluetooth bağlantısı koptu. Lütfen cihaza yakın durup tekrar deneyin.")
    object Timeout : ProvisioningError("İşlem zaman aşımına uğradı. Cihaz yanıt vermedi.")
    class Custom(msg: String) : ProvisioningError(msg)
}
