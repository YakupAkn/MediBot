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
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.viewmodel.compose.viewModel
import com.yakupakn.medibot.data.BleDeviceItem
import com.yakupakn.medibot.data.MediPrefs
import com.yakupakn.medibot.data.ProvisioningError
import com.yakupakn.medibot.data.ProvisioningStep
import com.yakupakn.medibot.data.WifiNetworkItem
import com.yakupakn.medibot.ui.components.SwipeBackContainer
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
    var showCancelProvisioning by remember { mutableStateOf(false) }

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

    val finishToHome = {
        MediPrefs.saveDevice(
            context,
            viewModel.deviceId,
            viewModel.selectedDevice?.name?.removePrefix("PROV_") ?: ""
        )
        provisioned = true
        forceScan = false
    }

    // Kurulum tamamlandıysa geri tuşu cihaz ana ekranına döner.
    BackHandler(enabled = currentScreen == Screen.Completion) {
        finishToHome()
    }

    // Kurulum sürerken geri: onay sormadan işlemi iptal etme.
    BackHandler(enabled = currentScreen == Screen.ProvisioningProgress && !showCancelProvisioning) {
        showCancelProvisioning = true
    }

    val backTarget = when (currentScreen) {
        Screen.EnterPoP -> Screen.DeviceScan
        Screen.WifiSelect -> Screen.EnterPoP
        Screen.FindingServer -> Screen.WifiSelect
        Screen.ManualServer -> Screen.FindingServer
        else -> null
    }

    val screenContent: @Composable (Screen) -> Unit = { screen ->
        ProvisioningContent(
            screen = screen,
            viewModel = viewModel,
            discoveredDevices = discoveredDevices,
            isScanningBle = isScanningBle,
            wifiList = wifiList,
            isScanningWifi = isScanningWifi,
            wifiScanError = wifiScanError,
            verifySkipped = verifySkipped,
            provisioningStep = provisioningStep,
            provisioningError = provisioningError,
            discovery = discovery,
            pairCode = pairCode,
            onOpenMeds = onOpenMeds,
            onCompletionFinished = finishToHome,
        )
    }

    if (backTarget != null) {
        SwipeBackContainer(
            enabled = true,
            onBack = { viewModel.navigateTo(backTarget) },
            background = { screenContent(backTarget) }
        ) {
            screenContent(currentScreen)
        }
    } else {
        screenContent(currentScreen)
    }

    if (showCancelProvisioning) {
        AlertDialog(
            onDismissRequest = { showCancelProvisioning = false },
            title = { Text("Kurulum iptal edilsin mi?") },
            text = { Text("Cihaz kurulumu devam ediyor. Geri dönersen kurulum baştan yapılmalıdır.") },
            confirmButton = {
                TextButton(onClick = {
                    showCancelProvisioning = false
                    viewModel.navigateTo(Screen.WifiSelect)
                }) { Text("Evet, geri dön") }
            },
            dismissButton = {
                TextButton(onClick = { showCancelProvisioning = false }) {
                    Text("Kuruluma devam et")
                }
            }
        )
    }
}

@Composable
private fun ProvisioningContent(
    screen: Screen,
    viewModel: ProvisioningViewModel,
    discoveredDevices: List<BleDeviceItem>,
    isScanningBle: Boolean,
    wifiList: List<WifiNetworkItem>,
    isScanningWifi: Boolean,
    wifiScanError: String?,
    verifySkipped: Boolean,
    provisioningStep: ProvisioningStep,
    provisioningError: ProvisioningError?,
    discovery: DiscoveryState,
    pairCode: String?,
    onOpenMeds: () -> Unit,
    onCompletionFinished: () -> Unit,
) {
    when (screen) {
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
                onFinish = onCompletionFinished
            )
        }
    }
}
