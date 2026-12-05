package stirling.software.SPDF.controller.api.security;

import java.awt.Color;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.PatternSyntaxException;
import java.util.stream.Collectors;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.InitBinder;
import org.springframework.web.bind.annotation.ModelAttribute;

import io.github.pixee.security.Filenames;
import io.swagger.v3.oas.annotations.Operation;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import stirling.software.SPDF.config.swagger.StandardPdfResponse;
import stirling.software.SPDF.model.PDFText;
import stirling.software.SPDF.model.api.security.RedactExecuteRequest;
import stirling.software.SPDF.model.api.security.RedactExecuteRequest.ImageBox;
import stirling.software.SPDF.model.api.security.RedactExecuteRequest.RedactStyle;
import stirling.software.SPDF.model.api.security.RedactExecuteRequest.TextRange;
import stirling.software.SPDF.model.api.security.RedactPdfRequest;
import stirling.software.common.annotations.AutoJobPostMapping;
import stirling.software.common.annotations.api.SecurityApi;
import stirling.software.common.enumeration.ResourceWeight;
import stirling.software.common.model.api.security.RedactionArea;
import stirling.software.common.model.tool.ToolFormat;
import stirling.software.common.model.tool.ToolIO;
import stirling.software.common.service.CustomPDFDocumentFactory;
import stirling.software.common.util.ExceptionUtils;
import stirling.software.common.util.ExceptionUtils.ToolFailedException;
import stirling.software.common.util.RegexPatternUtils;
import stirling.software.common.util.TempFile;
import stirling.software.common.util.TempFileManager;
import stirling.software.common.util.WebResponseUtils;
import stirling.software.common.util.propertyeditor.JsonListPropertyEditor;
import stirling.software.common.util.propertyeditor.JsonObjectPropertyEditor;
import stirling.software.jpdfium.PdfDocument;
import stirling.software.jpdfium.redact.PdfRedactor;
import stirling.software.jpdfium.redact.RedactOptions;
import stirling.software.jpdfium.redact.RedactResult;

import tools.jackson.core.type.TypeReference;

@SecurityApi
@Slf4j
@RequiredArgsConstructor
public class RedactController {

    private final CustomPDFDocumentFactory pdfDocumentFactory;
    private final TempFileManager tempFileManager;
    private final ManualRedactionService manualRedactionService;
    private final TextRedactionService textRedactionService;
    private final RedactExecuteService redactExecuteService;
    private final RedactionVerifier redactionVerifier;

    private String removeFileExtension(String filename) {
        return stirling.software.common.util.GeneralUtils.removeExtension(filename);
    }

    @InitBinder
    public void initBinder(WebDataBinder binder) {
        binder.registerCustomEditor(
                List.class,
                "redactions",
                new JsonListPropertyEditor<>(new TypeReference<List<RedactionArea>>() {}));
        binder.registerCustomEditor(
                List.class,
                "ranges",
                new JsonListPropertyEditor<>(new TypeReference<List<TextRange>>() {}));
        binder.registerCustomEditor(
                List.class,
                "imageBoxes",
                new JsonListPropertyEditor<>(new TypeReference<List<ImageBox>>() {}));
        binder.registerCustomEditor(
                RedactStyle.class, "style", new JsonObjectPropertyEditor<>(RedactStyle.class));
    }

