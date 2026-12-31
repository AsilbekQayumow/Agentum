package uz.agentum.ikki

import android.os.Build
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import kotlinx.serialization.json.*
import org.webrtc.*
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

enum class Yol { KIRISH, YOQ, TANLASH, JUFT, ULANMOQDA, TOGRI, SEKIN, UZOQ }

// Mac bilan aloqa. Avval to'g'ridan-to'g'ri shifrlangan kanal ochiladi, ochilmasa buyruqlar akkaunt orqali o'tadi
object Aloqa {
  val yol = MutableStateFlow(Yol.ULANMOQDA); val holat = MutableStateFlow<Holat?>(null); val macs = MutableStateFlow<List<Akkaunt.Live>>(emptyList()); val sabab = MutableStateFlow("")
  val qurilma: String = "${Build.MANUFACTURER.replaceFirstChar { it.uppercase() }} ${Build.MODEL}".trim().take(40)
  var mac = ""; private set
  val nom get() = holat.value?.name ?: macs.value.find { it.id == mac }?.name ?: "Mac"
  private val file by lazy { File(ilova.filesDir, "holat.json") }
  private val wait = ConcurrentHashMap<String, CompletableDeferred<JsonElement?>>()
  @Volatile private var line: Kanal? = null; private var job: Job? = null; private var active = 0; private var tried = 0L; private var opening: Job? = null; private var fails = 0

  fun init() {
    Akkaunt.init(); mac = Pref["mac"]; if (mac.isNotEmpty()) runCatching { raw = J.parseToJsonElement(file.readText()).jsonObject; holat.value = J.decodeFromJsonElement(Holat.serializer(), raw) }
    if (Akkaunt.user.value == null) yol.value = Yol.KIRISH; fon.launch { Akkaunt.user.collect { if (it == null) { uz(); yol.value = Yol.KIRISH } else if (yol.value == Yol.KIRISH) { yol.value = Yol.ULANMOQDA; if (active > 0) start() } } }
  }
  // Ilova ochiq turganda ishlaydi
  fun on() { active++; if (active == 1) start() }
  fun off() { active = maxOf(0, active - 1); if (active == 0) fon.launch { delay(90000); if (active == 0) { job?.cancel(); job = null; uz() } } }
  private fun start() { if (job?.isActive != true) job = fon.launch { yur() } else tried = 0 }
  private fun uz() { opening?.cancel(); line?.yop(); line = null; for (w in wait.values) w.completeExceptionally(Xato("The connection was lost. Try again.")); wait.clear() }
  // Tarmoq almashgan bo'lishi mumkin: kanal kutib o'tirmay qaytadan ochiladi
  fun yangila() { line?.yop(); line = null; tried = 0; fails = 0 }
  fun qayta() { tried = 0; fails = 0; if (active > 0) start() }

