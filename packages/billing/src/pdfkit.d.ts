declare module "pdfkit" {
  interface PdfDocumentOptions {
    size?: string | readonly number[];
    margin?: number;
    info?: Record<string, string>;
  }

  interface PdfDocument {
    y: number;
    on(event: "data", listener: (chunk: Buffer) => void): this;
    on(event: "end", listener: () => void): this;
    on(event: "error", listener: (error: Error) => void): this;
    fontSize(size: number): this;
    fillColor(color: string): this;
    text(text: string, options?: Record<string, unknown>): this;
    text(text: string, x: number, y: number, options?: Record<string, unknown>): this;
    moveDown(lines?: number): this;
    moveTo(x: number, y: number): this;
    lineTo(x: number, y: number): this;
    strokeColor(color: string): this;
    stroke(): this;
    addPage(options?: PdfDocumentOptions): this;
    end(): void;
  }

  interface PdfDocumentConstructor {
    new (options?: PdfDocumentOptions): PdfDocument;
  }

  const PDFDocument: PdfDocumentConstructor;
  export default PDFDocument;
}
