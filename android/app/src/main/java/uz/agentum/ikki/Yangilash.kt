package uz.agentum.ikki

import android.app.PendingIntent
import android.content.*
import android.content.pm.PackageInstaller
import android.os.Build
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.serialization.json.*
import java.io.File
import java.io.RandomAccessFile

// Ilova ichida yangilanish. Yangi APK bo'laklardan yig'iladi: telefonda bor bo'laklar o'zidan olinadi, faqat o'zgarganlari yuklanadi
object Yangilash {
  data class St(val s: String = "", val v: String = "", val notes: String = "", val bytes: Long = 0, val all: Long = 0, val part: Float = 0f, val err: String = "", val at: Long = 0)
  val st = MutableStateFlow(St()); private var m: JsonElement? = null; val ver: String = BuildConfig.VERSION_NAME
  fun yangi(a: String, b: String): Boolean { val x = a.split(".").map { it.toIntOrNull() ?: 0 }; val y = b.split(".").map { it.toIntOrNull() ?: 0 }; for (i in 0..2) { val d = x.getOrElse(i) { 0 } - y.getOrElse(i) { 0 }; if (d != 0) return d > 0 }; return false }
  // Kesish joyi mazmunga bog'liq (o'rtacha 32 KB), shuning uchun faylning o'rtasi o'zgarsa ham qolgan bo'laklar o'sha-o'sha qoladi. chiqar-apk.js bilan bir xil bo'lishi shart
  private val GEAR = IntArray(256).also { g -> var x = 0x2545F491; for (i in 0..255) { x = x xor (x shl 13); x = x xor (x ushr 17); x = x xor (x shl 5); g[i] = x } }
  fun kes(f: File, on: (Long, Int, ByteArray) -> Unit) {
    RandomAccessFile(f, "r").use { r -> val size = r.length(); val b = ByteArray(131072); var at = 0L
      while (at < size) { r.seek(at); val n = minOf(b.size.toLong(), size - at).toInt(); r.readFully(b, 0, n); var h = 0; var i = 8192; while (i < n) { h = (h shl 1) + GEAR[b[i].toInt() and 255]; i++; if (h ushr 17 == 0) break }; val e = minOf(i, n); on(at, e, b); at += e } }
  }
  private val asl get() = File(ilova.applicationInfo.sourceDir)
  suspend fun kor(qol: Boolean = false) = withContext(Dispatchers.IO) {
    if (st.value.s in listOf("load", "ask")) return@withContext; st.value = St("check")
    try {
      val r = http("${BuildConfig.KANAL}/android.json"); if (r.code >= 400) { st.value = St("latest", at = System.currentTimeMillis()); return@withContext }; val w = r.json; val body = w["body"].str() ?: xato("The update is not signed by Agentum. Nothing was installed.")
      val pem = ilova.assets.open("kanal-kalit.pem").bufferedReader().readText().lines().filter { !it.startsWith("-") }.joinToString(""); val pub = java.security.KeyFactory.getInstance("EC").generatePublic(java.security.spec.X509EncodedKeySpec(un64(pem))) as java.security.interfaces.ECPublicKey
      fun n(x: java.math.BigInteger): String { val a = x.toByteArray(); return b64u(if (a.size > 32) a.copyOfRange(a.size - 32, a.size) else ByteArray(32 - a.size) + a) }
      val jwk = buildJsonObject { put("x", n(pub.w.affineX)); put("y", n(pub.w.affineY)) }; if (!Kalit.macOk(jwk, body, b64u(un64(w["sig"].str() ?: "")))) xato("The update is not signed by Agentum. Nothing was installed.")
      val o = J.parseToJsonElement(body); if (o["kind"].str() != "android" || !yangi(o["v"].str() ?: "0", ver)) { st.value = St("latest", at = System.currentTimeMillis()); return@withContext }
      val bor = HashSet<String>(); kes(asl) { _, e, b -> bor += hex(sha(b.copyOf(e))) }; val need = (o["parts"] as JsonArray).filter { it.jsonArray[0].str() !in bor }.distinctBy { it.jsonArray[0].str() }; m = o; st.value = St("found", o["v"].str()!!, o["notes"].str() ?: "", need.sumOf { it.jsonArray[1].num().toLong() }, o["size"].num().toLong())
    } catch (e: Exception) { if (e is CancellationException) throw e; st.value = if (qol) St("error", err = (e as? Xato)?.matn ?: "The update did not work") else St() }
  }
  suspend fun ol() = withContext(Dispatchers.IO) {
    val o = m ?: return@withContext; val s0 = st.value; if (!ilova.packageManager.canRequestPackageInstalls()) { st.value = s0.copy(s = "perm"); return@withContext }; st.value = s0.copy(s = "load", part = 0f); val out = File(ilova.cacheDir, "yangi.apk")
    try {
      val joy = HashMap<String, Pair<Long, Int>>(); kes(asl) { at, e, b -> joy[hex(sha(b.copyOf(e)))] = at to e }; var got = 0L; val md = java.security.MessageDigest.getInstance("SHA-256"); val kesh = HashMap<String, ByteArray>()
      RandomAccessFile(asl, "r").use { r -> out.outputStream().buffered().use { w -> for (x in o["parts"] as JsonArray) { val h = x.jsonArray[0].str()!!; val n = x.jsonArray[1].num().toInt(); val p = joy[h]
        val b = if (p != null) ByteArray(p.second).also { r.seek(p.first); r.readFully(it) } else kesh.getOrPut(h) { ensureActive(); val y = http("${BuildConfig.KANAL}/f/$h", wait = 60000); if (y.code >= 400 || y.body.size != n || hex(sha(y.body)) != h) xato("A file arrived damaged. Try again."); got += n; st.value = st.value.copy(part = got.toFloat() / maxOf(1, s0.bytes)); y.body }
        md.update(b); w.write(b) } } }
      if (hex(md.digest()) != o["sha"].str()) xato("A file arrived damaged. Try again.")
      val pi = ilova.packageManager.packageInstaller; val q = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply { setAppPackageName(ilova.packageName); setSize(out.length()); if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED) }
      pi.openSession(pi.createSession(q)).use { s -> s.openWrite("a", 0, out.length()).use { w -> out.inputStream().use { it.copyTo(w) }; s.fsync(w) }; s.commit(PendingIntent.getBroadcast(ilova, 7, Intent(ilova, Ornatish::class.java), PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT).intentSender) }; st.value = st.value.copy(s = "ask", part = 1f)
    } catch (e: Exception) { if (e is CancellationException) throw e; android.util.Log.e("Agentum", "yangilash", e); st.value = s0.copy(s = "error", err = (e as? Xato)?.matn ?: "The update did not work") } finally { out.delete() }
  }
}
class Ornatish : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) { val s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -1)
    if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) { @Suppress("DEPRECATION") val x = i.getParcelableExtra<Intent>(Intent.EXTRA_INTENT) ?: return; c.startActivity(x.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } else if (s != PackageInstaller.STATUS_SUCCESS) Yangilash.st.value = Yangilash.st.value.copy(s = if (s == PackageInstaller.STATUS_FAILURE_ABORTED) "found" else "error", err = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "The update did not work") }
}
