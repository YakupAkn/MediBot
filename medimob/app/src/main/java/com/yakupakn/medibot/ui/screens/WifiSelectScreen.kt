package com.yakupakn.medibot.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.yakupakn.medibot.data.WifiNetworkItem
import com.yakupakn.medibot.ui.components.SignalBars
import com.yakupakn.medibot.ui.components.SignalMeter
import com.yakupakn.medibot.ui.components.rssiLabel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun WifiSelectScreen(
    wifiList: List<WifiNetworkItem>,
    isScanning: Boolean,
    scanError: String?,
    onRefreshWifi: () -> Unit,
    onWifiSubmitted: (String, String) -> Unit
) {
    var selectedSsid by remember { mutableStateOf("") }
    var customSsid by remember { mutableStateOf("") }
    var isCustomSelected by remember { mutableStateOf(false) }
    var passwordInput by remember { mutableStateOf("") }
    var errorText by remember { mutableStateOf<String?>(null) }

    val activeSsid = if (isCustomSelected) customSsid else selectedSsid

    // En güçlü sinyal üstte: kullanıcı ilk gördüğü ağa bağlanma eğiliminde.
    val sorted = remember(wifiList) { wifiList.sortedByDescending { it.rssi } }

    // İlk açılışta ya da liste boş kaldığında bir kez otomatik tara.
    // Böylece "Wi-Fi adını alamıyorum" durumunda kullanıcı müdahalesi gerekmez.
    var autoRetried by remember { mutableStateOf(false) }
    LaunchedEffect(isScanning, wifiList.size, scanError) {
        if (!isScanning && wifiList.isEmpty() && !autoRetried) {
            autoRetried = true
            onRefreshWifi()
        }
    }
    LaunchedEffect(wifiList.size) {
        if (wifiList.isNotEmpty()) autoRetried = false
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Wi-Fi Ağı Seçin") },
                actions = {
                    IconButton(onClick = onRefreshWifi, enabled = !isScanning) {
                        Icon(Icons.Default.Refresh, contentDescription = "Yenile")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp)
                .padding(top = 8.dp, bottom = 12.dp)
        ) {
            if (isScanning) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "MediBot Wi-Fi ağlarını tarıyor…",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.primary
                )
                Spacer(Modifier.height(12.dp))
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "Cihazın Bağlanacağı Ağ",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.weight(1f)
                )
                if (sorted.isNotEmpty()) {
                    Text(
                        text = "${sorted.size} ağ",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            Text(
                text = "Güçlü sinyalden zayıfa sıralı",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (!isScanning && sorted.isEmpty()) {
                Spacer(Modifier.height(10.dp))
                Text(
                    text = scanError
                        ?: "Ağ bulunamadı. Cihaz yakında mı? Yenile'ye basıp tekrar dene.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "İpucu: ESP32 yalnızca 2,4 GHz ağları görür. Ağ adını aşağıdan elle de girebilirsiniz.",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.height(6.dp))
                OutlinedButton(onClick = onRefreshWifi, modifier = Modifier.fillMaxWidth()) {
                    Text("Yeniden Tara")
                }
            }

            Spacer(Modifier.height(10.dp))

            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                items(sorted) { net ->
                    val isSelected = !isCustomSelected && selectedSsid == net.ssid
                    WifiRow(
                        net = net,
                        selected = isSelected,
                        onClick = {
                            selectedSsid = net.ssid
                            isCustomSelected = false
                            errorText = null
                        }
                    )
                }

                item {
                    OutlinedButton(
                        onClick = {
                            isCustomSelected = true
                            selectedSsid = ""
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(if (isCustomSelected) "✔ Özel ağ adı giriliyor" else "+ Gizli / manuel ağ adı gir")
                    }
                }
            }

            if (isCustomSelected) {
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = customSsid,
                    onValueChange = { customSsid = it },
                    label = { Text("Wi-Fi Ağ Adı (SSID)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            Spacer(Modifier.height(10.dp))

            OutlinedTextField(
                value = passwordInput,
                onValueChange = {
                    passwordInput = it
                    errorText = null
                },
                label = { Text("Wi-Fi Şifresi") },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(
                    keyboardType = KeyboardType.Password,
                    imeAction = ImeAction.Done
                ),
                modifier = Modifier.fillMaxWidth(),
                isError = errorText != null,
                supportingText = errorText?.let { { Text(it) } }
            )

            Spacer(Modifier.height(12.dp))

            Button(
                onClick = {
                    if (activeSsid.isBlank()) {
                        errorText = "Lütfen bir Wi-Fi ağı seçin veya ağ adını girin."
                    } else {
                        onWifiSubmitted(activeSsid, passwordInput)
                    }
                },
                enabled = !isScanning,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
            ) {
                Text("Devam Et")
            }
        }
    }
}

@Composable
private fun WifiRow(
    net: WifiNetworkItem,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val scheme = MaterialTheme.colorScheme
    val shape = RoundedCornerShape(12.dp)
    val border = if (selected) scheme.primary else scheme.outlineVariant.copy(alpha = .5f)
    val bg = if (selected) scheme.primaryContainer.copy(alpha = .55f) else scheme.surfaceVariant

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(bg)
            .border(if (selected) 1.5.dp else 1.dp, border, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = net.ssid,
                    style = MaterialTheme.typography.bodyLarge,
                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                    maxLines = 1,
                    modifier = Modifier.weight(1f, fill = false)
                )
                if (net.isProtected) {
                    Spacer(Modifier.width(6.dp))
                    Icon(
                        imageVector = Icons.Default.Lock,
                        contentDescription = "Şifreli",
                        modifier = Modifier.size(14.dp),
                        tint = scheme.onSurfaceVariant
                    )
                }
            }
            Spacer(Modifier.height(2.dp))
            Text(
                text = rssiLabel(net.rssi),
                style = MaterialTheme.typography.labelSmall,
                color = scheme.onSurfaceVariant
            )
        }

        SignalMeter(rssi = net.rssi)

        if (selected) {
            Spacer(Modifier.width(8.dp))
            Icon(
                imageVector = Icons.Default.CheckCircle,
                contentDescription = "Seçili",
                tint = scheme.primary,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}
