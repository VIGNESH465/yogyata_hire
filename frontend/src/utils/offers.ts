import { Offer, OfferStatus, OfferStatusEvent } from '../types';
import { parseDateValue } from './dates';

/** Pending offers past their expiry date are treated as Expired without mutating stored data. */
export function getEffectiveOfferStatus(offer: Offer, now: Date = new Date()): OfferStatus {
  if (offer.status !== 'Pending') return offer.status;
  const expiry = parseDateValue(offer.expiresAt);
  if (!expiry) return offer.status;
  expiry.setHours(23, 59, 59, 999);
  return expiry.getTime() < now.getTime() ? 'Expired' : offer.status;
}

export function getOfferTimeline(offer: Offer, now: Date = new Date()): OfferStatusEvent[] {
  const events: OfferStatusEvent[] = offer.statusHistory?.length
    ? offer.statusHistory.map((event) => ({ ...event }))
    : [{ status: 'Pending', at: offer.sentAt, by: 'Recruiter' as const }];

  const effective = getEffectiveOfferStatus(offer, now);
  if (effective === 'Expired' && !events.some((event) => event.status === 'Expired')) {
    events.push({
      status: 'Expired',
      at: `${offer.expiresAt}T23:59:59`,
      by: 'System',
      note: 'The response window closed before the candidate responded.',
    });
  }

  return events.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

export function getOfferStatusCounts(offers: Offer[]): Record<OfferStatus, number> {
  const counts: Record<OfferStatus, number> = {
    Pending: 0,
    Accepted: 0,
    Declined: 0,
    Withdrawn: 0,
    Expired: 0,
  };
  for (const offer of offers) {
    counts[getEffectiveOfferStatus(offer)] += 1;
  }
  return counts;
}
