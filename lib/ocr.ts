"use client";
/** Client-side OCR (Tesseract.js, free, no API key). Language data is fetched from the jsDelivr CDN on first use. */
export async function ocrImage(file: File, onProgress: (pct: number) => void): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m) => m.status === "recognizing text" && onProgress(Math.round(m.progress * 100)),
  });
  try {
    const { data } = await worker.recognize(file);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