  private suspend fun yur() = coroutineScope {
    var hi = 0L; var bad = 0
    while (isActive) {
      if (Akkaunt.user.value == null) { delay(500); continue }; if (line?.ochiq == true) { yol.value = Yol.TOGRI; sabab.value = ""; bad = 0; delay(400); continue }
      try {
        val l: List<Akkaunt.Live> = if (mac.isNotEmpty() && macs.value.isNotEmpty()) { val m = Akkaunt.mac(mac); macs.value.map { if (it.id == mac && m != null) m else it } } else Akkaunt.macs(); macs.value = l; bad = 0; sabab.value = ""
        var m = l.find { it.id == mac }; if (m == null && l.size == 1) { m = l[0]; ol(m.id) }; if (m == null) { yol.value = if (l.isEmpty()) Yol.YOQ else Yol.TANLASH; macs.value = Akkaunt.macs(); delay(3000); continue }
        javob(m.answers); val now = System.currentTimeMillis(); val juft = (runCatching { J.parseToJsonElement(m.devices) }.getOrNull() as? JsonArray)?.any { it.str() == Kalit.id } == true
        if (!juft) { yol.value = Yol.JUFT; if (now - hi > 20000) { hi = now; Akkaunt.yubor(mac, "hi", JsonArray(emptyList())) }; delay(1500); continue }
        val s = runCatching { J.parseToJsonElement(m.state) }.getOrNull().obj(); val tirik = s != null && s.containsKey("goals"); if (line?.ochiq != true) { if (tirik) qabul(s!!) else s?.get("m").obj()?.let(::macYangi) }; val ochiq = s?.get("m")["off"].str().isNullOrEmpty()
        yol.value = if (now - m.at > 11 * 60000 || !ochiq) Yol.UZOQ else if (tirik) Yol.SEKIN else Yol.ULANMOQDA
        if (opening?.isActive != true && now - tried > (if (fails == 0) 0L else minOf(120000L, 15000L * fails))) { tried = now; opening = launch { runCatching { ulan() }.onFailure { if (it is CancellationException) throw it; fails++; android.util.Log.i("Agentum", "kanal ochilmadi: ${(it as? Xato)?.matn ?: it}"); if (it is Xato) sabab.value = it.matn } } }
        if (now - hi > 40000) { hi = now; Akkaunt.yubor(mac, "hi", JsonArray(emptyList())) }; delay(if (wait.isNotEmpty() || opening?.isActive == true) 900 else 2000)
      } catch (e: CancellationException) { throw e } catch (e: Exception) { bad++; sabab.value = (e as? Xato)?.matn ?: "No internet connection."; if (bad > 1) yol.value = Yol.UZOQ; delay(minOf(15000L, 1500L * bad)) }
    }
  }
  fun ol(id: String) { if (mac != id) { uz(); mac = id; Pref["mac"] = id; raw = JsonObject(emptyMap()); goals.clear(); holat.value = null; file.delete(); tried = 0; fails = 0 } }
  fun boshqa() { ol(""); macs.value = emptyList(); yol.value = Yol.ULANMOQDA }
  fun chiq() { uz(); ol(""); macs.value = emptyList(); Akkaunt.chiq(); Pref["pin"] = null }

  // ---------- holat ----------
  private var raw = JsonObject(emptyMap()); private val goals = LinkedHashMap<String, JsonElement>(); private var saved = 0L
  @Synchronized private fun qabul(o: JsonObject) { raw = o; goals.clear(); (o["goals"] as? JsonArray)?.forEach { goals[it["id"].str() ?: ""] = it }; chiqar() }
  @Synchronized fun farq(d: JsonElement?) {
    val s = d["s"].obj() ?: return; val order = (d["o"] as? JsonArray)?.mapNotNull { it.str() } ?: return; if (goals.isEmpty()) (raw["goals"] as? JsonArray)?.forEach { goals[it["id"].str() ?: ""] = it }
    d["g"].obj()?.forEach { (k, v) -> goals[k] = v }; val l = order.mapNotNull { goals[it] }; goals.keys.retainAll(order.toSet()); raw = JsonObject(raw + s + ("goals" to JsonArray(l))); chiqar()
  }
  // Oddiy payt akkauntda faqat Mac holati turadi: uyqu, batareya, o'chgan-o'chmagani
  @Synchronized private fun macYangi(m: JsonObject) { if (raw.isEmpty() || raw["m"] == m) return; raw = JsonObject(raw + ("m" to m)); chiqar() }
  private fun chiqar() { val h = runCatching { J.decodeFromJsonElement(Holat.serializer(), raw) }.onFailure { android.util.Log.e("Agentum", "holat", it) }.getOrNull() ?: return; holat.value = h; Xabarlar.kor(h.alert); if (h.m.diskAll > 0 || h.m.off.isNotEmpty()) Vidjet.kor(h.name, h.m, System.currentTimeMillis()); if (Pref["lang"].isEmpty() && h.settings.lang != Til.lang && h.settings.lang in listOf("uz", "en")) { Pref["lang"] = h.settings.lang; fon.launch(Dispatchers.Main) { MavzuBus.f() } }; val n = System.currentTimeMillis(); if (n - saved > 5000) { saved = n; val x = raw; fon.launch(Dispatchers.IO) { runCatching { file.writeText(x.toString()) } } } }
  private fun javob(a: String) { (runCatching { J.parseToJsonElement(a) }.getOrNull() as? JsonArray)?.forEach { x -> val w = wait.remove(x["id"].str() ?: return@forEach) ?: return@forEach; val e = x["error"].str(); if (e != null) w.completeExceptionally(Xato(e)) else w.complete(x["value"]) } }

