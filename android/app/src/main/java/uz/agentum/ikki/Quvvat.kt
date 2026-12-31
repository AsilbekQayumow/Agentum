package uz.agentum.ikki

import android.content.*
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.lazy.grid.*
import androidx.compose.foundation.shape.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import kotlinx.coroutines.*
import kotlinx.serialization.json.*
import kotlin.math.*

// Bir marta barmoq izi: fayllar, bufer va skrinshot shu ulanishda 10 daqiqa ochiq turadi
suspend fun <T> ochiq(d: Dastur, f: suspend () -> T): T = try { f() } catch (e: Xato) { if (e.matn != "Confirm this with your fingerprint.") throw e; if (!Aloqa.togri) xato("This needs the direct connection. Try again on another network."); Barmoq.bajar(d.a, t("Open the Mac"), "unlock"); f() }

fun gb(n: Int) = if (n >= 1000) String.format(java.util.Locale.US, "%.1f TB", n / 1000.0) else "$n GB"
val Holat.uxlayapti get() = m.rest > 0
fun Holat.macHol(y: Yol): Pair<String, Boolean> = when { m.off == "off" -> "Turned off" to true; m.off == "restart" -> "Restarting" to true; y == Yol.UZOQ -> "No answer" to true; uxlayapti -> "Resting. The phone can wake it" to false; y == Yol.TOGRI -> "Direct, encrypted" to false; y == Yol.SEKIN -> "Through the account. The direct line is being tried" to false; else -> "Connecting" to false }

