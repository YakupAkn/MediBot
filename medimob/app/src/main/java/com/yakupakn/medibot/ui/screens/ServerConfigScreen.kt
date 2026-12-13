package com.yakupakn.medibot.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.yakupakn.medibot.data.MediApi

/**
 * Yalnızca otomatik bulma başarısız olursa gösterilen yedek ekran.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ServerConfigScreen(
    initialServerUrl: String,
    initialRegKey: String,
    onSubmitConfig: (String, String) -> Unit,
    onBack: () -> Unit = {},
) {
    var urlInput by remember { mutableStateOf(initialServerUrl) }
    var regKeyInput by remember { mutableStateOf(initialRegKey.ifBlank { MediApi.DEFAULT_REG_KEY }) }
    var errorText by remember { mutableStateOf<String?>(null) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Sunucu Adresi") },
                navigationIcon = {
                    TextButton(onClick = onBack) { Text("Geri") }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(24.dp)
        ) {
            Text(
                text = "Elle bağlantı",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )

            Spacer(Modifier.height(6.dp))

            Text(
                text = "Bu ekran isteğe bağlı. Bilgisayarda server.py çalışırken ekranda yazan adresi yazabilirsin " +
                    "(örn. http://192.168.1.20:8000).",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Spacer(Modifier.height(20.dp))

            OutlinedTextField(
                value = urlInput,
                onValueChange = {
                    urlInput = it
                    errorText = null
                },
                label = { Text("Sunucu adresi") },
                placeholder = { Text("http://192.168.1.20:8000") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(Modifier.height(12.dp))

            OutlinedTextField(
                value = regKeyInput,
                onValueChange = {
                    regKeyInput = it
                    errorText = null
                },
                label = { Text("Kayıt anahtarı") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            if (errorText != null) {
                Spacer(Modifier.height(6.dp))
                Text(
                    text = errorText!!,
                    color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodySmall
                )
            }

            Spacer(Modifier.height(16.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Default.Info,
                    contentDescription = null,
                    modifier = Modifier.size(16.dp),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    text = "Kayıt anahtarı varsayılan olarak projeyle gelir.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Spacer(Modifier.weight(1f))

            Button(
                onClick = {
                    val base = MediApi.normalizeBase(urlInput)
                    val key = regKeyInput.trim()
                    when {
                        base.isEmpty() -> errorText = "Sunucu adresi boş olamaz."
                        key.isEmpty() -> errorText = "Kayıt anahtarı boş olamaz."
                        else -> onSubmitConfig(base, key)
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp)
            ) {
                Text("Kurulumu Başlat")
            }
        }
    }
}