  // ---------- so'rov ----------
  val togri get() = line?.ochiq == true
  // Fayl tanlash oynasi ochiq turganda kanal yopilib qolishi mumkin: qaytgach u tiklanguncha kutiladi
  suspend fun togriKut() { if (togri) return; qayta(); withTimeoutOrNull(40000) { while (!togri) delay(300) } ?: xato("This needs the direct connection. Try again on another network.") }
  suspend fun call(name: String, vararg a: Any?, wait0: Long = 45000): JsonElement? {
    val args = JsonArray(a.map(::js)); line?.takeIf { it.ochiq }?.let { return it.sora(name, args, wait0) }; return sekin(name, args, wait0)
  }
  private suspend fun sekin(name: String, args: JsonArray, ms: Long): JsonElement? {
    if (mac.isEmpty()) xato("The Mac did not answer. Check that it is on and Agentum is open."); val d = CompletableDeferred<JsonElement?>(); val id = Akkaunt.yubor(mac, name, args); wait[id] = d
    return try { withTimeout(ms) { d.await() } } catch (e: TimeoutCancellationException) { xato("The Mac did not answer. Check that it is on and Agentum is open.") } finally { wait.remove(id) }
  }

  // ---------- to'g'ridan-to'g'ri kanal ----------
  private fun pin(k: JsonObject, first: Boolean) { val o = buildJsonObject { put("x", k["x"]!!); put("y", k["y"]!!) }.toString(); val p = Pref["pin"]; if (p.isEmpty() || !p.startsWith(mac)) { if (first) Pref["pin"] = "$mac|$o" } else if (p != "$mac|$o") xato("This is not the Mac you paired. Pair again only while you are next to it.") }
  // Aloqani tiklash buyrug'i tirik yo'ldan ketishi kerak: kanal 2,5 soniyada javob bermasa, akkaunt orqali yuboriladi
  suspend fun signal(name: String, vararg a: Any?): JsonElement? { val args = JsonArray(a.map(::js)); val l = line?.takeIf { it.ochiq }; if (l != null) try { return l.sora(name, args, 2500) } catch (e: Xato) { if (!e.matn.startsWith("The Mac did not answer") && !e.matn.startsWith("The connection was lost")) throw e; yangila() }; return sekin(name, args, 12000) }
  suspend fun info(): JsonElement? { val i = call("remote", "info", emptyMap<String, String>()); pin(i["mac"].obj() ?: xato("The Mac did not answer. Check that it is on and Agentum is open."), true); return i }
  fun muzlar(i: JsonElement?): List<PeerConnection.IceServer> = (i["ice"] as? JsonArray)?.map { PeerConnection.IceServer.builder((it["urls"] as? JsonArray)?.mapNotNull { u -> u.str() } ?: listOf(it["urls"].str() ?: "")).createIceServer() } ?: emptyList()
  private var ice: List<PeerConnection.IceServer>? = null; private var kalit: JsonObject? = null
  private suspend fun ulan() {
    if (kalit == null || ice == null || kalitMac != mac) { val i = info(); ice = muzlar(i); kalit = i["mac"].obj(); kalitMac = mac }
    val k = Kanal(ice!!); try { val offer = k.taklif(); val r = sekin("line", JsonArray(listOf(JsonPrimitive(offer))), 40000); val ans = r["answer"].str() ?: xato("The Mac did not answer. Check that it is on and Agentum is open."); if (!Kalit.macOk(kalit!!, "${b64u(sha(offer.toByteArray()))}|$ans", r["sig"].str() ?: "")) xato("The answer did not come from your Mac."); k.javob(ans); line?.yop(); line = k; fails = 0; yol.value = Yol.TOGRI } catch (e: Throwable) { k.yop(); throw e }
  }
  private var kalitMac = ""
}

