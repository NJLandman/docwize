package stirling.software.SPDF.config;

import static org.junit.jupiter.api.Assertions.assertFalse;

import org.junit.jupiter.api.Test;

import stirling.software.common.model.ApplicationProperties;

/**
 * DocWize: uploads from a phone are off for good (DocWize never listens beyond this computer), so
 * the upload filter has nothing to guard. The upstream tests for its limits were removed with the
 * feature.
 */
class MobileScannerUploadFilterTest {

    @Test
    void phoneUploadsStayOffEvenWhenTheSettingsFileAsks() {
        ApplicationProperties properties = new ApplicationProperties();
        properties.getSystem().setEnableMobileScanner(true);
        properties.getSystem().setEnableMobileSignature(true);
        assertFalse(properties.getSystem().isEnableMobileScanner());
        assertFalse(properties.getSystem().isEnableMobileSignature());
    }
}
