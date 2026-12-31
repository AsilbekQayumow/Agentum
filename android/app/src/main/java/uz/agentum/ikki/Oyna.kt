package uz.agentum.ikki

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.enableEdgeToEdge
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.activity.compose.*
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.*
import androidx.compose.foundation.text.*
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.input.pointer.*
import androidx.compose.ui.layout.*
import androidx.compose.ui.platform.*
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.input.*
import androidx.compose.ui.text.style.*
import androidx.compose.ui.unit.*
import kotlinx.coroutines.*
import kotlinx.serialization.json.*
import kotlin.math.*

sealed interface Ek { data object Uy : Ek; data object Jamoa : Ek; data object Loyihalar : Ek; data object Kut : Ek; data object Mac : Ek; data class Maqsad(val id: String) : Ek; data class Loyiha(val id: String) : Ek; data object Ekran : Ek; data class Sozl(val k: String) : Ek; data object Ketdim : Ek; data class Papka(val p: String) : Ek; data object Kamera : Ek; data object Ilovalar : Ek; data class MacFayl(val p: String) : Ek }
val TABS = listOf(Triple<Ek, String, String>(Ek.Uy, "home", "Home"), Triple(Ek.Jamoa, "orbit", "Team"), Triple(Ek.Loyihalar, "folder", "Projects"), Triple(Ek.Kut, "users", "Library"), Triple(Ek.Mac, "monitor", "Mac"))
class Biriktir(val name: String, val uri: Uri)

class Dastur(val a: FragmentActivity, val sc: CoroutineScope) {
  val q = Qatlam(); val yo = mutableStateListOf<Ek>(Ek.Uy); val band = mutableStateMapOf<String, Boolean>(); var loyiha by mutableStateOf(Pref["loyiha"]); var matn by mutableStateOf(""); var vaqt by mutableStateOf(""); val fayl = mutableStateListOf<Biriktir>(); var yuk by mutableStateOf<Pair<String, Float>?>(null)
  fun go(e: Ek) { if (yo.last() != e) yo.add(e) }; fun tab(e: Ek) { yo.clear(); yo.add(Ek.Uy); if (e != Ek.Uy) yo.add(e) }; fun ort() { if (yo.size > 1) yo.removeAt(yo.lastIndex) }
  fun ish(k: String, f: suspend () -> Unit) { if (band[k] == true) return; band[k] = true; sc.launch { try { f() } catch (e: CancellationException) { throw e } catch (e: Exception) { if ((e as? Xato)?.matn == "SOZLASH") barmoqSozla() else { if (e !is Xato) android.util.Log.e("Agentum", k, e); q.ayt(t((e as? Xato)?.matn ?: "Something went wrong. Try again.")) } } finally { band.remove(k) } } }
  suspend fun call(n: String, vararg v: Any?) = Aloqa.call(n, *v)
  fun bajar(n: String, vararg v: Any?, ok: String? = null, k: String = n) = ish(k) { Aloqa.call(n, *v); if (ok != null) q.ayt(t(ok)) }
  fun xavfli(title: String, n: String, vararg v: Any?, ok: String? = null) = ish(n) { Barmoq.bajar(a, title, n, *v); if (ok != null) q.ayt(t(ok)) }
  fun barmoqSozla(keyin: (() -> Unit)? = null) = q.och { Box(Modifier.padding(bottom = 14.dp).size(56.dp).background(C.soft, CircleShape), Alignment.Center) { Ik("finger", size = 30.dp, color = C.acc) }; H(t("Set up your fingerprint"), size = 21); Sm(t("Do this once, next to the Mac. The Mac will ask you to allow this phone."), Modifier.padding(top = 6.dp), size = 16); Sm(t("Then Terminal, risky permissions and the Mac screen open only with your finger."), Modifier.padding(top = 8.dp, bottom = 22.dp), size = 16); val b = band["barmoq"] == true; Tug(t(if (b) "Now allow this phone on the Mac." else "Continue"), Modifier.fillMaxWidth(), main = true, on = !b, ik = if (b) null else "finger") { ish("barmoq") { Barmoq.sozla(); q.yop(); q.ayt(t("The fingerprint is ready")); keyin?.invoke() } } }
}
val LocalD = staticCompositionLocalOf<Dastur> { error("") }
val D: Dastur @Composable @ReadOnlyComposable get() = LocalD.current