object Rtc {
  val egl: EglBase by lazy { EglBase.create() }
  val fab: PeerConnectionFactory by lazy {
    PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(ilova).createInitializationOptions())
    // Mac ovozi media sifatida, karnaydan eshitiladi
    val ovoz = org.webrtc.audio.JavaAudioDeviceModule.builder(ilova).setAudioAttributes(android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build()).createAudioDeviceModule()
    PeerConnectionFactory.builder().setAudioDeviceModule(ovoz).setVideoDecoderFactory(DefaultVideoDecoderFactory(egl.eglBaseContext)).setVideoEncoderFactory(DefaultVideoEncoderFactory(egl.eglBaseContext, false, false)).createPeerConnectionFactory()
  }
  fun conf(ice: List<PeerConnection.IceServer>) = PeerConnection.RTCConfiguration(ice).apply { sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN; bundlePolicy = PeerConnection.BundlePolicy.MAXBUNDLE }
  // Tarmoq almashsa (4G, Wi-Fi) yangi yo'llar o'zi topiladi
  fun jonli(ice: List<PeerConnection.IceServer>) = conf(ice).apply { continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY; iceConnectionReceivingTimeout = 4000; iceBackupCandidatePairPingInterval = 3000; tcpCandidatePolicy = PeerConnection.TcpCandidatePolicy.ENABLED }
  suspend fun set(f: (SdpObserver) -> Unit): SessionDescription? { val d = CompletableDeferred<SessionDescription?>(); f(object : SdpObserver { override fun onCreateSuccess(s: SessionDescription) { d.complete(s) }; override fun onSetSuccess() { d.complete(null) }; override fun onCreateFailure(e: String?) { d.completeExceptionally(Xato("The direct connection did not open.")) }; override fun onSetFailure(e: String?) { d.completeExceptionally(Xato("The direct connection did not open.")) } }); return d.await() }
}
open class Kuzat : PeerConnection.Observer {
  val terildi = CompletableDeferred<Unit>(); open fun holat(s: PeerConnection.PeerConnectionState) {}
  override fun onIceGatheringChange(s: PeerConnection.IceGatheringState) { if (s == PeerConnection.IceGatheringState.COMPLETE) terildi.complete(Unit) }
  override fun onConnectionChange(s: PeerConnection.PeerConnectionState) = holat(s)
  override fun onSignalingChange(s: PeerConnection.SignalingState?) {}; override fun onIceConnectionChange(s: PeerConnection.IceConnectionState?) {}; override fun onIceConnectionReceivingChange(b: Boolean) {}; override fun onIceCandidate(c: IceCandidate?) {}; override fun onIceCandidatesRemoved(c: Array<out IceCandidate>?) {}; override fun onAddStream(s: MediaStream?) {}; override fun onRemoveStream(s: MediaStream?) {}; override fun onDataChannel(c: DataChannel?) {}; override fun onRenegotiationNeeded() {}; override fun onAddTrack(r: RtpReceiver?, s: Array<out MediaStream>?) {}
}
suspend fun taklifQil(pc: PeerConnection, k: Kuzat): String { val o = Rtc.set { pc.createOffer(it, MediaConstraints()) }!!; Rtc.set { pc.setLocalDescription(it, o) }; withTimeoutOrNull(1800) { k.terildi.await() }; return pc.localDescription.description }

