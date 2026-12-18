import { TourItinerary, TourItineraryVersion } from './tourTypes';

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
