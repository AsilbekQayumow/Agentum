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
class Seans(private val video: (VideoTrack) -> Unit, private val joy: (Float, Float) -> Unit, private val tugadi: (String) -> Unit) {
  private var pc: PeerConnection? = null; private var ch: DataChannel? = null; private var over = false
  suspend fun och(a: FragmentActivity) {
    val i = Aloqa.info(); val open = CompletableDeferred<Unit>(); var lost: Job? = null
    val k = object : Kuzat() {
      override fun holat(s: PeerConnection.PeerConnectionState) { lost?.cancel(); if (s == PeerConnection.PeerConnectionState.FAILED) tamom("lost"); if (s == PeerConnection.PeerConnectionState.DISCONNECTED) lost = fon.launch { delay(12000); tamom("lost") } }
      override fun onAddTrack(r: RtpReceiver?, s: Array<out MediaStream>?) { (r?.track() as? VideoTrack)?.let(video) }
    }
    val p = Rtc.fab.createPeerConnection(Rtc.conf(Aloqa.muzlar(i)), k)!!; pc = p; p.addTransceiver(MediaStreamTrack.MediaType.MEDIA_TYPE_VIDEO, RtpTransceiver.RtpTransceiverInit(RtpTransceiver.RtpTransceiverDirection.RECV_ONLY)); val c = p.createDataChannel("qol", DataChannel.Init().apply { ordered = true }); ch = c
    c.registerObserver(object : DataChannel.Observer { override fun onBufferedAmountChange(x: Long) {}; override fun onStateChange() { if (c.state() == DataChannel.State.OPEN) open.complete(Unit); if (c.state() == DataChannel.State.CLOSED) tamom("closed") }; override fun onMessage(b: DataChannel.Buffer) { val x = ByteArray(b.data.remaining()); b.data.get(x); runCatching { J.parseToJsonElement(String(x)) }.getOrNull()?.let { joy(it["x"].num().toFloat(), it["y"].num().toFloat()) } } })
    try {
      val offer = taklifQil(p, k); val h = b64u(sha(offer.toByteArray())); val (text, sig) = Barmoq.isbot(a, t("Open the Mac"), mapOf("n" to "open", "offer" to h))
      val r = Aloqa.call("remote", "open", mapOf("offer" to offer, "text" to text, "sig" to sig), wait0 = 60000); val ans = r["answer"].str() ?: xato("The Mac screen did not open in time."); if (!Kalit.macOk(i["mac"].obj()!!, "$h|$ans", r["sig"].str() ?: "")) xato("The answer did not come from your Mac.")
      Rtc.set { p.setRemoteDescription(it, SessionDescription(SessionDescription.Type.ANSWER, ans)) }; withTimeoutOrNull(20000) { open.await() } ?: xato("This network blocks the direct connection. Try Wi-Fi or another network.")
    } catch (e: Throwable) { yop(); throw e }
  }
  fun yubor(vararg v: Pair<String, Any?>) { val c = ch ?: return; if (c.state() == DataChannel.State.OPEN && c.bufferedAmount() < 65536) c.send(DataChannel.Buffer(ByteBuffer.wrap(js(v.toMap()).toString().toByteArray()), false)) }
  private fun tamom(w: String) { if (!over) { yop(); fon.launch(Dispatchers.Main) { tugadi(w) } } }
  fun yop() { if (over) return; over = true; val p = pc; val c = ch; pc = null; ch = null; fon.launch(Dispatchers.IO) { runCatching { c?.unregisterObserver(); c?.close(); p?.close(); p?.dispose() } }; fon.launch { runCatching { Aloqa.call("remote", "close", emptyMap<String, String>()) } } }
}