class Kanal(ice: List<PeerConnection.IceServer>) {
  @Volatile var ochiq = false; private set; private var over = false; private val open = CompletableDeferred<Unit>(); private val n = AtomicInteger(); private var fid = 0; private val wait = ConcurrentHashMap<Int, CompletableDeferred<JsonElement?>>(); private val parts = HashMap<Int, java.io.ByteArrayOutputStream>(); private var ping: Job? = null; private var lost: Job? = null
  private val kuz = object : Kuzat() { override fun holat(s: PeerConnection.PeerConnectionState) { android.util.Log.i("Agentum", "kanal: $s"); lost?.cancel(); if (s == PeerConnection.PeerConnectionState.FAILED || s == PeerConnection.PeerConnectionState.CLOSED) fon.launch { yop() }; if (s == PeerConnection.PeerConnectionState.DISCONNECTED) lost = fon.launch { delay(8000); yop() } } }
  private val pc = Rtc.fab.createPeerConnection(Rtc.conf(ice), kuz)!!; private val ch = pc.createDataChannel("ish", DataChannel.Init().apply { ordered = true })
  private val kirim = kotlinx.coroutines.channels.Channel<ByteArray>(kotlinx.coroutines.channels.Channel.UNLIMITED); private val oqim = fon.launch { for (b in kirim) runCatching { ol(b) }.onFailure { android.util.Log.e("Agentum", "kanal", it) } }
  init { ch.registerObserver(object : DataChannel.Observer { override fun onBufferedAmountChange(p: Long) {}; override fun onStateChange() { when (ch.state()) { DataChannel.State.OPEN -> { ochiq = true; open.complete(Unit) }; DataChannel.State.CLOSED -> fon.launch { yop() }; else -> {} } }; override fun onMessage(b: DataChannel.Buffer) { val a = ByteArray(b.data.remaining()); b.data.get(a); kirim.trySend(a) } }) }
  suspend fun taklif() = taklifQil(pc, kuz)
  suspend fun javob(sdp: String) {
    Rtc.set { pc.setRemoteDescription(it, SessionDescription(SessionDescription.Type.ANSWER, sdp)) }; withTimeoutOrNull(if (BuildConfig.DEBUG) 90000 else 25000) { open.await() } ?: xato("This network blocks the direct connection. Work goes on through your account.")
    ping = fon.launch { while (isActive) { delay(20000); runCatching { sora("ping", JsonArray(emptyList()), 15000) }.onFailure { if (it !is CancellationException) yop() } } }
  }
  private fun ol(f: ByteArray) {
    if (f.size < 5) return; val id = ByteBuffer.wrap(f).int; val p = parts.getOrPut(id) { java.io.ByteArrayOutputStream() }; p.write(f, 5, f.size - 5); if (f[4].toInt() == 0) return; parts.remove(id); val b = p.toByteArray(); val o = J.parseToJsonElement(if (b[0].toInt() == 1) String(gunzip(b, 1)) else String(b, 1, b.size - 1))
    val i = o["i"].str()?.toIntOrNull(); if (i == null) { Aloqa.farq(o); return }; val w = wait.remove(i) ?: return; val e = o["e"].str(); if (e != null) w.completeExceptionally(Xato(e)) else w.complete(o["v"])
  }
  private val yoz = kotlinx.coroutines.sync.Mutex()
  suspend fun sora(name: String, args: JsonArray, ms: Long): JsonElement? {
    val i = n.incrementAndGet(); val d = CompletableDeferred<JsonElement?>(); wait[i] = d; val j = buildJsonObject { put("i", i); put("n", name); put("a", args) }.toString().toByteArray(); val b = if (j.size > 900) byteArrayOf(1) + gzip(j) else byteArrayOf(0) + j
    try {
      yoz.lock(); try { val id = ++fid; var k = 0; while (k < b.size) { while (ch.bufferedAmount() > 1_000_000 && ochiq) delay(10); val e = minOf(b.size, k + 16000); val f = ByteBuffer.allocateDirect(5 + e - k); f.putInt(id); f.put(if (e == b.size) 1 else 0); f.put(b, k, e - k); f.flip(); if (!ch.send(DataChannel.Buffer(f, true))) xato("The connection was lost. Try again."); k = e } } finally { yoz.unlock() }
      return withTimeout(ms) { d.await() }
    } catch (e: TimeoutCancellationException) { xato("The Mac did not answer. Check that it is on and Agentum is open.") } finally { wait.remove(i) }
  }
  @Synchronized fun yop() { if (over) return; over = true; ochiq = false; ping?.cancel(); lost?.cancel(); oqim.cancel(); wait.values.forEach { it.completeExceptionally(Xato("The connection was lost. Try again.")) }; wait.clear(); fon.launch(Dispatchers.IO) { runCatching { ch.unregisterObserver(); ch.close(); pc.close(); ch.dispose(); pc.dispose() } } }
}
