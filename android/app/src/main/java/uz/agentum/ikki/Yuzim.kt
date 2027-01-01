package uz.agentum.ikki

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.*
import android.util.Size
import androidx.activity.compose.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.*
import androidx.camera.core.resolutionselector.*
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.*
import kotlinx.coroutines.*
import org.tensorflow.lite.Interpreter
import java.nio.*
import java.util.concurrent.Executors
import kotlin.math.*

// Bitta kadrdan o'qilgani. iz: o'xshashlik uchun 192 son, tirik: modelning "bu haqiqiy yuz" ehtimoli. Ular har kadrda hisoblanmaydi
class Kadr(val soni: Int, val kim: Int = 0, val yaw: Float = 0f, val pitch: Float = 0f, val koz: Float = 1f, val katta: Float = .4f, val markaz: Boolean = true, val yorug: Int = 120, val iz: FloatArray? = null, val tirik: Float? = null) { val tik get() = abs(yaw) < 14 && abs(pitch) < 20 }
fun oxshash(a: FloatArray, b: FloatArray): Float { var s = 0f; for (i in a.indices) s += a[i] * b[i]; return s }
// Eng o'xshash uch namuna o'rtachasi: bitta tasodifiy o'xshashlik yetmaydi
fun oxshash(l: List<FloatArray>, b: FloatArray) = l.map { oxshash(it, b) }.sortedDescending().take(3).average().toFloat()

