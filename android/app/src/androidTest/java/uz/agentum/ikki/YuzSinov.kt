package uz.agentum.ikki

import android.graphics.BitmapFactory
import android.util.Log
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.*
import org.junit.Assert.*

class YuzSinov {
  // Modellar: bir odam o'ziga o'xshaydi, boshqasiga yo'q. T: haqiqiy, F: rasm yoki ekran
  @Test fun modellar() { val c = InstrumentationRegistry.getInstrumentation().context; val z = YuzKoz(); val iz = ArrayList<Pair<String, FloatArray>>(); for (n in c.assets.list("yuzlar")!!.sorted()) { val b = c.assets.open("yuzlar/$n").use { BitmapFactory.decodeStream(it) }; val b2 = if (maxOf(b.width, b.height) > 1000) android.graphics.Bitmap.createScaledBitmap(b, b.width * 1000 / maxOf(b.width, b.height), b.height * 1000 / maxOf(b.width, b.height), true) else b; val t = System.nanoTime(); val k = z.kor(b2); Log.i("YUZ", "$n soni=${k.soni} yaw=${k.yaw} koz=${k.koz} tirik=${k.tirik} yorug=${k.yorug} ${(System.nanoTime() - t) / 1000000}ms"); if (!n.startsWith("j_")) k.iz?.let { iz.add(n.substringBeforeLast('_') to it) }; if (n.startsWith("j_T")) assertTrue(n, k.tirik!! > YuzQaror.TIRIK); if (n.startsWith("j_F")) assertTrue(n, k.tirik!! < YuzQaror.TIRIK) }
    val bir = ArrayList<Float>(); val zid = ArrayList<Float>(); for (i in iz.indices) for (j in 0 until i) { val o = oxshash(iz[i].second, iz[j].second); (if (iz[i].first == iz[j].first) bir else zid).add(o); Log.i("YUZ", "${iz[i].first} ${iz[j].first} $o") }; Log.i("YUZ", "bir=${bir.sorted()} zid max=${zid.sortedDescending().take(6)} n=${zid.size}"); z.close(); assertTrue(zid.max() < YuzQaror.CHEGARA) }
  private val men = FloatArray(192).also { it[0] = 1f }; private val u = FloatArray(192).also { it[1] = 1f }; private val l = List(12) { men }
  private fun YuzQaror.ket(vararg k: Kadr): Yh { var r = Yh.KUT; for (x in k) { r = qabul(x, 1000); if (r != Yh.KUT) break }; return r }
  private fun k(iz: FloatArray? = men, tirik: Float? = .9f, kim: Int = 1, yaw: Float = 0f, koz: Float = 1f) = Kadr(1, kim, yaw, 0f, koz, .5f, true, 120, iz, tirik)
  @Test
  fun qaror() { val b = Array(4) { k() };
    assertEquals(Yh.OK, YuzQaror(l, 0, 0).ket(*b, k(koz = .1f), k(), k(), k(), k())); assertEquals(Yh.OK, YuzQaror(l, 1, 0).ket(*b, k(yaw = 25f), k(), k(), k()))
    assertEquals("harakatsiz", Yh.KUT, YuzQaror(l, 0, 0).ket(*Array(40) { k() })); assertEquals("begona", Yh.YOQ, YuzQaror(l, 0, 0).ket(*Array(9) { k(u) })); assertEquals("rasm", Yh.YOQ, YuzQaror(l, 0, 0).ket(*Array(9) { k(tirik = .1f) }))
    assertEquals("oxirida begona", Yh.KUT, YuzQaror(l, 0, 0).ket(*b, k(koz = .1f), k(u), k(u), k(u))); assertEquals("odam almashdi", Yh.KUT, YuzQaror(l, 0, 0).ket(*b, k(koz = .1f), k(kim = 2), k(kim = 2))); val q = YuzQaror(l, 0, 0); q.ket(*b); q.ket(Kadr(0)); assertEquals("yo‘qoldi", Yh.KUT, q.ket(k(koz = .1f), k(), k())); assertEquals("vaqt", Yh.YOQ, YuzQaror(l, 0, 0).qabul(k(), 21000)); assertEquals("ikki odam", Yh.KUT, YuzQaror(l, 0, 0).ket(*Array(9) { Kadr(2, iz = men, tirik = 1f) })) }
  @Test fun olish() { val o = YuzOlish(0); val f = { x: Kadr -> o.qabul(x, 1000) }; repeat(8) { f(k()) }; assertEquals(6, o.l.size); repeat(5) { f(k(yaw = 20f)) }; assertEquals(9, o.l.size); var r = Yh.KUT; repeat(3) { r = f(k(yaw = -20f)) }; assertEquals(Yh.OK, r); val p = YuzOlish(0); r = Yh.KUT; repeat(7) { if (r == Yh.KUT) r = p.qabul(k(tirik = .1f), 1000) }; assertEquals(Yh.YOQ, r) }
}
