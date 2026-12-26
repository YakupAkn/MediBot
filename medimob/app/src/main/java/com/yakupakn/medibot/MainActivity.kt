package com.yakupakn.medibot

import android.os.Bundle
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.ClipOp
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.core.view.WindowCompat
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.Bluetooth
import androidx.compose.material.icons.filled.Medication
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.yakupakn.medibot.data.MediPrefs
import com.yakupakn.medibot.provisioning.MediBotProvisioner
import com.yakupakn.medibot.ui.MediBotApp
import com.yakupakn.medibot.ui.components.SwipeBackContainer
import com.yakupakn.medibot.ui.screens.AlarmListScreen
import com.yakupakn.medibot.ui.screens.MedsScreen
import com.yakupakn.medibot.ui.screens.SettingsScreen
import com.yakupakn.medibot.ui.theme.MediBotTheme
import kotlinx.coroutines.launch
import kotlin.math.hypot
import kotlin.math.max

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        // Otomatik test modu: adb ile "medibot_selftest" extra'si verilirse
        // arayuz tiklamasi olmadan BLE + WiFi taramasi calistirilir.
        if (intent?.getBooleanExtra("medibot_selftest", false) == true) {
            val pop = intent.getStringExtra("medibot_pop") ?: "UTM6382B"
            MediBotProvisioner(applicationContext).runSelfTest(
                pop = pop,
                ssid = intent.getStringExtra("medibot_ssid"),
                wifiPass = intent.getStringExtra("medibot_pass"),
                serverUrl = intent.getStringExtra("medibot_server"),
                regKey = intent.getStringExtra("medibot_regkey")
            )
        }

        setContent {
            val context = LocalContext.current
            val prefs = remember { MediPrefs.get(context) }
            val systemDark = isSystemInDarkTheme()
            var darkTheme by remember {
                mutableStateOf(
                    when (prefs.getString("theme_mode", null)) {
                        "dark" -> true
                        "light" -> false
                        else -> systemDark
                    }
                )
            }
            var elderlyMode by remember {
                mutableStateOf(MediPrefs.elderlyMode(context))
            }

            // Yaşlı modunda ekran parlaklığını en yükseğe çıkar.
            DisposableEffect(elderlyMode) {
                val window = this@MainActivity.window
                val attrs = window.attributes
                attrs.screenBrightness = if (elderlyMode) 1f else -1f
                window.attributes = attrs
                onDispose {
                    val restore = window.attributes
                    restore.screenBrightness = -1f
                    window.attributes = restore
                }
            }

            // Tema değişimi: eski ekranın görüntüsü üstte kalır, tıklanan
            // butondan büyüyen delikten yeni tema (yazılar dahil) görünür.
            val snapshotLayer = rememberGraphicsLayer()
            var oldFrame by remember { mutableStateOf<ImageBitmap?>(null) }
            val progress = remember { Animatable(0f) }
            var revealOrigin by remember { mutableStateOf(Offset.Zero) }
            var switching by remember { mutableStateOf(false) }
            val scope = rememberCoroutineScope()

            fun changeTheme(dark: Boolean, origin: Offset) {
                if (dark == darkTheme || switching) return
                switching = true
                MediPrefs.saveThemeMode(context, if (dark) "dark" else "light")
                revealOrigin = origin
                scope.launch {
                    try {
                        val frame = runCatching { snapshotLayer.toImageBitmap() }.getOrNull()
                        progress.snapTo(0f)
                        oldFrame = frame
                        darkTheme = dark
                        if (frame != null) {
                            progress.animateTo(
                                targetValue = 1f,
                                animationSpec = tween(durationMillis = 600, easing = FastOutSlowInEasing)
                            )
                        }
                    } finally {
                        oldFrame = null
                        switching = false
                    }
                }
            }

            // Durum ve gezinme çubuğu ikonları uygulama temasını izlesin.
            SideEffect {
                WindowCompat.getInsetsController(window, window.decorView).apply {
                    isAppearanceLightStatusBars = !darkTheme
                    isAppearanceLightNavigationBars = !darkTheme
                }
            }

            MediBotTheme(darkTheme = darkTheme, elderlyMode = elderlyMode) {
                Box(modifier = Modifier.fillMaxSize()) {
                    Surface(
                        modifier = Modifier
                            .fillMaxSize()
                            .drawWithContent {
                                snapshotLayer.record { this@drawWithContent.drawContent() }
                                drawLayer(snapshotLayer)
                            },
                        color = MaterialTheme.colorScheme.background
                    ) {
                        RootTabs(
                            darkTheme = darkTheme,
                            elderlyMode = elderlyMode,
                            onThemeChange = { dark, origin -> changeTheme(dark, origin) },
                            onElderlyModeChange = { enabled ->
                                elderlyMode = enabled
                                MediPrefs.saveElderlyMode(context, enabled)
                            }
                        )
                    }
                    oldFrame?.let { frame ->
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            val maxRadius = hypot(
                                max(revealOrigin.x, size.width - revealOrigin.x),
                                max(revealOrigin.y, size.height - revealOrigin.y)
                            )
                            val hole = Path().apply {
                                addOval(Rect(center = revealOrigin, radius = maxRadius * progress.value))
                            }
                            clipPath(hole, clipOp = ClipOp.Difference) {
                                drawImage(frame)
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Dört sekme: cihaz kurulumu, ilaç listesi, telefon alarmları ve ayarlar. */
@Composable
private fun RootTabs(
    darkTheme: Boolean,
    elderlyMode: Boolean,
    onThemeChange: (Boolean, Offset) -> Unit,
    onElderlyModeChange: (Boolean) -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var tab by rememberSaveable { mutableIntStateOf(0) }
    val tabHistory = remember { mutableStateListOf<Int>() }
    // İlaçlarım'dan "alarm kur" denince yeni alarm etiketi buraya taşınır.
    var alarmPrefill by remember { mutableStateOf<String?>(null) }
    var lastBackPress by remember { mutableLongStateOf(0L) }
    val snackbarHostState = remember { SnackbarHostState() }

    fun selectTab(target: Int) {
        if (target != tab) {
            tabHistory.add(tab)
            tab = target
        }
    }

    fun goBackTab() {
        if (tabHistory.isNotEmpty()) {
            tab = tabHistory.removeAt(tabHistory.lastIndex)
        }
    }

    // Kök seviyede geri tuşu: sekme geçmişi yoksa çıkmak için ikinci basışı bekler.
    BackHandler {
        if (tabHistory.isNotEmpty()) {
            goBackTab()
        } else if (tab != 0) {
            tab = 0
        } else {
            val now = System.currentTimeMillis()
            if (now - lastBackPress <= 2000L) {
                (context as? ComponentActivity)?.finish()
            } else {
                lastBackPress = now
                scope.launch {
                    snackbarHostState.currentSnackbarData?.dismiss()
                    snackbarHostState.showSnackbar(
                        message = "Çıkmak için bir kere daha geri tuşuna basın",
                        duration = SnackbarDuration.Short
                    )
                }
            }
        }
    }

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbarHostState) },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = tab == 0,
                    onClick = { selectTab(0) },
                    icon = { Icon(Icons.Default.Bluetooth, contentDescription = null) },
                    label = { Text("Kurulum") }
                )
                NavigationBarItem(
                    selected = tab == 1,
                    onClick = { selectTab(1) },
                    icon = { Icon(Icons.Default.Medication, contentDescription = null) },
                    label = { Text("İlaçlarım") }
                )
                NavigationBarItem(
                    selected = tab == 2,
                    onClick = { selectTab(2) },
                    icon = { Icon(Icons.Default.Alarm, contentDescription = null) },
                    label = { Text("Alarmlar") }
                )
                NavigationBarItem(
                    selected = tab == 3,
                    onClick = { selectTab(3) },
                    icon = { Icon(Icons.Default.Settings, contentDescription = null) },
                    label = { Text("Ayarlar") }
                )
            }
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            val previousTab = tabHistory.lastOrNull()
            SwipeBackContainer(
                enabled = previousTab != null,
                onBack = { goBackTab() },
                background = {
                    if (previousTab != null) {
                        TabContent(
                            tab = previousTab,
                            darkTheme = darkTheme,
                            elderlyMode = elderlyMode,
                            alarmPrefill = alarmPrefill,
                            onConsumedInitial = { alarmPrefill = null },
                            onSelectTab = { selectTab(it) },
                            onAlarmFromMeds = { label ->
                                alarmPrefill = label
                                selectTab(2)
                            },
                            onThemeChange = onThemeChange,
                            onElderlyModeChange = onElderlyModeChange
                        )
                    }
                }
            ) {
                TabContent(
                    tab = tab,
                    darkTheme = darkTheme,
                    elderlyMode = elderlyMode,
                    alarmPrefill = alarmPrefill,
                    onConsumedInitial = { alarmPrefill = null },
                    onSelectTab = { selectTab(it) },
                    onAlarmFromMeds = { label ->
                        alarmPrefill = label
                        selectTab(2)
                    },
                    onThemeChange = onThemeChange,
                    onElderlyModeChange = onElderlyModeChange
                )
            }
        }
    }
}

@Composable
private fun TabContent(
    tab: Int,
    darkTheme: Boolean,
    elderlyMode: Boolean,
    alarmPrefill: String?,
    onConsumedInitial: () -> Unit,
    onSelectTab: (Int) -> Unit,
    onAlarmFromMeds: (String) -> Unit,
    onThemeChange: (Boolean, Offset) -> Unit,
    onElderlyModeChange: (Boolean) -> Unit,
) {
    when (tab) {
        0 -> MediBotApp(
            onOpenMeds = { onSelectTab(1) },
            onOpenAlarms = { onSelectTab(2) }
        )
        1 -> MedsScreen(
            onOpenAlarms = { label -> onAlarmFromMeds(label) }
        )
        2 -> AlarmListScreen(
            initialLabel = alarmPrefill,
            onConsumedInitial = onConsumedInitial,
            onOpenMeds = { onSelectTab(1) }
        )
        else -> SettingsScreen(
            darkTheme = darkTheme,
            elderlyMode = elderlyMode,
            onThemeChange = onThemeChange,
            onElderlyModeChange = onElderlyModeChange
        )
    }
}