// ---------- ko'rish: hammasi telefonning o'zida ----------
class YuzKoz : AutoCloseable {
  private val top = FaceDetection.getClient(FaceDetectorOptions.Builder().setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST).setLandmarkMode(FaceDetectorOptions.LANDMARK_MODE_ALL).setClassificationMode(FaceDetectorOptions.CLASSIFICATION_MODE_ALL).setMinFaceSize(.2f).enableTracking().build())
  private fun och(n: String) = Interpreter(ilova.assets.open(n).use { it.readBytes() }.let { b -> ByteBuffer.allocateDirect(b.size).order(ByteOrder.nativeOrder()).apply { put(b); rewind() } }, Interpreter.Options().setNumThreads(2))
  private val tani = och("yuz.tflite"); private val j27 = och("jonli27.tflite"); private val j40 = och("jonli40.tflite")
  private fun kir(b: Bitmap, bgr: Boolean, f: (Int) -> Float): ByteBuffer { val px = IntArray(b.width * b.height); b.getPixels(px, 0, b.width, 0, 0, b.width, b.height); val o = ByteBuffer.allocateDirect(px.size * 12).order(ByteOrder.nativeOrder()); for (p in px) { val r = f(p shr 16 and 255); val g = f(p shr 8 and 255); val k = f(p and 255); if (bgr) { o.putFloat(k); o.putFloat(g); o.putFloat(r) } else { o.putFloat(r); o.putFloat(g); o.putFloat(k) } }; o.rewind(); return o }
  // Yuz ko'z va og'iz burchaklari bo'yicha to'g'rilanadi, keyin 112x112 ga keltiriladi
  private fun iz(b: Bitmap, f: Face): FloatArray? {
    val a = listOf(FaceLandmark.LEFT_EYE, FaceLandmark.RIGHT_EYE, FaceLandmark.MOUTH_LEFT, FaceLandmark.MOUTH_RIGHT).map { f.getLandmark(it)?.position ?: return null }; val koz = a.take(2).sortedBy { it.x }; val og = a.drop(2).sortedBy { it.x }; val s = koz + og; val d = listOf(PointF(38.29f, 51.70f), PointF(73.53f, 51.50f), PointF(41.55f, 92.37f), PointF(70.73f, 92.20f))
    val mx = s.map { it.x }.average(); val my = s.map { it.y }.average(); val nx = d.map { it.x }.average(); val ny = d.map { it.y }.average(); var p = 0.0; var q = 0.0; var k = 0.0; for (i in s.indices) { val x = s[i].x - mx; val y = s[i].y - my; val u = d[i].x - nx; val v = d[i].y - ny; p += x * u + y * v; q += x * v - y * u; k += x * x + y * y }; if (k < 1) return null; val c = p / k; val e = q / k
    val m = Matrix().apply { setValues(floatArrayOf(c.toFloat(), -e.toFloat(), (nx - c * mx + e * my).toFloat(), e.toFloat(), c.toFloat(), (ny - e * mx - c * my).toFloat(), 0f, 0f, 1f)) }; val y = Bitmap.createBitmap(112, 112, Bitmap.Config.ARGB_8888); android.graphics.Canvas(y).drawBitmap(b, m, Paint(Paint.FILTER_BITMAP_FLAG))
    val o = arrayOf(FloatArray(192)); tani.run(kir(y, false) { (it - 127.5f) / 128f }, o); val n = sqrt(o[0].sumOf { (it * it).toDouble() }).toFloat(); return FloatArray(192) { o[0][it] / n }
  }
  private fun tirik(b: Bitmap, r: Rect): Float { fun bir(m: Interpreter, k0: Float): Float { val k = minOf((b.height - 1f) / r.height(), (b.width - 1f) / r.width(), k0); val w = r.width() * k; val h = r.height() * k; val l = (r.exactCenterX() - w / 2).coerceIn(0f, maxOf(0f, b.width - 1 - w)); val t = (r.exactCenterY() - h / 2).coerceIn(0f, maxOf(0f, b.height - 1 - h)); val x = Bitmap.createScaledBitmap(Bitmap.createBitmap(b, l.toInt(), t.toInt(), minOf(w.toInt() + 1, b.width - l.toInt()), minOf(h.toInt() + 1, b.height - t.toInt())), 80, 80, true); val o = arrayOf(FloatArray(3)); m.run(kir(x, true) { it.toFloat() }, o); val e = o[0].map { exp((it - o[0].max()).toDouble()) }; return (e[1] / e.sum()).toFloat() }; return (bir(j27, 2.7f) + bir(j40, 4f)) / 2 }
  fun kor(b: Bitmap, toliq: Boolean = true): Kadr {
    val l = Tasks.await(top.process(InputImage.fromBitmap(b, 0))); val f = l.maxByOrNull { it.boundingBox.width() } ?: return Kadr(0); val r = Rect(f.boundingBox); val k = r.width().toFloat() / b.width; val mar = abs(r.exactCenterX() / b.width - .5f) < .2f && abs(r.exactCenterY() / b.height - .5f) < .22f; r.intersect(0, 0, b.width, b.height); if (r.width() < 40 || r.height() < 40) return Kadr(0)
    var s = 0L; var n = 0; for (y in r.top until r.bottom step maxOf(1, r.height() / 12)) for (x in r.left until r.right step maxOf(1, r.width() / 12)) { val p = b.getPixel(x, y); s += (p shr 16 and 255) * 3 + (p shr 8 and 255) * 6 + (p and 255); n++ }
    val koz = minOf(f.leftEyeOpenProbability ?: 1f, f.rightEyeOpenProbability ?: 1f).let { a -> if (a < 0) 1f else a }; val zid = l.count { it.boundingBox.width() > r.width() * .6f }
    return Kadr(zid, f.trackingId ?: 0, f.headEulerAngleY, f.headEulerAngleX, koz, k, mar, (s / maxOf(1, n) / 10).toInt(), if (toliq) iz(b, f) else null, if (toliq && abs(f.headEulerAngleY) < 20) tirik(b, r) else null)
  }
  override fun close() { top.close(); tani.close(); j27.close(); j40.close() }
}

