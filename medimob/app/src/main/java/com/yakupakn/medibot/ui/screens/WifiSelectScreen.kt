package com.yakupakn.medibot.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.yakupakn.medibot.data.WifiNetworkItem

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun WifiSelectScreen(
    wifiList: List<WifiNetworkItem>,
    isScanning: Boolean,
    onRefreshWifi: () -> Unit,
    onWifiSubmitted: (String, String) -> Unit
) {
    var selectedSsid by remember { mutableStateOf("") }
    var customSsid by remember { mutableStateOf("") }
    var isCustomSelected by remember { mutableStateOf(false) }
    var passwordInput by remember { mutableStateOf("") }
    var errorText by remember { mutableStateOf<String?>(null) }

    val activeSsid = if (isCustomSelected) customSsid else selectedSsid

    // Ekran ilk acildiginda liste bossa otomatik tara (bazi cihazlarda
    // PoP ekranindan sonra tarama baslamamis olabiliyor).
    LaunchedEffect(Unit) {
        if (wifiList.isEmpty() && !isScanning) onRefreshWifi()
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
                .padding(16.dp)
        ) {
            if (isScanning) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "MediBot Wi-Fi ağlarını tarıyor...",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.primary
                )
                Spacer(modifier = Modifier.height(12.dp))
            }

            Text(
                text = "Cihazın Bağlanacağı Wi-Fi Ağını Seçin:",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )

            if (!isScanning && wifiList.isEmpty()) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "Ağ bulunamadı. Cihaz yakında mı? Yenile'ye basıp tekrar dene.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedButton(onClick = onRefreshWifi, modifier = Modifier.fillMaxWidth()) {
                    Text("Yeniden Tara")
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                items(wifiList) { net ->
                    val isSelected = (!isCustomSelected && selectedSsid == net.ssid)
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                selectedSsid = net.ssid
                                isCustomSelected = false
                            },
                        colors = CardDefaults.cardColors(
                            containerColor = if (isSelected) MaterialTheme.colorScheme.primaryContainer
                            else MaterialTheme.colorScheme.surfaceVariant
                        )
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Default.Wifi,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Text(
                                text = net.ssid,
                                style = MaterialTheme.typography.bodyLarge,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                modifier = Modifier.weight(1f)
                            )
                            if (net.isProtected) {
                                Icon(
                                    imageVector = Icons.Default.Lock,
                                    contentDescription = "Şifreli",
                                    modifier = Modifier.size(16.dp),
                                    tint = MaterialTheme.colorScheme.outline
                                )
                            }
                        }
                    }
                }

                item {
                    OutlinedButton(
                        onClick = {
                            isCustomSelected = true
                            selectedSsid = ""
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(if (isCustomSelected) "✔ Özel Ağ Adı Giriliyor" else "+ Gizli / Manuel Ağ Adı Gir")
                    }
                }
            }

            if (isCustomSelected) {
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = customSsid,
                    onValueChange = { customSsid = it },
                    label = { Text("Wi-Fi Ağ Adı (SSID)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = passwordInput,
                onValueChange = {
                    passwordInput = it
                    errorText = null
                },
                label = { Text("Wi-Fi Şifresi") },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                modifier = Modifier.fillMaxWidth(),
                isError = errorText != null
            )

            if (errorText != null) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = errorText!!,
                    color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodySmall
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            Button(
                onClick = {
                    if (activeSsid.isEmpty()) {
                        errorText = "Lütfen bir Wi-Fi ağı seçin veya ağ adını girin."
                    } else {
                        onWifiSubmitted(activeSsid, passwordInput)
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
            ) {
                Text("Devam Et")
            }
        }
    }
}