class Oyna : FragmentActivity() {
  lateinit var d: Dastur
  override fun onCreate(b: Bundle?) {
    super.onCreate(b); enableEdgeToEdge(); if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false; d = Dastur(this, lifecycleScope); ol(intent)
    setContent { Ildiz(d) }; if (Pref["kuzat"] == "1") runCatching { Kuzatuv.sozla(true) }
  }
  override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); ol(i) }
  private fun ol(i: Intent?) { when (i?.action) { "uz.agentum.MAQSAD" -> i.getStringExtra("g")?.let { d.tab(Ek.Uy); d.go(Ek.Maqsad(it)) }; "uz.agentum.YANGI" -> d.tab(Ek.Uy); "uz.agentum.MACTAB" -> d.tab(Ek.Mac); "uz.agentum.MAC" -> { d.tab(Ek.Mac); d.go(Ek.Ekran) }
    Intent.ACTION_SEND -> { d.tab(Ek.Uy); i.getStringExtra(Intent.EXTRA_TEXT)?.let { d.matn = it.take(8000) }; @Suppress("DEPRECATION") (i.getParcelableExtra<Uri>(Intent.EXTRA_STREAM))?.let { d.fayl.add(Biriktir(nomi(it), it)) }; i.action = null } } }
  fun nomi(u: Uri) = runCatching { contentResolver.query(u, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null } }.getOrNull() ?: u.lastPathSegment?.substringAfterLast('/') ?: "fayl"
  override fun onStart() { super.onStart(); Xabarlar.ochiq = true; Aloqa.on(); d.sc.launch { delay(4000); if (System.currentTimeMillis() - Yangilash.st.value.at > 4 * 3600_000 || Yangilash.st.value.s == "perm") Yangilash.kor() } }
  override fun onStop() { super.onStop(); Xabarlar.ochiq = false; Aloqa.off() }
}

@Composable fun Ildiz(d: Dastur) {
  val h by Aloqa.holat.collectAsStateWithLifecycle(); val y by Aloqa.yol.collectAsStateWithLifecycle(); var th by remember { mutableStateOf(Pref["tema"]) }; val dark = when (th) { "dark" -> true; "light" -> false; else -> isSystemInDarkTheme() }; val rev = remember { mutableIntStateOf(0) }
  DisposableEffect(Unit) { MavzuBus.f = { th = Pref["tema"]; Til.lang = Pref["lang"].ifEmpty { Til.lang }; rev.intValue++ }; onDispose { MavzuBus.f = {} } }
  val v = LocalView.current; val ek = d.yo.last() == Ek.Ekran || d.yo.last() == Ek.Kamera; SideEffect { androidx.core.view.WindowCompat.getInsetsController((v.context as FragmentActivity).window, v).run { isAppearanceLightStatusBars = !dark && !ek; isAppearanceLightNavigationBars = !dark && !ek } }
  CompositionLocalProvider(LocalRang provides if (dark) Tun else Yorug, LocalD provides d) { key(rev.intValue) { Box(Modifier.fillMaxSize().background(C.bg)) {
    val hh = h; if (y == Yol.KIRISH) KirishE() else if (y == Yol.YOQ || y == Yol.TANLASH || y == Yol.JUFT) UlashE(y) else if (hh == null || hh.v == 0) Box(Modifier.fillMaxSize(), Alignment.Center) { UlanE(y) } else Asosiy(hh, y)
    Qatlamlar(d.q)
  } } }
}
object MavzuBus { var f: () -> Unit = {} }

@Composable private fun Belgi(w: Dp = 116.dp) = Box(Modifier.size(w, w * 325 / 480)) { Image(androidx.compose.ui.res.painterResource(R.drawable.body), null, Modifier.fillMaxSize()); Image(androidx.compose.ui.res.painterResource(R.drawable.star), null, Modifier.fillMaxSize()) }
@Composable private fun Yuz(b: @Composable ColumnScope.() -> Unit) = Column(Modifier.fillMaxSize().tozala().windowInsetsPadding(WindowInsets.systemBars.union(WindowInsets.ime)).verticalScroll(rememberScrollState()).padding(26.dp), Arrangement.Center, Alignment.CenterHorizontally) { Column(Modifier.widthIn(max = 420.dp), horizontalAlignment = Alignment.CenterHorizontally, content = b) }

