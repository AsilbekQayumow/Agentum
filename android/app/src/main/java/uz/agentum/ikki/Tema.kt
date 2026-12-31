package uz.agentum.ikki

import androidx.activity.compose.BackHandler
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.*
import androidx.compose.foundation.interaction.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.*
import androidx.compose.foundation.text.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.input.*
import androidx.compose.ui.text.style.*
import androidx.compose.ui.unit.*
import kotlinx.coroutines.launch
import kotlin.math.*

class Rang(val bg: Color, val side: Color, val lift: Color, val ink: Color, val mute: Color, val line: Color, val acc: Color, val btn: Color, val soft: Color, val need: Color, val needBg: Color, val ok: Color, val stage: Color, val dark: Boolean)
val Yorug = Rang(Color(0xffffffff), Color(0xfff5f5f8), Color(0xffecebf1), Color(0xff17151f), Color(0xff625f6f), Color(0xffe5e4eb), Color(0xff6a1bf5), Color(0xff6a1bf5), Color(0xfff2ecfe), Color(0xffad3f08), Color(0xfffdf2ea), Color(0xff0f7553), Color(0xffeeedf3), false)
val Tun = Rang(Color(0xff17151e), Color(0xff100f16), Color(0xff282533), Color(0xfff3f2f7), Color(0xffa5a2b3), Color(0xff2c2938), Color(0xffa784ff), Color(0xff7434f0), Color(0xff292042), Color(0xffffa36b), Color(0xff2c2019), Color(0xff5fcfa4), Color(0xff0f0e14), true)
val LocalRang = staticCompositionLocalOf { Yorug }
val C: Rang @Composable @ReadOnlyComposable get() = LocalRang.current
val Inter = FontFamily(Font(R.font.inter, FontWeight.Normal), Font(R.font.inter_m, FontWeight.Medium), Font(R.font.inter_s, FontWeight.SemiBold), Font(R.font.inter_b, FontWeight.Bold))
val Mono = FontFamily.Monospace
val Silliq = CubicBezierEasing(.23f, 1f, .32f, 1f); val Ikki = CubicBezierEasing(.77f, 0f, .175f, 1f)

@Composable fun M(s: String, size: Int = 16, w: FontWeight = FontWeight.Normal, color: Color = C.ink, m: Modifier = Modifier, max: Int = Int.MAX_VALUE, align: TextAlign? = null, mono: Boolean = false, lh: Float = 1.42f) = BasicText(s, m, TextStyle(color = color, fontSize = size.sp, fontWeight = w, fontFamily = if (mono) Mono else Inter, lineHeight = (size * lh).sp, letterSpacing = if (size >= 20) (-.022).em else if (size >= 17) (-.012).em else 0.em, textAlign = align ?: TextAlign.Unspecified, fontFeatureSettings = "tnum"), overflow = TextOverflow.Ellipsis, maxLines = max)
@Composable fun H(s: String, m: Modifier = Modifier, size: Int = 17) = M(s, size, FontWeight.SemiBold, m = m.semantics { heading() })
@Composable fun Sm(s: String, m: Modifier = Modifier, color: Color = C.mute, max: Int = Int.MAX_VALUE, size: Int = 14, align: TextAlign? = null) = M(s, size, color = color, m = m, max = max, align = align)

private val paths = HashMap<String, Path>()
@Composable fun Ik(n: String, m: Modifier = Modifier, size: Dp = 22.dp, color: Color = C.ink, w: Float = 1.75f) { val p = remember(n) { paths.getOrPut(n) { PathParser().parsePathString(ICON[n] ?: "").toPath() } }; Canvas(m.size(size)) { val k = this.size.width / 24f; scale(k, k, Offset.Zero) { drawPath(p, color, style = Stroke(w, cap = StrokeCap.Round, join = StrokeJoin.Round)) } } }

