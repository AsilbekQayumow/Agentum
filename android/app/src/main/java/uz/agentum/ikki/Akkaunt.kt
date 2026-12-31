package uz.agentum.ikki

import android.content.Context
import android.net.Uri
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.*
import java.net.InetAddress
import java.net.ServerSocket
import java.net.URLEncoder

// Agentum akkaunti: Firebase Auth va Firestore, faqat REST orqali
object Akkaunt {
  private const val KEY = "AIzaSyACm0dSOZtEx6EMKXCXY0ya0KaxhsGTm6c"; const val PID = "agentum-uz"
  private val S = BuildConfig.SERVER
  private val auth = if (S.isEmpty()) "https://identitytoolkit.googleapis.com" else "$S/identitytoolkit.googleapis.com"
  private val tok = if (S.isEmpty()) "https://securetoken.googleapis.com" else "$S/securetoken.googleapis.com"
  private val db = "${S.ifEmpty { "https://firestore.googleapis.com" }}/v1/projects/$PID/databases/(default)/documents"
  data class User(val uid: String, val email: String, val name: String)
  val user = MutableStateFlow<User?>(null)
  private var refresh = ""; private var id = ""; private var till = 0L; private val lock = Mutex()
  private val SAY = mapOf("EMAIL_EXISTS" to "This email already has an account. Press Sign in.", "EMAIL_NOT_FOUND" to "The email or password is wrong.", "INVALID_PASSWORD" to "The email or password is wrong.", "INVALID_LOGIN_CREDENTIALS" to "The email or password is wrong.", "INVALID_EMAIL" to "The email address is not valid.", "WEAK_PASSWORD" to "The password needs at least 8 characters.", "TOO_MANY_ATTEMPTS_TRY_LATER" to "Too many tries. Try again a little later.", "USER_DISABLED" to "This account is turned off.")

  fun init() { val s = Pref["kirish"].ifEmpty { return }; val o = Kalit.och(s)?.let { runCatching { J.parseToJsonElement(it) }.getOrNull() } ?: return; refresh = o["r"].str() ?: return; user.value = User(o["u"].str() ?: return, o["e"].str() ?: "", o["n"].str() ?: "") }
  private fun keep() { val u = user.value ?: return; Pref["kirish"] = Kalit.yop(buildJsonObject { put("r", refresh); put("u", u.uid); put("e", u.email); put("n", u.name) }.toString()) }
  private fun bad(r: Javobi): Nothing { val c = r.json["error"]["message"].str()?.split(" ")?.first() ?: "${r.code}"; throw Xato(SAY[c] ?: "Server error: $c") }
  private suspend fun post(m: String, b: Map<String, Any?>): JsonElement? { val r = http("$auth/v1/accounts:$m?key=$KEY", "POST", js(b).toString().toByteArray(), mapOf("content-type" to "application/json")); if (r.code >= 400) bad(r); return r.json }
  private suspend fun enter(j: JsonElement?) {
    id = j["idToken"].str() ?: xato("Could not sign in. Try again."); till = System.currentTimeMillis() + ((j["expiresIn"].str()?.toLongOrNull() ?: 3600) - 60) * 1000; refresh = j["refreshToken"].str() ?: ""
    val u = (post("lookup", mapOf("idToken" to id))["users"] as? JsonArray)?.firstOrNull() ?: xato("Account not found."); user.value = User(u["localId"].str()!!, u["email"].str() ?: "", u["displayName"].str() ?: ""); keep()
  }
  suspend fun kir(e: String, p: String) = enter(post("signInWithPassword", mapOf("email" to e.trim(), "password" to p, "returnSecureToken" to true)))
  suspend fun och(e: String, p: String) { if (p.length < 8) xato("The password needs at least 8 characters."); enter(post("signUp", mapOf("email" to e.trim(), "password" to p, "returnSecureToken" to true))); runCatching { post("sendOobCode", mapOf("requestType" to "VERIFY_EMAIL", "idToken" to id)) } }
  suspend fun tikla(e: String) { runCatching { post("sendOobCode", mapOf("requestType" to "PASSWORD_RESET", "email" to e.trim())) }.onFailure { if (it is Xato && it.matn.startsWith("No internet")) throw it } }
  fun chiq() { user.value = null; refresh = ""; id = ""; till = 0; Pref["kirish"] = null }
  suspend fun token(): String = lock.withLock {
    if (user.value == null) xato("Sign in first."); if (id.isNotEmpty() && System.currentTimeMillis() < till) return id
    val r = http("$tok/v1/token?key=$KEY", "POST", "grant_type=refresh_token&refresh_token=${URLEncoder.encode(refresh, "UTF-8")}".toByteArray(), mapOf("content-type" to "application/x-www-form-urlencoded"))
    if (r.code >= 400) { if (Regex("TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN").containsMatchIn(r.text)) { chiq(); xato("Sign in again.") }; bad(r) }
    val j = r.json; id = j["id_token"].str() ?: xato("Sign in again."); j["refresh_token"].str()?.let { if (it != refresh) { refresh = it; keep() } }; till = System.currentTimeMillis() + ((j["expires_in"].str()?.toLongOrNull() ?: 3600) - 60) * 1000; id
  }

