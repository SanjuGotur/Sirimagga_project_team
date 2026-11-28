import { formatINR } from '../data/demoData';
import type { CartItem } from '../types';
import { resolveImageUrl } from './media';

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = dw / Math.max(1, dh);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth) {
      lines[maxLines - 1] = `${last.slice(0, Math.max(1, last.length - 4))}...`;
    }
  }
  return lines;
}

export async function generateOrderConfirmationBlob(
  items: Pick<CartItem, 'productCode' | 'title' | 'color' | 'quantity' | 'unitPrice' | 'image'>[],
  totalAmount: number,
  orderNumber?: string
): Promise<Blob> {
  const cardWidth = 820;
  const headerHeight = 96;
  const rowHeight = 148;
  const rowGap = 14;
  const paddingX = 28;
  const paddingY = 24;
  const footerHeight = 92;

  const contentHeight =
    items.length * rowHeight + Math.max(0, items.length - 1) * rowGap;
  const cardHeight = headerHeight + paddingY * 2 + contentHeight + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = cardWidth;
  canvas.height = cardHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // Card Background
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, cardWidth, cardHeight);

  // Outer Gold Frame
  ctx.strokeStyle = '#B18A4A';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, cardWidth - 3, cardHeight - 3);

  // Maroon Header
  ctx.fillStyle = '#651D2D';
  ctx.fillRect(0, 0, cardWidth, headerHeight);

  ctx.fillStyle = '#F5EFE4';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText('SIRIMAGGA', paddingX, 44);

  ctx.fillStyle = '#E8D5B5';
  ctx.font = '15px system-ui, -apple-system, sans-serif';
  ctx.fillText('Authentic Karnataka Handloom Sarees · Order Confirmation', paddingX, 72);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#F5EFE4';
  ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(orderNumber ? `Order ${orderNumber}` : 'WhatsApp Inquiry', cardWidth - paddingX, 42);
  ctx.fillStyle = '#E8D5B5';
  ctx.font = '14px system-ui, -apple-system, sans-serif';
  ctx.fillText('+91 63611 01720', cardWidth - paddingX, 68);
  ctx.textAlign = 'left';

  // Load all item images upfront
  const loadedImages = await Promise.all(
    items.map(async (item) => {
      try {
        return await loadImageElement(resolveImageUrl(item.image));
      } catch {
        return null;
      }
    })
  );

  // Render Each Saree Row
  items.forEach((item, idx) => {
    const rowY = headerHeight + paddingY + idx * (rowHeight + rowGap);
    const rowW = cardWidth - paddingX * 2;

    // Row surface
    drawRoundedRect(ctx, paddingX, rowY, rowW, rowHeight, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = 'rgba(177, 138, 74, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Saree Thumbnail
    const imgSize = 116;
    const imgX = paddingX + 16;
    const imgY = rowY + (rowHeight - imgSize) / 2;

    ctx.save();
    drawRoundedRect(ctx, imgX, imgY, imgSize, imgSize, 8);
    ctx.clip();
    const loadedImg = loadedImages[idx];
    if (loadedImg) {
      drawCoverImage(ctx, loadedImg, imgX, imgY, imgSize, imgSize);
    } else {
      ctx.fillStyle = '#EFE7D6';
      ctx.fillRect(imgX, imgY, imgSize, imgSize);
    }
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, imgX, imgY, imgSize, imgSize, 8);
    ctx.strokeStyle = 'rgba(177, 138, 74, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Item Text Details
    const textX = imgX + imgSize + 20;
    const textMaxW = rowW - (imgSize + 52);

    ctx.fillStyle = '#6A5A4E';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`Product ID: ${item.productCode}`, textX, rowY + 34);

    ctx.fillStyle = '#332821';
    ctx.font = 'bold 19px Georgia, serif';
    const titleLines = wrapTextLines(ctx, item.title, textMaxW, 2);
    titleLines.forEach((line, lineIdx) => {
      ctx.fillText(line, textX, rowY + 62 + lineIdx * 24);
    });

    const metaY = rowY + (titleLines.length > 1 ? 112 : 94);
    ctx.fillStyle = '#6A5A4E';
    ctx.font = '14px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Colour: ${item.color}  ·  Qty: ${item.quantity}`, textX, metaY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#651D2D';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      formatINR(item.unitPrice * item.quantity),
      paddingX + rowW - 18,
      rowY + rowHeight - 24
    );
    ctx.textAlign = 'left';
  });

  // Footer Summary Bar
  const footerY = cardHeight - footerHeight;
  ctx.fillStyle = '#EFE7D6';
  ctx.fillRect(3, footerY, cardWidth - 6, footerHeight - 3);
  ctx.strokeStyle = 'rgba(177, 138, 74, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, footerY);
  ctx.lineTo(cardWidth, footerY);
  ctx.stroke();

  ctx.fillStyle = '#332821';
  ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Selected Sarees: ${items.reduce((sum, i) => sum + i.quantity, 0)}`,
    paddingX,
    footerY + 42
  );
  ctx.fillStyle = '#6A5A4E';
  ctx.font = '13px system-ui, -apple-system, sans-serif';
  ctx.fillText('Bagalkot District · Inspected & Brand-Tagged', paddingX, footerY + 66);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#6A5A4E';
  ctx.font = '14px system-ui, -apple-system, sans-serif';
  ctx.fillText('Total Amount', cardWidth - paddingX, footerY + 34);
  ctx.fillStyle = '#651D2D';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatINR(totalAmount), cardWidth - paddingX, footerY + 66);
  ctx.textAlign = 'left';

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to export confirmation card image'));
      },
      'image/png',
      1
    );
  });
}

export async function copyOrderCardToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export function downloadBlobAsFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function canShareFilesInBrowser(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  );
}

export async function shareOrderCardWithImage(
  blob: Blob,
  textMessage: string,
  orderNumber?: string
): Promise<'shared' | 'unsupported' | 'cancelled'> {
  if (!canShareFilesInBrowser()) return 'unsupported';
  const file = new File(
    [blob],
    orderNumber ? `SIRIMAGGA-${orderNumber}.png` : 'SIRIMAGGA-Order.png',
    { type: 'image/png' }
  );
  const shareData: ShareData = {
    title: 'SIRIMAGGA Order Confirmation',
    text: textMessage,
    files: [file],
  };
  if (!navigator.canShare(shareData)) {
    return 'unsupported';
  }
  try {
    await navigator.share(shareData);
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}
