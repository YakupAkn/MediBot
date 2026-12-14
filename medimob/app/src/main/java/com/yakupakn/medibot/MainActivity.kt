package com.yakupakn.medibot

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.Bluetooth
import androidx.compose.material.icons.filled.Medication
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.yakupakn.medibot.provisioning.MediBotProvisioner
import com.yakupakn.medibot.ui.MediBotApp
import com.yakupakn.medibot.ui.screens.AlarmListScreen
import com.yakupakn.medibot.ui.screens.MedsScreen
import com.yakupakn.medibot.ui.theme.MediBotTheme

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
            MediBotTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    RootTabs()
                }
            }
        }
    }
}

/** Üç sekme: cihaz kurulumu, ilaç listesi ve telefon alarmları. */
@Composable
private fun RootTabs() {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    // İlaçlarım'dan "alarm kur" denince yeni alarm etiketi buraya taşınır.
    var alarmPrefill by remember { mutableStateOf<String?>(null) }

    Scaffold(
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = tab == 0,
                    onClick = { tab = 0 },
                    icon = { Icon(Icons.Default.Bluetooth, contentDescription = null) },
                    label = { Text("Kurulum") }
                )
                NavigationBarItem(
                    selected = tab == 1,
                    onClick = { tab = 1 },
                    icon = { Icon(Icons.Default.Medication, contentDescription = null) },
                    label = { Text("İlaçlarım") }
                )
                NavigationBarItem(
                    selected = tab == 2,
                    onClick = { tab = 2 },
                    icon = { Icon(Icons.Default.Alarm, contentDescription = null) },
                    label = { Text("Alarmlar") }
                )
            }
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            when (tab) {
                0 -> MediBotApp(onOpenMeds = { tab = 1 }, onOpenAlarms = { tab = 2 })
                1 -> MedsScreen(
                    onOpenAlarms = { label ->
                        alarmPrefill = label
                        tab = 2
                    }
                )
                else -> AlarmListScreen(
                    initialLabel = alarmPrefill,
                    onConsumedInitial = { alarmPrefill = null },
                    onOpenMeds = { tab = 1 }
                )
            }
        }
    }
}