@Composable fun KirishE() = Yuz { val d = D; var e by remember { mutableStateOf("") }; var p by remember { mutableStateOf("") }; var yangi by remember { mutableStateOf(false) }; val b = d.band["kir"] == true; val gb = d.band["google"] == true
  Belgi(); M(t("Sign in to Agentum"), 28, FontWeight.Bold, m = Modifier.padding(top = 22.dp), align = TextAlign.Center, lh = 1.2f); Sm(t("Use the same account as in Agentum on your Mac."), Modifier.padding(top = 8.dp, bottom = 26.dp), size = 16, align = TextAlign.Center)
  Tug(t(if (gb) "Waiting for the browser" else "Continue with Google"), Modifier.fillMaxWidth(), on = !gb) { d.ish("google") { Akkaunt.google(d.a) } }; Spacer(Modifier.height(18.dp))
  Yoz(e, { e = it }, t("Email"), tur = KeyboardType.Email, ime = ImeAction.Next); Spacer(Modifier.height(10.dp)); val kir = { d.ish("kir") { if (yangi) Akkaunt.och(e, p) else Akkaunt.kir(e, p) } }; Yoz(p, { p = it }, t("Password"), parol = true, ime = ImeAction.Done) { kir() }; Spacer(Modifier.height(14.dp))
  Tug(t(if (yangi) "Create account" else "Sign in"), Modifier.fillMaxWidth(), main = true, on = !b && e.contains('@') && p.isNotEmpty()) { kir() }
  Row(Modifier.fillMaxWidth().padding(top = 8.dp), Arrangement.SpaceBetween) { Tug(t(if (yangi) "I have an account" else "Create account"), kichik = true, chiziq = true) { yangi = !yangi }; if (!yangi) Tug(t("Forgot password"), kichik = true, chiziq = true, on = e.contains('@')) { d.ish("tik") { Akkaunt.tikla(e); d.q.ayt(t("If this email has an account, a letter is on its way.")) } } }
}
@Composable fun UlashE(y: Yol) = Yuz { val d = D; val l by Aloqa.macs.collectAsState()
  when (y) {
    Yol.YOQ -> { Belgi(); M(t("Connect your Mac"), 28, FontWeight.Bold, m = Modifier.padding(top = 22.dp, bottom = 14.dp), align = TextAlign.Center, lh = 1.2f); listOf("Open Agentum on the Mac.", "In Settings, Phone, sign in with this account.", "Turn on Connect phones.").forEachIndexed { i, s -> Row(Modifier.fillMaxWidth().padding(vertical = 9.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { Box(Modifier.size(32.dp).background(C.lift, CircleShape), Alignment.Center) { M("${i + 1}", 15, FontWeight.SemiBold) }; M(t(s), 16, m = Modifier.weight(1f)) } }; Row(Modifier.padding(top = 20.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Orbita(Orb.ISH, .06f, 34.dp); Sm(t("Looking for your Mac")) } }
    Yol.TANLASH -> { H(t("Choose a Mac"), Modifier.padding(bottom = 10.dp), 26); l.forEach { m -> Qator(m.name, if (m.at > 0) t("Seen {}", kun(m.at)) else null, "monitor", f = { Aloqa.ol(m.id) }) } }
    else -> { Belgi(92.dp); M(t("Allow it on the Mac"), 28, FontWeight.Bold, m = Modifier.padding(top = 22.dp), align = TextAlign.Center, lh = 1.2f); Sm(t("Agentum on the Mac asks about this phone. Check that the number is the same."), Modifier.padding(top = 8.dp), size = 16, align = TextAlign.Center); M("${Kalit.code.take(3)} ${Kalit.code.drop(3)}", 46, FontWeight.Bold, m = Modifier.padding(vertical = 26.dp)); Row(Modifier, Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Orbita(Orb.ISH, .06f, 34.dp); Sm(Aloqa.nom) } }
  }
  Spacer(Modifier.height(30.dp)); if (y == Yol.JUFT) Tug(t("Another Mac"), kichik = true, chiziq = true) { Aloqa.boshqa() }; Spacer(Modifier.height(8.dp)); Tug(t("Sign out"), kichik = true, chiziq = true) { Aloqa.chiq() }
}
@Composable fun UlanE(y: Yol) = Column(Modifier.padding(30.dp), Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally) { val s by Aloqa.sabab.collectAsState(); Orbita(Orb.ISH, .06f, 120.dp); M(t("Connecting to {}", Aloqa.nom), 18, FontWeight.SemiBold, align = TextAlign.Center); if (y == Yol.UZOQ) { Sm(t(s.ifEmpty { "The Mac did not answer. Check that it is on and Agentum is open." }), size = 15); Tug(t("Try again"), kichik = true) { Aloqa.qayta() } } }

// ---------- asosiy karkas ----------
@Composable fun Asosiy(h: Holat, y: Yol) { val d = D; val e = d.yo.last(); BackHandler(d.yo.size > 1) { d.ort() }; val tab = TABS.any { it.first == e }; val rail = LocalConfiguration.current.screenWidthDp >= 720
  Row(Modifier.fillMaxSize()) { if (rail && e != Ek.Ekran && e != Ek.Kamera) Column(Modifier.fillMaxHeight().background(C.side).windowInsetsPadding(WindowInsets.systemBars).width(92.dp).padding(vertical = 16.dp), Arrangement.spacedBy(8.dp), Alignment.CenterHorizontally) { TABS.forEach { x -> TabT(x, d.yo.getOrNull(1) ?: Ek.Uy, h, Modifier.size(80.dp, 64.dp)) } }
    Column(Modifier.weight(1f).fillMaxHeight()) {
      AnimatedContent(e, Modifier.weight(1f), transitionSpec = { val ich = targetState !in TABS.map { it.first }; (fadeIn(tween(220)) + slideInHorizontally(tween(300, easing = Silliq)) { if (ich) it / 12 else 0 }) togetherWith fadeOut(tween(120)) }, label = "e") { x -> Box(Modifier.fillMaxSize(), Alignment.TopCenter) { Box(if (x == Ek.Ekran || x == Ek.Kamera) Modifier.fillMaxSize() else Modifier.widthIn(max = 760.dp).fillMaxSize()) { when (x) {
        Ek.Uy -> UyE(h, y); Ek.Jamoa -> JamoaE(h); Ek.Loyihalar -> LoyihalarE(h); Ek.Kut -> KutubxonaE(h); Ek.Mac -> MacE(h, y); is Ek.Maqsad -> h.goal(x.id)?.let { MaqsadE(h, it) } ?: Yoqoldi(); is Ek.Loyiha -> h.project(x.id)?.let { LoyihaE(h, it) } ?: Yoqoldi(); Ek.Ekran -> EkranE(h); is Ek.Sozl -> SozlE(h, x.k); Ek.Ketdim -> KetdimE(h); is Ek.Papka -> PapkaE(x.p); Ek.Kamera -> KameraE(h); Ek.Ilovalar -> IlovalarE(h); is Ek.MacFayl -> MacFaylE(x.p)
      } } } }
      if (tab && !rail) Column(Modifier.background(C.bg)) { Chiziq(); Row(Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.navigationBars).height(64.dp)) { TABS.forEach { x -> TabT(x, e, h, Modifier.weight(1f).fillMaxHeight()) } } }
    } } }
@Composable private fun TabT(x: Triple<Ek, String, String>, e: Ek, h: Holat, m: Modifier) { val d = D; val on = x.first == e; val n = if (x.first == Ek.Uy) h.goals.count { it.ask != null } else 0
  Column(m.bos(role = Role.Tab) { d.tab(x.first) }.semantics { selected = on }, Arrangement.spacedBy(3.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) { Box { Ik(x.second, size = 24.dp, color = if (on) C.acc else C.mute, w = if (on) 2.1f else 1.75f); if (n > 0) Box(Modifier.align(Alignment.TopEnd).offset(5.dp, (-3).dp).size(9.dp).background(C.need, CircleShape)) }; M(t(x.third), 12, FontWeight.Medium, if (on) C.acc else C.mute, max = 1) } }
@Composable private fun Yoqoldi() { val d = D; LaunchedEffect(Unit) { delay(15000); d.ort() }; Kutish(t("Opening")) }
@Composable fun Tepa(title: String, sub: String? = null, ort: Boolean = true, onSub: (() -> Unit)? = null, oxir: @Composable RowScope.() -> Unit = {}) { val d = D; Row(Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).heightIn(min = 60.dp).padding(start = if (ort) 6.dp else 20.dp, end = 8.dp), Arrangement.spacedBy(4.dp), Alignment.CenterVertically) { if (ort) Ib("arrow-left", t("Back")) { d.ort() }; Column(Modifier.weight(1f)) { M(title, if (ort) 18 else 26, if (ort) FontWeight.SemiBold else FontWeight.Bold, max = 1, m = Modifier.semantics { heading() }, lh = 1.25f); if (sub != null) Sm(sub, if (onSub != null) Modifier.clickable(onClick = onSub) else Modifier, max = 1, size = 13) }; oxir() } }

// ---------- Bosh sahifa ----------
@Composable fun Aloqada(y: Yol, h: Holat) { val d = D; val (c, s) = when (y) { Yol.TOGRI -> C.ok to "Direct"; Yol.SEKIN -> C.acc to "Through the account"; Yol.UZOQ -> C.need to "No answer"; else -> C.mute to "Connecting" }; Row(Modifier.clip(CircleShape).bos { d.tab(Ek.Mac) }.background(C.side).padding(12.dp, 7.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) { Box(Modifier.size(8.dp).background(c, CircleShape)); M(h.name, 13, FontWeight.Medium, max = 1, m = Modifier.widthIn(max = 130.dp)); if (y != Yol.TOGRI) Sm(t(s), size = 13, max = 1) } }
fun saf(l: List<Goal>) = l.sortedWith(compareBy<Goal> { if (it.ask != null) 0 else if (it.status == "ready") 1 else if (it.ishda) 2 else if (it.status == "paused") 3 else if (it.status == "planned") 4 else 5 }.thenByDescending { maxOf(it.acceptedAt, it.doneAt, it.at) })
fun qachon(v: String): Long { if (v.isEmpty()) return 0; val n = java.util.Calendar.getInstance(); if (v == "1") return n.timeInMillis + 3600_000; n.set(java.util.Calendar.HOUR_OF_DAY, v.toInt()); n.set(java.util.Calendar.MINUTE, 0); n.set(java.util.Calendar.SECOND, 0); if (n.timeInMillis <= System.currentTimeMillis()) n.add(java.util.Calendar.DAY_OF_YEAR, 1); return n.timeInMillis }
suspend fun biriktir(a: FragmentActivity, f: Biriktir): String { if (!Aloqa.togri) xato("This needs the direct connection. Try again on another network."); val id = hex(tasodif(6)); val s = withContext(Dispatchers.IO) { a.contentResolver.openInputStream(f.uri)?.use { it.readBytes() } } ?: xato("This file cannot be opened."); if (s.size > 50_000_000) xato("The file is bigger than 50 MB."); var i = 0; while (true) { val e = minOf(s.size, i + 393216); val r = Aloqa.call("put", mapOf("id" to id, "name" to f.name, "body" to b64(s.copyOfRange(i, e)), "last" to (e == s.size))); if (e == s.size) return r["path"].str() ?: xato("Something went wrong. Try again."); i = e } }

@Composable fun UyE(h: Holat, y: Yol) { val d = D; val gs = remember(h.goals, h.projects) { saf(h.goals.filter { g -> h.project(g.project) != null && g.status != "discarded" }).take(60) }; val us by Yangilash.st.collectAsState()
  LazyColumn(Modifier.fillMaxSize().imePadding(), contentPadding = PaddingValues(bottom = 24.dp)) {
    item("bosh") { Box { Osmon(Modifier.matchParentSize().padding(top = 60.dp)); Column(Modifier.windowInsetsPadding(WindowInsets.statusBars).padding(horizontal = 18.dp)) { Row(Modifier.fillMaxWidth().height(60.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) { Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(9.dp)) { Belgi(38.dp); M("Agentum", 18, FontWeight.Bold) }; Aloqada(y, h) }; M(t("What’s the goal?"), 32, FontWeight.Bold, m = Modifier.fillMaxWidth().padding(top = 30.dp, bottom = 18.dp).semantics { heading() }, align = TextAlign.Center, lh = 1.15f); if (h.projects.isEmpty()) Boshlash(h) else Yozuv(h); Spacer(Modifier.height(26.dp)) } } }
    if (us.s == "found") item("yangi") { Row(Modifier.padding(horizontal = 18.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(C.soft).bos { d.go(Ek.Sozl("updates")) }.padding(16.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Ik("download", color = C.acc); M(t("Update {}", us.v), 16, FontWeight.SemiBold, C.acc, Modifier.weight(1f)); Sm(hajm(us.bytes)) } }
    if (h.paused.isNotEmpty() && h.goals.any { it.ishda }) item("tox") { Sm(t(if (h.paused == "hot") "The Mac is hot. Work goes on when it cools down." else "The battery is low. Work goes on after you plug in."), Modifier.padding(22.dp, 6.dp), C.need) }
    if (gs.isNotEmpty()) { item("h") { H(t("Goals"), Modifier.padding(20.dp, 14.dp, 20.dp, 4.dp)) }; items(gs.size, { gs[it].id }) { MaqsadQ(h, gs[it], true) } }
  } }
@Composable private fun Boshlash(h: Holat) { val d = D; Column(Modifier.background(C.bg, RoundedCornerShape(22.dp)).border(1.dp, C.line, RoundedCornerShape(22.dp)).padding(18.dp, 6.dp)) { val ok = h.tools.git && h.tools.claude; val a = h.auth["1"]?.state == "in"; Qator("Git, Claude Code", t(if (ok) "Both are installed" else if (!h.tools.git) "Git is missing" else "Claude Code is missing"), if (ok) "check" else "clock", if (ok) C.ok else C.need) { if (!ok) Tug(t("Install"), kichik = true) { d.bajar("install", if (h.tools.git) "claude" else "git"); d.go(Ek.Ekran) } }; Qator(t("First Claude account"), t(if (a) "Signed in" else "Not signed in"), if (a) "check" else "clock", if (a) C.ok else C.need) { if (!a) Tug(t("Sign in"), kichik = true) { d.go(Ek.Sozl("accounts")) } }; Qator(t("Project folder"), t("Choose one or start with an empty folder"), "folder", chiz = false) { Tug(t("Choose"), kichik = true, main = true) { d.tab(Ek.Loyihalar); yangiLoyiha(d) } } } }

@Composable private fun Yozuv(h: Holat) { val d = D; val l = h.projects.sortedByDescending { it.used }; val p = l.find { it.id == d.loyiha } ?: l.first(); val fo = LocalFocusManager.current; val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { u -> u.take(10).forEach { d.fayl.add(Biriktir((d.a as Oyna).nomi(it), it)) } }; val b = d.band["add"] == true; val W = listOf("" to t("Now"), "1" to t("In an hour"), "23" to t("At 23:00"), "8" to t("At 8:00"))
  val yub = { val m = d.matn.trim(); if (m.isNotEmpty()) d.ish("add") { val fs = d.fayl.map { biriktir(d.a, it) }; val id = Aloqa.call("add", p.id, m, mapOf("files" to fs, "startAt" to qachon(d.vaqt))).str(); val k = d.vaqt; d.matn = ""; d.fayl.clear(); d.vaqt = ""; fo.clearFocus(); if (k.isNotEmpty()) d.q.ayt(t("Scheduled")) else if (id != null) d.go(Ek.Maqsad(id)) } }
  Column(Modifier.shadow(18.dp, RoundedCornerShape(24.dp), ambientColor = Color(0x2217151f), spotColor = Color(0x3317151f)).background(C.bg, RoundedCornerShape(24.dp)).border(1.dp, C.line, RoundedCornerShape(24.dp)).padding(14.dp)) {
    Yoz(d.matn, { d.matn = it }, t("Describe the result you want"), bir = false, ochiq = true, min = 2, max = 9)
    if (d.fayl.isNotEmpty()) Row(Modifier.horizontalScroll(rememberScrollState()).padding(vertical = 6.dp), Arrangement.spacedBy(6.dp)) { d.fayl.toList().forEach { f -> Row(Modifier.background(C.lift, RoundedCornerShape(10.dp)).bos { d.fayl.remove(f) }.padding(10.dp, 7.dp), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { M(f.name, 13, max = 1, m = Modifier.widthIn(max = 150.dp)); Ik("x", size = 14.dp, color = C.mute) } } }
    Row(Modifier.padding(top = 6.dp), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { Row(Modifier.weight(1f), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { Chip("folder", p.name, Modifier.weight(1f, false)) { d.q.tanla(t("Project"), l.map { it.id to it.name }, p.id) { d.loyiha = it; Pref["loyiha"] = it } }; Chip("clock", W.find { it.first == d.vaqt }!!.second) { d.q.tanla(t("When to start"), W, d.vaqt) { d.vaqt = it } }; Ib("plus", t("Attach files"), color = C.mute, size = 40.dp) { pick.launch(arrayOf("*/*")) } }; Box(Modifier.size(46.dp).clip(RoundedCornerShape(15.dp)).background(if (d.matn.isBlank()) C.lift else C.btn).bos(!b && d.matn.isNotBlank()) { yub() }.semantics { contentDescription = t("Start") }, Alignment.Center) { Ik("arrow-up", color = if (d.matn.isBlank()) C.mute else Color.White, w = 2.2f) } }
  } }
@Composable fun Chip(ik: String, s: String, m: Modifier = Modifier, f: () -> Unit) = Row(m.heightIn(min = 40.dp).clip(RoundedCornerShape(12.dp)).background(C.side).bos(f = f).padding(horizontal = 11.dp), Arrangement.spacedBy(7.dp), Alignment.CenterVertically) { Ik(ik, size = 17.dp, color = C.mute); M(s, 14, FontWeight.Medium, max = 1) }

@Composable fun MaqsadQ(h: Holat, g: Goal, p: Boolean) { val d = D; Column(Modifier.padding(horizontal = 18.dp)) { Row(Modifier.fillMaxWidth().bos { d.go(Ek.Maqsad(g.id)) }.heightIn(min = 72.dp).padding(vertical = 12.dp), Arrangement.spacedBy(15.dp), Alignment.CenterVertically) { Orbita(g.orb(), g.pct); Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) { M(g.title, 16, FontWeight.SemiBold, if (g.over) C.mute else C.ink, max = 2, lh = 1.3f); val (s, nd) = satr(h, g); Sm(s, color = if (nd) C.need else C.mute, max = 2) }; if (g.ask != null || g.status == "ready") Ik("chevron", size = 18.dp, color = C.mute) else if (p && g.over) Sm(h.project(g.project)?.name ?: "", Modifier.widthIn(max = 90.dp), max = 1, size = 13) }; Chiziq() } }
fun satr(h: Holat, g: Goal): Pair<String, Boolean> { g.ask?.let { return it.matni() to true }; return when { g.status == "ready" -> t("Ready. Your project has not changed yet"); g.status == "planned" -> t("Starts {}", kun(g.startAt)); g.status == "paused" -> t("Paused"); g.limit > 0 -> t("Limit reached. Goes on by itself at {}", hm(g.limit)); g.status == "sorting" -> t("Making a plan"); g.status == "working" -> g.hozir?.let { "${it.title}, ${h.role(it.role)}" } ?: t("Working"); g.status == "accepted" -> t("Accepted {}", kun(maxOf(g.acceptedAt, g.at))); g.status == "undone" -> t("Taken back"); g.status == "answered" -> t("Answered {}", kun(maxOf(g.doneAt, g.at))); else -> t("Discarded") } to false }
