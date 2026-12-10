import {
  PDFDocument,
  PageSizes,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import QRCode from "qrcode";

export type CertificatePdfInput = {
  institutionName: string;
  recipientName: string;
  rollNumber: string;
  courseTitle: string;
  issueDate: string;
  certificateCode: string;
  siteUrl: string;
};

type FittedText = {
  fontSize: number;
  lines: string[];
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const NAVY = rgb(0.08, 0.17, 0.35);
const SLATE = rgb(0.28, 0.33, 0.42);
const INK = rgb(0.08, 0.1, 0.16);
const RULE_COLOR = rgb(0.75, 0.79, 0.86);

function formatIssueDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return isoDate;
  }
  const year = match[1];
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = MONTHS[monthIndex];
  if (!monthName || Number.isNaN(day)) {
    return isoDate;
  }
  return `${day} ${monthName} ${year}`;
}

function breakLongWord(
  word: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const chunks: string[] = [];
  let current = "";

  for (const char of word) {
    const candidate = current + char;
    if (current.length > 0 && font.widthOfTextAtSize(candidate, fontSize) > maxWidth) {
      chunks.push(current);
      current = char;
    } else {
      current = candidate;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [""];
  }

  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      currentLine = candidate;
      continue;
    }

    if (currentLine) {
      lines.push(currentLine);
      currentLine = "";
    }

    if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
      currentLine = word;
    } else {
      const chunks = breakLongWord(word, font, fontSize, maxWidth);
      for (let i = 0; i < chunks.length - 1; i += 1) {
        lines.push(chunks[i]);
      }
      currentLine = chunks[chunks.length - 1] ?? "";
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

function fitText(
  text: string,
  font: PDFFont,
  maxWidth: number,
  maxFontSize: number,
  minFontSize: number
): FittedText {
  const normalized = text.trim().replace(/\s+/g, " ");

  for (let size = maxFontSize; size >= minFontSize; size -= 0.5) {
    if (font.widthOfTextAtSize(normalized, size) <= maxWidth) {
      return { fontSize: size, lines: [normalized] };
    }
  }

  return {
    fontSize: minFontSize,
    lines: wrapText(normalized, font, minFontSize, maxWidth),
  };
}

function drawCenteredLines(
  page: PDFPage,
  fitted: FittedText,
  font: PDFFont,
  pageWidth: number,
  startY: number,
  lineHeightMultiplier: number,
  color: RGB
): number {
  const lineHeight = fitted.fontSize * lineHeightMultiplier;
  let y = startY;

  for (const line of fitted.lines) {
    const textWidth = font.widthOfTextAtSize(line, fitted.fontSize);
    const x = (pageWidth - textWidth) / 2;
    page.drawText(line, {
      x,
      y,
      size: fitted.fontSize,
      font,
      color,
    });
    y -= lineHeight;
  }

  return y;
}

function drawLeftLines(
  page: PDFPage,
  fitted: FittedText,
  font: PDFFont,
  x: number,
  startY: number,
  lineHeightMultiplier: number,
  color: RGB
): number {
  const lineHeight = fitted.fontSize * lineHeightMultiplier;
  let y = startY;

  for (const line of fitted.lines) {
    page.drawText(line, {
      x,
      y,
      size: fitted.fontSize,
      font,
      color,
    });
    y -= lineHeight;
  }

  return y;
}

export async function buildCertificatePdf(
  input: CertificatePdfInput
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  pdfDoc.setTitle(`Certificate of Completion - ${input.recipientName}`);
  pdfDoc.setAuthor(input.institutionName);
  pdfDoc.setSubject(input.certificateCode);
  pdfDoc.setKeywords(["veridoc", input.certificateCode]);

  const pageWidth = PageSizes.A4[1];
  const pageHeight = PageSizes.A4[0];
  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const timesItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const timesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

  page.drawRectangle({
    x: 24,
    y: 24,
    width: pageWidth - 48,
    height: pageHeight - 48,
    borderColor: NAVY,
    borderWidth: 2.5,
  });

  page.drawRectangle({
    x: 32,
    y: 32,
    width: pageWidth - 64,
    height: pageHeight - 64,
    borderColor: NAVY,
    borderWidth: 0.75,
  });

  const contentMaxWidth = pageWidth - 140;
  let cursorY = pageHeight - 76;

  const institutionFitted = fitText(
    input.institutionName.toUpperCase(),
    helveticaBold,
    contentMaxWidth,
    14,
    10
  );
  cursorY = drawCenteredLines(
    page,
    institutionFitted,
    helveticaBold,
    pageWidth,
    cursorY,
    1.3,
    NAVY
  );

  cursorY -= 16;

  const headingText = "Certificate of Completion";
  const headingFitted = fitText(headingText, timesBold, contentMaxWidth, 32, 24);
  cursorY = drawCenteredLines(
    page,
    headingFitted,
    timesBold,
    pageWidth,
    cursorY,
    1.25,
    NAVY
  );

  const ruleWidth = 220;
  page.drawLine({
    start: { x: (pageWidth - ruleWidth) / 2, y: cursorY + 4 },
    end: { x: (pageWidth + ruleWidth) / 2, y: cursorY + 4 },
    thickness: 1,
    color: RULE_COLOR,
  });

  cursorY -= 22;

  const certifyFitted = fitText(
    "This is to certify that",
    timesItalic,
    contentMaxWidth,
    15,
    12
  );
  cursorY = drawCenteredLines(
    page,
    certifyFitted,
    timesItalic,
    pageWidth,
    cursorY,
    1.3,
    SLATE
  );

  cursorY -= 14;

  const recipientFitted = fitText(
    input.recipientName,
    timesBold,
    contentMaxWidth,
    34,
    16
  );
  cursorY = drawCenteredLines(
    page,
    recipientFitted,
    timesBold,
    pageWidth,
    cursorY,
    1.22,
    INK
  );

  cursorY -= 12;

  const completedFitted = fitText(
    "has successfully completed",
    timesItalic,
    contentMaxWidth,
    15,
    12
  );
  cursorY = drawCenteredLines(
    page,
    completedFitted,
    timesItalic,
    pageWidth,
    cursorY,
    1.3,
    SLATE
  );

  cursorY -= 14;

  const courseFitted = fitText(
    input.courseTitle,
    helveticaBold,
    contentMaxWidth,
    20,
    12
  );
  cursorY = drawCenteredLines(
    page,
    courseFitted,
    helveticaBold,
    pageWidth,
    cursorY,
    1.28,
    NAVY
  );

  cursorY -= 14;

  const formattedDate = formatIssueDate(input.issueDate);
  const dateFitted = fitText(
    `Issued on ${formattedDate}`,
    helvetica,
    contentMaxWidth,
    12,
    10
  );
  drawCenteredLines(
    page,
    dateFitted,
    helvetica,
    pageWidth,
    cursorY,
    1.3,
    SLATE
  );

  const qrSize = 86;
  const qrX = pageWidth - 56 - qrSize;
  const qrY = 64;
  const verifyUrl = `${input.siteUrl.replace(/\/+$/, "")}/verify?code=${encodeURIComponent(
    input.certificateCode
  )}`;

  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    type: "png",
    width: 256,
    margin: 1,
    errorCorrectionLevel: "M",
  });
  const qrImage = await pdfDoc.embedPng(qrBuffer);

  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  const caption = "Scan to verify";
  const captionSize = 8.5;
  const captionWidth = helvetica.widthOfTextAtSize(caption, captionSize);
  page.drawText(caption, {
    x: qrX + (qrSize - captionWidth) / 2,
    y: qrY - 13,
    size: captionSize,
    font: helvetica,
    color: SLATE,
  });

  const footerLeftX = 56;
  const footerMaxWidth = qrX - footerLeftX - 24;

  const rollFitted = fitText(
    `Roll Number: ${input.rollNumber}`,
    helvetica,
    footerMaxWidth,
    10,
    8
  );
  const nextFooterY = drawLeftLines(
    page,
    rollFitted,
    helvetica,
    footerLeftX,
    92,
    1.3,
    SLATE
  );

  const codeFitted = fitText(
    `Certificate ID: ${input.certificateCode}`,
    helveticaBold,
    footerMaxWidth,
    10,
    8
  );
  drawLeftLines(
    page,
    codeFitted,
    helveticaBold,
    footerLeftX,
    Math.min(nextFooterY - 4, 70),
    1.3,
    NAVY
  );

  return pdfDoc.save();
}
