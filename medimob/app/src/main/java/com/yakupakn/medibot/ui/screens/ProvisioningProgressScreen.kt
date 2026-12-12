package com.yakupakn.medibot.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.yakupakn.medibot.data.ProvisioningError
import com.yakupakn.medibot.data.ProvisioningStep

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProvisioningProgressScreen(
    step: ProvisioningStep,
    error: ProvisioningError?,
    onRetry: () -> Unit,
    onReset: () -> Unit,
    onSuccessFinished: () -> Unit
) {
    if (step == ProvisioningStep.SUCCESS) {
        onSuccessFinished()
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Kurulum Yapılıyor") }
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
            if (error != null) {
                Icon(
                    imageVector = Icons.Default.Error,
                    contentDescription = null,
                    modifier = Modifier.size(72.dp),
                    tint = MaterialTheme.colorScheme.error
                )
                Spacer(modifier = Modifier.height(16.dp))

                Text(
                    text = "Kurulum Başarısız!",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.error
                )

                Spacer(modifier = Modifier.height(12.dp))

                Card(
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.errorContainer
                    ),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = error.message,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onErrorContainer,
                        modifier = Modifier.padding(16.dp),
                        textAlign = TextAlign.Center
                    )
                }

                Spacer(modifier = Modifier.height(32.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    OutlinedButton(
                        onClick = onReset,
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                    ) {
                        Text("Baştan Başla")
                    }

                    Button(
                        onClick = onRetry,
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                    ) {
                        Icon(Icons.Default.Refresh, contentDescription = null)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Tekrar Dene")
                    }
                }
            } else {
                CircularProgressIndicator(
                    modifier = Modifier.size(64.dp),
                    strokeWidth = 6.dp,
                    color = MaterialTheme.colorScheme.primary
                )

                Spacer(modifier = Modifier.height(24.dp))

                Text(
                    text = "MediBot Ayarlanıyor...",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )

                Spacer(modifier = Modifier.height(24.dp))

                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    StepItem(
                        title = "1. BLE Bağlantısı Oluşturma",
                        isCompleted = step.ordinal > ProvisioningStep.CONNECTING_BLE.ordinal,
                        isActive = step == ProvisioningStep.CONNECTING_BLE
                    )
                    StepItem(
                        title = "2. Sunucu Bilgileri Aktarılıyor",
                        isCompleted = step.ordinal > ProvisioningStep.SENDING_CUSTOM_CONFIG.ordinal,
                        isActive = step == ProvisioningStep.SENDING_CUSTOM_CONFIG
                    )
                    StepItem(
                        title = "3. Wi-Fi Bilgileri Gönderiliyor",
                        isCompleted = step.ordinal > ProvisioningStep.SENDING_WIFI_CREDENTIALS.ordinal,
                        isActive = step == ProvisioningStep.SENDING_WIFI_CREDENTIALS
                    )
                    StepItem(
                        title = "4. Cihaz Ağa Bağlanıyor",
                        isCompleted = step == ProvisioningStep.SUCCESS,
                        isActive = step == ProvisioningStep.APPLYING_CONFIG
                    )
                }
            }
        }
    }
}

@Composable
private fun StepItem(
    title: String,
    isCompleted: Boolean,
    isActive: Boolean
) {
    Card(
        colors = CardDefaults.cardColors(
            containerColor = when {
                isCompleted -> MaterialTheme.colorScheme.primaryContainer
                isActive -> MaterialTheme.colorScheme.surfaceVariant
                else -> MaterialTheme.colorScheme.surface
            }
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (isCompleted) {
                Icon(
                    imageVector = Icons.Default.CheckCircle,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary
                )
            } else if (isActive) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp),
                    strokeWidth = 2.dp
                )
            } else {
                Box(
                    modifier = Modifier
                        .size(20.dp)
                )
            }

            Spacer(modifier = Modifier.width(12.dp))

            Text(
                text = title,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = if (isActive || isCompleted) FontWeight.Bold else FontWeight.Normal,
                color = if (isActive) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
            )
        }
    }
}