    @AutoJobPostMapping(
            value = "/auto-redact",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
            resourceWeight = ResourceWeight.LARGE_WEIGHT)
    @StandardPdfResponse
    @ToolIO(produces = ToolFormat.PDF)
    @Operation(
            summary = "Redact text matching words or regex patterns",
            operationId = "redactPdfAuto",
            description =
                    "Removes matched page text and covers its location. Verification failures"
                            + " in native word/regex removal reject the request. Other native failures"
                            + " fall back to region content removal or rasterization."
                            + " convertPDFToImage=true rasterizes every output page.")
    public ResponseEntity<Resource> redactPdf(@ModelAttribute RedactPdfRequest request)
            throws ToolFailedException {
        if (request.getFileInput() == null || request.getFileInput().isEmpty()) {
            log.error("File input is null or empty");
            throw ExceptionUtils.createFileNullOrEmptyException();
        }

        String rawListOfText = request.getListOfText();
        if (rawListOfText == null || rawListOfText.trim().isEmpty()) {
            throw ExceptionUtils.createIllegalArgumentException(
                    "error.redaction.no.patterns", "No text patterns provided for redaction");
        }

        List<String> terms =
                Arrays.stream(rawListOfText.split("\n"))
                        .map(String::trim)
                        .filter(s -> !s.isEmpty() && s.length() <= 4096)
                        .collect(Collectors.toList());

        if (terms.isEmpty()) {
            throw ExceptionUtils.createIllegalArgumentException(
                    "error.redaction.no.patterns", "No text patterns provided for redaction");
        }

        boolean useRegex = Boolean.TRUE.equals(request.getUseRegex());
        boolean wholeWordSearchBool = Boolean.TRUE.equals(request.getWholeWordSearch());
        boolean caseSensitive = Boolean.TRUE.equals(request.getCaseSensitive());

        if (useRegex) {
            for (String term : terms) {
                try {
                    RegexPatternUtils.getInstance().getPattern(term);
                } catch (PatternSyntaxException e) {
                    // The error is logged, so it names the problem rather than the search term.
                    throw ExceptionUtils.createIllegalArgumentException(
                            "error.redaction.no.patterns",
                            "Invalid regex pattern: "
                                    + e.getDescription()
                                    + " near index "
                                    + e.getIndex());
                }
            }
        }

        String filename =
                removeFileExtension(
                                Objects.requireNonNull(
                                        Filenames.toSimpleFileName(
                                                request.getFileInput().getOriginalFilename())))
                        + ".pdf";

        Color redactColor = ManualRedactionService.decodeOrDefault(request.getRedactColor());
        int boxColorInt = redactColor.getRGB();

        try (PDDocument document = pdfDocumentFactory.load(request.getFileInput())) {
            if (document == null) {
                log.error("Failed to load PDF document");
                throw ExceptionUtils.createPdfCorruptedException(
                        "during redaction", new IOException("Failed to load PDF document"));
            }

            try (TempFile tempInput = tempFileManager.createManagedTempFile(".pdf")) {
                try {
                    request.getFileInput().transferTo(tempInput.getFile());
                } catch (Exception e) {
                    document.save(tempInput.getFile());
                }

                RedactOptions options =
                        RedactOptions.builder()
                                .addWords(terms)
                                .useRegex(useRegex)
                                .wholeWord(wholeWordSearchBool)
                                .caseSensitive(caseSensitive)
                                .boxColor(boxColorInt)
                                .padding(request.getCustomPadding())
                                .removeContent(true)
                                .convertToImage(Boolean.TRUE.equals(request.getConvertPDFToImage()))
                                .normalizeFonts(false)
                                .fixToUnicode(false)
                                .glyphAware(true)
                                .ligatureAware(true)
                                .bidiAware(true)
                                .graphemeSafe(true)
                                .sanitizeStructure(false) // WIP/Experimental API
                                .redactMetadata(true)
                                .build();

                TempFile tempOutput = tempFileManager.createManagedTempFile(".pdf");
                try {
                    try (PdfDocument checkDoc = PdfDocument.open(tempInput.getFile().toPath())) {
                        if (checkDoc.pageCount() <= 0) {
                            throw new IOException("Invalid or empty PDF document");
                        }
                    }

                    log.debug(
                            "Calling JPDFium PdfRedactor.redact in RedactController (terms={})",
                            terms);
                    RedactResult result = PdfRedactor.redact(tempInput.getFile().toPath(), options);
                    log.debug(
                            "JPDFium auto-redact complete (matches={})",
                            result != null ? result.totalMatches() : -1);
                    if (result == null) {
                        throw new IOException("JPDFium auto-redact returned null result");
                    }
                    try {
                        TextRedactionService.requireVerified(result.pageResults());
                        result.save(tempOutput.getFile().toPath());
                        redactionVerifier.verify(
                                tempOutput.getFile(),
                                RedactionVerifier.listOf(
                                        new RedactionVerifier.Terms(
                                                terms, useRegex, wholeWordSearchBool, caseSensitive)),
                                null,
                                null);
                        log.info(
                                "JPDFium auto-redact: {} matches processed into {}",
                                result.totalMatches(),
                                filename);
                        return withMatchCount(
                                WebResponseUtils.pdfFileToWebResponse(tempOutput, filename),
                                result.totalMatches());
                    } finally {
                        if (result.document() != null) {
                            result.document().close();
                        }
                    }
                } catch (ToolFailedException e) {
                    tempOutput.close();
                    throw e;
                } catch (Exception e) {
                    tempOutput.close();
                    TextRedactionService.rejectUnverifiable(e);
                    log.warn(
                            "JPDFium native redaction fell back to manual redaction service: {}",
                            e.getMessage());
                    Map<Integer, List<PDFText>> foundTexts =
                            textRedactionService.findTextToRedact(
                                    document,
                                    terms.toArray(new String[0]),
                                    useRegex,
                                    wholeWordSearchBool,
                                    caseSensitive);
                    TempFile finalized =
                            manualRedactionService.finalizeRedaction(
                                    document,
                                    foundTexts,
                                    request.getRedactColor(),
                                    request.getCustomPadding(),
                                    request.getConvertPDFToImage(),
                                    false);
                    int matches = foundTexts.values().stream().mapToInt(List::size).sum();
                    try {
                        redactionVerifier.verify(
                                finalized.getFile(),
                                RedactionVerifier.listOf(
                                        new RedactionVerifier.Terms(
                                                terms, useRegex, wholeWordSearchBool, caseSensitive)),
                                null,
                                null);
                    } catch (ToolFailedException verifyFailed) {
                        finalized.close();
                        throw verifyFailed;
                    }
                    return withMatchCount(
                            WebResponseUtils.pdfFileToWebResponse(finalized, filename), matches);
                }
            }
        } catch (IllegalArgumentException | ToolFailedException e) {
            throw e;
        } catch (Exception e) {
            log.error("Redaction operation failed: {}", e.getMessage(), e);
            throw new RuntimeException("Failed to perform PDF redaction: " + e.getMessage(), e);
        }
    }

