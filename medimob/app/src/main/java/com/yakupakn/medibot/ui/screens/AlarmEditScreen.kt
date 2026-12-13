package com.yakupakn.medibot.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Medication
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.yakupakn.medibot.alarm.Alarm
import com.yakupakn.medibot.alarm.AlarmMath

/**
 * Alarm ekleme/düzenleme. Saat, etiket, günler, ses/titreşim ve erteleme süresi.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AlarmEditScreen(
    initial: Alarm?,
    medNames: List<String>,
    onSave: (Alarm) -> Unit,
    onCancel: () -> Unit,
) {
    val initialHour = initial?.hour ?: 9
    val initialMinute = initial?.minute ?: 0
    val picker = rememberTimePickerState(
        initialHour = initialHour,
        initialMinute = initialMinute,
        is24Hour = true
    )

    var label by remember { mutableStateOf(initial?.label ?: "") }
    var days by remember { mutableStateOf(initial?.days ?: emptySet<Int>()) }
    var sound by remember { mutableStateOf(initial?.sound ?: true) }
    var vibrate by remember { mutableStateOf(initial?.vibrate ?: true) }
    var snooze by remember { mutableStateOf(initial?.snoozeMinutes ?: 10) }
    var error by remember { mutableStateOf<String?>(null) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(if (initial == null) "Yeni Alarm" else "Alarmı Düzenle") },
                navigationIcon = {
                    IconButton(onClick = onCancel) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "Geri")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp)
        ) {
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                TimePicker(state = picker)
            }

            OutlinedTextField(
                value = label,
                onValueChange = {
                    label = it
                    error = null
                },
                label = { Text("Etiket / ilaç adı") },
                placeholder = { Text("Örn. Metformin 500 mg") },
                singleLine = true,
                isError = error != null,
                supportingText = error?.let { { Text(it) } },
                modifier = Modifier.fillMaxWidth()
            )

            if (medNames.isNotEmpty()) {
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "İlaçlarımdan seç",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.height(4.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    medNames.forEach { name ->
                        FilterChip(
                            selected = label == name,
                            onClick = { label = name },
                            label = { Text(name, maxLines = 1) },
                            leadingIcon = {
                                Icon(
                                    Icons.Default.Medication,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        )
                    }
                }
            }

            Spacer(Modifier.height(14.dp))

            Text(
                text = "Tekrar",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold
            )
            Spacer(Modifier.height(6.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                AssistChip(
                    onClick = { days = emptySet() },
                    label = { Text("Her gün") },
                    leadingIcon = if (days.isEmpty()) {
                        { Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp)) }
                    } else null
                )
                AssistChip(
                    onClick = { days = setOf(1, 2, 3, 4, 5) },
                    label = { Text("Hafta içi") }
                )
                AssistChip(
                    onClick = { days = setOf(6, 7) },
                    label = { Text("Hafta sonu") }
                )
            }

            Spacer(Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                for (d in 1..7) {
                    val on = d in days
                    FilterChip(
                        selected = on,
                        onClick = {
                            days = if (on) days - d else days + d
                        },
                        label = { Text(AlarmMath.shortDay(d), maxLines = 1) },
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            Spacer(Modifier.height(14.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Ses", style = MaterialTheme.typography.bodyLarge)
                    Text(
                        "Alarm sesi çalsın",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(checked = sound, onCheckedChange = { sound = it })
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Titreşim", style = MaterialTheme.typography.bodyLarge)
                    Text(
                        "Telefon titresin",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(checked = vibrate, onCheckedChange = { vibrate = it })
            }

            Spacer(Modifier.height(10.dp))

            Text(
                text = "Erteleme süresi",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold
            )
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(5, 10, 15, 30).forEach { m ->
                    FilterChip(
                        selected = snooze == m,
                        onClick = { snooze = m },
                        label = { Text("$m dk") }
                    )
                }
            }

            Spacer(Modifier.height(22.dp))

            Button(
                onClick = {
                    if (label.isBlank()) {
                        error = "Bir etiket veya ilaç adı girin."
                        return@Button
                    }
                    val updated = (initial ?: Alarm(
                        hour = picker.hour,
                        minute = picker.minute,
                        label = label.trim()
                    )).copy(
                        hour = picker.hour,
                        minute = picker.minute,
                        label = label.trim(),
                        days = days,
                        sound = sound,
                        vibrate = vibrate,
                        snoozeMinutes = snooze,
                        enabled = true,
                    )
                    onSave(updated)
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp)
            ) {
                Text(if (initial == null) "Alarmı Kur" else "Kaydet")
            }

            Spacer(Modifier.height(10.dp))
            Text(
                text = "Alarm telefonun kendi saatinde çalar; internet veya MediBot cihazı gerekmez.",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(Modifier.height(24.dp))
        }
    }
}
