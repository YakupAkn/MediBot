package com.yakupakn.medibot.ui

import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.viewmodel.compose.viewModel
import com.yakupakn.medibot.data.MediPrefs
import com.yakupakn.medibot.ui.screens.*

private fun isBluetoothEnabled(context: Context): Boolean {
    return try {
        val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        manager?.adapter?.isEnabled == true
    } catch (_: SecurityException) {
        // Izin henuz verilmemisse izin ekraninin akisina birak.
        true
    } catch (_: Exception) {
        false
    }
}

@Composable
fun MediBotApp(
    onOpenMeds: () -> Unit = {},
    onOpenAlarms: () -> Unit = {},
    viewModel: ProvisioningViewModel = viewModel()
) {
    val context = LocalContext.current
    var btEnabled by remember { mutableStateOf(isBluetoothEnabled(context)) }

    // Kurulum tamamlanmışsa doğrudan "Cihazım" ekranı açılır.
    var forceScan by remember { mutableStateOf(false) }
    var refreshTick by remember { mutableIntStateOf(0) }
    var provisioned by remember { mutableStateOf(MediPrefs.isProvisioned(context)) }

    DisposableEffect(Unit) {
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(c: Context?, intent: Intent?) {
                btEnabled = isBluetoothEnabled(context)
            }
        }
        context.registerReceiver(receiver, IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED))
        onDispose { try { context.unregisterReceiver(receiver) } catch (_: Exception) {} }
    }

    val enableBtLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { btEnabled = isBluetoothEnabled(context) }

    if (provisioned && !forceScan) {
        DeviceHomeScreen(
            onOpenMeds = onOpenMeds,
            onOpenAlarms = onOpenAlarms,
            onReprovision = {
                MediPrefs.clearDevice(context)
                provisioned = false
                forceScan = true
                viewModel.resetFlow()
            },
            onOpenScan = { refreshTick++ },
            onDeviceForgotten = {
                MediPrefs.clearDevice(context)
                provisioned = false
                forceScan = true
            },
            refreshTick = refreshTick
        )
        return
    }

    if (!btEnabled) {
        BluetoothOffScreen(
            onEnable = {
                try {
                    enableBtLauncher.launch(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE))
                } catch (_: Exception) {
                    try {
                        context.startActivity(Intent(android.provider.Settings.ACTION_BLUETOOTH_SETTINGS))
                    } catch (_: Exception) {}
                }
            }
        )
        return
    }

    val currentScreen by viewModel.currentScreen.collectAsState()
    val discoveredDevices by viewModel.discoveredDevices.collectAsState()
    val isScanningBle by viewModel.isScanningBle.collectAsState()
    val wifiList by viewModel.wifiList.collectAsState()
    val isScanningWifi by viewModel.isScanningWifi.collectAsState()
    val wifiScanError by viewModel.wifiScanError.collectAsState()
    val verifySkipped by viewModel.verifySkipped.collectAsState()
    val provisioningStep by viewModel.provisioningStep.collectAsState()
    val provisioningError by viewModel.provisioningError.collectAsState()
    val discovery by viewModel.discovery.collectAsState()
    val pairCode by viewModel.pairCode.collectAsState()

    // Donanım geri tuşu: kurulum akışında bir önceki ekrana döner.
    BackHandler(
        enabled = currentScreen == Screen.EnterPoP ||
            currentScreen == Screen.WifiSelect ||
            currentScreen == Screen.FindingServer ||
            currentScreen == Screen.ManualServer ||
            currentScreen == Screen.ProvisioningProgress
    ) {
        val previous = when (currentScreen) {
            Screen.EnterPoP -> Screen.DeviceScan
            Screen.WifiSelect -> Screen.EnterPoP
            Screen.FindingServer -> Screen.WifiSelect
            Screen.ManualServer -> Screen.FindingServer
            Screen.ProvisioningProgress -> Screen.WifiSelect
            else -> null
        }
        if (previous != null) {
            viewModel.navigateTo(previous)
        }
    }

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
                scanError = wifiScanError,
                onRefreshWifi = { viewModel.scanWifi() },
                onWifiSubmitted = { ssid, pass -> viewModel.setWifiCredentials(ssid, pass) }
            )
        }
        Screen.FindingServer -> {
            ServerDiscoveryScreen(
                state = discovery,
                onRetry = { viewModel.findServerAndStart() },
                onManual = { viewModel.navigateTo(Screen.ManualServer) }
            )
        }
        Screen.ManualServer -> {
            ServerConfigScreen(
                initialServerUrl = viewModel.serverUrl,
                initialRegKey = viewModel.regKey,
                onSubmitConfig = { url, key -> viewModel.setServerConfig(url, key) },
                onBack = { viewModel.navigateTo(Screen.FindingServer) }
            )
        }
        Screen.ProvisioningProgress -> {
            ProvisioningProgressScreen(
                step = provisioningStep,
                error = provisioningError,
                onRetry = { viewModel.retryProvisioning() },
                onReset = { viewModel.resetFlow() },
                onSuccessFinished = {
                    MediPrefs.saveDevice(
                        context,
                        viewModel.deviceId,
                        viewModel.selectedDevice?.name?.removePrefix("PROV_") ?: ""
                    )
                    viewModel.navigateTo(Screen.Completion)
                }
            )
        }
        Screen.Completion -> {
            LaunchedEffect(Unit) { viewModel.refreshPairCode() }
            CompletionScreen(
                deviceName = viewModel.selectedDevice?.name?.removePrefix("PROV_") ?: "MediBot",
                wifiSsid = viewModel.selectedWifiSsid,
                serverUrl = viewModel.serverUrl,
                pairCode = pairCode,
                verified = !verifySkipped,
                onRefreshCode = { viewModel.refreshPairCode() },
                onOpenMeds = onOpenMeds,
                onFinish = {
                    MediPrefs.saveDevice(
                        context,
                        viewModel.deviceId,
                        viewModel.selectedDevice?.name?.removePrefix("PROV_") ?: ""
                    )
                    provisioned = true
                    forceScan = false
                }
            )
        }
    }
}
