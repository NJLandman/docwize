package stirling.software.SPDF.controller.api.security;

import java.awt.geom.Rectangle2D;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.text.PDFTextStripperByArea;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import stirling.software.SPDF.model.PDFText;
import stirling.software.SPDF.model.api.security.RedactExecuteRequest.ImageBox;
import stirling.software.common.util.ExceptionUtils;
import stirling.software.common.util.ExceptionUtils.ToolFailedException;

/**
 * DocWize: checks a redacted file after it is saved and before it is handed back.
 *
 * <p>It opens the saved output again, searches it with the same matcher the redaction used, and
 * looks for any text left inside each redacted box. If anything that should be gone can still be
 * read, the whole request fails, so a half-redacted file never reaches the user.
 */
@Slf4j
@Service
@RequiredArgsConstructor
class RedactionVerifier {

    private final TextRedactionService textRedactionService;

    /** One group of search terms, matched the way the redaction matched them. */
    record Terms(List<String> values, boolean regex, boolean wholeWord, boolean caseSensitive) {}

    void verify(File savedPdf, List<Terms> termGroups, List<ImageBox> boxes, List<Integer> wipedPages)
            throws ToolFailedException {
        TreeSet<Integer> leakPages = new TreeSet<>();
        try (PDDocument out = Loader.loadPDF(savedPdf)) {
            for (Terms group : termGroups) {
                if (group.values() == null || group.values().isEmpty()) {
                    continue;
                }
                Map<Integer, List<PDFText>> left =
                        textRedactionService.findTextToRedact(
                                out,
                                group.values().toArray(new String[0]),
                                group.regex(),
                                group.wholeWord(),
                                group.caseSensitive());
                left.forEach(
                        (page, hits) -> {
                            if (hits != null && !hits.isEmpty()) {
                                leakPages.add(page + 1);
                            }
                        });
            }
            if (boxes != null) {
                for (ImageBox box : boxes) {
                    if (textLeftInBox(out, box)) {
                        leakPages.add(box.pageIndex() + 1);
                    }
                }
            }
            if (wipedPages != null) {
                for (Integer pageNo : wipedPages) {
                    if (pageNo != null && pageHasText(out, pageNo - 1)) {
                        leakPages.add(pageNo);
                    }
                }
            }
        } catch (IOException e) {
            throw new ToolFailedException(
                    "DocWize could not reopen the redacted file to check it, so it was not saved.",
                    e,
                    ExceptionUtils.ErrorCode.REDACTION_UNVERIFIED.getCode());
        }
        if (!leakPages.isEmpty()) {
            String pages = String.join(", ", leakPages.stream().map(String::valueOf).toList());
            log.warn("[docwize] redaction check failed, text still readable on page(s) {}", pages);
            throw new ToolFailedException(
                    "DocWize stopped this redaction: text you asked to remove can still be read on"
                            + " page(s) "
                            + pages
                            + ". Nothing was saved. Try again with 'Convert PDF to image' switched"
                            + " on.",
                    null,
                    ExceptionUtils.ErrorCode.REDACTION_UNVERIFIED.getCode());
        }
    }

    /** An area on a page, measured from the top-left corner in PDF points (0-based page). */
    record TopLeftArea(int page, float x, float y, float width, float height) {}

    /**
     * Checks a file redacted in the screens (manual areas drawn on the page). Returns the 1-based
     * pages where text can still be read inside a redacted area; empty means the file is clean.
     */
    List<Integer> pagesWithTextInAreas(File savedPdf, List<TopLeftArea> areas) throws IOException {
        TreeSet<Integer> leakPages = new TreeSet<>();
        try (PDDocument out = Loader.loadPDF(savedPdf)) {
            for (TopLeftArea a : areas) {
                if (a == null || a.page() < 0 || a.page() >= out.getNumberOfPages()) {
                    continue;
                }
                Rectangle2D.Float area =
                        new Rectangle2D.Float(
                                a.x() + 0.5f,
                                a.y() + 0.5f,
                                Math.max(0, a.width() - 1f),
                                Math.max(0, a.height() - 1f));
                PDFTextStripperByArea stripper = new PDFTextStripperByArea();
                stripper.addRegion("area", area);
                stripper.extractRegions(out.getPage(a.page()));
                String text = stripper.getTextForRegion("area");
                if (text != null && !text.isBlank()) {
                    leakPages.add(a.page() + 1);
                }
            }
        }
        return new ArrayList<>(leakPages);
    }

    static List<Terms> listOf(Terms... groups) {
        return new ArrayList<>(List.of(groups));
    }

    /** Takes a 0-based page index (wipe requests number pages from 1). */
    private static boolean pageHasText(PDDocument doc, int pageIndex) throws IOException {
        if (pageIndex < 0 || pageIndex >= doc.getNumberOfPages()) {
            return false;
        }
        org.apache.pdfbox.text.PDFTextStripper stripper =
                new org.apache.pdfbox.text.PDFTextStripper();
        stripper.setStartPage(pageIndex + 1);
        stripper.setEndPage(pageIndex + 1);
        String text = stripper.getText(doc);
        return text != null && !text.isBlank();
    }

    private static boolean textLeftInBox(PDDocument doc, ImageBox box) throws IOException {
        if (box.pageIndex() < 0 || box.pageIndex() >= doc.getNumberOfPages()) {
            return false;
        }
        PDPage page = doc.getPage(box.pageIndex());
        float pageHeight = page.getCropBox().getHeight();
        float left = Math.min(box.x1(), box.x2());
        float right = Math.max(box.x1(), box.x2());
        float top = Math.max(box.y1(), box.y2());
        float bottom = Math.min(box.y1(), box.y2());
        // PDFTextStripperByArea measures from the top of the page; the box is in PDF user space
        // (from the bottom). Shrink by half a point so text touching the edge is not counted.
        Rectangle2D.Float area =
                new Rectangle2D.Float(
                        left + 0.5f,
                        pageHeight - top + 0.5f,
                        Math.max(0, right - left - 1f),
                        Math.max(0, top - bottom - 1f));
        PDFTextStripperByArea stripper = new PDFTextStripperByArea();
        stripper.addRegion("box", area);
        stripper.extractRegions(page);
        String text = stripper.getTextForRegion("box");
        return text != null && !text.isBlank();
    }
}
