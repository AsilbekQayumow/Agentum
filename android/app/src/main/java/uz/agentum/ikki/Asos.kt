package uz.agentum.ikki

import android.app.Application
import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import kotlinx.coroutines.*
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.*
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.*
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.text.SimpleDateFormat
import java.util.*
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream

lateinit var ilova: Ilova
val fon = CoroutineScope(SupervisorJob() + Dispatchers.Default)

class Ilova : Application() {
  override fun onCreate() { super.onCreate(); ilova = this; Til.load(this); Aloqa.init(); Xabarlar.init(this) }
}

class Xato(val matn: String) : Exception(matn)
fun xato(m: String): Nothing = throw Xato(m)

// ---------- sozlamalar (shu telefonda qoladi) ----------
object Pref {
  private val p by lazy { ilova.getSharedPreferences("agentum", Context.MODE_PRIVATE) }
  operator fun get(k: String): String = p.getString(k, "") ?: ""
  operator fun set(k: String, v: String?) { p.edit().apply { if (v == null) remove(k) else putString(k, v) }.apply() }
}

// ---------- til ----------
object Til {
  private val uz = HashMap<String, String>()
  var lang = "uz"
  fun load(c: Context) { c.assets.open("uz.txt").bufferedReader().forEachLine { val i = it.indexOf('|'); if (i > 0) uz[it.substring(0, i)] = it.substring(i + 1) }; c.assets.open("uz2.txt").bufferedReader().forEachLine { val i = it.indexOf('|'); if (i > 0) uz[it.substring(0, i)] = it.substring(i + 1) }; lang = Pref["lang"].ifEmpty { if (Locale.getDefault().language == "en") "en" else "uz" } }
  private val num = Regex("\\d+")
  fun t(s: String?, vararg a: Any?): String {
    if (s == null) return ""; var args = a.map { it?.toString() ?: "" }; var x = if (lang == "uz") uz[s] else s
    if (x == null) { val n = num.findAll(s).map { it.value }.toList(); val k = if (n.isEmpty()) null else uz[s.replace(num, "{}")]; if (k != null) { x = k; args = n } else x = s }
    var i = 0; return Regex("\\{\\}").replace(x) { Regex.escapeReplacement(args.getOrElse(i++) { "" }).replace("\\", "") }
  }
}
fun t(s: String?, vararg a: Any?) = Til.t(s, *a)

private fun f(p: String) = SimpleDateFormat(p, Locale.US)
fun hm(at: Long): String = f("HH:mm").format(Date(at))
fun kun(at: Long): String {
  val d = Calendar.getInstance().apply { timeInMillis = at }; val n = Calendar.getInstance(); fun k(c: Calendar) = c.get(Calendar.YEAR) * 1000 + c.get(Calendar.DAY_OF_YEAR)
  val y = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, -1) }; val z = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, 1) }
  return when (k(d)) { k(n) -> t("today at {}", hm(at)); k(y) -> t("yesterday"); k(z) -> t("tomorrow at {}", hm(at)); else -> "${d.get(Calendar.DAY_OF_MONTH)} ${t(listOf("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")[d.get(Calendar.MONTH)])}" }
}
fun hajm(n: Long) = if (n < 1_000_000) "${maxOf(1, n / 1000)} KB" else String.format(Locale.US, "%.1f MB", n / 1e6)

