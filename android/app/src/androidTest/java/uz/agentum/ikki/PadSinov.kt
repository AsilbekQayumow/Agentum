package uz.agentum.ikki

import androidx.compose.foundation.layout.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.dp
import org.junit.Assert.*
import org.junit.*

class PadSinov {
  @get:Rule val r = createComposeRule(); private val l = java.util.Collections.synchronizedList(ArrayList<Map<String, Any?>>()); private var zum = 1f
  @Before fun och() { r.setContent { Pad(Modifier.size(320.dp, 300.dp).testTag("p"), { l.add(it) }, { zum *= it }, mutableListOf(), {}) } }
  private fun q(f: TouchInjectionScope.() -> Unit) { r.onNodeWithTag("p").performTouchInput(f); r.waitForIdle() }
  private fun t(k: String) = l.filter { it["t"] == k }
  @Test fun surish() { q { swipe(Offset(100f, 100f), Offset(300f, 160f), 300) }; assertTrue(t("move").isNotEmpty()); assertTrue(t("move").sumOf { (it["dx"] as Float).toDouble() } > 80); assertTrue(t("click").isEmpty() && t("hold").isEmpty()); assertEquals("tinch", l.last()["t"]) }
  @Test fun bosish() { q { click(Offset(150f, 150f)) }; assertEquals(1, t("click").size); assertEquals(1, t("click")[0]["n"]); assertNull(t("click")[0]["right"]) }
  @Test fun ikkiMarta() { q { doubleClick(Offset(150f, 150f)) }; assertEquals(listOf(1, 2), t("click").map { it["n"] }); assertEquals(true, t("click")[1]["again"]) }
  @Test fun ongTugma() { q { down(0, Offset(120f, 150f)); down(1, Offset(220f, 150f)); advanceEventTime(60); up(0); up(1) }; assertEquals(1, t("click").size); assertEquals(true, t("click")[0]["right"]) }
  @Test fun aylantirish() { q { down(0, Offset(120f, 100f)); down(1, Offset(220f, 100f)); repeat(12) { updatePointerBy(0, Offset(0f, 15f)); updatePointerBy(1, Offset(0f, 15f)); move() }; up(0); up(1) }; val n = t("wheel"); assertTrue("wheel ${n.size}", n.size > 5); assertTrue(n.sumOf { it["dy"] as Int } > 60); assertTrue(t("click").isEmpty() && t("move").isEmpty()); assertEquals(1f, zum, .001f) }
  @Test fun chimchilash() { q { down(0, Offset(200f, 200f)); down(1, Offset(260f, 200f)); repeat(12) { updatePointerBy(0, Offset(-10f, 0f)); updatePointerBy(1, Offset(10f, 0f)); move() }; up(0); up(1) }; assertTrue("zum $zum", zum > 1.5f); assertTrue(t("wheel").isEmpty() && t("click").isEmpty()) }
  @Test fun bosibTortish() { q { down(Offset(150f, 150f)); advanceEventTime(700); repeat(8) { moveBy(Offset(12f, 0f)) }; up() }; assertEquals(1, t("drop").size); assertEquals(1, t("hold").size); assertTrue(t("move").isNotEmpty()); assertTrue(t("click").isEmpty()) }
  @Test fun teginibTortish() { q { click(Offset(150f, 150f)); advanceEventTime(80); down(Offset(152f, 150f)); repeat(8) { moveBy(Offset(12f, 0f)) }; up() }; assertEquals(1, t("hold").size); assertEquals(1, t("drop").size) }
  @Test fun uchBarmoq() { q { for (i in 0..2) down(i, Offset(120f + i * 60, 300f)); repeat(12) { for (i in 0..2) updatePointerBy(i, Offset(0f, -18f)); move() }; for (i in 0..2) up(i) }; assertEquals("up", t("key").single()["key"]); assertEquals(listOf("ctrl"), t("key")[0]["mods"]); assertTrue(t("wheel").isEmpty() && t("click").isEmpty()) }
}
