package com.yakupakn.medibot.data

import android.content.Context
import android.content.SharedPreferences

/**
 * Uygulama genelinde kullanılan tercihler (sunucu, anahtar, cihaz kimliği).
 * Tek yerden okunur/yazılır; eski kurulumlarda da eksik alanlar tamamlanır.
 */
object MediPrefs {

    const val NAME = "medibot"

    fun get(context: Context): SharedPreferences =
        context.applicationContext.getSharedPreferences(NAME, Context.MODE_PRIVATE)

    fun server(context: Context): String =
        get(context).getString("server", "") ?: ""

    fun regKey(context: Context): String =
        get(context).getString("key", MediApi.DEFAULT_REG_KEY) ?: MediApi.DEFAULT_REG_KEY

    /** /meds için panel anahtarı; boşsa kayıt anahtarı kullanılır. */
    fun panelKey(context: Context): String =
        get(context).getString("panel_key", "")?.ifBlank { null } ?: regKey(context)

    /** "MB-..." biçiminde cihaz kimliği (yoksa boş). */
    fun deviceId(context: Context): String =
        MediApi.sanitizeDeviceId(get(context).getString("device_id", "")) ?: ""

    fun deviceName(context: Context): String =
        get(context).getString("device_name", "") ?: ""

    fun isProvisioned(context: Context): Boolean =
        get(context).getBoolean("provisioned", false) && deviceId(context).isNotBlank()

    fun saveDevice(context: Context, deviceId: String, deviceName: String = "") {
        val id = MediApi.sanitizeDeviceId(deviceId) ?: return
        get(context).edit().apply {
            putString("device_id", id)
            putBoolean("provisioned", true)
            if (deviceName.isNotBlank()) putString("device_name", deviceName)
        }.apply()
    }

    fun clearDevice(context: Context) {
        get(context).edit().apply {
            putBoolean("provisioned", false)
            putString("device_id", "")
        }.apply()
    }
}
