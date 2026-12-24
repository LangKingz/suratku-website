import { createElement } from "react";
import { pdfName } from "./letters";
import { readSignature } from "./services";
import { ensureDraftBlocks, variables } from "./templates";
import type { Draft } from "./types";

async function loadPdfSignature(path: string) {
  if (!path) return undefined;
  try {
    const blob = path.startsWith("data:image/")
      ? await (await fetch(path)).blob()
      : await readSignature(path);
    // Convert supported uploads (including WebP) to the PNG format used by the PDF renderer.
    const bitmap = await createImageBitmap(blob);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas tidak tersedia.");
      context.drawImage(bitmap, 0, 0);
      const url = canvas.toDataURL("image/png");
      if (url === "data:,") throw new Error("Ukuran gambar tidak didukung.");
      return url;
    } finally {
      bitmap.close();
    }
  } catch (error) {
    throw new Error("Tanda tangan gagal dimuat untuk PDF.", { cause: error });
  }
}

export async function downloadLetterPdf(draft: Draft) {
  const [{ pdf }, { LetterPdfDocument }, signatureUrl] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/letter-pdf-document"),
    loadPdfSignature(draft.senderSnapshot?.signatureUrl ?? ""),
  ]);
  const { blocks, layoutConfig } = ensureDraftBlocks(draft);
  const letter = createElement(LetterPdfDocument, {
    blocks,
    layoutConfig,
    variables: variables(draft),
    attachments: draft.attachments,
    signatureUrl,
    signatureSizePx: layoutConfig.signatureHeightPx ?? 64,
    layoutStyle: draft.layoutStyle,
    language: draft.language,
  });
  const blob = await pdf(letter).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = pdfName(draft) + ".pdf";
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