@Composable fun Plitka(ik: String, s: String, m: Modifier = Modifier, on: Boolean = true, band: Boolean = false, need: Boolean = false, bg: Color = C.side, f: () -> Unit) = Column(m.heightIn(min = 88.dp).clip(RoundedCornerShape(20.dp)).background(bg).bos(on && !band, f = f).padding(4.dp, 12.dp), Arrangement.spacedBy(8.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) { if (band) Orbita(Orb.ISH, .06f, 26.dp) else Ik(ik, size = 24.dp, color = if (need) C.need else C.ink); M(s, 13, FontWeight.Medium, max = 2, align = TextAlign.Center, lh = 1.2f) }
@Composable private fun RowScope.Olchov(a: String, b: String, need: Boolean = false) = Column(Modifier.weight(1f)) { M(a, 17, FontWeight.SemiBold, if (need) C.need else C.ink, max = 1); Sm(b, size = 13, max = 1) }

@Composable fun MacKarta(h: Holat, y: Yol) { val d = D; val sb by Aloqa.sabab.collectAsState(); val m = h.m; val (s, bad) = h.macHol(y); val tirik = y != Yol.UZOQ && m.off.isEmpty()
  Column(Modifier.padding(horizontal = 18.dp).fillMaxWidth().background(C.side, RoundedCornerShape(26.dp)).padding(20.dp)) {
    Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { H(h.name, size = 22); Sm(t(s), color = if (bad) C.need else if (y == Yol.TOGRI && !h.uxlayapti) C.ok else C.mute, size = 15); if (y != Yol.TOGRI && sb.isNotEmpty() && m.off.isEmpty()) Sm(t(sb), size = 13) }; if (m.batt || h.v < 3) Column(horizontalAlignment = Alignment.End) { val p = if (m.batt) m.pct else h.power.pct; val ac = if (m.batt) m.ac else h.power.ac; M("$p%", 17, FontWeight.SemiBold, if (!ac && p <= 20) C.need else C.ink); Sm(if (ac) t(if (m.charging) "Charging" else "On power") else if (m.left > 0) t("{} h {} min left", m.left / 60, m.left % 60) else t("On battery"), size = 13) } }
    if (m.diskAll > 0) Row(Modifier.padding(top = 18.dp), Arrangement.spacedBy(12.dp)) { Olchov(gb(m.disk), t("free on disk"), m.disk <= 5); Olchov("${m.ram}%", t("memory in use"), m.ram >= 95); Olchov("${m.cpu}%", t("processor")) }
    val p = m.pend; if (p != null) { val end = remember(p.at) { System.currentTimeMillis() + p.left }; var q by remember(p.at) { mutableLongStateOf(p.left) }; LaunchedEffect(p.at) { while (q > 0) { delay(250); q = maxOf(0, end - System.currentTimeMillis()) } }
      Row(Modifier.padding(top = 16.dp).fillMaxWidth().background(C.needBg, RoundedCornerShape(16.dp)).padding(start = 16.dp, end = 8.dp, top = 8.dp, bottom = 8.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { M(t(if (p.op == "off") "Turns off in {} s" else "Restarts in {} s", ceil(q / 1000.0).toInt()), 15, FontWeight.SemiBold, C.need, Modifier.weight(1f)); Tug(t("Cancel"), kichik = true) { d.bajar("stopPower", ok = "Cancelled. The Mac stays on.") } } }
    Tug(t("Control the Mac"), Modifier.padding(top = 18.dp).fillMaxWidth(), main = true, ik = "mouse-pointer-click", on = tirik) { d.go(Ek.Ekran) }
    Row(Modifier.padding(top = 8.dp), Arrangement.spacedBy(8.dp)) { Tug(t("Camera"), Modifier.weight(1f), ik = "camera", on = tirik) { d.go(Ek.Kamera) }; if (y == Yol.UZOQ) Tug(t("Try again"), Modifier.weight(1f)) { Aloqa.qayta() } else if (h.away.mode == "home") Tug(t("I’m leaving"), Modifier.weight(1f), ik = "log-in") { d.go(Ek.Ketdim) } else Tug(t("Uncover the Mac"), Modifier.weight(1f), ik = "eye") { d.xavfli(t("Uncover the Mac"), "back") } }
  } }

@Composable fun MacAmallar(h: Holat, y: Yol) { val d = D; val on = y != Yol.UZOQ && h.m.off.isEmpty(); val w = Modifier
  Column(Modifier.padding(18.dp, 10.dp, 18.dp, 4.dp), Arrangement.spacedBy(8.dp)) {
    Row(Modifier.height(IntrinsicSize.Max), Arrangement.spacedBy(8.dp)) { val k = w.weight(1f).fillMaxHeight()
      if (h.uxlayapti) Plitka("sun", t("Wake"), k, on, d.band["wake"] == true, bg = C.soft) { d.bajar("wake", ok = "The Mac is awake") } else Plitka("moon", t("Rest"), k, on, d.band["rest"] == true) { d.bajar("rest", ok = "The screen is dark and the Mac is locked. Wake it any time.") }
      Plitka("lock", t("Lock"), k, on && !h.m.locked, d.band["lock"] == true) { d.bajar("lock", ok = "The Mac is locked") }; Plitka("power2", t("Turn off"), k, on && h.m.pend == null, d.band["power"] == true, true) { ochirish(d, h) }; Plitka("volume", if (h.m.mute) t("Muted") else if (h.m.vol >= 0) "${h.m.vol}%" else t("Sound"), k, on) { d.q.och { Ovoz() } } }
    Row(Modifier.height(IntrinsicSize.Max), Arrangement.spacedBy(8.dp)) { val k = w.weight(1f).fillMaxHeight()
      Plitka("grid", t("Apps"), k, on) { d.go(Ek.Ilovalar) }; Plitka("folder", t("Files"), k, on) { d.go(Ek.MacFayl("")) }; Plitka("clipboard", t("Clipboard"), k, on) { d.q.och { Bufer() } }; Plitka("image", t("Screenshot"), k, on, d.band["snap"] == true) { d.ish("snap") { saqla(d, ochiq(d) { Aloqa.call("snap", emptyMap<String, String>()) }) } } } }
  Column(Modifier.padding(horizontal = 20.dp)) { tugagach(h).let { (a, b) -> Qator(t("When everything is done"), t(a), b, f = { tanlaTugagach(d, h) }) } } }
fun tugagach(h: Holat) = when (h.m.then) { "rest" -> "The Mac rests. The phone can wake it" to "moon"; "off" -> "The result reaches the phone, then the Mac turns off" to "power2"; else -> "The Mac stays on" to "sun" }
fun tanlaTugagach(d: Dastur, h: Holat) = d.q.tanla(t("When everything is done"), listOf("" to t("Do nothing"), "rest" to t("Rest"), "off" to t("Turn off")), h.m.then) { v -> d.ish("then") { Aloqa.call("setThen", v); if (v.isNotEmpty() && h.goals.none { it.ishda || it.status == "planned" }) d.q.ayt(t("Saved. It happens after the next goal is done.")) } }
fun ochirish(d: Dastur, h: Holat) = d.q.och { val n = h.goals.count { it.ishda }; H(t("Turn the Mac off?"), size = 21); if (n > 0) M(t(if (n == 1) "{} goal is still in progress. It stops and goes on when the Mac is on again." else "{} goals are still in progress. They stop and go on when the Mac is on again.", n), 16, color = C.need, m = Modifier.padding(top = 8.dp)); Sm(t("The phone cannot turn it on again. If an app has unsaved work, macOS waits and nothing is lost."), Modifier.padding(top = 8.dp, bottom = 20.dp), size = 16)
  fun q(op: String, s: String) { d.q.yop(); d.ish("power") { Barmoq.bajar(d.a, t(s), "power", op, !Aloqa.togri) } }; Tug(t("Turn off"), Modifier.fillMaxWidth(), need = true, ik = "finger") { q("off", "Turn off") }; Spacer(Modifier.height(8.dp)); Tug(t("Restart"), Modifier.fillMaxWidth(), ik = "rotate-cw") { q("restart", "Restart") }; Sm(t("After a restart the Mac asks for its password. Until someone types it there, the phone cannot reach it."), Modifier.padding(vertical = 10.dp)); Tug(t("Cancel"), Modifier.fillMaxWidth(), chiziq = true) { d.q.yop() } }

@Composable fun Surgich(v: Float, label: String, m: Modifier = Modifier, on: (Float, Boolean) -> Unit) { val f by rememberUpdatedState(on); val c = C; Box(m.fillMaxWidth().height(56.dp).clip(RoundedCornerShape(18.dp)).background(c.lift).pointerInput(Unit) { awaitEachGesture { val a = awaitFirstDown(); a.consume(); var x = (a.position.x / size.width).coerceIn(0f, 1f); f(x, false); while (true) { val e = awaitPointerEvent(); val p = e.changes.first(); p.consume(); if (!p.pressed) break; x = (p.position.x / size.width).coerceIn(0f, 1f); f(x, false) }; f(x, true) } }.semantics { contentDescription = label; progressBarRangeInfo = ProgressBarRangeInfo(v, 0f..1f); setProgress { x -> f(x, true); true } }) { Box(Modifier.fillMaxHeight().fillMaxWidth(v.coerceIn(0f, 1f)).background(c.btn)); Ik("volume", Modifier.align(Alignment.CenterStart).padding(start = 16.dp), color = if (v > .12f) Color.White else c.ink) } }
@Composable fun ColumnScope.Ovoz() { val d = D; val h by Aloqa.holat.collectAsState(); val m = h?.m ?: return; var v by remember { mutableFloatStateOf(maxOf(0, m.vol) / 100f) }; Row(verticalAlignment = Alignment.CenterVertically) { H(t("Sound on the Mac"), Modifier.weight(1f), 20); M("${(v * 100).roundToInt()}%", 17, FontWeight.SemiBold) }; if (m.vol < 0) Sm(t("This output has its own volume control."), Modifier.padding(vertical = 14.dp)) else Surgich(v, t("Sound on the Mac"), Modifier.padding(vertical = 18.dp)) { x, oxir -> v = x; if (oxir) d.bajar("volume", (x * 100).roundToInt()) }; Tug(t(if (m.mute) "Turn the sound on" else "Mute"), Modifier.fillMaxWidth()) { d.bajar("volume", !m.mute, k = "mute") } }

// ---------- umumiy bufer ----------
fun telBufer(c: Context): String = c.getSystemService(ClipboardManager::class.java).primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(c)?.toString() ?: ""
suspend fun buferOl(d: Dastur, r: JsonElement?) { val s = r["text"].str(); val i = r["img"].str(); if (s != null) { d.a.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Mac", s)); d.q.ayt(t("Copied. Paste it anywhere on the phone.")) } else if (i != null) { rasmSaqla("Mac ${java.text.SimpleDateFormat("yyyy-MM-dd HH.mm.ss", java.util.Locale.US).format(java.util.Date())}.png", "image/png", un64(i)); d.q.ayt(t("The picture is in the gallery")) } else d.q.ayt(t("The Mac clipboard has no text or picture.")) }
@Composable fun ColumnScope.Bufer() { val d = D; H(t("Shared clipboard"), size = 21); Sm(t("Copy on one, paste on the other. It goes through the encrypted connection."), Modifier.padding(top = 6.dp, bottom = 18.dp), size = 16)
  Tug(t("Phone to Mac"), Modifier.fillMaxWidth(), main = true, ik = "upload", on = d.band["clipSet"] != true) { d.ish("clipSet") { val s = telBufer(d.a); if (s.isEmpty()) xato("The clipboard is empty."); Aloqa.call("clipSet", s); d.q.yop(); d.q.ayt(t("On the Mac now. Paste it there.")) } }; Spacer(Modifier.height(8.dp)); Tug(t("Mac to phone"), Modifier.fillMaxWidth(), ik = "download", on = d.band["clipGet"] != true) { d.ish("clipGet") { val r = ochiq(d) { Aloqa.call("clipGet") }; d.q.yop(); buferOl(d, r) } } }

// ---------- ilovalar ----------
class MacIlova(val name: String, val icon: ImageBitmap?)
object IlovaRo { var l by mutableStateOf<List<MacIlova>>(emptyList()); private var kim = ""; suspend fun ol() { if (l.isNotEmpty() && kim == Aloqa.mac) return; kim = Aloqa.mac; val r = Aloqa.call("apps", wait0 = 90000) as? JsonArray ?: return; l = withContext(Dispatchers.Default) { r.map { x -> MacIlova(x["name"].str() ?: "", x["icon"].str()?.takeIf { it.isNotEmpty() }?.let { runCatching { val b = un64(it); android.graphics.BitmapFactory.decodeByteArray(b, 0, b.size)?.asImageBitmap() }.getOrNull() }) } } } }
@Composable fun IlovalarE(h: Holat) { val d = D; var q by remember { mutableStateOf("") }; var err by remember { mutableStateOf("") }; var son by remember { mutableStateOf(Pref["ilovalar"].split("\n").filter { it.isNotEmpty() }) }; LaunchedEffect(Unit) { try { IlovaRo.ol() } catch (e: Xato) { err = e.matn } }
  fun och(a: MacIlova) = d.ish("il-${a.name}") { Aloqa.call("launch", a.name); son = (listOf(a.name) + (son - a.name)).take(8); Pref["ilovalar"] = son.joinToString("\n"); d.q.och { Row(Modifier.padding(bottom = 18.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { if (a.icon != null) Image(a.icon, null, Modifier.size(44.dp)); Column { H(a.name, size = 20); Sm(t("Open on the Mac"), size = 15) } }; Tug(t("Control the Mac"), Modifier.fillMaxWidth(), main = true, ik = "mouse-pointer-click") { d.q.yop(); d.go(Ek.Ekran) } } }
  Column(Modifier.fillMaxSize()) { Tepa(t("Apps on the Mac")); val l = IlovaRo.l; if (err.isNotEmpty() && l.isEmpty()) return@Column Bosh2(t(err)); if (l.isEmpty()) return@Column Kutish(t("Opening")); Yoz(q, { q = it }, t("Search"), Modifier.padding(18.dp, 4.dp, 18.dp, 8.dp))
    val x = if (q.isBlank()) son.mapNotNull { n -> l.find { it.name == n } } + l.filter { it.name !in son } else l.filter { it.name.contains(q.trim(), true) }
    LazyVerticalGrid(GridCells.Adaptive(84.dp), Modifier.weight(1f), contentPadding = PaddingValues(12.dp, 4.dp, 12.dp, 40.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) { items(x.size, { x[it].name }) { i -> val a = x[i]; Column(Modifier.fillMaxWidth().bos(d.band["il-${a.name}"] != true) { och(a) }.padding(4.dp, 10.dp), Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) { if (a.icon != null) Image(a.icon, null, Modifier.size(54.dp), contentScale = ContentScale.Fit) else Box(Modifier.size(54.dp).background(C.lift, RoundedCornerShape(14.dp)), Alignment.Center) { M(a.name.take(1).uppercase(), 20, FontWeight.SemiBold) }; M(a.name, 12, max = 2, align = TextAlign.Center, lh = 1.2f) } } } } }

// ---------- Mac fayllari ----------
@Composable fun YukSatr(d: Dastur) { val y = d.yuk ?: return; Column(Modifier.padding(18.dp, 6.dp).fillMaxWidth().background(C.soft, RoundedCornerShape(16.dp)).padding(16.dp, 12.dp), Arrangement.spacedBy(8.dp)) { Row { M(y.first, 14, FontWeight.Medium, max = 1, m = Modifier.weight(1f)); Sm("${(y.second * 100).toInt()}%") }; Ustun(y.second) } }
fun nomOl(c: Context, u: Uri): Pair<String, Long> { var n = u.lastPathSegment?.substringAfterLast('/') ?: "fayl"; var s = -1L; runCatching { c.contentResolver.query(u, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { if (it.moveToFirst()) { it.getString(0)?.let { x -> n = x }; if (!it.isNull(1)) s = it.getLong(1) } } }; return n to s }
// Telefondagi fayl bo'laklab o'qiladi va Mac'ga boradi: katta fayl ham telefon xotirasini to'ldirmaydi
suspend fun macga(d: Dastur, l: List<Uri>, dir: String?) {
  if (!Aloqa.togri) xato("This needs the direct connection. Try again on another network."); var oxirgi = ""
  try {
    for (u in l) {
      val (n, size) = nomOl(d.a, u); val id = hex(tasodif(6)); d.yuk = n to 0f
      withContext(Dispatchers.IO) {
        val oq = d.a.contentResolver.openInputStream(u) ?: xato("This file cannot be opened.")
        oq.use { s ->
          val b = ByteArray(393216); var at = 0L
          fun oqi(): Int { var k = 0; while (k < b.size) { val r = s.read(b, k, b.size - k); if (r < 0) break; k += r }; return k }
          var k = oqi()
          while (true) {
            val shu = b.copyOf(k); val kn = if (k < b.size) 0 else oqi(); val last = kn == 0
            val m = mapOf("id" to id, "name" to n, "body" to b64(shu), "last" to last) + (if (dir != null) mapOf("dir" to dir) else emptyMap())
            val r = if (at == 0L) ochiq(d) { Aloqa.call("drop", m) } else Aloqa.call("drop", m)
            at += shu.size; if (size > 0) withContext(Dispatchers.Main) { d.yuk = n to (at.toFloat() / size).coerceAtMost(1f) }
            if (last) { oxirgi = r["path"].str() ?: ""; break }; k = kn
          }
        }
      }
    }
  } finally { d.yuk = null }
  d.q.ayt(if (l.size == 1) t("On the Mac: {}", oxirgi) else t("{} files are on the Mac: {}", l.size, oxirgi.substringBeforeLast('/')))
}
@Composable fun MacFaylE(p0: String) { val d = D; var v by remember { mutableStateOf<JsonElement?>(null) }; var err by remember { mutableStateOf("") }; var rev by remember { mutableIntStateOf(0) }; LaunchedEffect(p0, rev) { try { v = ochiq(d) { Aloqa.call("ls", mapOf("path" to p0)) }; err = "" } catch (e: Xato) { if (e.matn == "SOZLASH") d.barmoqSozla { rev++ }; err = if (e.matn == "SOZLASH") "Set up the fingerprint first." else e.matn } }
  val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { u -> if (u.isNotEmpty()) d.ish("macga") { macga(d, u, if (p0.isEmpty()) null else p0); rev++ } }
  Column(Modifier.fillMaxSize()) { Tepa(if (p0.isEmpty()) t("Files on the Mac") else p0.substringAfterLast('/'), if (p0.isEmpty()) Aloqa.nom else "~/$p0"); YukSatr(d); val x = v; if (x == null) { if (err.isNotEmpty()) { Bosh2(t(err)); Tug(t("Try again"), Modifier.align(Alignment.CenterHorizontally), kichik = true) { err = ""; rev++ } } else Kutish(t("Opening")); return@Column }; val l = x["list"] as? JsonArray ?: JsonArray(emptyList())
    LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(18.dp, 0.dp, 18.dp, 16.dp)) { if (l.isEmpty()) item { Bosh(t("Nothing here yet")) }; items(l.size, { l[it]["name"].str() ?: it }) { i -> val f = l[i]; val n = f["name"].str() ?: ""; val yo = if (p0.isEmpty()) n else "$p0/$n"; if (f["dir"].bool()) Qator(n, null, "folder", C.acc, f = { d.go(Ek.MacFayl(yo)) }) else Qator(n, "${hajm(f["size"].num().toLong())}, ${kun(f["at"].num().toLong())}", if (Regex("(?i)\\.(png|jpe?g|gif|webp|heic)$").containsMatchIn(n)) "image" else "file", f = { d.ish("grab") { saqla(d, ochiq(d) { Aloqa.call("grab", mapOf("path" to yo)) }) } }) { Ik("download", size = 20.dp, color = C.mute) } } }
    Box(Modifier.background(C.bg).windowInsetsPadding(WindowInsets.navigationBars).padding(16.dp, 10.dp, 16.dp, 14.dp)) { Tug(t(if (p0.isEmpty()) "Send files to the Mac" else "Send files to this folder"), Modifier.fillMaxWidth(), main = true, ik = "upload", on = d.band["macga"] != true) { pick.launch(arrayOf("*/*")) } } } }