// ---------- qaror ----------
enum class Yh { KUT, OK, YOQ }
// Har safar: yuz tanilishi, jonli ekani va tasodifiy bir harakat. Rasm ham, yozib olingan video ham bularning hammasidan o'ta olmaydi degan maqsadda
class YuzQaror(private val l: List<FloatArray>, val sinov: Int = (0..1).random(), private val t0: Long = System.currentTimeMillis()) {
  var gap = "Look at the phone"; private set; var ulush = 0f; private set; var nega = ""; private set; private var kim: Int? = null; private var mos = 0; private var mosmas = 0; private var tir = ArrayList<Float>(); private var bosq = 0; private var yumuq = false; private var qayt = 0
  private fun bosh() { kim = null; mos = 0; tir.clear(); bosq = 0; yumuq = false; qayt = 0; ulush = 0f }
  private fun yoq(s: String): Yh { nega = s; return Yh.YOQ }
  fun qabul(k: Kadr, t: Long = System.currentTimeMillis()): Yh {
    if (t - t0 > 20000) return yoq(if (bosq > 0) "The movement was not seen. Try again." else "The face was not recognized."); if (k.soni == 0) { bosh(); gap = "Bring your face into the circle"; return Yh.KUT }; if (k.soni > 1) { bosh(); gap = "Only one face should be seen"; return Yh.KUT }
    if (kim != null && kim != k.kim) bosh(); kim = k.kim; if (k.yorug < 40) { gap = "It is too dark here"; return Yh.KUT }; if (k.katta < .22f) { gap = "Come a little closer"; return Yh.KUT }; if (k.katta > .85f || !k.markaz) { gap = "Keep your face in the circle"; return Yh.KUT }
    k.tirik?.let { tir.add(it); if (tir.size > 12) tir.removeAt(0) }; val ok = k.iz?.takeIf { k.tik }?.let { oxshash(l, it) >= CHEGARA }
    if (tir.size >= 6 && tir.average() < TIRIK) return yoq("This does not look like a live face. Try in better light.")
    when (bosq) {
      0 -> { if (ok == true) mos++ else if (ok == false) { mosmas++; if (mosmas >= 8) return yoq("The face was not recognized.") }; ulush = mos / 6f; gap = if (k.tik) "Hold still" else "Look straight"; if (mos >= 3 && tir.size >= 3 && tir.average() >= TIRIK) { bosq = 1 } }
      1 -> { ulush = .6f; gap = if (sinov == 0) "Close your eyes and open them" else "Turn your head a little to the side"; if (sinov == 0) { if (k.koz < .3f) yumuq = true; if (yumuq && k.koz > .65f) bosq = 2 } else if (abs(k.yaw) in 17f..45f) bosq = 2 }
      2 -> { ulush = .85f; gap = "Look straight"; if (ok == true) qayt++ else if (ok == false && ++mosmas >= 12) return yoq("The face was not recognized."); if (qayt >= 2 && tir.average() >= TIRIK) { ulush = 1f; return Yh.OK } }
    }; return Yh.KUT
  }
  companion object { const val CHEGARA = .6f; const val TIRIK = .55f }
}
// Yuzni birinchi marta olish: to'g'ri, bir yon va ikkinchi yon
class YuzOlish(private val t0: Long = System.currentTimeMillis()) {
  val l = ArrayList<FloatArray>(); var gap = "Look straight"; private set; val ulush get() = (l.size / 12f).coerceAtMost(1f); var nega = ""; private set; private var yon = 0f; private val tir = ArrayList<Float>(); private var kim: Int? = null
  fun qabul(k: Kadr, t: Long = System.currentTimeMillis()): Yh {
    if (t - t0 > 60000) { nega = "It took too long. Try again in better light."; return Yh.YOQ }; gap = when { k.soni == 0 -> "Bring your face into the circle"; k.soni > 1 -> "Only one face should be seen"; k.yorug < 50 -> "It is too dark here"; k.katta < .28f -> "Come a little closer"; k.katta > .85f || !k.markaz -> "Keep your face in the circle"; else -> "" }; if (gap.isNotEmpty()) return Yh.KUT
    if (kim != null && kim != k.kim) { l.clear(); tir.clear(); yon = 0f }; kim = k.kim; k.tirik?.let { tir.add(it) }; if (tir.size >= 6 && tir.average() < YuzQaror.TIRIK) { nega = "This does not look like a live face. Try in better light."; return Yh.YOQ }
    val y = k.yaw; val kerak = when { l.size < 6 -> abs(y) < 9 && abs(k.pitch) < 16 && k.koz > .5f; l.size < 9 -> abs(y) in 11f..30f; else -> abs(y) in 11f..30f && y * yon < 0 }; gap = when { l.size < 6 -> if (kerak) "Hold still" else "Look straight"; l.size < 9 -> "Turn your head a little to the side"; else -> "Now to the other side" }
    val iz = k.iz; if (kerak && iz != null) { if (l.isNotEmpty() && l.maxOf { oxshash(it, iz) } < .5f) return Yh.KUT; if (l.size in 6..8) yon = y; l.add(iz) }; return if (l.size >= 12 && tir.size >= 4 && tir.average() >= YuzQaror.TIRIK) Yh.OK else Yh.KUT
  }
}

