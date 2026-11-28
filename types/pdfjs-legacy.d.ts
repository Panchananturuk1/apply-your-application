declare module 'pdfjs-dist/legacy/build/pdf.mjs' {
  export const GlobalWorkerOptions: { workerSrc: string };
  export function getDocument(src: unknown): { promise: Promise<PdfDocument> };
  export interface PdfDocument {
    numPages: number;
    getPage(index: number): Promise<PdfPage>;
  }
  export interface PdfPage {
    getTextContent(): Promise<{ items: Array<{ str?: string }> }>;
  }
}
