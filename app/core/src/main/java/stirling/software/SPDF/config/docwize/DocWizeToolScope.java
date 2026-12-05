package stirling.software.SPDF.config.docwize;

import java.util.Set;
import java.util.TreeSet;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import stirling.software.SPDF.config.EndpointConfiguration;

/**
 * DocWize keeps only the jobs Nico approved: edit text and images, sign, fill and sign, redact,
 * compress and PDF to Word. Every other tool endpoint is switched off here, so the screens hide it
 * and the server refuses it. Add a name to {@link #KEEP} to bring a tool back.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DocWizeToolScope {

    /** Endpoint names (as used by EndpointConfiguration) that stay on. */
    public static final Set<String> KEEP =
            Set.of(
                    // viewing
                    "view-pdf",
                    "get-info-on-pdf",
                    // edit text and images (the PDF text editor)
                    "pdf-to-json",
                    "json-to-pdf",
                    // sign (runs in the window) and merging signatures into the page
                    "sign",
                    "add-image",
                    "flatten",
                    // fill and sign
                    "fill",
                    "fields",
                    "modify-fields",
                    "delete-fields",
                    // redact (redact-execute and verify-redaction are not in any group, so stay on)
                    "auto-redact",
                    // compress
                    "compress-pdf",
                    // PDF to Word
                    "pdf-to-word");

    /** Tool calls the approved screens make that sit outside the endpoint groups. */
    public static final Set<String> ALSO_NEEDED =
            Set.of(
                    "redact-execute",
                    "verify-redaction",
                    "prepare-pdf-session",
                    "restore-pdf-protection",
                    "fields-with-coordinates",
                    "add-fields",
                    "edit-fields");

    /** URL groups that hold PDF tools. Anything here outside the two lists is refused. */
    private static final Set<String> TOOL_GROUPS =
            Set.of(
                    "general",
                    "misc",
                    "security",
                    "convert",
                    "filter",
                    "form",
                    "analysis",
                    "pipeline",
                    "mobile-scanner");

    /**
     * Hard gate for the server: a tool URL is served only when its name is approved, even when the
     * endpoint is not in any group and so was never switched off above.
     */
    public static boolean isToolUriAllowed(String uri) {
        if (uri == null || !uri.startsWith("/api/v1/")) {
            return true;
        }
        String[] parts = uri.split("/");
        if (parts.length <= 4 || !TOOL_GROUPS.contains(parts[3])) {
            return true;
        }
        String key = EndpointConfiguration.endpointKeyForUri(uri);
        return key != null && (KEEP.contains(key) || ALSO_NEEDED.contains(key));
    }

    private final EndpointConfiguration endpointConfiguration;

    @PostConstruct
    void applyAtStart() {
        apply();
    }

    @EventListener(ApplicationReadyEvent.class)
    void applyWhenReady() {
        // Run again after the start-up checks, which may switch tools on.
        Set<String> off = apply();
        log.info("DocWize tools: {} kept, {} switched off", KEEP.size(), off.size());
    }

    Set<String> apply() {
        Set<String> off = new TreeSet<>();
        for (String endpoint : endpointConfiguration.getAllEndpoints()) {
            if (!KEEP.contains(endpoint)) {
                endpointConfiguration.disableEndpoint(endpoint);
                off.add(endpoint);
            }
        }
        return off;
    }
}