// ---------- kalit va so'rov ----------
object Yuzim {
  enum class Natija { YUZ, BARMOQ }
  class Sorov(val title: String, val olish: Boolean) { val j = CompletableDeferred<Natija>(); var l: List<FloatArray> = emptyList() }
  var sorov by mutableStateOf<Sorov?>(null); var rev by mutableIntStateOf(0)
  private fun oqi(): List<FloatArray>? = Kalit.och(Pref["yuz"])?.let { s -> runCatching { val b = ByteBuffer.wrap(un64(s)); List(b.remaining() / 768) { FloatArray(192) { b.float } } }.getOrNull()?.takeIf { it.size >= 6 } }
  val bor get() = Pref["yuz"].isNotEmpty() && Kalit.yuzBor; val xato get() = Pref["yuz-xato"].toIntOrNull() ?: 0; val yoniq get() = bor && xato < 5
  fun tozala() { Pref["yuz-xato"] = null; rev++ }; fun och() { Pref["yuz"] = null; Kalit.yuzOch(); tozala() }
  // Yuz so'raladi. Odam istasa, shu oynaning o'zidan barmoq iziga o'tadi
  suspend fun sora(title: String): Natija = withContext(Dispatchers.Main) { val l = oqi() ?: return@withContext Natija.BARMOQ; if (sorov != null) xato("Something went wrong. Try again."); val s = Sorov(title, false).also { it.l = l }; sorov = s; try { s.j.await() } finally { if (sorov === s) sorov = null } }
  fun tanilmadi() { Pref["yuz-xato"] = "${xato + 1}"; rev++ }
  // Yangi yuz: avval kamera, keyin barmoq izi bilan Mac'ga kalit qo'shiladi. Rasm saqlanmaydi, faqat shifrlangan sonlar
  suspend fun sozla(d: Dastur) { if (!Barmoq.tayyor()) xato("SOZLASH"); if (!Aloqa.info()["faceOk"].bool()) xato("Update Agentum on the Mac first."); val s = Sorov("", true); sorov = s; try { s.j.await() } finally { if (sorov === s) sorov = null }; val b = ByteBuffer.allocate(s.l.size * 768); s.l.forEach { a -> a.forEach(b::putFloat) }; val spki = withContext(Dispatchers.IO) { Kalit.yuzNew() }; try { Barmoq.bajar(d.a, t("Add your face"), "addFace", spki) } catch (e: Throwable) { Kalit.yuzOch(); throw e }; Pref["yuz"] = Kalit.yop(b64(b.array())); tozala(); Aloqa.info() }
}

