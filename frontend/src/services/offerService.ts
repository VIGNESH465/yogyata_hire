import { apiClient } from './api';
import type {
  EmploymentType,
  OfferResponse,
  OfferStatusApi,
  PaginatedResponse,
} from '../types/api';

export const offerService = {
  create: (payload: {
    application_id: string;
    job_title: string;
    compensation_amount: number;
    compensation_currency?: string;
    compensation_period?: string;
    bonus_details?: string;
    employment_type: EmploymentType;
    work_location?: string;
    start_date: string;
    expires_at: string;
    terms?: string;
    send_immediately?: boolean;
  }) => apiClient.post<OfferResponse>('/offers', payload),

  listRecruiter: (params?: {
    status?: OfferStatusApi;
    job_id?: string;
    page?: number;
    page_size?: number;
  }) => apiClient.get<PaginatedResponse<OfferResponse>>('/offers/manage', { params }),

  listMyOffers: (params?: { status?: OfferStatusApi; page?: number; page_size?: number }) =>
    apiClient.get<PaginatedResponse<OfferResponse>>('/offers/me', { params }),

  getOffer: (offerId: string) => apiClient.get<OfferResponse>(`/offers/${offerId}`),

  updateDraft: (
    offerId: string,
    payload: Partial<{
      job_title: string;
      compensation_amount: number;
      compensation_currency: string;
      compensation_period: string;
      bonus_details: string;
      employment_type: EmploymentType;
      work_location: string;
      start_date: string;
      expires_at: string;
      terms: string;
    }>,
  ) => apiClient.patch<OfferResponse>(`/offers/${offerId}`, payload),

  sendOffer: (offerId: string) => apiClient.post<OfferResponse>(`/offers/${offerId}/send`),

  withdrawOffer: (offerId: string, note?: string) =>
    apiClient.post<OfferResponse>(`/offers/${offerId}/withdraw`, {
      note: note?.trim() || undefined,
    }),

  acceptOffer: (offerId: string, note?: string) =>
    apiClient.post<OfferResponse>(`/offers/${offerId}/accept`, {
      note: note?.trim() || undefined,
    }),

  declineOffer: (offerId: string, note?: string) =>
    apiClient.post<OfferResponse>(`/offers/${offerId}/decline`, {
      note: note?.trim() || undefined,
    }),
};
