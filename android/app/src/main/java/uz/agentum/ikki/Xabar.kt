package uz.agentum.ikki

import android.app.*
import android.content.*
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.RemoteInput
import androidx.work.*
import kotlinx.coroutines.*
import kotlinx.serialization.json.*
import java.util.concurrent.TimeUnit

val SORAYDI = mapOf("command" to "Wants to run a command", "install" to "Wants to install something", "read" to "Wants to read a file outside the project", "site" to "Wants to open a site", "tool" to "Wants to use a tool", "write" to "Wants to write outside the project")
fun Ask.matni() = if (kind == "perm") t(SORAYDI[what] ?: "Asks for permission") else t(text)

// Agentlar sizni kutsa yoki natija tayyor bo'lsa, telefonga xabar keladi
object Xabarlar {
  @Volatile var ochiq = false; private const val CH = "kerak"
  fun init(c: Context) {
    val m = c.getSystemService(NotificationManager::class.java); m.createNotificationChannel(NotificationChannel(CH, t("Agents need you"), NotificationManager.IMPORTANCE_HIGH)); m.createNotificationChannel(NotificationChannel("tayyor", t("Results"), NotificationManager.IMPORTANCE_DEFAULT)); m.createNotificationChannel(NotificationChannel("kuzat", t("Instant alerts"), NotificationManager.IMPORTANCE_MIN))
    WorkManager.getInstance(c).enqueueUniquePeriodicWork("xabar", ExistingPeriodicWorkPolicy.KEEP, PeriodicWorkRequestBuilder<Tekshir>(15, TimeUnit.MINUTES).setConstraints(Constraints(requiredNetworkType = NetworkType.CONNECTED)).build())
  }
  private fun seen() = Pref["seen"].split(",").filter { it.isNotEmpty() }
  @Synchronized fun kor(l: List<Alert>) {
    val old = seen(); val keys = l.map { "${it.g}:${it.k}:${it.a}" }; val new = l.filterIndexed { i, _ -> keys[i] !in old }; if (keys != old) Pref["seen"] = keys.joinToString(","); val nm = NotificationManagerCompat.from(ilova)
    old.filter { it !in keys }.forEach { nm.cancel(it.hashCode()) }; if (ochiq || (Build.VERSION.SDK_INT >= 33 && ilova.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)) return; new.take(6).forEach { chiqar(it) }
  }
  private fun chiqar(a: Alert) {
    val id = "${a.g}:${a.k}:${a.a}".hashCode(); val go = PendingIntent.getActivity(ilova, id, Intent(ilova, Oyna::class.java).setAction("uz.agentum.MAQSAD").putExtra("g", a.g).apply { if (a.k == "mac") action = "uz.agentum.MACTAB" }.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val text = when (a.k) { "perm" -> t(SORAYDI[a.what] ?: "Asks for permission"); "ready" -> t("Ready for you"); "answered" -> t("Has an answer"); "mac" -> t(a.text); else -> t(a.text) }
    val b = NotificationCompat.Builder(ilova, if (a.k == "ready" || a.k == "answered") "tayyor" else CH).setSmallIcon(R.drawable.belgi).setColor(0xff6a1bf5.toInt()).setContentTitle(a.title).setContentText(text).setStyle(NotificationCompat.BigTextStyle().bigText(if (a.k == "perm") "$text\n${a.text}" else text)).setContentIntent(go).setAutoCancel(true)
    // Ruxsat xabarnomadan berilmaydi: buyruq to'liq ko'rinib turishi kerak. Savolga esa shu yerning o'zida javob yozish mumkin
    if (a.k == "question") b.addAction(NotificationCompat.Action.Builder(0, t("Answer"), PendingIntent.getBroadcast(ilova, id, Intent(ilova, Javob::class.java).putExtra("g", a.g).putExtra("id", id), PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)).addRemoteInput(RemoteInput.Builder("javob").setLabel(t("Write your answer")).build()).build())
    runCatching { NotificationManagerCompat.from(ilova).notify(id, b.build()) }
  }
  fun macHol(m: Akkaunt.Live): MacHol? = runCatching { J.decodeFromJsonElement(MacHol.serializer(), J.parseToJsonElement(m.state)["m"]!!) }.getOrNull()
  // Uyda chiroq o'chsa, router ham o'chadi va Mac xabar bera olmaydi. Siz yo'g'ingizda u jim qolsa, buni telefonning o'zi sezadi
  private fun jim(m: Akkaunt.Live, h: MacHol) { if (System.currentTimeMillis() - m.at < 12 * 60000 || h.off.isNotEmpty() || (h.mode == "home" && h.rest == 0L) || Pref["jim"] == "${m.at}") return; Pref["jim"] = "${m.at}"; if (Build.VERSION.SDK_INT < 33 || ilova.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) chiqar(Alert("", "mac", "jim", title = m.name, text = "The Mac went silent. The power or the internet at home may be off.")) }
  suspend fun tekshir() { if (Akkaunt.user.value == null || Pref["mac"].isEmpty()) return; val m = Akkaunt.mac(Pref["mac"]) ?: return; macHol(m)?.let { Vidjet.kor(m.name, it, m.at); jim(m, it) }; val s = runCatching { J.parseToJsonElement(m.state) }.getOrNull()["alert"] as? JsonArray ?: return; kor(J.decodeFromJsonElement(kotlinx.serialization.builtins.ListSerializer(Alert.serializer()), s)) }
}
class Tekshir(c: Context, p: WorkerParameters) : CoroutineWorker(c, p) { override suspend fun doWork(): Result = runCatching { Xabarlar.tekshir(); Result.success() }.getOrDefault(Result.success()) }

class Javob : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) { val x = RemoteInput.getResultsFromIntent(i)?.getCharSequence("javob")?.toString()?.trim() ?: return; val g = i.getStringExtra("g") ?: return; val p = goAsync(); val id = i.getIntExtra("id", 0)
    fon.launch { val ok = runCatching { Aloqa.on(); Akkaunt.yubor(Pref["mac"], "answer", JsonArray(listOf(JsonPrimitive(g), JsonPrimitive(x)))) }.isSuccess; Aloqa.off(); runCatching { NotificationManagerCompat.from(c).notify(id, NotificationCompat.Builder(c, "tayyor").setSmallIcon(R.drawable.belgi).setContentTitle(t(if (ok) "Sent" else "No internet connection.")).setTimeoutAfter(3000).build()) }; p.finish() } }
}

// "Darhol xabar" yoqilganda ishlaydi: har 20 soniyada bitta kichik yozuvni o'qiydi
class Kuzatuv : Service() {
  private var job: Job? = null
  override fun onBind(i: Intent?): IBinder? = null
  override fun onStartCommand(i: Intent?, f: Int, s: Int): Int {
    val n = NotificationCompat.Builder(this, "kuzat").setSmallIcon(R.drawable.belgi).setContentTitle(t("Watching the agents")).setOngoing(true).setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, Oyna::class.java), PendingIntent.FLAG_IMMUTABLE)).build()
    if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(1, n); if (job == null) job = fon.launch { while (isActive) { if (!Xabarlar.ochiq) runCatching { Xabarlar.tekshir() }; delay(20000) } }; return START_STICKY
  }
  override fun onDestroy() { job?.cancel(); job = null }
  companion object { fun sozla(on: Boolean) { Pref["kuzat"] = if (on) "1" else ""; val i = Intent(ilova, Kuzatuv::class.java); if (on) ilova.startForegroundService(i) else ilova.stopService(i) } }
}
