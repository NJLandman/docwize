package stirling.software.SPDF.config.docwize;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class LocalSessionGuardFilterTest {

    private static final String TOKEN = "0123456789abcdef0123456789abcdef0123456789abcdef";
    private final LocalSessionGuardFilter filter = new LocalSessionGuardFilter(TOKEN);

    private static MockHttpServletRequest request(String path) {
        MockHttpServletRequest r = new MockHttpServletRequest("GET", path);
        r.setRemoteAddr("127.0.0.1");
        r.setLocalPort(47816);
        r.addHeader("Host", "127.0.0.1:47816");
        return r;
    }

    private static MockHttpServletResponse run(
            LocalSessionGuardFilter f, MockHttpServletRequest r, MockFilterChain chain)
            throws Exception {
        MockHttpServletResponse res = new MockHttpServletResponse();
        f.doFilter(r, res, chain);
        return res;
    }

    @Test
    void startPageSetsSessionCookieAndMovesOnSameSite() throws Exception {
        MockHttpServletRequest r = request("/__docwize/start");
        r.setParameter("t", TOKEN);
        MockFilterChain chain = new MockFilterChain();
        MockHttpServletResponse res = run(filter, r, chain);

        assertThat(res.getStatus()).isEqualTo(200);
        assertThat(res.getRedirectedUrl()).isNull();
        assertThat(res.getContentAsString()).contains("http-equiv=\"refresh\"", "url=/");
        Cookie cookie = res.getCookie("DW_SESSION");
        assertThat(cookie).isNotNull();
        assertThat(cookie.isHttpOnly()).isTrue();
        assertThat(cookie.getAttribute("SameSite")).isEqualTo("Strict");
        assertThat(chain.getRequest()).isNull();
    }

    @Test
    void wrongStartTokenIsRefused() throws Exception {
        MockHttpServletRequest r = request("/__docwize/start");
        r.setParameter("t", "nope");
        MockHttpServletResponse res = run(filter, r, new MockFilterChain());
        assertThat(res.getStatus()).isEqualTo(403);
        assertThat(res.getCookie("DW_SESSION")).isNull();
    }

    @Test
    void requestsNeedTheCookieOrHeader() throws Exception {
        MockFilterChain refused = new MockFilterChain();
        assertThat(run(filter, request("/"), refused).getStatus()).isEqualTo(403);
        assertThat(refused.getRequest()).isNull();

        MockHttpServletRequest withCookie = request("/");
        withCookie.setCookies(new Cookie("DW_SESSION", TOKEN));
        MockFilterChain passed = new MockFilterChain();
        run(filter, withCookie, passed);
        assertThat(passed.getRequest()).isNotNull();

        MockHttpServletRequest withHeader = request("/api/v1/info/status");
        withHeader.addHeader("X-DocWize-Token", TOKEN);
        MockFilterChain passed2 = new MockFilterChain();
        run(filter, withHeader, passed2);
        assertThat(passed2.getRequest()).isNotNull();
    }

    @Test
    void otherMachinesHostsAndSitesAreRefused() throws Exception {
        MockHttpServletRequest remote = request("/");
        remote.setRemoteAddr("192.168.1.20");
        remote.addHeader("X-DocWize-Token", TOKEN);
        assertThat(run(filter, remote, new MockFilterChain()).getStatus()).isEqualTo(403);

        MockHttpServletRequest rebinding = new MockHttpServletRequest("GET", "/");
        rebinding.setRemoteAddr("127.0.0.1");
        rebinding.setLocalPort(47816);
        rebinding.addHeader("Host", "evil.example:47816");
        rebinding.addHeader("X-DocWize-Token", TOKEN);
        assertThat(run(filter, rebinding, new MockFilterChain()).getStatus()).isEqualTo(403);

        MockHttpServletRequest crossSite = request("/api/v1/misc/compress-pdf");
        crossSite.addHeader("Origin", "https://evil.example");
        crossSite.addHeader("X-DocWize-Token", TOKEN);
        assertThat(run(filter, crossSite, new MockFilterChain()).getStatus()).isEqualTo(403);
    }
}
