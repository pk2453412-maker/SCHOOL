const ISBN_10_PATTERN = /^\d{9}[\dX]$/;
const ISBN_13_PATTERN = /^\d{13}$/;

export function normalizeIsbn(value: string): string {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidIsbn10(value: string): boolean {
  const isbn = normalizeIsbn(value);
  if (!ISBN_10_PATTERN.test(isbn)) return false;
  const checksum = Array.from(isbn).reduce((sum, character, index) => {
    const digit = character === "X" ? 10 : Number(character);
    return sum + digit * (10 - index);
  }, 0);
  return checksum % 11 === 0;
}

export function isValidIsbn13(value: string): boolean {
  const isbn = normalizeIsbn(value);
  if (!ISBN_13_PATTERN.test(isbn)) return false;
  const checksum = Array.from(isbn.slice(0, 12)).reduce(
    (sum, character, index) => sum + Number(character) * (index % 2 === 0 ? 1 : 3),
    0,
  );
  return (10 - (checksum % 10)) % 10 === Number(isbn[12]);
}

export function isValidIsbn(value: string): boolean {
  return isValidIsbn10(value) || isValidIsbn13(value);
}

export function formatBookCopyLabel(input: {
  title: string;
  accessionNumber: string;
  barcode: string;
}): { title: string; accessionNumber: string; barcode: string } {
  return {
    title: input.title.trim(),
    accessionNumber: input.accessionNumber.trim(),
    barcode: input.barcode.trim(),
  };
}
