import axios, { AxiosError } from 'axios';
import type {
  ApiResponse,
  Cause,
  CauseDetail,
  CheckoutSession,
  DonationStatusInfo,
  EventDetail,
  EventItem,
  GalleryItem,
  Organization,
  Project,
  ProjectDetail,
  SubmissionResult,
  SuccessStory,
  Testimonial,
} from '@/types';

export const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export const http = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
});

/** Normalised API error with optional per-field messages from server-side validation. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

http.interceptors.response.use(
  (r) => r,
  (err: AxiosError<{ message?: string; details?: { fields?: Record<string, string> } }>) => {
    if (err.response) {
      const d = err.response.data;
      return Promise.reject(new ApiError(d?.message ?? 'Something went wrong. Please try again.', err.response.status, d?.details?.fields ?? {}));
    }
    return Promise.reject(new ApiError('We could not reach the server. Please check your connection and try again.', 0));
  },
);

const get = async <T>(url: string, params?: Record<string, unknown>) => (await http.get<ApiResponse<T>>(url, { params })).data;
const post = async <T>(url: string, body: unknown) => (await http.post<ApiResponse<T>>(url, body)).data;

export interface PageSectionContent {
  key: string;
  title: string | null;
  subtitle: string | null;
  body: string | null;
  image: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  isPublished: boolean;
}

export const api = {
  organization: () => get<Organization>('/organization'),
  /** CMS sections for a page. `preview` includes unpublished sections for signed-in admins. */
  page: (page: string, preview = false) =>
    get<{ page: string; preview: boolean; sections: PageSectionContent[] }>(`/pages/${page}`, preview ? { preview: 1 } : undefined),

  causes: (params?: { category?: string; search?: string; featured?: boolean; limit?: number }) => get<Cause[]>('/causes', params),
  cause: (id: string) => get<CauseDetail>(`/causes/${encodeURIComponent(id)}`),

  projects: (params?: { status?: string; cause?: string; featured?: boolean; search?: string; limit?: number }) =>
    get<Project[]>('/projects', params),
  project: (id: string) => get<ProjectDetail>(`/projects/${encodeURIComponent(id)}`),

  events: (params?: { when?: 'upcoming' | 'past' | 'all'; limit?: number }) => get<EventItem[]>('/events', params),
  event: (id: string) => get<EventDetail>(`/events/${encodeURIComponent(id)}`),
  registerForEvent: (id: string, body: unknown) => post<SubmissionResult>(`/events/${encodeURIComponent(id)}/register`, body),

  gallery: (params?: { category?: string; type?: 'IMAGE' | 'VIDEO'; limit?: number }) => get<GalleryItem[]>('/gallery', params),
  testimonials: (limit?: number) => get<Testimonial[]>('/testimonials', { limit }),
  successStories: (limit?: number) => get<SuccessStory[]>('/success-stories', { limit }),

  // Donations — the browser never sends a payment status; it only relays Razorpay's checkout response.
  createDonationOrder: (body: unknown) => post<CheckoutSession>('/donations/create-order', body),
  verifyPayment: (body: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
    post<{ donationReference: string; accessToken: string; status: string }>('/donations/verify-payment', body),
  donationStatus: (ref: string, token: string) => get<DonationStatusInfo>(`/donations/status/${encodeURIComponent(ref)}`, { token }),
  resumeCheckout: (ref: string, token: string) => post<CheckoutSession>(`/donations/${encodeURIComponent(ref)}/checkout`, { token }),
  receiptPdfUrl: (ref: string, token: string) => `${API_BASE}/api/donations/receipt/${encodeURIComponent(ref)}?token=${encodeURIComponent(token)}`,

  volunteer: (body: unknown) => post<SubmissionResult>('/volunteers', body),
  contact: (body: unknown) => post<SubmissionResult>('/contact', body),
  newsletter: (body: unknown) => post<null>('/newsletter', body),
  unsubscribe: (token: string) => post<null>('/newsletter/unsubscribe', { token }),
};
