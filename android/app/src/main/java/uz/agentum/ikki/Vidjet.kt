package uz.agentum.ikki

import android.app.PendingIntent
import android.appwidget.*
import android.content.*
import android.widget.RemoteViews
import androidx.work.*
import kotlinx.coroutines.*
import kotlinx.serialization.json.*

// Bosh ekran vidjeti: Mac holati, uxlatish va uyg'otish. Oxirgi ma'lum holatni ko'rsatadi, vaqti yozib qo'yiladi
class Vidjet : AppWidgetProvider() {
  override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) { yangila(); if (Akkaunt.user.value != null) ish("") }
  override fun onReceive(c: Context, i: Intent) { super.onReceive(c, i); if (i.action == AMAL) ish(i.getStringExtra("n") ?: "") }
  companion object {
    const val AMAL = "uz.agentum.VIDJET"; @Volatile private var kut = ""
    fun kor(name: String, m: MacHol, at: Long) { val s = "${m.rest > 0}|${m.locked}|${m.ac}|${m.pct}|${m.batt}|${m.off}|${m.cam}"; val yangi = s != Pref["v-s"] || name != Pref["v-n"] || at - (Pref["v-at"].toLongOrNull() ?: 0) > 300000; if (!yangi) return; Pref["v-s"] = s; Pref["v-n"] = name; Pref["v-m"] = J.encodeToString(MacHol.serializer(), m); Pref["v-at"] = "$at"; yangila() }
    fun ish(n: String) { if (n.isNotEmpty()) { kut = n; yangila() }; WorkManager.getInstance(ilova).enqueueUniqueWork("vidjet", ExistingWorkPolicy.REPLACE, OneTimeWorkRequestBuilder<VidjetIsh>().setInputData(workDataOf("n" to n)).setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST).build()) }
    fun tugadi(xabar: String = "") { kut = ""; yangila(xabar) }
    fun yangila(xabar: String = "") { runCatching { val w = AppWidgetManager.getInstance(ilova); val ids = w.getAppWidgetIds(ComponentName(ilova, Vidjet::class.java)); if (ids.isNotEmpty()) w.updateAppWidget(ids, qur(xabar)) }.onFailure { android.util.Log.e("Agentum", "vidjet", it) } }
    fun qur(xabar: String = ""): RemoteViews {
      val m = runCatching { J.decodeFromString(MacHol.serializer(), Pref["v-m"]) }.getOrNull(); val at = Pref["v-at"].toLongOrNull() ?: 0; val jim = System.currentTimeMillis() - at > 25 * 60000; val v = RemoteViews(ilova.packageName, R.layout.vidjet)
      val rest = (m?.rest ?: 0) > 0; v.setTextViewText(R.id.v_nom, Pref["v-n"].ifEmpty { "Mac" }); v.setTextViewText(R.id.v_hol, if (m == null) t("Open Agentum once") else if (kut.isNotEmpty()) t(if (kut == "rest") "Going to rest" else "Waking up") else if (xabar.isNotEmpty()) t(xabar) else (t(if (m.off == "off") "Turned off" else if (jim) "No news" else if (rest) "Resting" else if (m.locked) "Locked" else "On") + ", " + hm(at)))
      v.setTextViewText(R.id.v_bat, if (m?.batt == true) "${m.pct}%" else ""); v.setTextViewText(R.id.v_quv, if (m?.batt == true) t(if (m.ac) "On power" else "On battery") else ""); v.setTextColor(R.id.v_quv, ilova.getColor(if (m?.batt == true && !m.ac) R.color.v_need else R.color.v_mute))
      v.setTextViewText(R.id.v_uyqu, t(if (rest) "Wake" else "Rest")); v.setTextViewText(R.id.v_bosh, t("Control")); fun p(r: Int, i: Intent) = PendingIntent.getActivity(ilova, r, i.setClass(ilova, Oyna::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      v.setOnClickPendingIntent(R.id.v_uyqu, PendingIntent.getBroadcast(ilova, 91, Intent(ilova, Vidjet::class.java).setAction(AMAL).putExtra("n", if (rest) "wake" else "rest"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)); v.setBoolean(R.id.v_uyqu, "setEnabled", kut.isEmpty() && m != null && m.off.isEmpty()); v.setOnClickPendingIntent(R.id.v_bosh, p(92, Intent("uz.agentum.MAC"))); v.setOnClickPendingIntent(R.id.v_asos, p(93, Intent("uz.agentum.MACTAB"))); return v
    }
  }
}
// Buyruq akkaunt orqali, telefon kaliti bilan imzolanib ketadi. Mac bajarganini ko'rguncha kutiladi
class VidjetIsh(c: Context, p: WorkerParameters) : CoroutineWorker(c, p) {
  override suspend fun getForegroundInfo() = ForegroundInfo(7, androidx.core.app.NotificationCompat.Builder(applicationContext, "kuzat").setSmallIcon(R.drawable.belgi).setContentTitle("Agentum").build())
  override suspend fun doWork(): Result { val n = inputData.getString("n") ?: ""; val mac = Pref["mac"]; if (Akkaunt.user.value == null || mac.isEmpty()) { Vidjet.tugadi("Open Agentum once"); return Result.success() }
    try { if (n.isEmpty()) { Xabarlar.tekshir(); Vidjet.tugadi(); return Result.success() }; val t0 = System.currentTimeMillis(); Akkaunt.yubor(mac, n, JsonArray(emptyList())); for (i in 0..14) { delay(1500); val x = Akkaunt.mac(mac) ?: continue; val m = Xabarlar.macHol(x) ?: continue; if (x.at > t0 - 60000 && (m.rest > 0) == (n == "rest")) { Vidjet.tugadi(); Vidjet.kor(x.name, m, x.at); return Result.success() } }; Vidjet.tugadi("The Mac did not answer") } catch (e: CancellationException) { throw e } catch (e: Exception) { Vidjet.tugadi((e as? Xato)?.matn ?: "Something went wrong. Try again.") }; return Result.success() }
}
