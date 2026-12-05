import { describe, expect, test } from "vitest";
import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream, PDFName, PDFString, rgb } from "@cantoo/pdf-lib";
import { mergeSignaturesIntoPages } from "@editor/utils/signatureMerge";

/** A page with an "original" content stream and one locked signature stamp. */
async function signedPage(flags = 196, name = "sig-1", turn?: { epdfRotate: number; matrix?: number[] }) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 400]);
  page.drawRectangle({ x: 0, y: 0, width: 10, height: 10, color: rgb(1, 0, 0) });
  const ctx = doc.context;
  const appearance = ctx.register(
    ctx.stream("0 0 1 rg 0 0 120 50 re f", {
      Type: "XObject",
      Subtype: "Form",
      BBox: [0, 0, 120, 50],
      ...(turn?.matrix ? { Matrix: turn.matrix } : {}),
    }),
  );
  const stamp = ctx.register(
    ctx.obj({
      Type: "Annot",
      Subtype: "Stamp",
      NM: PDFString.of(name),
      Rect: [25, 320, 145, 370],
      F: flags,
      AP: { N: appearance },
      ...(turn ? { EPDFRotate: turn.epdfRotate } : {}),
    }),
  );
  page.node.set(PDFName.of("Annots"), ctx.obj([stamp]));
  return doc.save();
}

async function contentOf(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(0);
  const contents = page.node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((r) => doc.context.lookup(r)) : [contents];
  const text = streams
    .map((s) =>
      new TextDecoder().decode(
        s instanceof PDFRawStream
          ? decodePDFRawStream(s).decode()
          : (s as unknown as { getContents(): Uint8Array }).getContents(),
      ),
    )
    .join("\n");
  return { page, text };
}

describe("mergeSignaturesIntoPages", () => {
  test("draws the signature into the page and removes the stamp", async () => {
    const { bytes, merged } = await mergeSignaturesIntoPages(await signedPage(), new Set(["sig-1"]));
    expect(merged).toBe(1);
    const { page, text } = await contentOf(bytes);
    expect(page.node.Annots()?.size() ?? 0).toBe(0);
    // Original drawing kept, wrapped, then the signature painted at its spot.
    expect(text).toMatch(/^q\n/);
    expect(text).toContain("1 0 0 rg"); // the original red square
    expect(text).toMatch(/q 1 0 0 1 25 320 cm \/DWSig-?\d+ Do Q/);
  });

  test("leaves other stamps alone", async () => {
    const original = await signedPage(4, "someone-elses-stamp");
    const { merged } = await mergeSignaturesIntoPages(original, new Set(["sig-1"]));
    expect(merged).toBe(0);
  });

  test("merges a turned signature with its angle kept", async () => {
    // 90 degrees: the 120x50 box becomes 50x120, mapped onto a 50x120 Rect.
    const doc = await PDFDocument.load(await signedPage(196, "sig-1", { epdfRotate: 90, matrix: [0, 1, -1, 0, 0, 0] }));
    const annot = doc.getPage(0).node.Annots()!.lookup(0) as unknown as {
      set(k: PDFName, v: unknown): void;
    };
    annot.set(PDFName.of("Rect"), doc.context.obj([25, 250, 75, 370]));
    const { bytes, merged } = await mergeSignaturesIntoPages(await doc.save(), new Set(["sig-1"]));
    expect(merged).toBe(1);
    const { page, text } = await contentOf(bytes);
    expect(page.node.Annots()?.size() ?? 0).toBe(0);
    // Box after the matrix is x -50..0, y 0..120: scale 1, shift to 75,250.
    expect(text).toMatch(/q 1 0 0 1 75 250 cm \/DWSig-?\d+ Do Q/);
    expect(text).toContain("1 0 0 rg");
  });

  test("keeps the locked stamp when the angle is not in the appearance", async () => {
    const { merged } = await mergeSignaturesIntoPages(await signedPage(196, "sig-1", { epdfRotate: 30 }), new Set(["sig-1"]));
    expect(merged).toBe(0);
  });
});
