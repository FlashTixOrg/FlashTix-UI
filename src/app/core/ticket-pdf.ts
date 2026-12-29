import { jsPDF } from 'jspdf';
import type { BookingResponse, EventDetail } from './models';
import { MadPipe, WhenPipe } from '../ui/format';

export function downloadTicketPdf(
  booking: BookingResponse,
  number: number,
  qr: ArrayBuffer,
  event?: EventDetail,
): void {
  const width = 600;
  const margin = 36;
  const contentWidth = width - margin * 2;
  const canvas = document.createElement('canvas');
  const lines = [
    ['Date and time', new WhenPipe().transform(event?.eventDate ?? booking.eventDate)],
    ['Location', [event?.venue, event?.city ?? booking.eventCity].filter(Boolean).join(', ')],
    ['Ticket category', booking.categoryName ?? booking.category ?? 'General admission'],
    ['Seat', booking.seats[number - 1] ?? 'General admission'],
    ['Booking reference', String(booking.id)],
    ['Ticket price', new MadPipe().transform(booking.totalAmount / booking.quantity)],
  ].filter(([, value]) => value);
  const height = 220 + lines.length * 59;

  // Browser text rendering preserves accents and supports right-to-left event names.
  const scale = 3;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Could not prepare the ticket for printing.');
  }
  context.scale(scale, scale);
  context.fillStyle = '#fcf8ef';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#101b35';
  context.fillRect(0, 0, width, 161);
  context.fillStyle = '#f4cd70';
  context.fillRect(0, 161, width, 3);
  context.font = 'bold 19px sans-serif';
  context.fillText('FlashTix', margin, 42);
  context.fillStyle = '#ffffff';
  context.font = 'bold 30px sans-serif';
  context.fillText(booking.eventTitle, margin, 99, contentWidth);
  context.font = '16px sans-serif';
  context.fillText(`Confirmed booking · Ticket ${number} of ${booking.quantity}`, margin, 132);

  lines.forEach(([label, value], index) => {
    const top = 188 + index * 59;
    context.fillStyle = '#654555';
    context.font = 'bold 12px sans-serif';
    context.fillText(label, margin, top);
    context.fillStyle = '#2d1926';
    context.font = '18px sans-serif';
    context.fillText(value, margin, top + 24, contentWidth);
  });

  context.fillStyle = '#654555';
  context.font = '12px sans-serif';
  context.fillText('Show this QR code at the entrance.', margin, height - 24);

  const pdf = new jsPDF({ compress: true });
  pdf.setProperties({ title: `FlashTix · Booking ${booking.id} · Ticket ${number}` });
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 12, 12, 186, (186 * height) / width);
  const qrSize = 58;
  pdf.addImage(new Uint8Array(qr), 'PNG', (210 - qrSize) / 2, 18 + (186 * height) / width, qrSize, qrSize);
  pdf.save(`flashtix-${booking.id}-ticket-${number}.pdf`);
}
