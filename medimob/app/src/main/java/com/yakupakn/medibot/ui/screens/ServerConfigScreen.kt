package com.yakupakn.medibot.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Dns
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ServerConfigScreen(
    initialServerUrl: String,
    initialRegKey: String,
    onSubmitConfig: (String, String) -> Unit
) {
    var urlInput by remember { mutableStateOf(initialServerUrl) }
    var regKeyInput by remember { mutableStateOf(initialRegKey) }
    var errorText by remember { mutableStateOf<String?>(null) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Sunucu Bilgileri") }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = Icons.Default.Dns,
                contentDescription = null,
                modifier = Modifier.size(64.dp),
                tint = MaterialTheme.colorScheme.primary
            )

            Spacer(modifier = Modifier.height(16.dp))

            Text(
                text = "server.py Sunucu Ayarları",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = "MediBot'un bilgisayarınızda çalışan server.py sunucusuna bağlanabilmesi için gerekli adres ve anahtarı girin.",
                style = MaterialTheme.typography.bodyMedium,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Spacer(modifier = Modifier.height(24.dp))

            OutlinedTextField(
                value = urlInput,
                onValueChange = {
                    urlInput = it
                    errorText = null
                },
                label = { Text("Sunucu Adresi (URL)") },
                placeholder = { Text("http://192.168.1.100:8000") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = regKeyInput,
                onValueChange = {
                    regKeyInput = it
                    errorText = null
                },
                label = { Text("Kayıt Anahtarı (REG_KEY)") },
                placeholder = { Text("config.json içinde tanımlı reg_key") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            if (errorText != null) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = errorText!!,
                    color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodySmall
                )
            }

            Spacer(modifier = Modifier.height(32.dp))

            Button(
                onClick = {
                    val url = urlInput.trim()
                    val key = regKeyInput.trim()
                    if (url.isEmpty()) {
                        errorText = "Lütfen geçerli bir sunucu adresi girin."
                    } else if (!url.startsWith("http://") && !url.startsWith("https://")) {
                        errorText = "Sunucu adresi http:// veya https:// ile başlamalıdır."
                    } else if (key.isEmpty()) {
                        errorText = "Lütfen config.json'daki reg_key değerini girin."
                    } else {
                        onSubmitConfig(url, key)
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
            ) {
                Text("Kurulumu Başlat")
            }
        }
    }
}
