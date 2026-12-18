'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Temporarily redirects WhatsApp Inbox route to Leads CRM until WhatsApp API setup is enabled.
 */
export default function TourInboxRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/tour/leads');
  }, [router]);

  return null;
}