    @AutoJobPostMapping(
            value = "/redact-execute",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
            resourceWeight = ResourceWeight.LARGE_WEIGHT)
    @StandardPdfResponse
    @ToolIO(produces = ToolFormat.PDF)
    @Operation(
            operationId = "redactExecute",
            summary = "Execute a unified redaction plan on a PDF",
            description =
                    "Redacts exact text, regex matches, anchored ranges, image regions and whole"
                            + " pages. AUTO removes covered page content, with per-page rasterization"
                            + " when needed. OVERLAY_ONLY skips removal for text/range/image boxes;"
                            + " whole-page wipes still remove page content. style.convertToImage=true"
                            + " or IMAGE_FINALIZE rasterizes every output page. Verification failures"
                            + " in native word/regex removal reject the request.")
    public ResponseEntity<Resource> executeRedaction(@ModelAttribute RedactExecuteRequest request)
            throws IOException {

        if (request.getFileInput() == null) {
            throw ExceptionUtils.createFileNullOrEmptyException();
        }

        String filename =
                removeFileExtension(
                                Objects.requireNonNull(
                                        Filenames.toSimpleFileName(
                                                request.getFileInput().getOriginalFilename())))
                        + ".pdf";

        // DocWize: a cover-only box leaves the text readable underneath, so it is not offered.
        if (request.getStyle() != null
                && RedactExecuteRequest.RedactionStrategy.OVERLAY_ONLY.equals(
                        request.getStyle().getStrategy())) {
            throw ExceptionUtils.createIllegalArgumentException(
                    "error.invalidArgument",
                    "Invalid argument: {0}",
                    "DocWize always removes redacted content; cover-only (OVERLAY_ONLY) is not"
                            + " available");
        }

        RedactExecuteService.Outcome outcome = redactExecuteService.executeWithOutcome(request);
        List<String> rangeEnds = new java.util.ArrayList<>();
        if (request.getRanges() != null) {
            for (TextRange range : request.getRanges()) {
                if (range.startString() != null && !range.startString().isBlank()) {
                    rangeEnds.add(range.startString().trim());
                }
                if (range.endString() != null && !range.endString().isBlank()) {
                    rangeEnds.add(range.endString().trim());
                }
            }
        }
        try {
            redactionVerifier.verify(
                    outcome.file().getFile(),
                    RedactionVerifier.listOf(
                            new RedactionVerifier.Terms(
                                    cleanList(request.getTextValues()), false, false, false),
                            new RedactionVerifier.Terms(
                                    cleanList(request.getRegexPatterns()), true, false, false),
                            new RedactionVerifier.Terms(rangeEnds, false, false, false)),
                    request.getImageBoxes(),
                    request.getWipePages());
        } catch (ToolFailedException verifyFailed) {
            outcome.file().close();
            throw verifyFailed;
        }
        ResponseEntity<Resource> response =
                WebResponseUtils.pdfFileToWebResponse(outcome.file(), filename);
        // Only a text-only plan can be judged by its match count.
        return outcome.textOnly() ? withMatchCount(response, outcome.textMatches()) : response;
    }

