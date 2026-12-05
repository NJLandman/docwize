package stirling.software.SPDF.config.docwize;

import java.io.IOException;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Locale;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import lombok.extern.slf4j.Slf4j;

/**
 * DocWize local guard. The DocWize window is the only client allowed to talk to this server.
 *
 * <ul>
 *   <li>Only loopback connections are served, whatever the bind address says.
 *   <li>The Host header must be 127.0.0.1 or localhost (blocks DNS rebinding).
 *   <li>A cross-site Origin is refused, so a web page in another browser can't call the API.
 *   <li>Every request must carry the per-session secret, either as the {@code X-DocWize-Token}
 *       header or as the HttpOnly, SameSite=Strict cookie set by {@code /__docwize/start?t=...}.
 * </ul>
 *
 * The DocWize shell creates a fresh random secret on every launch and passes it in the {@code
 * DOCWIZE_SESSION_TOKEN} environment variable. Without it, the server makes its own random secret
 * that nobody knows, so nothing can use it.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@Slf4j
public class LocalSessionGuardFilter implements Filter {

    static final String HEADER = "X-DocWize-Token";
    static final String COOKIE = "DW_SESSION";
    static final String START_PATH = "/__docwize/start";

    private final byte[] token;

    public LocalSessionGuardFilter() {
        this(System.getenv("DOCWIZE_SESSION_TOKEN"));
    }

    LocalSessionGuardFilter(String configured) {
        String value = configured;
        if (value == null || value.length() < 32) {
            byte[] random = new byte[32];
            new SecureRandom().nextBytes(random);
            value = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
            log.warn(
                    "DOCWIZE_SESSION_TOKEN is missing or too short; using an unknown random secret."
                            + " Only the DocWize window can open this server.");
        }
        this.token = value.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain)
            throws IOException, ServletException {
        HttpServletRequest request = (HttpServletRequest) req;
        HttpServletResponse response = (HttpServletResponse) res;

        if (!isLoopback(request.getRemoteAddr())) {
            deny(response, "not local");
            return;
        }
        int port = request.getLocalPort();
        if (!hostAllowed(request.getHeader("Host"), port)) {
            deny(response, "bad host");
            return;
        }
        String origin = request.getHeader("Origin");
        if (origin != null && !originAllowed(origin, port)) {
            deny(response, "bad origin");
            return;
        }

        String path = request.getRequestURI();
        if (START_PATH.equals(path)) {
            if (matches(request.getParameter("t"))) {
                Cookie cookie = new Cookie(COOKIE, new String(token, StandardCharsets.UTF_8));
                cookie.setHttpOnly(true);
                cookie.setPath("/");
                cookie.setAttribute("SameSite", "Strict");
                response.addCookie(cookie);
                response.setHeader("Cache-Control", "no-store");
                // Not a 302: the window arrives here from its own start page (another
                // site), and a SameSite=Strict cookie is not sent on a redirect that
                // started on another site. Moving on from this page is same-site.
                response.setContentType("text/html;charset=UTF-8");
                response.getWriter()
                        .write(
                                "<!doctype html><meta charset=\"utf-8\">"
                                        + "<meta http-equiv=\"refresh\" content=\"0;url=/\">"
                                        + "<title>DocWize</title>");
            } else {
                deny(response, "bad start token");
            }
            return;
        }

        if (matches(request.getHeader(HEADER)) || matches(cookieValue(request))) {
            chain.doFilter(req, res);
            return;
        }
        deny(response, "no session");
    }

    private boolean matches(String candidate) {
        if (candidate == null) {
            return false;
        }
        return MessageDigest.isEqual(token, candidate.getBytes(StandardCharsets.UTF_8));
    }

    private static String cookieValue(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie c : cookies) {
            if (COOKIE.equals(c.getName())) {
                return c.getValue();
            }
        }
        return null;
    }

    static boolean isLoopback(String addr) {
        if (addr == null) {
            return false;
        }
        try {
            return InetAddress.getByName(addr).isLoopbackAddress();
        } catch (Exception e) {
            return false;
        }
    }

    static boolean hostAllowed(String host, int port) {
        if (host == null) {
            return false;
        }
        String h = host.toLowerCase(Locale.ROOT);
        return h.equals("127.0.0.1:" + port) || h.equals("localhost:" + port);
    }

    static boolean originAllowed(String origin, int port) {
        String o = origin.toLowerCase(Locale.ROOT);
        return o.equals("http://127.0.0.1:" + port) || o.equals("http://localhost:" + port);
    }

    private static void deny(HttpServletResponse response, String why) throws IOException {
        log.debug("DocWize guard refused a request: {}", why);
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("text/plain;charset=UTF-8");
        response.getWriter().write("DocWize: this page only opens inside the DocWize app.");
    }
}
