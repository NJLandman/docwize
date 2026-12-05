package stirling.software.SPDF.config;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@ExtendWith(MockitoExtension.class)
class EndpointInterceptorTest {

    @Mock private EndpointConfiguration endpointConfiguration;
    @Mock private HttpServletRequest request;
    @Mock private HttpServletResponse response;

    private EndpointInterceptor interceptor;

    @BeforeEach
    void setUp() {
        interceptor = new EndpointInterceptor(endpointConfiguration);
    }

    @Test
    void preHandleAllowsEnabledEndpoint() throws Exception {
        when(request.getRequestURI()).thenReturn("/api/v1/misc/compress-pdf");
        when(endpointConfiguration.isEndpointEnabledForUri("/api/v1/misc/compress-pdf"))
                .thenReturn(true);
        assertTrue(interceptor.preHandle(request, response, new Object()));
    }

    @Test
    void preHandleBlocksDisabledEndpoint() throws Exception {
        when(request.getRequestURI()).thenReturn("/api/v1/misc/compress-pdf");
        when(endpointConfiguration.isEndpointEnabledForUri("/api/v1/misc/compress-pdf"))
                .thenReturn(false);
        assertFalse(interceptor.preHandle(request, response, new Object()));
        verify(response).sendError(HttpServletResponse.SC_FORBIDDEN, "This endpoint is disabled");
    }

    @Test
    void preHandleBlocksPercentEncodedDisabledEndpoint() throws Exception {
        when(request.getRequestURI()).thenReturn("/api/v1/convert/pdf/wor%64");
        when(endpointConfiguration.isEndpointEnabledForUri("/api/v1/convert/pdf/word"))
                .thenReturn(false);
        assertFalse(interceptor.preHandle(request, response, new Object()));
        verify(response).sendError(HttpServletResponse.SC_FORBIDDEN, "This endpoint is disabled");
    }

    @Test
    void preHandleChecksPathRelativeToContextPath() throws Exception {
        when(request.getContextPath()).thenReturn("/pdf");
        when(request.getRequestURI()).thenReturn("/pdf/api/v1/security/auto-redact");
        when(endpointConfiguration.isEndpointEnabledForUri("/api/v1/security/auto-redact"))
                .thenReturn(false);
        assertFalse(interceptor.preHandle(request, response, new Object()));
        verify(response).sendError(HttpServletResponse.SC_FORBIDDEN, "This endpoint is disabled");
    }

    @Test
    void preHandleRefusesToolOutsideDocWize() throws Exception {
        when(request.getRequestURI()).thenReturn("/api/v1/general/merge-pdfs");
        assertFalse(interceptor.preHandle(request, response, new Object()));
        verify(response)
                .sendError(HttpServletResponse.SC_FORBIDDEN, "This tool is not part of DocWize");
        verifyNoInteractions(endpointConfiguration);
    }

    @Test
    void preHandleRejectsMalformedEscape() throws Exception {
        when(request.getRequestURI()).thenReturn("/api/v1/general/rotate-pdf%zz");
        assertFalse(interceptor.preHandle(request, response, new Object()));
        verify(response).sendError(HttpServletResponse.SC_BAD_REQUEST);
        verifyNoInteractions(endpointConfiguration);
    }
}