@Composable fun YuzOyna(d: Dastur) { val s = Yuzim.sorov ?: return; val a = d.a; val v = LocalView.current; var ruxsat by remember { mutableStateOf(ContextCompat.checkSelfPermission(a, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) }; var rad by remember { mutableStateOf(false) }; val so = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { if (it) ruxsat = true else rad = true }; LaunchedEffect(s) { if (!ruxsat) so.launch(Manifest.permission.CAMERA) }
  var gap by remember(s) { mutableStateOf("Look at the phone") }; var ul by remember(s) { mutableFloatStateOf(0f) }; var nega by remember(s) { mutableStateOf("") }; var urin by remember(s) { mutableIntStateOf(0) }; val tugat = { s.j.completeExceptionally(Xato("Cancelled.")); Unit }; BackHandler { tugat() }
  // Qorong'ida ekranning o'zi yuzni yoritadi
  DisposableEffect(Unit) { val w = a.window; val eski = w.attributes.screenBrightness; w.attributes = w.attributes.apply { screenBrightness = 1f }; v.keepScreenOn = true; onDispose { w.attributes = w.attributes.apply { screenBrightness = eski }; v.keepScreenOn = false } }
  CompositionLocalProvider(LocalRang provides Yorug) { Column(Modifier.fillMaxSize().background(Yorug.bg).pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent().changes.forEach { it.consume() } } }.windowInsetsPadding(WindowInsets.systemBars).verticalScroll(rememberScrollState()).padding(24.dp), Arrangement.Center, Alignment.CenterHorizontally) {
    H(if (s.olish) t("Add your face") else s.title, size = 22); val p by animateFloatAsState(ul, label = "")
    Box(Modifier.padding(vertical = 26.dp).size(286.dp).drawBehind { val w = 7.dp.toPx(); drawCircle(Yorug.lift, size.width / 2 - w / 2, style = Stroke(w)); drawArc(if (nega.isEmpty()) Yorug.btn else Yorug.need, -90f, 360 * p, false, androidx.compose.ui.geometry.Offset(w / 2, w / 2), androidx.compose.ui.geometry.Size(size.width - w, size.height - w), style = Stroke(w, cap = StrokeCap.Round)) }.padding(15.dp).clip(CircleShape).background(Yorug.side), Alignment.Center) {
      if (ruxsat && nega.isEmpty()) key(urin) { Kamerada(d, s, { g, u -> gap = g; ul = u }) { n -> if (n == null) { v.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS); s.j.complete(Yuzim.Natija.YUZ) } else { nega = n; if (!s.olish && n.startsWith("The face was not") || n.startsWith("This does not look")) { if (!s.olish) Yuzim.tanilmadi() } } } } else Ik("face", size = 110.dp, color = if (nega.isEmpty()) Yorug.acc else Yorug.need) }
    M(t(if (rad && !ruxsat) "The camera is not allowed. Turn it on in the phone’s settings." else nega.ifEmpty { gap }), 19, FontWeight.SemiBold, if (nega.isEmpty()) Yorug.ink else Yorug.need, Modifier.heightIn(min = 54.dp).semantics { liveRegion = LiveRegionMode.Polite }, align = TextAlign.Center); if (s.olish && nega.isEmpty()) Sm(t("The picture is not saved and does not leave the phone."), Modifier.padding(top = 4.dp), size = 15, align = TextAlign.Center); Spacer(Modifier.height(24.dp))
    if (nega.isNotEmpty() && (s.olish || Yuzim.yoniq)) { Tug(t("Try again"), Modifier.fillMaxWidth(), main = true, ik = "face") { nega = ""; ul = 0f; urin++ }; Spacer(Modifier.height(8.dp)) }; if (!s.olish) { Tug(t("Use the fingerprint"), Modifier.fillMaxWidth(), main = nega.isNotEmpty() && !Yuzim.yoniq, ik = "finger") { s.j.complete(Yuzim.Natija.BARMOQ) }; Spacer(Modifier.height(8.dp)) }; Tug(t("Cancel"), Modifier.fillMaxWidth(), chiziq = true) { tugat() } } } }

