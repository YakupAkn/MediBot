package com.yakupakn.medibot.ui

import androidx.compose.runtime.*
import androidx.lifecycle.viewmodel.compose.viewModel
import com.yakupakn.medibot.ui.screens.*

@Composable
fun MediBotApp(
    viewModel: ProvisioningViewModel = viewModel()
) {
    val currentScreen by viewModel.currentScreen.collectAsState()
    val discoveredDevices by viewModel.discoveredDevices.collectAsState()
    val isScanningBle by viewModel.isScanningBle.collectAsState()
    val wifiList by viewModel.wifiList.collectAsState()
    val isScanningWifi by viewModel.isScanningWifi.collectAsState()
    val provisioningStep by viewModel.provisioningStep.collectAsState()
    val provisioningError by viewModel.provisioningError.collectAsState()

    when (currentScreen) {
        Screen.Permissions -> {
            PermissionsScreen(
                onPermissionsGranted = {
                    viewModel.navigateTo(Screen.DeviceScan)
                }
            )
        }
        Screen.DeviceScan -> {
            DeviceScanScreen(
                devices = discoveredDevices,
                isScanning = isScanningBle,
                onStartScan = { viewModel.provisioner.startBleScan() },
                onSelectDevice = { device -> viewModel.selectDevice(device) }
            )
        }
        Screen.EnterPoP -> {
            PoPScreen(
                deviceName = viewModel.selectedDevice?.name ?: "MediBot",
                onPoPSubmitted = { pop -> viewModel.setPoP(pop) },
                onBack = { viewModel.navigateTo(Screen.DeviceScan) }
            )
        }
        Screen.WifiSelect -> {
            WifiSelectScreen(
                wifiList = wifiList,
                isScanning = isScanningWifi,
                onRefreshWifi = { viewModel.scanWifi() },
                onWifiSubmitted = { ssid, pass -> viewModel.setWifiCredentials(ssid, pass) }
            )
        }
        Screen.ServerConfig -> {
            ServerConfigScreen(
                initialServerUrl = viewModel.serverUrl,
                initialRegKey = viewModel.regKey,
                onSubmitConfig = { url, key -> viewModel.setServerConfig(url, key) }
            )
        }
        Screen.ProvisioningProgress -> {
            ProvisioningProgressScreen(
                step = provisioningStep,
                error = provisioningError,
                onRetry = { viewModel.retryProvisioning() },
                onReset = { viewModel.resetFlow() },
                onSuccessFinished = { viewModel.navigateTo(Screen.Completion) }
            )
        }
        Screen.Completion -> {
            CompletionScreen(
                onFinish = { viewModel.resetFlow() }
            )
        }
    }
}