// ---------- JSON ----------
val J = Json { isLenient = true; ignoreUnknownKeys = true; coerceInputValues = true; explicitNulls = false; encodeDefaults = true }
fun JsonElement?.obj(): JsonObject? = this as? JsonObject
fun JsonElement?.str(): String? = (this as? JsonPrimitive)?.contentOrNull
operator fun JsonElement?.get(k: String): JsonElement? = (this as? JsonObject)?.get(k)?.takeIf { it !is JsonNull }
fun JsonElement?.bool() = (this as? JsonPrimitive)?.booleanOrNull ?: false
fun JsonElement?.num() = (this as? JsonPrimitive)?.doubleOrNull ?: 0.0
fun js(v: Any?): JsonElement = when (v) { null -> JsonNull; is JsonElement -> v; is String -> JsonPrimitive(v); is Boolean -> JsonPrimitive(v); is Number -> JsonPrimitive(v); is Map<*, *> -> JsonObject(v.entries.associate { it.key.toString() to js(it.value) }); is Iterable<*> -> JsonArray(v.map(::js)); else -> JsonPrimitive(v.toString()) }
fun b64(b: ByteArray): String = Base64.encodeToString(b, Base64.NO_WRAP)
fun b64u(b: ByteArray): String = Base64.encodeToString(b, Base64.NO_WRAP or Base64.URL_SAFE or Base64.NO_PADDING)
fun un64(s: String): ByteArray = Base64.decode(s, Base64.DEFAULT)
fun un64u(s: String): ByteArray = Base64.decode(s, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
fun sha(b: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").digest(b)
fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }
fun gzip(b: ByteArray): ByteArray = ByteArrayOutputStream().also { o -> GZIPOutputStream(o).use { it.write(b) } }.toByteArray()
fun gunzip(b: ByteArray, from: Int = 0): ByteArray = GZIPInputStream(b.inputStream(from, b.size - from)).use { it.readBytes() }
fun tasodif(n: Int) = ByteArray(n).also { SecureRandom().nextBytes(it) }

// ---------- HTTP ----------
class Javobi(val code: Int, val body: ByteArray) { val text get() = String(body); val json get() = runCatching { J.parseToJsonElement(text) }.getOrNull() }
suspend fun http(url: String, method: String = "GET", body: ByteArray? = null, head: Map<String, String> = emptyMap(), wait: Int = 20000): Javobi = withContext(Dispatchers.IO) {
  try {
    val c = URL(url).openConnection() as HttpURLConnection; c.connectTimeout = wait; c.readTimeout = wait; c.useCaches = false
    c.requestMethod = method
    head.forEach { (k, v) -> c.setRequestProperty(k, v) }; if (body != null) { c.doOutput = true; c.setFixedLengthStreamingMode(body.size); c.outputStream.use { it.write(body) } }
    val code = c.responseCode; Javobi(code, (if (code < 400) c.inputStream else c.errorStream)?.use { it.readBytes() } ?: ByteArray(0)).also { c.disconnect() }
  } catch (e: java.io.IOException) { xato("No internet connection.") }
}

// ---------- kalitlar: Android Keystore'dan chiqarib bo'lmaydi ----------
object Kalit {
  private const val DEV = "agentum-telefon"; private const val BIO = "agentum-barmoq"; private const val YUZ = "agentum-yuz"
  private val ks by lazy { KeyStore.getInstance("AndroidKeyStore").apply { load(null) } }
  val sinov get() = BuildConfig.DEBUG && BuildConfig.SERVER.isNotEmpty()
  // Yuz kaliti: telefon qulfi ochiq bo'lgandagina ishlaydi, telefondan chiqarib bo'lmaydi
  fun yuzNew(): String { ks.deleteEntry(YUZ); make(YUZ, false); return b64u(pub(YUZ).encoded) }; fun yuzOch() = ks.deleteEntry(YUZ); val yuzBor get() = ks.containsAlias(YUZ); fun yuzSign(x: String) = b64u(Signature.getInstance("SHA256withECDSA").run { initSign(ks.getKey(YUZ, null) as PrivateKey); update(x.toByteArray()); sign() })
  private fun make(name: String, bio: Boolean) {
    val g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore"); val s = KeyGenParameterSpec.Builder(name, KeyProperties.PURPOSE_SIGN).setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1")).setDigests(KeyProperties.DIGEST_SHA256)
    if (bio && !sinov) { s.setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true); if (Build.VERSION.SDK_INT >= 30) s.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG) else @Suppress("DEPRECATION") s.setUserAuthenticationValidityDurationSeconds(-1) }
    if (name == YUZ && Build.VERSION.SDK_INT >= 28) s.setUnlockedDeviceRequired(true)
    g.initialize(s.build()); g.generateKeyPair()
  }
  private fun pub(name: String) = ks.getCertificate(name).publicKey as ECPublicKey
  private fun fix(b: ByteArray) = when { b.size == 32 -> b; b.size > 32 -> b.copyOfRange(b.size - 32, b.size); else -> ByteArray(32 - b.size) + b }
  val jwk: JsonObject by lazy { if (!ks.containsAlias(DEV)) make(DEV, false); val w = pub(DEV).w; buildJsonObject { put("crv", "P-256"); put("kty", "EC"); put("x", b64u(fix(w.affineX.toByteArray()))); put("y", b64u(fix(w.affineY.toByteArray()))) } }
  private val thumb by lazy { sha(jwk.toString().toByteArray()) }
  val id by lazy { hex(thumb).take(24) }
  val code: String by lazy { val v = java.nio.ByteBuffer.wrap(thumb, 24, 4).int.toLong() and 0xffffffffL; (v % 1000000).toString().padStart(6, '0') }
  // DER imzo -> r|s
  private fun raw(d: ByteArray): ByteArray { var i = 3; if (d[1].toInt() and 0x80 != 0) i++; val n = d[i].toInt(); val r = d.copyOfRange(i + 1, i + 1 + n); i += n + 2; return fix(r) + fix(d.copyOfRange(i + 1, i + 1 + d[i])) }
  fun sign(text: String): String = b64(raw(Signature.getInstance("SHA256withECDSA").run { initSign(ks.getKey(DEV, null) as PrivateKey); update(text.toByteArray()); sign() }))
  fun bioNew(): String { ks.deleteEntry(BIO); make(BIO, true); return b64u(pub(BIO).encoded) }
  val bioBor get() = ks.containsAlias(BIO)
  fun bioSign(): Signature = Signature.getInstance("SHA256withECDSA").apply { initSign(ks.getKey(BIO, null) as PrivateKey) }
  // Mac kaliti bilan qo'yilgan r|s imzoni tekshirish
  fun macOk(mac: JsonObject, text: String, sig: String): Boolean = runCatching {
    val p = AlgorithmParameters.getInstance("EC").apply { init(ECGenParameterSpec("secp256r1")) }.getParameterSpec(java.security.spec.ECParameterSpec::class.java); fun n(k: String) = java.math.BigInteger(1, un64u(mac[k].str()!!))
    val key = KeyFactory.getInstance("EC").generatePublic(java.security.spec.ECPublicKeySpec(java.security.spec.ECPoint(n("x"), n("y")), p)); val s = un64u(sig); if (s.size != 64) return false
    fun der(b: ByteArray): ByteArray { val x = java.math.BigInteger(1, b).toByteArray(); return byteArrayOf(2, x.size.toByte()) + x }; val q = der(s.copyOfRange(0, 32)) + der(s.copyOfRange(32, 64))
    Signature.getInstance("SHA256withECDSA").run { initVerify(key); update(text.toByteArray()); verify(byteArrayOf(0x30, q.size.toByte()) + q) }
  }.getOrDefault(false)
  // Kirish tokeni qurilmadagi kalit bilan shifrlanadi
  private fun aes(): Key { if (!ks.containsAlias("agentum-aes")) javax.crypto.KeyGenerator.getInstance("AES", "AndroidKeyStore").run { init(KeyGenParameterSpec.Builder("agentum-aes", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes("GCM").setEncryptionPaddings("NoPadding").build()); generateKey() }; return ks.getKey("agentum-aes", null) }
  fun yop(s: String): String = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding").run { init(1, aes()); val c = doFinal(s.toByteArray()); b64(iv + c) }
  fun och(s: String): String? = runCatching { val b = un64(s); String(javax.crypto.Cipher.getInstance("AES/GCM/NoPadding").run { init(2, aes(), javax.crypto.spec.GCMParameterSpec(128, b, 0, 12)); doFinal(b, 12, b.size - 12) }) }.getOrNull()
}

