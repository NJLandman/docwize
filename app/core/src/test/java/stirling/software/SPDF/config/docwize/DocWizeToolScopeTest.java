package stirling.software.SPDF.config.docwize;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class DocWizeToolScopeTest {

    @Test
    void approvedToolsPass() {
        assertTrue(DocWizeToolScope.isToolUriAllowed("/api/v1/misc/compress-pdf"));
        assertTrue(DocWizeToolScope.isToolUriAllowed("/api/v1/convert/pdf/word"));
        assertTrue(DocWizeToolScope.isToolUriAllowed("/api/v1/security/auto-redact"));
        assertTrue(DocWizeToolScope.isToolUriAllowed("/api/v1/security/redact-execute"));
        assertTrue(DocWizeToolScope.isToolUriAllowed("/api/v1/form/fill"));
        assertTrue(DocWizeToolScope.isToolUriAllowed("/api/v1/misc/add-image"));
    }

    @Test
    void otherToolsAreRefused() {
        assertFalse(DocWizeToolScope.isToolUriAllowed("/api/v1/general/merge-pdfs"));
        assertFalse(DocWizeToolScope.isToolUriAllowed("/api/v1/misc/ocr-pdf"));
        assertFalse(DocWizeToolScope.isToolUriAllowed("/api/v1/convert/pdf/img"));
        assertFalse(DocWizeToolScope.isToolUriAllowed("/api/v1/security/cert-sign"));
        assertFalse(DocWizeToolScope.isToolUriAllowed("/api/v1/mobile-scanner/create-session/x"));
    }

    @Test
    void appPlumbingIsNotATool() {
        assertTrue(DocWizeToolScope.isToolUriAllowed("/api/v1/config/app-config"));
        assertTrue(DocWizeToolScope.isToolUriAllowed("/"));
    }
}
