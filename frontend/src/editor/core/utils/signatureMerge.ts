import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRef,
  PDFStream,
  PDFString,
  PDFHexString,
} from "@cantoo/pdf-lib";

/**
 * DocWize: merge saved signatures into the page.
 *
 * After signing, each signature is a locked stamp on top of the page. Here we
 * paint each stamp's own appearance into the page and remove the stamp, so the
 * signature becomes part of the page and can't be moved or lifted out.
 *
 * The page's existing content is never rewritten: the original streams are
 * wrapped in q ... Q and the signatures are drawn in a new stream after them.
 * A turned signature is merged with its angle (taken from the appearance
 * matrix); if the angle is not in the matrix, its locked stamp is kept.
 */

/** Flags DocWize sets on signature stamps: print, read-only, locked. */
const SIGNATURE_FLAGS = (1 << 2) | (1 << 6) | (1 << 7);

function numbers(arr: PDFArray | undefined, size: number): number[] | null {
  if (!arr || arr.size() < size) return null;
  const out: number[] = [];
  for (let i = 0; i < size; i++) {
    const n = arr.lookupMaybe(i, PDFNumber);
    if (!n) return null;
    out.push(n.asNumber());
  }
  return out;
}

function textOf(value: unknown): string | undefined {
  if (value instanceof PDFString || value instanceof PDFHexString) {
    return value.decodeText();
  }
  return undefined;
}

/** Bounding box of `bbox` after the form matrix [a b c d e f]. */
function transformBox(bbox: number[], m: number[]): number[] {
  const [x1, y1, x2, y2] = bbox;
  const pts = [
    [x1, y1],
    [x1, y2],
    [x2, y1],
    [x2, y2],
  ].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const fmt = (n: number) => (Number.isFinite(n) ? +n.toFixed(6) : 0).toString();

/**
 * Returns the new PDF bytes and how many signatures were merged. Stamps that
 * are not DocWize signatures (other ids, other flags) are left alone.
 */
export async function mergeSignaturesIntoPages(
  pdfBytes: ArrayBuffer | Uint8Array,
  signatureIds: ReadonlySet<string>,
): Promise<{ bytes: Uint8Array; merged: number }> {
  const doc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
  const ctx = doc.context;
  let merged = 0;

  for (const page of doc.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    const drawOps: string[] = [];
    const toRemove: PDFRef[] = [];

    for (let i = 0; i < annots.size(); i++) {
      const ref = annots.get(i);
      if (!(ref instanceof PDFRef)) continue;
      const annot = ctx.lookupMaybe(ref, PDFDict);
      if (!annot) continue;
      if (annot.get(PDFName.of("Subtype")) !== PDFName.of("Stamp")) continue;
      const flags = annot.lookupMaybe(PDFName.of("F"), PDFNumber)?.asNumber();
      if (flags !== SIGNATURE_FLAGS) continue;
      const name = textOf(annot.get(PDFName.of("NM")));
      if (name !== undefined && !signatureIds.has(name)) continue;

      const ap = annot.lookupMaybe(PDFName.of("AP"), PDFDict);
      const normalRef = ap?.get(PDFName.of("N"));
      if (!(normalRef instanceof PDFRef)) continue;
      const form = ctx.lookupMaybe(normalRef, PDFStream);
      if (!form) continue;
      const rect = numbers(annot.lookupMaybe(PDFName.of("Rect"), PDFArray), 4);
      const bbox = numbers(form.dict.lookupMaybe(PDFName.of("BBox"), PDFArray), 4);
      if (!rect || !bbox) continue;
      const matrix = numbers(form.dict.lookupMaybe(PDFName.of("Matrix"), PDFArray), 6) ?? [1, 0, 0, 1, 0, 0];

      // A signature turned in the editor carries its angle in /EPDFRotate and
      // in the appearance matrix. Merge it only when the matrix holds the
      // turn; otherwise drawing it would lose the angle, so keep the locked
      // stamp.
      const turn = (annot.lookupMaybe(PDFName.of("EPDFRotate"), PDFNumber)?.asNumber() ?? 0) % 360;
      const matrixTurns = Math.abs(matrix[1]) > 1e-6 || Math.abs(matrix[2]) > 1e-6;
      if (turn !== 0 && !matrixTurns) continue;

      // PDF 2.0, 12.5.5: map the transformed box onto the annotation rectangle.
      const [bx1, by1, bx2, by2] = transformBox(bbox, matrix);
      const [rx1, ry1, rx2, ry2] = [
        Math.min(rect[0], rect[2]),
        Math.min(rect[1], rect[3]),
        Math.max(rect[0], rect[2]),
        Math.max(rect[1], rect[3]),
      ];
      if (bx2 - bx1 <= 0 || by2 - by1 <= 0) continue;
      const sx = (rx2 - rx1) / (bx2 - bx1);
      const sy = (ry2 - ry1) / (by2 - by1);
      const tx = rx1 - bx1 * sx;
      const ty = ry1 - by1 * sy;

      // Make sure the appearance is a Form XObject the page can paint.
      form.dict.set(PDFName.of("Type"), PDFName.of("XObject"));
      form.dict.set(PDFName.of("Subtype"), PDFName.of("Form"));
      const xName = page.node.newXObject("DWSig", normalRef);
      drawOps.push(`q ${fmt(sx)} 0 0 ${fmt(sy)} ${fmt(tx)} ${fmt(ty)} cm ${xName.asString()} Do Q`);
      toRemove.push(ref);
    }

    if (drawOps.length === 0) continue;
    const start = ctx.register(ctx.stream("q\n"));
    const end = ctx.register(ctx.stream(`Q\n${drawOps.join("\n")}\n`));
    page.node.wrapContentStreams(start, end);
    for (const ref of toRemove) page.node.removeAnnot(ref);
    merged += toRemove.length;
  }

  if (merged === 0) {
    const original = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes);
    return { bytes: original, merged };
  }
  return { bytes: await doc.save({ useObjectStreams: false }), merged };
}