  // Google: hisob tanlash odatiy brauzerda o'tadi, natija faqat shu telefondagi vaqtinchalik manzilga qaytadi
  suspend fun google(c: Context) = withContext(Dispatchers.IO) {
    val state = b64u(tasodif(32)); ServerSocket(0, 4, InetAddress.getByName("127.0.0.1")).use { srv ->
      srv.soTimeout = 1000; val host = "127.0.0.1:${srv.localPort}"; withContext(Dispatchers.Main) { c.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, Uri.parse("https://agentum-uz.web.app/?p=google&port=${srv.localPort}&state=$state&l=${Til.lang}"))) }
      val end = System.currentTimeMillis() + 5 * 60000; var token: String? = null
      val page = "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Agentum</title><body style='font:18px system-ui;display:grid;place-items:center;height:90vh;text-align:center'><div><p id=m></p><p><a id=a hidden href='agentum://qaytish' style='display:inline-block;background:#6a1bf5;color:#fff;padding:14px 24px;border-radius:14px;text-decoration:none'>${t("Return to Agentum")}</a></p></div><script>const p=new URLSearchParams(location.hash.slice(1));history.replaceState(null,'','/');fetch('/',{method:'POST',body:JSON.stringify(Object.fromEntries(p))}).then(r=>{m.textContent=r.ok?'${t("Done")}':'Error';if(r.ok){a.hidden=false;location.href='agentum://qaytish'}})</script>"
      while (token == null) {
        ensureActive(); if (System.currentTimeMillis() > end) xato("The sign-in took too long. Try again."); val s = try { srv.accept() } catch (e: java.net.SocketTimeoutException) { continue }
        runCatching { s.use {
          s.soTimeout = 5000; val i = s.getInputStream().buffered(); val head = StringBuilder(); while (!head.endsWith("\r\n\r\n") && head.length < 16000) { val b = i.read(); if (b < 0) break; head.append(b.toChar()) }
          val l = head.lines(); fun h(k: String) = l.find { it.startsWith("$k:", true) }?.substringAfter(":")?.trim();
 val o = s.getOutputStream()
          fun out(c: String, t: String, b: String) { val x = b.toByteArray(); o.write("HTTP/1.1 $c\r\ncontent-type: $t; charset=utf-8\r\ncontent-length: ${x.size}\r\ncache-control: no-store\r\nreferrer-policy: no-referrer\r\nconnection: close\r\n\r\n".toByteArray()); o.write(x); o.flush() }
          if (h("host") != host) out("403 Forbidden", "text/plain", "") else if (l[0].startsWith("GET")) out("200 OK", "text/html", page) else if (l[0].startsWith("POST") && h("origin") == "http://$host") {
            val n = (h("content-length")?.toIntOrNull() ?: 0).coerceIn(0, 20000); val b = ByteArray(n); var k = 0; while (k < n) { val r = i.read(b, k, n - k); if (r < 0) break; k += r }
            val d = runCatching { J.parseToJsonElement(String(b)) }.getOrNull(); if (d["p"].str() == "google" && java.security.MessageDigest.isEqual((d["state"].str() ?: "").toByteArray(), state.toByteArray()) && d["token"].str() != null) { token = d["token"].str(); out("200 OK", "text/plain", "ok") } else out("400 Bad", "text/plain", "")
          } else out("404 Not", "text/plain", "")
        } }
      }
      val j = post("signInWithIdp", mapOf("postBody" to "id_token=${URLEncoder.encode(token, "UTF-8")}&providerId=google.com", "requestUri" to "http://localhost", "returnSecureToken" to true)); if (j["needConfirmation"].bool() || j["idToken"].str() == null) xato("This email was opened another way. Sign in that way."); enter(j)
    }
  }

  // ---------- Firestore ----------
  private suspend fun head() = mapOf("authorization" to "Bearer ${token()}", "content-type" to "application/json")
  data class Live(val id: String, val name: String, val state: String, val answers: String, val devices: String, val at: Long)
  private fun read(d: JsonElement?): Live? { val f = d["fields"]; return Live(d["name"].str()?.substringAfterLast('/') ?: return null, f["name"]["stringValue"].str() ?: "Mac", f["state"]["stringValue"].str() ?: "", f["answers"]["stringValue"].str() ?: "[]", f["devices"]["stringValue"].str() ?: "[]", f["at"]["integerValue"].str()?.toLongOrNull() ?: 0) }
  private fun fail(r: Javobi): Nothing = xato(if (r.code == 429) "The free daily server limit is used up." else "Server error: ${r.code}")
  suspend fun macs(): List<Live> { val r = http("$db/users/${user.value!!.uid}/live", head = head()); if (r.code == 404) return emptyList(); if (r.code >= 400) fail(r); return (r.json["documents"] as? JsonArray)?.mapNotNull(::read) ?: emptyList() }
  suspend fun mac(m: String): Live? { val r = http("$db/users/${user.value!!.uid}/live/$m", head = head()); if (r.code == 404) return null; if (r.code >= 400) fail(r); return read(r.json) }
  suspend fun yubor(mac: String, name: String, args: JsonArray): String {
    val i = hex(tasodif(12)); val body = buildJsonObject { put("id", i); put("mac", mac); put("at", System.currentTimeMillis()); put("name", name); put("args", args); put("device", Aloqa.qurilma) }.toString(); if (body.length > 58000) xato("This is too big for the slow connection. Wait for the direct one.")
    fun s(v: String) = buildJsonObject { put("stringValue", v) };
 val b = buildJsonObject { putJsonObject("fields") { put("to", s(mac)); put("body", s(body)); put("sig", s(Kalit.sign(body))); put("key", s(Kalit.jwk.toString())) } }.toString().toByteArray()
    val r = http("$db/users/${user.value!!.uid}/cmd/$i", "PATCH", b, head()); if (r.code >= 400) fail(r); return i
  }
}
