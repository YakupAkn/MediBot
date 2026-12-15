package com.yakupakn.medibot.ui.screens

import android.Manifest
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Medication
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.yakupakn.medibot.alarm.Alarm
import com.yakupakn.medibot.alarm.AlarmMath
import com.yakupakn.medibot.alarm.AlarmScheduler
import com.yakupakn.medibot.alarm.AlarmViewModel
import org.json.JSONArray

private fun hasNotifPermission(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
        context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
        android.content.pm.PackageManager.PERMISSION_GRANTED

private fun loadMedNames(context: Context): List<String> {
    val raw = context.getSharedPreferences("medibot", Context.MODE_PRIVATE)
        .getString("med_names", "") ?: ""
    return try {
        val arr = JSONArray(raw)
        (0 until arr.length()).map { arr.optString(it) }.filter { it.isNotBlank() }
    } catch (_: Exception) {
        emptyList()
    }
}

/**
 * Telefonun kendi alarmları. Kurulum ekranından bağımsız çalışır;
 * internet/cihaz olmadan da alarm çalar.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AlarmListScreen(
    initialLabel: String? = null,
    onConsumedInitial: () -> Unit = {},
    onOpenMeds: () -> Unit = {},
    vm: AlarmViewModel = viewModel(),
) {
    val context = LocalContext.current
    val alarms by vm.alarms.collectAsState()
    val today by vm.today.collectAsState()

    var editing by remember { mutableStateOf<Alarm?>(null) }
    var showNew by remember { mutableStateOf(false) }
    var notifOk by remember { mutableStateOf(hasNotifPermission(context)) }
    var exactOk by remember { mutableStateOf(AlarmScheduler.canScheduleExact(context)) }
    val medNames = loadMedNames(context)

    val notifLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted -> notifOk = granted }

    LaunchedEffect(Unit) {
        vm.refresh()
        if (!notifOk && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    LaunchedEffect(initialLabel) {
        if (!initialLabel.isNullOrBlank()) {
            editing = Alarm(hour = 9, minute = 0, label = initialLabel)
            onConsumedInitial()
        }
    }

    // Donanım geri tuşu düzenleme ekranından listeye döner.
    BackHandler(enabled = showNew || editing != null) {
        showNew = false
        editing = null
    }

    if (showNew || editing != null) {
        AlarmEditScreen(
            initial = editing,
            medNames = medNames,
            onSave = { alarm ->
                vm.save(alarm)
                showNew = false
                editing = null
            },
            onCancel = {
                showNew = false
                editing = null
            }
        )
        return
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Alarmlarım") },
                actions = {
                    IconButton(onClick = {
                        vm.refresh()
                        notifOk = hasNotifPermission(context)
                        exactOk = AlarmScheduler.canScheduleExact(context)
                    }) {
                        Icon(Icons.Default.Notifications, contentDescription = "Durumu yenile")
                    }
                }
            )
        },
        floatingActionButton = {
            ExtendedFloatingActionButton(
                onClick = { showNew = true },
                icon = { Icon(Icons.Default.Add, contentDescription = null) },
                text = { Text("Alarm ekle") }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            if (!notifOk) {
                PermissionCard(
                    title = "Bildirim izni kapalı",
                    text = "Alarmın zamanında görünmesi için bildirim izni gerekli.",
                    button = "İzin Ver",
                    onButton = { notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }
                )
            }
            if (!exactOk) {
                PermissionCard(
                    title = "Kesin alarm izni kapalı",
                    text = "Alarm birkaç dakika gecikebilir. Tam zamanında çalması için izin verin.",
                    button = "Ayarları Aç",
                    onButton = {
                        try {
                            context.startActivity(
                                Intent(
                                    Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                    Uri.parse("package:${context.packageName}")
                                )
                            )
                        } catch (_: Exception) {
                        }
                    }
                )
            }

            if (alarms.isNotEmpty()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${alarms.count { it.enabled }} aktif alarm",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = "Bugün ${today.first} alındı · ${today.second} ertelendi",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            if (alarms.isEmpty()) {
                EmptyAlarms(onAdd = { showNew = true }, onOpenMeds = onOpenMeds)
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 96.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(alarms, key = { it.id }) { alarm ->
                        AlarmCard(
                            alarm = alarm,
                            nextMillis = vm.nextMillis(alarm),
                            onToggle = { vm.setEnabled(alarm.id, it) },
                            onEdit = { editing = alarm },
                            onTest = { vm.test(alarm) },
                            onDelete = { vm.delete(alarm.id) },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PermissionCard(
    title: String,
    text: String,
    button: String,
    onButton: () -> Unit,
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 4.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.errorContainer.copy(alpha = .55f)
        )
    ) {
        Column(Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    Icons.Default.Warning, contentDescription = null,
                    tint = MaterialTheme.colorScheme.onErrorContainer
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onErrorContainer
                )
            }
            Spacer(Modifier.height(4.dp))
            Text(
                text = text,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onErrorContainer
            )
            TextButton(onClick = onButton) { Text(button) }
        }
    }
}

@Composable
private fun AlarmCard(
    alarm: Alarm,
    nextMillis: Long?,
    onToggle: (Boolean) -> Unit,
    onEdit: () -> Unit,
    onTest: () -> Unit,
    onDelete: () -> Unit,
) {
    val scheme = MaterialTheme.colorScheme
    val shape = RoundedCornerShape(16.dp)
    var confirmDelete by remember { mutableStateOf(false) }

    Surface(
        shape = shape,
        color = if (alarm.enabled) scheme.surfaceVariant else scheme.surfaceVariant.copy(alpha = .5f),
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .clickable(onClick = onEdit)
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = alarm.timeText,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = if (alarm.enabled) scheme.onSurface else scheme.onSurfaceVariant
                )
                Text(
                    text = AlarmMath.daysLabel(alarm.days),
                    style = MaterialTheme.typography.labelSmall,
                    color = scheme.onSurfaceVariant
                )
            }

            Spacer(Modifier.width(14.dp))

            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (alarm.medName.isNotBlank() || alarm.label.isNotBlank()) {
                        Icon(
                            Icons.Default.Medication, contentDescription = null,
                            modifier = Modifier.size(15.dp),
                            tint = scheme.primary
                        )
                        Spacer(Modifier.width(4.dp))
                    }
                    Text(
                        text = alarm.label,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1
                    )
                }
                Text(
                    text = if (!alarm.enabled) "Kapalı"
                    else nextMillis?.let {
                        "Sonraki: ${AlarmMath.humanRemaining(it, System.currentTimeMillis())}"
                    } ?: "Zamanlanamadı",
                    style = MaterialTheme.typography.bodySmall,
                    color = scheme.onSurfaceVariant,
                    maxLines = 1
                )
            }

            IconButton(onClick = onTest) {
                Icon(
                    Icons.Default.PlayArrow, contentDescription = "15 saniye sonra test et",
                    tint = scheme.primary
                )
            }
            IconButton(onClick = { confirmDelete = true }) {
                Icon(
                    Icons.Default.Delete, contentDescription = "Sil",
                    tint = scheme.error.copy(alpha = .85f)
                )
            }
            Switch(checked = alarm.enabled, onCheckedChange = onToggle)
        }
    }

    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text("Alarmı sil") },
            text = { Text("\"${alarm.label}\" alarmı silinsin mi?") },
            confirmButton = {
                TextButton(onClick = {
                    confirmDelete = false
                    onDelete()
                }) { Text("Sil") }
            },
            dismissButton = {
                TextButton(onClick = { confirmDelete = false }) { Text("Vazgeç") }
            }
        )
    }
}

@Composable
private fun EmptyAlarms(onAdd: () -> Unit, onOpenMeds: () -> Unit) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(32.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(96.dp)
                    .clip(RoundedCornerShape(28.dp))
                    .background(MaterialTheme.colorScheme.primaryContainer),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    Icons.Default.Alarm, contentDescription = null,
                    modifier = Modifier.size(46.dp),
                    tint = MaterialTheme.colorScheme.primary
                )
            }
            Spacer(Modifier.height(18.dp))
            Text(
                text = "Henüz alarm yok",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = "İlaç saatlerinizi ekleyin. Alarm, MediBot cihazı veya internet olmadan da telefonunuzda çalar.",
                style = MaterialTheme.typography.bodySmall,
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(Modifier.height(18.dp))
            Button(onClick = onAdd) {
                Icon(Icons.Default.Add, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text("İlk alarmı ekle")
            }
            Spacer(Modifier.height(6.dp))
            TextButton(onClick = onOpenMeds) { Text("İlaçlarımdan seç") }
        }
    }
}