    private static List<String> cleanList(List<String> values) {
        if (values == null) {
            return List.of();
        }
        return values.stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    /**
     * DocWize: the screens redact drawn areas on this computer (in the PDF engine inside the
     * window) and then send the saved result here to be checked before it replaces the file.
     */
    @org.springframework.web.bind.annotation.PostMapping(
            value = "/verify-redaction",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(
            operationId = "verifyRedaction",
            summary = "Check that no text can be read inside redacted areas",
            description =
                    "areas is a JSON list of {page, x, y, width, height}: 0-based page, top-left"
                            + " origin, PDF points. Returns 200 when clean, 422 naming the pages"
                            + " where text is still readable.")
    public ResponseEntity<Map<String, Object>> verifyRedaction(
            @org.springframework.web.bind.annotation.RequestParam("fileInput")
                    org.springframework.web.multipart.MultipartFile fileInput,
            @org.springframework.web.bind.annotation.RequestParam("areas") String areasJson)
            throws IOException {
        List<RedactionVerifier.TopLeftArea> areas =
                tools.jackson.databind.json.JsonMapper.builder()
                        .build()
                        .readValue(
                                areasJson,
                                new TypeReference<List<RedactionVerifier.TopLeftArea>>() {});
        try (TempFile temp = tempFileManager.createManagedTempFile(".pdf")) {
            fileInput.transferTo(temp.getFile());
            List<Integer> pages = redactionVerifier.pagesWithTextInAreas(temp.getFile(), areas);
            if (pages.isEmpty()) {
                return ResponseEntity.ok(Map.of("ok", true, "checkedAreas", areas.size()));
            }
            String list = pages.stream().map(String::valueOf).collect(Collectors.joining(", "));
            return ResponseEntity.status(422)
                    .body(
                            Map.of(
                                    "ok",
                                    false,
                                    "pages",
                                    pages,
                                    "message",
                                    "DocWize stopped this save: text inside a redacted area can"
                                            + " still be read on page(s) "
                                            + list
                                            + ". The file was not changed."));
        }
    }

    /** How many matches were redacted; callers can tell "nothing matched" from success. */
    static final String MATCHES_HEADER = "X-Stirling-Redaction-Matches";

    private static <T> ResponseEntity<T> withMatchCount(ResponseEntity<T> response, long matches) {
        return ResponseEntity.status(response.getStatusCode())
                .headers(
                        h -> {
                            h.addAll(response.getHeaders());
                            h.set(MATCHES_HEADER, Long.toString(matches));
                        })
                .body(response.getBody());
    }
}