// Bosilganda bir oz kichrayadi, sakramaydi
@Composable fun Modifier.bos(on: Boolean = true, label: String? = null, role: Role? = Role.Button, uzoq: (() -> Unit)? = null, f: () -> Unit): Modifier {
  val i = remember { MutableInteractionSource() }; val p by i.collectIsPressedAsState(); val k by animateFloatAsState(if (p) .97f else 1f, tween(140, easing = Silliq), label = "b")
  return this.graphicsLayer { scaleX = k; scaleY = k; alpha = if (on) 1f else .45f }.combinedClickable(i, null, on, onClickLabel = label, role = role, onLongClick = uzoq, onClick = f)
}
@Composable fun Ib(n: String, label: String, m: Modifier = Modifier, on: Boolean = true, bg: Color = Color.Transparent, color: Color = C.ink, size: Dp = 44.dp, f: () -> Unit) = Box(m.size(size).clip(RoundedCornerShape(14.dp)).background(bg).bos(on, f = f).semantics { contentDescription = label }, Alignment.Center) { Ik(n, color = color) }
@Composable fun Tug(s: String, m: Modifier = Modifier, main: Boolean = false, on: Boolean = true, ik: String? = null, need: Boolean = false, kichik: Boolean = false, chiziq: Boolean = false, f: () -> Unit) {
  val fg = if (main) Color.White else if (need) C.need else C.ink
  Row(m.heightIn(min = if (kichik) 40.dp else 52.dp).clip(RoundedCornerShape(if (kichik) 12.dp else 16.dp)).background(if (main) C.btn else if (chiziq) Color.Transparent else C.lift).then(if (chiziq) Modifier.border(1.dp, C.line, RoundedCornerShape(if (kichik) 12.dp else 16.dp)) else Modifier).bos(on, f = f).padding(horizontal = if (kichik) 14.dp else 20.dp, vertical = 8.dp), Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), Alignment.CenterVertically) { if (ik != null) Ik(ik, size = if (kichik) 18.dp else 20.dp, color = fg); M(s, if (kichik) 14 else 16, FontWeight.SemiBold, fg, max = 2, align = TextAlign.Center, lh = 1.2f) }
}
@Composable fun Kalitcha(on: Boolean, label: String, yoq: Boolean = false, f: () -> Unit) { val x by animateDpAsState(if (on) 21.dp else 3.dp, tween(220, easing = Silliq), label = "k"); val c by animateColorAsState(if (on) C.btn else C.mute.copy(.45f), label = "r"); Box(Modifier.size(48.dp, 30.dp).clip(CircleShape).background(c).toggleable2(on, !yoq, label, f)) { Box(Modifier.offset(x, 3.dp).size(24.dp).background(Color.White, CircleShape)) } }
private fun Modifier.toggleable2(on: Boolean, en: Boolean, label: String, f: () -> Unit) = this.alpha(if (en) 1f else .4f).pointerInput(en, on) { detectTapGestures { if (en) f() } }.semantics { role = Role.Switch; contentDescription = label; toggleableState = if (on) androidx.compose.ui.state.ToggleableState.On else androidx.compose.ui.state.ToggleableState.Off; onClick { f(); true } }
@Composable fun Seg(items: List<Pair<String, String>>, cur: String, m: Modifier = Modifier, f: (String) -> Unit) = Row(m.fillMaxWidth().background(C.lift, RoundedCornerShape(14.dp)).padding(3.dp)) { items.forEach { (k, l) -> val on = k == cur; Box(Modifier.weight(1f).heightIn(min = 38.dp).clip(RoundedCornerShape(11.dp)).background(if (on) (if (C.dark) Color(0xff3a3648) else C.bg) else Color.Transparent).bos(role = Role.Tab) { f(k) }.semantics { selected = on }.padding(horizontal = 2.dp), Alignment.Center) { M(l, 14, FontWeight.Medium, if (on) C.ink else C.mute, max = 1) } } }
@Composable fun Chiziq() = Box(Modifier.fillMaxWidth().height(1.dp).background(C.line))
@Composable fun Qator(a: String, b: String? = null, ik: String? = null, ikc: Color = C.mute, bc: Color = C.mute, chiz: Boolean = true, f: (() -> Unit)? = null, oxir: @Composable (RowScope.() -> Unit)? = null) = Column { Row((if (f != null) Modifier.bos(f = f) else Modifier).fillMaxWidth().heightIn(min = 64.dp).padding(vertical = 12.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { if (ik != null) Ik(ik, color = ikc); Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) { M(a, 16, FontWeight.Medium); if (!b.isNullOrEmpty()) Sm(b, color = bc) }; oxir?.invoke(this); if (f != null && oxir == null) Ik("chevron", size = 18.dp, color = C.mute) }; if (chiz) Chiziq() }
@Composable fun Yoz(v: String, on: (String) -> Unit, ph: String, m: Modifier = Modifier, bir: Boolean = true, mono: Boolean = false, tur: KeyboardType = KeyboardType.Text, parol: Boolean = false, ochiq: Boolean = false, ime: ImeAction = ImeAction.Default, min: Int = 1, max: Int = 8, ket: (() -> Unit)? = null) {
  var fo by remember { mutableStateOf(false) }
  BasicTextField(v, on, m.fillMaxWidth().onFocusChanged { fo = it.isFocused }, textStyle = TextStyle(color = C.ink, fontSize = 16.sp, fontFamily = if (mono) Mono else Inter, lineHeight = 23.sp), singleLine = bir, minLines = min, maxLines = if (bir) 1 else max, cursorBrush = SolidColor(C.acc), visualTransformation = if (parol) PasswordVisualTransformation() else VisualTransformation.None, keyboardOptions = KeyboardOptions(capitalization = if (mono || parol || tur == KeyboardType.Email) KeyboardCapitalization.None else KeyboardCapitalization.Sentences, autoCorrectEnabled = !(mono || parol), keyboardType = if (parol) KeyboardType.Password else tur, imeAction = ime), keyboardActions = KeyboardActions(onAny = { ket?.invoke() }),
    decorationBox = { inn -> Box(if (ochiq) Modifier.padding(horizontal = 4.dp, vertical = 10.dp) else Modifier.background(C.side, RoundedCornerShape(14.dp)).border(1.dp, if (fo) C.acc else Color.Transparent, RoundedCornerShape(14.dp)).padding(horizontal = 16.dp, vertical = 14.dp)) { if (v.isEmpty()) M(ph, 16, color = C.mute, max = 1); inn() } })
}
fun Modifier.tozala(): Modifier = composed { val f = LocalFocusManager.current; pointerInput(Unit) { detectTapGestures { f.clearFocus() } } }

// ---------- belgi: halqa = bajarilgan qismi, yulduz = holat ----------
fun yulduz(r: Float) = Path().apply { moveTo(0f, -r); cubicTo(r * .14f, -r * .33f, r * .33f, -r * .14f, r, 0f); cubicTo(r * .33f, r * .14f, r * .14f, r * .33f, 0f, r); cubicTo(-r * .14f, r * .33f, -r * .33f, r * .14f, -r, 0f); cubicTo(-r * .33f, -r * .14f, -r * .14f, -r * .33f, 0f, -r); close() }
enum class Orb { ISH, TAYYOR, KERAK, TUN, BITDI, TINCH }
fun Goal.orb() = when { ask != null -> Orb.KERAK; status == "ready" -> Orb.TAYYOR; ishda -> if (limit > 0) Orb.TINCH else Orb.ISH; status == "planned" -> Orb.TUN; status == "paused" -> Orb.TINCH; else -> Orb.BITDI }
@Composable fun Orbita(k: Orb, p: Float, w: Dp = 42.dp, m: Modifier = Modifier) {
  val c = C; val inf = rememberInfiniteTransition(label = "o"); val a by inf.animateFloat(0f, 360f, infiniteRepeatable(tween(if (k == Orb.ISH) 2600 else 9000, easing = LinearEasing)), label = "a"); val s by inf.animateFloat(1f, 1.3f, infiniteRepeatable(tween(1100, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "s"); val pp by animateFloatAsState(p, tween(700, easing = Silliq), label = "p")
  Canvas(m.size(w, w * 24 / 34)) { val u = size.width / 34; val o = Rect(2 * u, 9 * u, 28 * u, 21 * u); val sw = 2.2f * u
    rotate(-16f, Offset(15 * u, 15 * u)) {
      val dash = if (k == Orb.TUN) PathEffect.dashPathEffect(floatArrayOf(3 * u, 4 * u), a / 9000) else null; drawOval(if (k == Orb.BITDI || k == Orb.TUN) c.mute.copy(.7f) else c.line, o.topLeft, o.size, style = Stroke(if (k == Orb.BITDI || k == Orb.TUN) 1.6f * u else sw, pathEffect = dash))
      if (k == Orb.ISH || k == Orb.TAYYOR || k == Orb.KERAK || k == Orb.TINCH) drawArc(if (k == Orb.KERAK) c.need else c.acc.copy(if (k == Orb.ISH) .4f else 1f), 0f, 360f * pp, false, o.topLeft, o.size, style = Stroke(sw, cap = StrokeCap.Round)); if (k == Orb.ISH) drawArc(c.acc, a, 34f, false, o.topLeft, o.size, style = Stroke(sw, cap = StrokeCap.Round))
    }
    if (k == Orb.TAYYOR || k == Orb.KERAK || k == Orb.BITDI) translate(28 * u, 6 * u) { scale(if (k == Orb.KERAK) s else 1f, Offset.Zero) { drawPath(yulduz(7 * u), if (k == Orb.KERAK) c.need else if (k == Orb.BITDI) c.mute.copy(.7f) else c.acc) } }
  }
}
// Bosh sahifa osmoni
@Composable fun Osmon(m: Modifier) { val c = C; val i = rememberInfiniteTransition(label = "os"); val a by i.animateFloat(0f, 360f, infiniteRepeatable(tween(11000, easing = LinearEasing)), label = "a"); val d by i.animateFloat(.16f, .5f, infiniteRepeatable(tween(3000), RepeatMode.Reverse), label = "d")
  Canvas(m) { val w = size.width; val o = Rect(-w * .06f, size.height * .12f, w * 1.06f, size.height * .92f)
    rotate(-9f) { drawOval(c.line, o.topLeft, o.size, style = Stroke(1.4.dp.toPx())); drawArc(c.acc, a - 40, 26f, false, o.topLeft, o.size, style = Stroke(2.dp.toPx(), cap = StrokeCap.Round)); val r = Math.toRadians(-38.0); translate(o.center.x + o.width / 2 * cos(r).toFloat(), o.center.y + o.height / 2 * sin(r).toFloat()) { drawPath(yulduz(13.dp.toPx()), c.acc) } }
    for ((x, y, s) in listOf(Triple(.12f, .2f, 3f), Triple(.9f, .72f, 3.5f), Triple(.2f, .86f, 2.5f), Triple(.62f, .06f, 3f))) translate(w * x, size.height * y) { drawPath(yulduz(s.dp.toPx()), c.mute.copy(d)) } }
}

// ---------- umumiy qatlamlar: pastki oyna, tasdiq, xabar ----------
class Qatlam { var sheet by mutableStateOf<(@Composable ColumnScope.() -> Unit)?>(null); var toast by mutableStateOf(""); var seq by mutableIntStateOf(0)
  fun och(f: @Composable ColumnScope.() -> Unit) { sheet = f }; fun yop() { sheet = null }; fun ayt(s: String) { toast = s; seq++ }
  fun tasdiq(title: String, text: String, ok: String, need: Boolean = false, f: () -> Unit) = och { H(title, size = 20); Sm(text, Modifier.padding(top = 6.dp, bottom = 22.dp), size = 16); Tug(ok, Modifier.fillMaxWidth(), main = !need, need = need) { yop(); f() }; Spacer(Modifier.height(8.dp)); Tug(t("Cancel"), Modifier.fillMaxWidth(), chiziq = true) { yop() } }
  fun <T> tanla(title: String, l: List<Pair<T, String>>, cur: T?, f: (T) -> Unit) = och { H(title, Modifier.padding(bottom = 8.dp), 20); LazyColumn(Modifier.heightIn(max = 460.dp)) { items(l.size) { i -> val (k, x) = l[i]; Row(Modifier.fillMaxWidth().bos { yop(); f(k) }.heightIn(min = 54.dp).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) { M(x, 17, if (k == cur) FontWeight.SemiBold else FontWeight.Normal, m = Modifier.weight(1f)); if (k == cur) Ik("check", color = C.acc) } } } }
  fun menyu(title: String, l: List<Triple<String, String, () -> Unit>>) = och { H(title, Modifier.padding(bottom = 6.dp), 20); l.forEach { (ik, s, f) -> Row(Modifier.fillMaxWidth().bos { yop(); f() }.heightIn(min = 54.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { val nd = ik == "trash-2"; Ik(ik, color = if (nd) C.need else C.mute); M(s, 17, color = if (nd) C.need else C.ink) } } }
}
@Composable fun Qatlamlar(q: Qatlam) {
  var last by remember { mutableStateOf<(@Composable ColumnScope.() -> Unit)?>(null) }; if (q.sheet != null) last = q.sheet; val on = q.sheet != null; if (on) BackHandler { q.yop() }; val fm = LocalFocusManager.current; LaunchedEffect(on) { if (on) fm.clearFocus() }
  AnimatedVisibility(on, enter = fadeIn(tween(180)), exit = fadeOut(tween(160))) { Box(Modifier.fillMaxSize().background(Color.Black.copy(.42f)).pointerInput(Unit) { detectTapGestures { q.yop() } }) }
  Box(Modifier.fillMaxSize(), Alignment.BottomCenter) { AnimatedVisibility(on, enter = slideInVertically(tween(320, easing = Silliq)) { it }, exit = slideOutVertically(tween(200)) { it }) { val sc = rememberCoroutineScope(); val dy = remember { Animatable(0f) }; LaunchedEffect(on) { if (on) dy.snapTo(0f) }
    Column(Modifier.widthIn(max = 560.dp).fillMaxWidth().offset { IntOffset(0, dy.value.roundToInt()) }.clip(RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp)).background(C.bg).pointerInput(Unit) { detectVerticalDragGestures(onDragEnd = { if (dy.value > 140.dp.toPx() / 1.4f) q.yop() else sc.launch { dy.animateTo(0f) } }) { _, d -> sc.launch { dy.snapTo(maxOf(0f, dy.value + d)) } } }.windowInsetsPadding(WindowInsets.navigationBars.union(WindowInsets.ime)).padding(horizontal = 22.dp).padding(top = 10.dp, bottom = 16.dp)) { Box(Modifier.align(Alignment.CenterHorizontally).padding(bottom = 16.dp).size(38.dp, 4.dp).background(C.line, CircleShape)); last?.invoke(this) } } }
  var show by remember { mutableStateOf(false) }; LaunchedEffect(q.seq) { if (q.toast.isNotEmpty()) { show = true; kotlinx.coroutines.delay(3600); show = false } }
  Box(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.systemBars.union(WindowInsets.ime)).padding(16.dp, 16.dp, 16.dp, 84.dp), Alignment.BottomCenter) { AnimatedVisibility(show, enter = fadeIn() + slideInVertically { it / 2 }, exit = fadeOut()) { Box(Modifier.widthIn(max = 520.dp).fillMaxWidth().background(C.ink, RoundedCornerShape(16.dp)).padding(18.dp, 14.dp).semantics { liveRegion = LiveRegionMode.Polite }) { M(q.toast, 15, FontWeight.Medium, C.bg) } } }
}
// Oddiy markdown
@Composable fun Md(s: String, m: Modifier = Modifier) = androidx.compose.foundation.text.selection.SelectionContainer { Column(m, Arrangement.spacedBy(8.dp)) {
  val c = C; fun inl(x: String) = buildAnnotatedString { var i = 0; for (r in Regex("\\*\\*([^*]+)\\*\\*|`([^`]+)`").findAll(x)) { append(x.substring(i, r.range.first)); if (r.groupValues[1].isNotEmpty()) withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append(r.groupValues[1]) } else withStyle(SpanStyle(fontFamily = Mono, fontSize = 14.sp, background = c.lift)) { append(r.groupValues[2]) }; i = r.range.last + 1 }; append(x.substring(i)) }
  var kod: StringBuilder? = null; for (l in s.split("\n")) { if (l.startsWith("```")) { val k = kod; if (k != null) { Box(Modifier.fillMaxWidth().background(C.side, RoundedCornerShape(12.dp)).horizontalScroll(rememberScrollState()).padding(14.dp)) { M(k.toString().trimEnd(), 13, mono = true) }; kod = null } else kod = StringBuilder(); continue }; val k = kod; if (k != null) { k.append(l).append('\n'); continue }; if (l.isBlank()) continue
    val hh = Regex("^#{1,6}\\s+(.*)").find(l); val li = Regex("^\\s*([-*]|\\d+[.)])\\s+(.*)").find(l); val st = TextStyle(color = C.ink, fontSize = 16.sp, fontFamily = Inter, lineHeight = 24.sp)
    if (hh != null) H(hh.groupValues[1], Modifier.padding(top = 6.dp)) else if (li != null) Row { M(if (li.groupValues[1].length > 1) li.groupValues[1] else "•", 16, color = C.mute, m = Modifier.width(26.dp)); BasicText(inl(li.groupValues[2]), style = st) } else BasicText(inl(l), style = st) }
} }
@Composable fun Kutish(s: String) = Column(Modifier.fillMaxWidth().padding(vertical = 56.dp), Arrangement.spacedBy(16.dp), Alignment.CenterHorizontally) { Orbita(Orb.ISH, .06f, 110.dp); Sm(s, size = 15) }
@Composable fun Bosh(s: String) = Sm(s, Modifier.fillMaxWidth().padding(vertical = 40.dp), size = 15)