// ---------- Mac holati ----------
@Serializable data class Check(val text: String = "", val ok: String = "", val note: String? = null)
@Serializable data class Ask(val id: String = "", val kind: String = "", val text: String = "", val options: List<String>? = null, val what: String? = null, val level: String? = null, val role: String? = null, val task: String? = null, val key: String? = null, val reason: String? = null)
@Serializable data class FileCh(val file: String = "", val add: JsonElement? = null, val del: JsonElement? = null, val patch: String = "")
@Serializable data class Task(val id: String, val title: String = "", val role: String = "", val account: Int = 1, val status: String = "", val waits: Boolean = false, val done: List<String>? = null, val checks: List<Check>? = null, val live: String? = null, val why: String? = null, val reason: String? = null, val considered: List<String>? = null, val turn: String? = null, val tries: Int = 0, val fails: List<String>? = null, val files: List<FileCh>? = null, val summary: String? = null, val note: String? = null)
@Serializable data class Point(val task: String? = null, val title: String = "", val at: Long = 0)
@Serializable data class Found(val title: String = "", val how: String = "")
@Serializable data class Rival(val found: List<Found>? = null)
@Serializable data class Goal(val id: String, val project: String = "", val title: String = "", val text: String = "", val status: String = "", val at: Long = 0, val startAt: Long = 0, val acceptedAt: Long = 0, val doneAt: Long = 0, val live: String? = null, val ask: Ask? = null, val assumptions: List<String>? = null, val look: List<String>? = null, val changed: List<FileCh>? = null, val points: List<Point> = emptyList(), val rival: Rival? = null, val answer: String? = null, val replanning: Boolean = false, val limit: Long = 0, val tasks: List<Task> = emptyList())
@Serializable data class Project(val id: String, val root: String = "", val name: String = "", val used: Long = 0, val at: Long = 0, val setup: String = "", val test: String = "", val dev: String = "", val build: String = "", val net: Boolean = false)
@Serializable data class Rol(val id: String, val name: JsonElement? = null, val mode: String = "", val account: Int = 1, val model: String = "", val off: Boolean = false)
@Serializable data class Memory(val id: String, val text: String = "", val project: String? = null, val from: String? = null)
@Serializable data class Settings(val lang: String = "en", val theme: String = "system", val hours: Int = 3, val steps: Int = 8, val parallel: Int = 3, val battery: Int = 1, val rival: Boolean = true, val learn: Boolean = true, val low: Int = 20)
@Serializable data class Limit(val used: Double? = null, val resetsAt: Double = 0.0, val status: String? = null)
@Serializable data class Auth(val state: String = "", val email: String? = null)
@Serializable data class Cmd(val cmd: String = "", val out: String = "", val code: Int? = null)
@Serializable data class Upd(val state: String = "", val v: String? = null, val files: Int = 0, val all: Int = 0, val bytes: Long = 0, val part: Double = 0.0, val notes: String? = null, val error: String? = null, val at: Long = 0, val shell: String? = null)
@Serializable data class Opts(val cover: Boolean = true, val off: Boolean = false)
@Serializable data class Checks(val power: Boolean = true, val online: Boolean = true, val phone: Boolean = false, val screen: Boolean = true, val hands: Boolean = true)
@Serializable data class Away(val mode: String = "home", val opts: Opts = Opts(), val checks: Checks = Checks(), val phones: List<String> = emptyList(), val control: Boolean = false)
@Serializable data class Power(val ac: Boolean = true, val pct: Int = 100, val hot: Boolean = false)
@Serializable data class Tools(val git: Boolean = true, val claude: Boolean = true, val at: Long = 0)
@Serializable data class Alert(val g: String = "", val k: String = "", val a: String = "", val what: String? = null, val title: String = "", val text: String = "", val at: Long = 0)
@Serializable data class Pend(val op: String = "off", val at: Long = 0, val left: Long = 0)
@Serializable data class MacHol(val mode: String = "home", val rest: Long = 0, val locked: Boolean = false, val then: String = "", val pend: Pend? = null, val ac: Boolean = true, val pct: Int = 100, val batt: Boolean = false, val charging: Boolean = false, val left: Int = 0, val ram: Int = 0, val cpu: Int = 0, val disk: Int = 0, val diskAll: Int = 0, val vol: Int = -1, val mute: Boolean = false, val cam: Boolean = false, val off: String = "")
@Serializable data class Holat(val v: Int = 0, val m: MacHol = MacHol(), val alert: List<Alert> = emptyList(), val version: String = "", val name: String = "Mac", val os: String = "mac", val settings: Settings = Settings(), val projects: List<Project> = emptyList(), val roles: List<Rol> = emptyList(), val memory: List<Memory> = emptyList(), val always: Map<String, List<String>> = emptyMap(), val limits: Map<String, Limit?> = emptyMap(), val box: Boolean = true, val auth: Map<String, Auth?> = emptyMap(), val tools: Tools = Tools(), val paused: String = "", val power: Power = Power(), val pages: List<String> = emptyList(), val login: Boolean = false, val upd: Upd = Upd(), val away: Away = Away(), val cmds: Map<String, Cmd> = emptyMap(), val goals: List<Goal> = emptyList()) {
  fun goal(id: String?) = goals.find { it.id == id }
  fun project(id: String?) = projects.find { it.id == id }
  fun role(id: String?): String { val r = roles.find { it.id == id } ?: return when (id) { "you" -> t("You"); "rival" -> t("Rival agent"); else -> id ?: "" }; return r.name.str() ?: r.name[Til.lang].str() ?: r.name["en"].str() ?: r.id }
}
val LIVE = setOf("sorting", "working"); val OVER = setOf("accepted", "undone", "discarded", "answered")
val Goal.over get() = status in OVER
val Goal.ishda get() = status in LIVE
val Goal.doneN get() = tasks.count { it.status == "merged" }
val Goal.pct get() = if (ask != null || status == "ready") 1f else if (tasks.isEmpty()) .06f else maxOf(.06f, doneN.toFloat() / tasks.size)
val Goal.hozir get() = tasks.find { it.waits } ?: tasks.find { it.status == "working" } ?: tasks.find { it.status == "checking" } ?: tasks.find { it.status == "failed" } ?: tasks.find { it.status == "queued" } ?: tasks.lastOrNull()
