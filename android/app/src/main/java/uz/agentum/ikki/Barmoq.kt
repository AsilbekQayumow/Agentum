package uz.agentum.ikki

import android.os.Build
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import kotlinx.coroutines.*
import kotlinx.serialization.json.*
import org.webrtc.*
import java.nio.ByteBuffer
import java.security.Signature

// Xavfli amallar shu telefondagi barmoq izi bilan imzolanadi. Imzo aynan bitta amalga tegishli, uni boshqasiga ishlatib bo'lmaydi
object Barmoq {
  fun bor() = Kalit.sinov || BiometricManager.from(ilova).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS
  private suspend fun imzo(a: FragmentActivity, text: String, title: String): String {
    val s: Signature = try { Kalit.bioSign() } catch (e: android.security.keystore.KeyPermanentlyInvalidatedException) { Aloqa.call("remote", "forget", emptyMap<String, String>()); xato("Your fingerprints changed on this phone. Set it up again.") }
    if (Kalit.sinov) { s.update(text.toByteArray()); return b64u(s.sign()) }
    val d = CompletableDeferred<Signature>(); withContext(Dispatchers.Main) {
      BiometricPrompt(a, ContextCompat.getMainExecutor(a), object : BiometricPrompt.AuthenticationCallback() { override fun onAuthenticationSucceeded(r: BiometricPrompt.AuthenticationResult) { d.complete(r.cryptoObject!!.signature!!) }; override fun onAuthenticationError(c: Int, m: CharSequence) { d.completeExceptionally(Xato("The fingerprint was not confirmed.")) } })
        .authenticate(BiometricPrompt.PromptInfo.Builder().setTitle(title).setSubtitle(Aloqa.nom).setNegativeButtonText(t("Cancel")).setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG).build(), BiometricPrompt.CryptoObject(s))
    }
    return d.await().run { update(text.toByteArray()); b64u(sign()) }
  }
  // Mac oldida bir marta ro'yxatdan o'tadi, Mac so'rab ruxsat beradi
  suspend fun sozla() { if (!bor()) xato("Add a fingerprint in the phone’s settings first."); val spki = withContext(Dispatchers.IO) { Kalit.bioNew() }; Yuzim.och(); Aloqa.call("remote", "register", mapOf("kind" to "android", "spki" to spki, "name" to Aloqa.qurilma), wait0 = 180000); Aloqa.info() }
  suspend fun tayyor() = Kalit.bioBor && Aloqa.info()["kind"].str() == "android"
  suspend fun isbot(a: FragmentActivity, title: String, o: Map<String, Any?>): Pair<String, String> { if (!tayyor()) xato("SOZLASH"); val yuz = o["n"] != "addFace" && Yuzim.yoniq && Aloqa.info()["face"].bool() && Yuzim.sora(title) == Yuzim.Natija.YUZ; val nonce = Aloqa.call("remote", "ask", emptyMap<String, String>())["nonce"].str()!!; val text = js(o + ("nonce" to nonce)).toString(); if (yuz) { Yuzim.tozala(); return text to Kalit.yuzSign("agentum|$text") }; val s = imzo(a, "agentum|$text", title); Yuzim.tozala(); return text to s }
  suspend fun bajar(a: FragmentActivity, title: String, name: String, vararg args: Any?): JsonElement? { val (text, sig) = isbot(a, title, mapOf("n" to name, "a" to args.toList())); return Aloqa.call("proved", text, sig, wait0 = 60000) }
}

