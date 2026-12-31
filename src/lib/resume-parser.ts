export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
]);

export interface ParsedResumeFile {
  rawText: string;
  mimeType: string;
  needsMultimodalFallback: boolean;
  pdfInline?: { base64: string; mimeType: string };
}

export async function parseResumeBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<ParsedResumeFile> {
  if (buffer.byteLength === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (buffer.byteLength > MAX_RESUME_BYTES) {
    throw new Error("Resume file must be 5 MB or smaller.");
  }

  const lowerName = fileName.toLowerCase();
  const inferredMime =
    ALLOWED_MIME_TYPES.has(mimeType)
      ? mimeType
      : lowerName.endsWith(".pdf")
        ? "application/pdf"
        : lowerName.endsWith(".docx")
          ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          : lowerName.endsWith(".txt") || lowerName.endsWith(".md")
            ? "text/plain"
            : "";

  if (!inferredMime) {
    throw new Error("Unsupported file format. Please upload a PDF, DOCX, TXT, or MD file.");
  }

  if (inferredMime === "application/pdf") {
    try {
      // Import internal parser entry to avoid pdf-parse's debug fixture read in index.js
      const pdfParseModule = (await import("pdf-parse/lib/pdf-parse.js")) as {
        default?: (dataBuffer: Buffer) => Promise<{ text: string }>;
      };
      const pdfParseFn =
        pdfParseModule.default ?? (pdfParseModule as unknown as (b: Buffer) => Promise<{ text: string }>);
      const parsed = await pdfParseFn(buffer);
      const cleaned = (parsed.text ?? "").replace(/\u0000/g, "").trim();
      const needsMultimodalFallback = cleaned.length < 120;
      return {
        rawText: cleaned,
        mimeType: inferredMime,
        needsMultimodalFallback,
        pdfInline: needsMultimodalFallback
          ? { base64: buffer.toString("base64"), mimeType: "application/pdf" }
          : undefined,
      };
    } catch {
      // Fallback to Gemini multimodal parsing if text extraction fails on a scanned/unusual PDF
      return {
        rawText: "",
        mimeType: inferredMime,
        needsMultimodalFallback: true,
        pdfInline: { base64: buffer.toString("base64"), mimeType: "application/pdf" },
      };
    }
  }

  if (
    inferredMime ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    const cleaned = (result.value ?? "").replace(/\u0000/g, "").trim();
    if (!cleaned) {
      throw new Error("Could not extract text from this DOCX file.");
    }
    return {
      rawText: cleaned,
      mimeType: inferredMime,
      needsMultimodalFallback: false,
    };
  }

  const cleaned = buffer.toString("utf8").replace(/\u0000/g, "").trim();
  if (!cleaned) {
    throw new Error("Text file appears to be empty.");
  }
  return {
    rawText: cleaned,
    mimeType: inferredMime,
    needsMultimodalFallback: false,
  };
}
