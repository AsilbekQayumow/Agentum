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
  suspend fun sozla() { if (!bor()) xato("Add a fingerprint in the phone’s settings first."); val spki = withContext(Dispatchers.IO) { Kalit.bioNew() }; Aloqa.call("remote", "register", mapOf("kind" to "android", "spki" to spki, "name" to Aloqa.qurilma), wait0 = 180000); Aloqa.info() }
  suspend fun tayyor() = Kalit.bioBor && Aloqa.info()["kind"].str() == "android"
  suspend fun isbot(a: FragmentActivity, title: String, o: Map<String, Any?>): Pair<String, String> { if (!tayyor()) xato("SOZLASH"); val nonce = Aloqa.call("remote", "ask", emptyMap<String, String>())["nonce"].str()!!; val text = js(o + ("nonce" to nonce)).toString(); return text to imzo(a, "agentum|$text", title) }
  suspend fun bajar(a: FragmentActivity, title: String, name: String, vararg args: Any?): JsonElement? { val (text, sig) = isbot(a, title, mapOf("n" to name, "a" to args.toList())); return Aloqa.call("proved", text, sig, wait0 = 60000) }
}

// Mac ekrani va kursori. Tasvir va buyruqlar to'g'ridan-to'g'ri, shifrlangan
class Kalitcha2(val key: String, val mac: JsonObject, val ice: List<PeerConnection.IceServer>)
class Seans(private val video: (VideoTrack) -> Unit, private val joy: (Float, Float) -> Unit, private val ogoh: (String) -> Unit, private val tugadi: (String) -> Unit) {
  private var pc: PeerConnection? = null; private var ch: DataChannel? = null; private var kur: DataChannel? = null; private var over = false; private var n = 0; private var id = ""
  var davom: Kalitcha2? = null; private set; var w = 1440f; private set; var h = 900f; private set
  private fun kuzat(c: DataChannel, holat: () -> Unit, matn: (JsonElement) -> Unit) = c.registerObserver(object : DataChannel.Observer { override fun onBufferedAmountChange(x: Long) {}; override fun onStateChange() = holat(); override fun onMessage(b: DataChannel.Buffer) { val x = ByteArray(b.data.remaining()); b.data.get(x); runCatching { J.parseToJsonElement(String(x)) }.getOrNull()?.let(matn) } })
  // eski: uzilib qolgan seansning davomi. 90 soniya ichida barmoq izi qayta so'ralmaydi
  suspend fun och(a: FragmentActivity, eski: Kalitcha2? = null) {
    val i = if (eski == null) Aloqa.info() else null; val mac = eski?.mac ?: i["mac"].obj()!!; val ice = eski?.ice ?: Aloqa.muzlar(i); val open = CompletableDeferred<Unit>(); var lost: Job? = null
    val k = object : Kuzat() {
      override fun holat(s: PeerConnection.PeerConnectionState) { android.util.Log.i("Agentum", "ekran: $s"); lost?.cancel(); if (s == PeerConnection.PeerConnectionState.FAILED) tamom("lost"); if (s == PeerConnection.PeerConnectionState.DISCONNECTED) lost = fon.launch { delay(5000); tamom("lost") } }
      override fun onAddTrack(r: RtpReceiver?, s: Array<out MediaStream>?) { (r?.track() as? VideoTrack)?.let(video) }
    }
    val p = Rtc.fab.createPeerConnection(Rtc.conf(ice), k)!!; pc = p; p.addTransceiver(MediaStreamTrack.MediaType.MEDIA_TYPE_VIDEO, RtpTransceiver.RtpTransceiverInit(RtpTransceiver.RtpTransceiverDirection.RECV_ONLY)); val c = p.createDataChannel("qol", DataChannel.Init().apply { ordered = true }); ch = c
    // Kursor harakati navbatda turmaydi: kechikkani tashlab yuboriladi, eng oxirgisi ishlatiladi
    kur = p.createDataChannel("kur", DataChannel.Init().apply { ordered = false; maxRetransmits = 0 })
    kuzat(c, { if (c.state() == DataChannel.State.OPEN) open.complete(Unit); if (c.state() == DataChannel.State.CLOSED) fon.launch { delay(300); tamom("lost") } }) { m -> val e = m["end"].str(); if (e != null) tamom(e) else if (m["warn"].str() != null) ogoh(m["warn"].str()!!) else if (m["x"] != null) joy(m["x"].num().toFloat(), m["y"].num().toFloat()) }
    try {
      val offer = taklifQil(p, k); val o = b64u(sha(offer.toByteArray())); val arg = if (eski != null) mapOf("offer" to offer, "resume" to eski.key) else { val (text, sig) = Barmoq.isbot(a, t("Open the Mac"), mapOf("n" to "open", "offer" to o)); mapOf("offer" to offer, "text" to text, "sig" to sig) }
      val r = Aloqa.call("remote", "open", arg, wait0 = if (eski != null) 15000 else 60000); val ans = r["answer"].str() ?: xato("The Mac screen did not open in time."); if (!Kalit.macOk(mac, "$o|$ans", r["sig"].str() ?: "")) xato("The answer did not come from your Mac.")
      id = r["id"].str() ?: ""; r["resume"].str()?.let { davom = Kalitcha2(it, mac, ice) }; if (r["w"].num() > 0) { w = r["w"].num().toFloat(); h = r["h"].num().toFloat() }; if (r["screen"] != null && !r["screen"].bool()) ogoh("screen") else if (r["hands"] != null && !r["hands"].bool()) ogoh("hands")
      Rtc.set { p.setRemoteDescription(it, SessionDescription(SessionDescription.Type.ANSWER, ans)) }; withTimeoutOrNull(20000) { open.await() } ?: xato("This network blocks the direct connection. Try Wi-Fi or another network.")
    } catch (e: Throwable) { yop(); throw e }
  }
  private fun ber(c: DataChannel?, v: Map<String, Any?>, max: Long) { if (c == null) return; runCatching { if (c.state() == DataChannel.State.OPEN && c.bufferedAmount() < max) c.send(DataChannel.Buffer(ByteBuffer.wrap(js(v).toString().toByteArray()), false)) } }
  // aniq: barmoq to'xtaganda oxirgi nuqta albatta yetib borishi kerak
  fun nuqta(x: Float, y: Float, aniq: Boolean) { n++; ber(if (aniq || kur?.state() != DataChannel.State.OPEN) ch else kur, mapOf("t" to "to", "x" to x, "y" to y, "n0" to n), if (aniq) 65536 else 2000) }
  fun yubor(v: Map<String, Any?>) { n++; ber(ch, v + ("n0" to n), 65536) }
  private fun tamom(s: String) { if (!over) { android.util.Log.i("Agentum", "ekran tugadi: $s"); yop(s != "lost"); fon.launch(Dispatchers.Main) { tugadi(s) } } }
  @Synchronized fun yop(ayt: Boolean = true) { if (over) return; over = true; val p = pc; val c = ch; val k = kur; pc = null; ch = null; kur = null; fon.launch(Dispatchers.IO) { runCatching { c?.unregisterObserver(); c?.close(); k?.close(); p?.close(); p?.dispose() } }; val s = id; if (ayt && s.isNotEmpty()) fon.launch { runCatching { Aloqa.call("remote", "close", mapOf("id" to s)) } } }
}