// Mac ekrani va kursori. Tasvir va buyruqlar to'g'ridan-to'g'ri, shifrlangan
class Kalitcha2(val key: String, val mac: JsonObject, val ice: List<PeerConnection.IceServer>)
class Seans(private val video: (VideoTrack) -> Unit, private val joy: (Float, Float) -> Unit, private val ogoh: (String) -> Unit, private val zaif: (Boolean) -> Unit, private val tugadi: (String) -> Unit, private val tur: String = "open", private val xabar: (JsonElement) -> Unit = {}) {
  private var pc: PeerConnection? = null; private var ch: DataChannel? = null; private var kur: DataChannel? = null; private var over = false; private var n = 0; private var id = ""; private var tikla: Job? = null; private var ping: Job? = null; @Volatile private var pong = 0L; private var mac: JsonObject? = null
  @Volatile var rtt = 0; private set; val jurnal = java.util.Collections.synchronizedList(ArrayList<String>()); private val t0 = System.currentTimeMillis()
  private fun yoz(s: String) { android.util.Log.i("Agentum", "ekran: $s"); jurnal.add("%.1fs %s".format(java.util.Locale.US, (System.currentTimeMillis() - t0) / 1000.0, s)) }
  var davom: Kalitcha2? = null; private set; var w = 1440f; private set; var h = 900f; private set
  private fun kuzat(c: DataChannel, holat: () -> Unit, matn: (JsonElement) -> Unit) = c.registerObserver(object : DataChannel.Observer { override fun onBufferedAmountChange(x: Long) {}; override fun onStateChange() = holat(); override fun onMessage(b: DataChannel.Buffer) { val x = ByteArray(b.data.remaining()); b.data.get(x); runCatching { J.parseToJsonElement(String(x)) }.getOrNull()?.let(matn) } })
  // eski: uzilib qolgan seansning davomi. 90 soniya ichida barmoq izi qayta so'ralmaydi
  companion object { @Volatile var oxirgi = "" }
  suspend fun och(a: FragmentActivity, eski: Kalitcha2? = null) {
    val i = if (eski == null) Aloqa.info() else null; val mac = eski?.mac ?: i["mac"].obj()!!; val ice = eski?.ice ?: Aloqa.muzlar(i); this.mac = mac; val open = CompletableDeferred<Unit>()
    val k = object : Kuzat() {
      override fun holat(s: PeerConnection.PeerConnectionState) { yoz(s.name); when (s) { PeerConnection.PeerConnectionState.CONNECTED -> { zaif(false) }; PeerConnection.PeerConnectionState.DISCONNECTED, PeerConnection.PeerConnectionState.FAILED -> qayta(s == PeerConnection.PeerConnectionState.FAILED); else -> {} } }
      override fun onSelectedCandidatePairChanged(e: CandidatePairChangeEvent) { yoz("yo'l: ${e.local.sdp.substringAfter("typ ").substringBefore(' ')}/${e.remote.sdp.substringAfter("typ ").substringBefore(' ')} ${e.reason}") }
      override fun onAddTrack(r: RtpReceiver?, s: Array<out MediaStream>?) { (r?.track() as? VideoTrack)?.let(video) }
    }
    val p = Rtc.fab.createPeerConnection(Rtc.jonli(ice), k)!!; pc = p; p.addTransceiver(MediaStreamTrack.MediaType.MEDIA_TYPE_VIDEO, RtpTransceiver.RtpTransceiverInit(RtpTransceiver.RtpTransceiverDirection.RECV_ONLY)); if (tur == "cam") p.addTransceiver(MediaStreamTrack.MediaType.MEDIA_TYPE_AUDIO, RtpTransceiver.RtpTransceiverInit(RtpTransceiver.RtpTransceiverDirection.RECV_ONLY)); val c = p.createDataChannel("qol", DataChannel.Init().apply { ordered = true }); ch = c
    // Kursor harakati navbatda turmaydi: kechikkani tashlab yuboriladi, eng oxirgisi ishlatiladi
    if (tur != "cam") kur = p.createDataChannel("kur", DataChannel.Init().apply { ordered = false; maxRetransmits = 0 })
    kuzat(c, { if (c.state() == DataChannel.State.OPEN) open.complete(Unit); if (c.state() == DataChannel.State.CLOSED) { yoz("kanal yopildi"); fon.launch { delay(300); tamom("lost") } } }) { m -> if (m["pong"] != null) { pong = System.currentTimeMillis(); rtt = (pong - m["pong"].num().toLong()).toInt(); if (tikla?.isActive != true) zaif(false); return@kuzat }; val e = m["end"].str(); if (e != null) tamom(e) else if (m["warn"].str() != null) ogoh(m["warn"].str()!!) else if (m["x"] != null) joy(m["x"].num().toFloat(), m["y"].num().toFloat()) else xabar(m) }
    try {
      val offer = taklifQil(p, k); val o = b64u(sha(offer.toByteArray())); val arg = if (eski != null) mapOf("offer" to offer, "resume" to eski.key) else { val (text, sig) = Barmoq.isbot(a, t(if (tur == "cam") "Open the camera" else "Open the Mac"), mapOf("n" to tur, "offer" to o)); mapOf("offer" to offer, "text" to text, "sig" to sig) }
      val r = Aloqa.call("remote", tur, arg, wait0 = if (eski != null) 15000 else 60000); val ans = r["answer"].str() ?: xato("The Mac screen did not open in time."); if (!Kalit.macOk(mac, "$o|$ans", r["sig"].str() ?: "")) xato("The answer did not come from your Mac.")
      id = r["id"].str() ?: ""; if (r["locked"].bool()) xabar(buildJsonObject { put("locked", true) }); r["resume"].str()?.let { davom = Kalitcha2(it, mac, ice) }; if (r["w"].num() > 0) { w = r["w"].num().toFloat(); h = r["h"].num().toFloat() }; if (r["screen"] != null && !r["screen"].bool()) ogoh("screen") else if (r["hands"] != null && !r["hands"].bool()) ogoh("hands")
      Rtc.set { p.setRemoteDescription(it, SessionDescription(SessionDescription.Type.ANSWER, ans)) }; withTimeoutOrNull(20000) { open.await() } ?: xato("This network blocks the direct connection. Try Wi-Fi or another network.")
      pong = System.currentTimeMillis(); ping = fon.launch { while (isActive) { ber(ch, mapOf("t" to "ping", "k" to System.currentTimeMillis()), 65536); delay(1000); val j = System.currentTimeMillis() - pong; if (j > 2500) zaif(true); if (j > 7000) qayta(false) } }
    } catch (e: Throwable) { yop(); throw e }
  }
  // Aloqa uzilsa seans yopilmaydi: shu ulanishning o'zi yangi yo'l bilan tiklanadi, ekranda oxirgi tasvir turadi. 60 soniyagacha urinadi
  @Synchronized private fun qayta(darhol: Boolean) { if (over || id.isEmpty() || tikla?.isActive == true) return; tikla = fon.launch { if (!darhol) delay(1200); val p0 = pc ?: return@launch; fun tirik() = p0.connectionState() == PeerConnection.PeerConnectionState.CONNECTED && System.currentTimeMillis() - pong < 2500;
 if (tirik()) { zaif(false); return@launch }; zaif(true); val end = System.currentTimeMillis() + 60000; var u = 0
    while (!over && System.currentTimeMillis() < end) { u++; try { yoz("tiklash $u"); p0.restartIce(); val o = Rtc.set { p0.createOffer(it, MediaConstraints()) }!!; Rtc.set { p0.setLocalDescription(it, o) }; delay(900); val offer = p0.localDescription.description; val r = Aloqa.signal("remote", "restart", mapOf("id" to id, "offer" to offer)); val ans = r["answer"].str() ?: xato("Bad answer"); if (!Kalit.macOk(mac!!, "${b64u(sha(offer.toByteArray()))}|$ans", r["sig"].str() ?: "")) xato("The answer did not come from your Mac."); Rtc.set { p0.setRemoteDescription(it, SessionDescription(SessionDescription.Type.ANSWER, ans)) }; for (i in 0..24) { if (tirik()) break; delay(200) } } catch (e: CancellationException) { throw e } catch (e: Exception) { yoz("tiklanmadi: ${(e as? Xato)?.matn ?: e.message}"); if ((e as? Xato)?.matn == "Control was closed.") { tamom("lost"); return@launch }; if (p0.signalingState() == PeerConnection.SignalingState.HAVE_LOCAL_OFFER) runCatching { Rtc.set { p0.setLocalDescription(it, SessionDescription(SessionDescription.Type.ROLLBACK, "")) } } }
      if (tirik()) { yoz("tiklandi, $rtt ms"); zaif(false); return@launch }; delay(1000) }; tamom("lost") } }
  private fun ber(c: DataChannel?, v: Map<String, Any?>, max: Long) { if (c == null) return; runCatching { if (c.state() == DataChannel.State.OPEN && c.bufferedAmount() < max) c.send(DataChannel.Buffer(ByteBuffer.wrap(js(v).toString().toByteArray()), false)) } }
  // aniq: barmoq to'xtaganda oxirgi nuqta albatta yetib borishi kerak
  fun nuqta(x: Float, y: Float, aniq: Boolean) { n++; ber(if (aniq || kur?.state() != DataChannel.State.OPEN) ch else kur, mapOf("t" to "to", "x" to x, "y" to y, "n0" to n), if (aniq) 65536 else 2000) }
  fun yubor(v: Map<String, Any?>) { n++; ber(ch, v + ("n0" to n), 65536) }
  suspend fun bufer() = Aloqa.call("remote", "clip", mapOf("id" to id), wait0 = 15000)
  private fun tamom(s: String) { if (!over) { yoz("tugadi: $s"); oxirgi = jurnal.joinToString("\n"); yop(s != "lost", s); fon.launch(Dispatchers.Main) { tugadi(s) } } }
  @Synchronized fun yop(ayt: Boolean = true, s0: String? = null) { if (over) return; over = true; ping?.cancel(); if (s0 == null) tikla?.cancel(); val p = pc; val c = ch; val k = kur; pc = null; ch = null; kur = null; fon.launch(Dispatchers.IO) { runCatching { c?.unregisterObserver(); c?.close(); k?.close(); p?.close(); p?.dispose() } }; val s = id; if (ayt && s.isNotEmpty()) fon.launch { runCatching { Aloqa.call("remote", "close", mapOf("id" to s)) } } }
}
