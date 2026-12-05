package stirling.software.SPDF.controller.api.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.File;
import java.nio.file.Path;
import java.util.List;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import stirling.software.common.util.ExceptionUtils.ToolFailedException;

/** DocWize: the after-save redaction check must catch text that is still readable. */
class RedactionVerifierTest {

    @TempDir Path tmp;

    private final RedactionVerifier verifier = new RedactionVerifier(new TextRedactionService());

    /** A4 page with "ID 8001015009087" at 72 pt from the left, baseline 100 pt from the top. */
    private File pdf(String name, boolean withText) throws Exception {
        File f = tmp.resolve(name).toFile();
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.A4);
            doc.addPage(page);
            if (withText) {
                try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                    cs.beginText();
                    cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                    cs.newLineAtOffset(72, PDRectangle.A4.getHeight() - 100);
                    cs.showText("ID 8001015009087");
                    cs.endText();
                }
            }
            doc.save(f);
        }
        return f;
    }

    private static List<RedactionVerifier.Terms> terms(String... values) {
        return List.of(new RedactionVerifier.Terms(List.of(values), false, false, true));
    }

    @Test
    void stopsWhenARedactedWordCanStillBeRead() throws Exception {
        File leaky = pdf("leaky.pdf", true);
        assertThatThrownBy(() -> verifier.verify(leaky, terms("8001015009087"), null, null))
                .isInstanceOf(ToolFailedException.class)
                .hasMessageContaining("page(s) 1");
    }

    @Test
    void passesWhenTheWordIsGone() throws Exception {
        File clean = pdf("clean.pdf", false);
        verifier.verify(clean, terms("8001015009087"), null, null);
    }

    @Test
    void stopsWhenAWipedPageStillHasText() throws Exception {
        File leaky = pdf("wipe.pdf", true);
        assertThatThrownBy(() -> verifier.verify(leaky, List.of(), null, List.of(1)))
                .isInstanceOf(ToolFailedException.class);
    }

    @Test
    void manualAreaWithTextIsReported() throws Exception {
        File leaky = pdf("area.pdf", true);
        // Box around the ID line (top-left origin, points).
        var area = new RedactionVerifier.TopLeftArea(0, 60, 85, 200, 20);
        assertThat(verifier.pagesWithTextInAreas(leaky, List.of(area))).containsExactly(1);
    }

    @Test
    void manualAreaAwayFromTextIsClean() throws Exception {
        File leaky = pdf("area2.pdf", true);
        var elsewhere = new RedactionVerifier.TopLeftArea(0, 60, 400, 200, 20);
        assertThat(verifier.pagesWithTextInAreas(leaky, List.of(elsewhere))).isEmpty();
    }
}
