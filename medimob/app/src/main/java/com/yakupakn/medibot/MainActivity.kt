package com.yakupakn.medibot

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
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
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.yakupakn.medibot.provisioning.MediBotProvisioner
import com.yakupakn.medibot.ui.MediBotApp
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

/** İki sekme: cihaz kurulumu ve ilaç listesi. */
@Composable
private fun RootTabs() {
    var tab by remember { mutableIntStateOf(0) }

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
            }
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            if (tab == 0) {
                MediBotApp(onOpenMeds = { tab = 1 })
            } else {
                MedsScreen()
            }
        }
    }
}
