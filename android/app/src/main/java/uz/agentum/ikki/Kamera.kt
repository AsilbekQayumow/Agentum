package uz.agentum.ikki

import android.content.ContentValues
import android.graphics.Bitmap
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.*
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.*
import kotlinx.serialization.json.*
import org.webrtc.VideoTrack
import kotlin.math.roundToInt

suspend fun rasmSaqla(name: String, mime: String, b: ByteArray) = withContext(Dispatchers.IO) { val cr = ilova.contentResolver; if (Build.VERSION.SDK_INT >= 29) { val u = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, ContentValues().apply { put(MediaStore.MediaColumns.DISPLAY_NAME, name); put(MediaStore.MediaColumns.MIME_TYPE, mime); put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/Agentum") }) ?: xato("Something went wrong. Try again."); cr.openOutputStream(u)!!.use { it.write(b) } } else java.io.File(ilova.getExternalFilesDir(Environment.DIRECTORY_PICTURES), name).writeBytes(b) }

// Mac kamerasi seansi: har safar barmoq izi bilan ochiladi
class KameraHol(private val d: Dastur) {
  var hol by mutableStateOf("gate"); var gap by mutableStateOf(""); var tr by mutableStateOf<VideoTrack?>(null); var zaif by mutableStateOf(false); var mic by mutableStateOf(false); var rec by mutableLongStateOf(0L); var sz by mutableStateOf(IntSize(16, 9)); var koz: Tasvir? = null; private var se: Seans? = null; private var ish: Job? = null
  fun och() { if (hol != "gate") return; hol = "ulan"; gap = ""; ish = d.sc.launch { val s = Seans({ x -> d.sc.launch { tr = x } }, { _, _ -> }, { w -> d.sc.launch { if (w == "mic") d.q.ayt(t("The microphone is not allowed on the Mac.")); if (w == "rec") d.q.ayt(t("The recording did not start.")) } }, { z -> d.sc.launch { zaif = z } }, ::tugadi, "cam") { m -> d.sc.launch { if (m["mic"] != null) mic = m["mic"].bool(); if (m["rec"] != null) rec = if (m["rec"].bool()) System.currentTimeMillis() else 0; if (m["file"].bool()) olish() } }
    try { s.och(d.a); se = s; hol = "ish" } catch (e: CancellationException) { s.yop(); throw e } catch (e: Exception) { s.yop(); hol = "gate"; if ((e as? Xato)?.matn == "SOZLASH") d.barmoqSozla { och() } else gap = (e as? Xato)?.matn ?: "Something went wrong. Try again." } } }
  private fun tugadi(w: String) { se = null; tr = null; hol = "gate"; mic = false; rec = 0; zaif = false; gap = when (w) { "stopped" -> "The camera was stopped on the Mac."; "sleep" -> "The Mac went to sleep."; "idle" -> "The camera was open for 2 hours, so it closed."; "lost", "gone" -> "The connection was lost. The Mac may be offline, or it lost power."; else -> "The camera is off" } }
  fun yop() { ish?.cancel(); se?.yop(); se = null; tr = null; hol = "gate"; gap = ""; mic = false; rec = 0 }
  // Yozuv to'liq yetib kelmaguncha Mac'da turadi. Aloqa uzilsa, bir necha marta qayta olinadi, bo'lmasa tugma qoladi
  var qoldi by mutableStateOf(false); fun olish() { qoldi = true; d.ish("camFile") { var e0: Xato? = null; for (i in 0..7) { try { saqla(d, Aloqa.call("camFile", emptyMap<String, String>())); qoldi = false; return@ish } catch (e: Xato) { e0 = e; if (e.matn == "There is no recording yet.") { qoldi = false; break }; delay(4000) } }; throw e0!! } }
  fun mikrofon() = se?.yubor(mapOf("t" to "mic", "on" to !mic)); fun yozish() = se?.yubor(mapOf("t" to "rec", "on" to (rec == 0L)))
  fun surat() { koz?.surat { b -> d.ish("surat") { val o = java.io.ByteArrayOutputStream(); withContext(Dispatchers.Default) { b.compress(Bitmap.CompressFormat.JPEG, 92, o) }; rasmSaqla("Mac ${java.text.SimpleDateFormat("yyyy-MM-dd HH.mm.ss", java.util.Locale.US).format(java.util.Date())}.jpg", "image/jpeg", o.toByteArray()); d.q.ayt(t("The photo is in the gallery")) } } }
}
@Composable fun KameraKoz(k: KameraHol, m: Modifier) { val x = k.tr; Box(m) { if (x != null) AndroidView({ c -> Tasvir(c).apply { olcham = { a, b -> k.sz = IntSize(a, b) }; x.addSink(this); k.koz = this } }, Modifier.fillMaxSize(), onRelease = { runCatching { x.removeSink(it) }; if (k.koz === it) k.koz = null; it.tamom() }) } }
@Composable fun rememberKamera(): KameraHol { val d = D; val k = remember { KameraHol(d) }; DisposableEffect(Unit) { onDispose { k.yop() } }; return k }

@Composable fun KameraE(h: Holat) { val d = D; val v = LocalView.current; val k = rememberKamera(); DisposableEffect(Unit) { v.keepScreenOn = true; onDispose { v.keepScreenOn = false } }; val ish = k.hol == "ish"; var s by remember { mutableLongStateOf(0L) }; LaunchedEffect(k.rec) { while (k.rec > 0) { s = (System.currentTimeMillis() - k.rec) / 1000; delay(300) } }
  CompositionLocalProvider(LocalRang provides Tun) { Column(Modifier.fillMaxSize().background(Tun.stage).windowInsetsPadding(WindowInsets.systemBars)) {
    Row(Modifier.height(60.dp).padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) { Ib("arrow-left", t("Back")) { d.ort() }; Column(Modifier.weight(1f)) { M(t("Mac camera"), 17, FontWeight.SemiBold, max = 1); if (k.hol != "gate") Sm(if (k.rec > 0) t("Recording {}", "%d:%02d".format(s / 60, s % 60)) else t(if (k.zaif) "Weak internet. Restoring" else if (ish) "Live" else "Connecting"), size = 13, color = if (k.rec > 0 || k.zaif) Tun.need else if (ish) Tun.ok else Tun.mute) }; if (ish) Tug(t("End"), kichik = true) { k.yop() } }
    if (!ish) Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(28.dp), Arrangement.Center, Alignment.CenterHorizontally) { val on = k.hol == "gate"; Box(Modifier.size(128.dp).background(Tun.soft, CircleShape).bos(on) { k.och() }.semantics { contentDescription = t("Confirm with fingerprint") }, Alignment.Center) { if (on) Ik(if (Yuzim.yoniq) "face" else "finger", size = 62.dp, color = Tun.acc) else Orbita(Orb.ISH, .06f, 80.dp) }; H(t("Open the camera"), Modifier.padding(top = 26.dp), 24); M(t(k.gap.ifEmpty { "The Mac shows a sign while you watch, and its green light is on." }), 16, color = if (k.gap.isEmpty()) Tun.mute else Tun.need, align = TextAlign.Center, m = Modifier.padding(top = 8.dp).widthIn(max = 380.dp)) }
    else { YukSatr(d); if (k.qoldi && d.yuk == null) Row(Modifier.padding(18.dp, 4.dp).fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { Sm(t("The video is still on the Mac"), Modifier.weight(1f)); if (d.band["camFile"] == true) Orbita(Orb.ISH, .06f, 26.dp) else Tug(t("Get the video"), kichik = true) { k.olish() } }; BoxWithConstraints(Modifier.weight(1f).fillMaxWidth(), Alignment.Center) { val r = k.sz.width.toFloat() / maxOf(1, k.sz.height); KameraKoz(k, (if (maxWidth / maxHeight > r) Modifier.fillMaxHeight() else Modifier.fillMaxWidth()).aspectRatio(r).clip(RoundedCornerShape(18.dp))); if (k.tr == null) Orbita(Orb.ISH, .06f, 80.dp) }
      Row(Modifier.fillMaxWidth().padding(24.dp, 18.dp, 24.dp, 26.dp), Arrangement.SpaceEvenly, Alignment.CenterVertically) { @Composable fun T(ik: String, s: String, on: Boolean, f: () -> Unit) = Column(Modifier.width(88.dp), Arrangement.spacedBy(8.dp), Alignment.CenterHorizontally) { Box(Modifier.size(60.dp).background(if (on) Tun.btn else Tun.lift, CircleShape).bos(f = f).semantics { contentDescription = s }, Alignment.Center) { Ik(ik, size = 26.dp, color = if (on) Color.White else Tun.ink) }; Sm(s, size = 13, max = 1, align = TextAlign.Center) }
        T("mic", t(if (k.mic) "Sound is on" else "Sound"), k.mic) { k.mikrofon() }; Box(Modifier.size(80.dp).border(4.dp, Color.White, CircleShape).padding(8.dp).background(Color.White, CircleShape).bos(d.band["surat"] != true) { k.surat(); v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY) }.semantics { contentDescription = t("Take a photo") }); T(if (k.rec > 0) "square" else "record", t(if (k.rec > 0) "Stop" else "Record"), k.rec > 0) { k.yozish() } } }
  } } }

// Ekran boshqaruvi ustidagi kichik oyna. Barmoq bilan suriladi
@Composable fun BoxScope.KameraKichik(k: KameraHol) { var o by remember { mutableStateOf(androidx.compose.ui.geometry.Offset.Zero) }; Box(Modifier.align(Alignment.TopEnd).offset { IntOffset(o.x.roundToInt(), o.y.roundToInt()) }.padding(10.dp).width(132.dp).aspectRatio(k.sz.width.toFloat() / maxOf(1, k.sz.height)).shadow(8.dp, RoundedCornerShape(14.dp)).clip(RoundedCornerShape(14.dp)).background(Tun.lift).pointerInput(Unit) { detectDragGestures { c, x -> c.consume(); o += x } }, Alignment.Center) { if (k.tr == null) Orbita(Orb.ISH, .06f, 40.dp) else KameraKoz(k, Modifier.fillMaxSize()); Ib("x", t("End"), Modifier.align(Alignment.TopEnd).padding(4.dp), bg = Color.Black.copy(.5f), color = Color.White, size = 32.dp) { k.yop() } } }
