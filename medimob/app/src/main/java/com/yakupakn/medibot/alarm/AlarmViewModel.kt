package com.yakupakn.medibot.alarm

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.io.File

class AlarmViewModel(app: Application) : AndroidViewModel(app) {

    private val store = AlarmStore(File(app.filesDir, "alarms.json"))
    private val history = AlarmHistory(File(app.filesDir, "alarm_history.json"))

    private val _alarms = MutableStateFlow(sorted(store.load()))
    val alarms: StateFlow<List<Alarm>> = _alarms.asStateFlow()

    private val _today = MutableStateFlow(history.today())
    val today: StateFlow<Pair<Int, Int>> = _today.asStateFlow()

    fun nextMillis(alarm: Alarm, now: Long = System.currentTimeMillis()): Long? =
        AlarmMath.nextTrigger(alarm, now)

    private fun sorted(list: List<Alarm>): List<Alarm> {
        val now = System.currentTimeMillis()
        return list.sortedBy {
            if (!it.enabled) Long.MAX_VALUE
            else AlarmMath.nextTrigger(it, now) ?: Long.MAX_VALUE
        }
    }

    /** Kaydeder ve zamanlar. Geçersizse false döner. */
    fun save(alarm: Alarm): Boolean {
        if (!alarm.isValid()) return false
        val list = store.upsert(alarm)
        _alarms.value = sorted(list)
        val ctx = getApplication<Application>()
        if (alarm.enabled) AlarmScheduler.schedule(ctx, alarm) else AlarmScheduler.cancel(ctx, alarm)
        AlarmNotifier.ensureChannels(ctx)
        refreshToday()
        return true
    }

    fun delete(id: String) {
        val alarm = store.find(id)
        val list = store.delete(id)
        _alarms.value = sorted(list)
        if (alarm != null) AlarmScheduler.cancel(getApplication(), alarm)
        refreshToday()
    }

    fun setEnabled(id: String, enabled: Boolean) {
        val list = store.setEnabled(id, enabled)
        _alarms.value = sorted(list)
        val ctx = getApplication<Application>()
        list.firstOrNull { it.id == id }?.let {
            if (enabled) AlarmScheduler.schedule(ctx, it) else AlarmScheduler.cancel(ctx, it)
        }
    }

    /** "Test et": 15 saniye sonra bir kez çaldır (kalıcı zamanlamayı bozmaz). */
    fun test(alarm: Alarm) {
        AlarmScheduler.scheduleAt(getApplication(), alarm, System.currentTimeMillis() + 15_000)
    }

    fun refresh() {
        _alarms.value = sorted(store.load())
        refreshToday()
    }

    fun refreshToday() {
        _today.value = history.today()
    }
}
