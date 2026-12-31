package uz.agentum.ikki

import android.graphics.*
import android.view.View
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.*
import org.junit.Assert.*

class VidjetSinov {
  private fun chiz(n: String) { val c = InstrumentationRegistry.getInstrumentation(); c.runOnMainSync { val k = ilova.resources.displayMetrics.density; val f = FrameLayout(ilova); val v = Vidjet.qur().apply(ilova, f); f.addView(v); val w = (330 * k).toInt(); val h = (140 * k).toInt(); f.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY)); f.layout(0, 0, w, h); val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); f.draw(Canvas(b)); java.io.File(ilova.filesDir, "$n.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 90, it) } } }
  private fun qoy(m: MacHol) { Pref["v-n"] = "Asilbeks-MacBook-Air"; Pref["v-at"] = "${System.currentTimeMillis()}"; Pref["v-m"] = J.encodeToString(MacHol.serializer(), m) }
  @Test fun holatlar() { Pref["v-m"] = null; chiz("v0"); qoy(MacHol(batt = true, pct = 84, ac = true)); chiz("v1"); qoy(MacHol(batt = true, pct = 41, ac = false, rest = 5, locked = true)); chiz("v2"); qoy(MacHol(off = "off", pct = 12, batt = true)); chiz("v3"); assertTrue(java.io.File(ilova.filesDir, "v3.png").length() > 1000) }
}
