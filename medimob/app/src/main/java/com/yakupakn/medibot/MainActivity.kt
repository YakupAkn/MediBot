package com.yakupakn.medibot

import android.os.Bundle
import androidx.compose.foundation.layout.*
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.unit.dp
import com.yakupakn.medibot.ui.screens.MedsScreen
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import com.yakupakn.medibot.ui.MediBotApp
import com.yakupakn.medibot.ui.theme.MediBotTheme
import com.yakupakn.medibot.provisioning.MediBotProvisioner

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
                    var meds by remember { mutableStateOf(false) }
                    Box(Modifier.fillMaxSize()) {
                        if (meds) MedsScreen(onBack = { meds = false })
                        else {
                            MediBotApp()
                            FilledTonalButton(
                                onClick = { meds = true },
                                modifier = Modifier.align(Alignment.TopEnd).statusBarsPadding().padding(8.dp)
                            ) { Text("İlaçlarım") }
                        }
                    }
                }
            }
        }
    }
}