// Old kamera. Har kadrda yuz va ko'zlar ko'riladi, og'irroq ikki model esa har uchinchi kadrda
@Composable private fun Kamerada(d: Dastur, s: Yuzim.Sorov, hol: (String, Float) -> Unit, tugadi: (String?) -> Unit) { val h by rememberUpdatedState(hol); val tg by rememberUpdatedState(tugadi); val pv = remember { PreviewView(d.a).apply { implementationMode = PreviewView.ImplementationMode.COMPATIBLE; scaleType = PreviewView.ScaleType.FILL_CENTER } }; AndroidView({ pv }, Modifier.fillMaxSize())
  DisposableEffect(Unit) { val ip = Executors.newSingleThreadExecutor(); val bosh = ContextCompat.getMainExecutor(d.a); var pr: ProcessCameraProvider? = null; var bitdi = false; var koz: YuzKoz? = null; val q = if (s.olish) null else YuzQaror(s.l); val o = if (s.olish) YuzOlish() else null; var n = 0; fun end(x: String?) = bosh.execute { if (!bitdi) { bitdi = true; pr?.unbindAll(); tg(x) } }
    val f = ProcessCameraProvider.getInstance(d.a); f.addListener({ if (bitdi) return@addListener; try { val p = f.get(); pr = p; val sel = CameraSelector.DEFAULT_FRONT_CAMERA; if (!p.hasCamera(sel)) return@addListener end("This phone has no front camera."); val rs = ResolutionSelector.Builder().setResolutionStrategy(ResolutionStrategy(Size(640, 480), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)).build()
      val an = ImageAnalysis.Builder().setResolutionSelector(rs).setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888).setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build(); an.setAnalyzer(ip) { i -> i.use { if (bitdi) return@use; try { val k0 = koz ?: YuzKoz().also { z -> koz = z }; val b0 = i.toBitmap(); val b = if (i.imageInfo.rotationDegrees == 0) b0 else Bitmap.createBitmap(b0, 0, 0, b0.width, b0.height, Matrix().apply { postRotate(i.imageInfo.rotationDegrees.toFloat()) }, true); val k = k0.kor(b, n++ % 3 == 0); val r = q?.qabul(k) ?: o!!.qabul(k); val g = q?.gap ?: o!!.gap; val u = q?.ulush ?: o!!.ulush; bosh.execute { if (!bitdi) h(g, u) }; if (r == Yh.OK) { if (o != null) s.l = o.l.toList(); end(null) } else if (r == Yh.YOQ) end(q?.nega ?: o!!.nega) } catch (e: Exception) { android.util.Log.e("Agentum", "yuz", e); end("Something went wrong. Try again.") } } }
      p.unbindAll(); p.bindToLifecycle(d.a, sel, Preview.Builder().build().apply { surfaceProvider = pv.surfaceProvider }, an) } catch (e: Exception) { android.util.Log.e("Agentum", "yuz kamera", e); end("The front camera did not open.") } }, bosh)
    onDispose { bitdi = true; pr?.unbindAll(); ip.execute { koz?.close() }; ip.shutdown() } } }

fun yuzSozla(d: Dastur) = d.q.och { Box(Modifier.padding(bottom = 14.dp).size(56.dp).background(C.soft, CircleShape), Alignment.Center) { Ik("face", size = 30.dp, color = C.acc) }; H(t("Open with your face"), size = 21); Sm(t("Look at the front camera and turn your head a little. Then confirm with your fingerprint."), Modifier.padding(top = 6.dp), size = 16); Sm(t("A phone camera sees no depth, so the fingerprint is stronger. Agentum checks that the face is alive and asks for a small movement each time."), Modifier.padding(top = 8.dp, bottom = 22.dp), size = 16); Tug(t("Continue"), Modifier.fillMaxWidth(), main = true, ik = "face") { d.q.yop(); d.ish("yuz") { Yuzim.sozla(d); d.q.ayt(t("The face is ready")) } } }
