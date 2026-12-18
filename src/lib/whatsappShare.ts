import { TourBooking, TourItinerary, TourItineraryVersion, TourVoucher } from './tourTypes';

/**
 * Normalize Indian or international phone numbers into digits suitable for wa.me links.
 * 10-digit Indian numbers automatically receive the "91" country prefix.
 */
export function formatWhatsAppPhone(rawPhone?: string | null): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

/**
 * Build a WhatsApp wa.me URL pre-filled with the complete day-wise itinerary,
 * customer-facing price (no internal cost/margin), and shareable web quote link.
 */
export function buildItineraryWhatsAppUrl({
  phone,
  clientName,
  itinerary,
  version,
  origin,
}: {
  phone?: string | null;
  clientName?: string | null;
  itinerary: Pick<TourItinerary, 'title' | 'nights' | 'daysCount' | 'code'>;
  version: Pick<
    TourItineraryVersion,
    | 'versionNumber'
    | 'shareToken'
    | 'paxAdults'
    | 'paxChildren'
    | 'pricingMode'
    | 'sellingPriceTotal'
    | 'sellingPricePerPerson'
    | 'days'
  >;
  origin?: string;
}): string {
  const base =
    origin || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  const quoteLink = `${base}/quote/${version.shareToken}`;
  const dayLines = (version.days || [])
    .map((d) => `Day ${d.dayNumber}: ${d.title}${d.mealsIncluded ? ` (${d.mealsIncluded})` : ''}`)
    .join('\n');

  const lines = [
    `Namaste ${clientName || 'Guest'},`,
    '',
    `Here is your customized itinerary from *Sharma Tours & Travels*:`,
    `*${itinerary.title}* (${itinerary.nights} Nights / ${itinerary.daysCount} Days)`,
    `Quote: V${version.versionNumber} | Travelers: ${version.paxAdults} Adults${
      version.paxChildren ? `, ${version.paxChildren} Children` : ''
    }`,
    '',
    dayLines ? `*Day-wise Plan:*\n${dayLines}` : '',
    '',
    `*Total Package Price:* INR ${Number(version.sellingPriceTotal || 0).toLocaleString('en-IN')} (${
      version.pricingMode === 'per_group'
        ? 'Group Total'
        : `INR ${Number(version.sellingPricePerPerson || 0).toLocaleString('en-IN')} / person`
    })`,
    '',
    `View full itinerary & approve online:`,
    quoteLink,
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));

  const encoded = encodeURIComponent(lines.join('\n'));
  const waPhone = formatWhatsAppPhone(phone);
  return waPhone ? `https://wa.me/${waPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Build a quick WhatsApp greeting URL when a lead does not have a quote yet.
 */
export function buildLeadGreetingWhatsAppUrl({
  phone,
  clientName,
  packageName,
}: {
  phone?: string | null;
  clientName?: string | null;
  packageName?: string | null;
}): string {
  const waPhone = formatWhatsAppPhone(phone);
  const text = `Namaste ${clientName || 'Guest'}, thank you for contacting *Sharma Tours & Travels*${
    packageName ? ` regarding *${packageName}*` : ''
  }. Please share your travel dates and number of travelers so we can send your itinerary.`;
  const encoded = encodeURIComponent(text);
  return waPhone ? `https://wa.me/${waPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Build a WhatsApp wa.me URL for sending Cab / Bus / Hotel / Guide pickup and driver details to the client.
 */
export function buildVoucherClientWhatsAppUrl({
  booking,
  voucher,
}: {
  booking: Pick<TourBooking, 'bookingNumber' | 'title' | 'travelStartDate' | 'customerId'>;
  voucher: TourVoucher;
}): string {
  const clientName = booking.customerId?.name || 'Guest';
  const waPhone = formatWhatsAppPhone(booking.customerId?.phone);
  const serviceDate = voucher.serviceDateFrom || booking.travelStartDate;
  const formattedDate = serviceDate ? new Date(serviceDate).toLocaleDateString('en-IN') : '-';

  const lines = [
    `Namaste ${clientName},`,
    '',
    `Here are your *${voucher.serviceType.toUpperCase()}* confirmation & dispatch details from *Sharma Tours & Travels*:`,
    `*Booking:* ${booking.bookingNumber} · ${booking.title}`,
    `*Voucher:* ${voucher.voucherNumber} (${voucher.serviceTitle})`,
    `*Date:* ${formattedDate}`,
    ...(voucher.serviceType === 'hotel'
      ? [
          voucher.hotelName ? `*Hotel:* ${voucher.hotelName}` : '',
          voucher.roomCategory ? `*Room / Meal:* ${voucher.roomCategory}${voucher.mealPlan ? ` (${voucher.mealPlan})` : ''}` : '',
          voucher.pickupPoint ? `*Hotel Address / Check-in Point:* ${voucher.pickupPoint}` : '',
        ]
      : [
          voucher.pickupPoint ? `*Pickup / Reporting Point & Time:* ${voucher.pickupPoint}` : '',
          voucher.vehicleNumber ? `*Vehicle / Bus No.:* ${voucher.vehicleNumber}` : '',
          voucher.driverName ? `*Driver / Coordinator:* ${voucher.driverName}` : '',
          voucher.driverPhone ? `*Driver Contact:* ${voucher.driverPhone}` : '',
        ]),
    voucher.confirmationRef ? `*Confirmation Ref:* ${voucher.confirmationRef}` : '',
    voucher.specialInstructions ? `*Instructions:* ${voucher.specialInstructions}` : '',
    '',
    `Please reach 15 mins before reporting time. Have a pleasant journey!`,
  ].filter((line, idx, arr) => Boolean(line) || (line === '' && arr[idx - 1] !== ''));

  const encoded = encodeURIComponent(lines.join('\n'));
  return waPhone ? `https://wa.me/${waPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Build a WhatsApp wa.me URL for sending client pickup & duty details directly to the assigned Driver.
 */
export function buildVoucherDriverWhatsAppUrl({
  booking,
  voucher,
}: {
  booking: Pick<TourBooking, 'bookingNumber' | 'title' | 'travelStartDate' | 'paxAdults' | 'paxChildren' | 'customerId'>;
  voucher: TourVoucher;
}): string {
  const waPhone = formatWhatsAppPhone(voucher.driverPhone);
  const serviceDate = voucher.serviceDateFrom || booking.travelStartDate;
  const formattedDate = serviceDate ? new Date(serviceDate).toLocaleDateString('en-IN') : '-';
  const totalPax = (booking.paxAdults || 0) + (booking.paxChildren || 0);

  const lines = [
    `Namaste ${voucher.driverName || 'Driver Ji'},`,
    '',
    `*Duty Dispatch — Sharma Tours & Travels*`,
    `*Booking:* ${booking.bookingNumber} · ${booking.title}`,
    `*Date:* ${formattedDate}`,
    `*Client Name:* ${booking.customerId?.name || 'Guest'} (${totalPax} Pax)`,
    `*Client Phone:* ${booking.customerId?.phone || '-'}`,
    voucher.pickupPoint ? `*Pickup Point & Time:* ${voucher.pickupPoint}` : '',
    voucher.vehicleNumber ? `*Vehicle No.:* ${voucher.vehicleNumber}` : '',
    voucher.specialInstructions ? `*Instructions:* ${voucher.specialInstructions}` : '',
    '',
    `Please coordinate with the client 30 mins prior to pickup.`,
  ].filter((line, idx, arr) => Boolean(line) || (line === '' && arr[idx - 1] !== ''));

  const encoded = encodeURIComponent(lines.join('\n'));
  return waPhone ? `https://wa.me/${waPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
