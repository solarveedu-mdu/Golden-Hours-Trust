export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ImpactStat {
  key: string;
  label: string;
  value: number;
  suffix?: string;
}
export interface ImpactStats {
  verified: boolean;
  note?: string;
  items: ImpactStat[];
}
export interface ImpactArea {
  key: string;
  title: string;
  metric: string;
  /** null until the figures are verified by an admin */
  value: number | null;
  photo: string;
}
export interface ImpactAreas {
  verified: boolean;
  areas: ImpactArea[];
}

export interface TeamMember {
  id: number;
  name: string;
  role: string;
  bio: string | null;
  photoUrl: string | null;
  isFounder: boolean;
  isPlaceholder: boolean;
  /** About-page group: The Team / Board of Directors / Trainers / District Coordinators. */
  section?: 'LEADERSHIP' | 'BOARD' | 'TRAINER' | 'COORDINATOR';
  socialLinks?: Partial<Record<'instagram' | 'linkedin' | 'facebook' | 'x', string | null>>;
}

export interface Organization {
  name: string;
  tagline: string | null;
  shortDescription: string;
  about: string;
  story: string | null;
  mission: string;
  vision: string;
  coreValues: { title: string; description: string }[];
  timeline: { year: string; title: string; description: string }[];
  foundedYear: number | null;
  registration: { type: string | null; number: string | null; verified: boolean };
  taxExemption: { verified: boolean; details: string | null };
  contact: {
    email: string | null;
    phone: string | null;
    whatsapp: string | null;
    address: string | null;
    hasAddress: boolean;
    latitude: number | null;
    longitude: number | null;
  };
  socialLinks: Partial<Record<'facebook' | 'instagram' | 'x' | 'youtube' | 'linkedin', string>>;
  logoUrl: string | null;
  /** Red certification strip above the navbar; null when switched off in the admin. */
  topBar?: { text: string; items: { label: string; value: string }[] } | null;
  team: TeamMember[];
  /** Server-enforced donation limits (INR). */
  donationLimits?: { min: number; max: number; currency: string };
  /** Razorpay key mode of the API ("test" = no real money moves). */
  paymentMode?: 'test' | 'live';
  /** false while the server has no Razorpay API keys. */
  paymentsAvailable?: boolean;
  /** Admin-managed SEO overrides keyed by path. */
  seo?: Record<string, { title: string; description: string; ogImage: string | null; noindex: boolean }>;
  settings: {
    impact_stats?: ImpactStats;
    impact_areas?: ImpactAreas;
    donation_presets?: number[];
    /** Managed in Admin → Settings. */
    donation_purposes?: string[];
    branding?: { showNameWithLogo: boolean };
    /** “Our Events” carousel — Admin → Events → Our Events showcase. */
    events_showcase?: EventsShowcase;
    [key: string]: unknown;
  };
}

export interface Cause {
  id: number;
  slug: string;
  title: string;
  category: string;
  icon: string;
  shortDescription: string;
  coverImage: string;
  isFeatured: boolean;
}
export interface CauseDetail extends Cause {
  description: string;
  objectives: string[];
  activities: string[];
  relatedProjects: Project[];
  successStories: SuccessStory[];
}

export type ProjectStatus = 'UPCOMING' | 'ACTIVE' | 'COMPLETED';
export interface Project {
  id: number;
  slug: string;
  title: string;
  summary: string;
  location: string;
  image: string;
  startDate: string | null;
  endDate: string | null;
  budget: number | null;
  currency: string;
  /** null when not published (e.g. unverified sample content) */
  progress: number | null;
  beneficiaries: number | null;
  status: ProjectStatus;
  isFeatured: boolean;
  isSample: boolean;
  cause: { slug: string; title: string } | null;
}
export interface ProjectDetail extends Project {
  description: string;
  gallery: GalleryItem[];
  related: Project[];
}

export interface EventItem {
  id: number;
  slug: string;
  title: string;
  summary: string;
  image: string;
  startDate: string;
  endDate: string | null;
  location: string;
  venue: string | null;
  capacity: number | null;
  spotsLeft: number | null;
  isPast: boolean;
  registrationOpen: boolean;
  isSample: boolean;
}
export interface EventDetail extends EventItem {
  description: string;
  gallery: GalleryItem[];
}

export interface GalleryItem {
  id: number;
  title: string;
  description: string | null;
  alt: string;
  type: 'IMAGE' | 'VIDEO';
  category: string;
  url: string;
  thumbnailUrl: string | null;
  width: number | null;
  height: number | null;
  isSample: boolean;
}

export interface Testimonial {
  id: number;
  quote: string;
  name: string | null;
  isAnonymous: boolean;
  role: string | null;
  location: string | null;
  photoUrl: string | null;
  isSample: boolean;
}

export interface SuccessStory {
  id: number;
  slug: string;
  title: string;
  beneficiaryName: string | null;
  isAnonymous: boolean;
  location: string | null;
  summary: string;
  story: string;
  photoUrl: string | null;
  cause: { slug: string; title: string } | null;
  isSample: boolean;
}

/** Payment lifecycle — set only by the server from verified Razorpay data. */
export type DonationStatus = 'PENDING' | 'CREATED' | 'AUTHORIZED' | 'CAPTURED' | 'FAILED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';

/** What the server returns to open Razorpay Checkout for one donation (order created server-side). */
export interface CheckoutSession {
  donationReference: string;
  /** Lets this browser read the donation status / receipt. */
  accessToken: string;
  status: DonationStatus;
  mode: 'test' | 'live';
  keyId: string;
  orderId: string;
  amount: number; // paise
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
}

export interface DonationStatusInfo {
  donationReference: string;
  status: DonationStatus;
  mode: 'test' | 'live';
  isTestPayment: boolean;
  organizationName: string;
  amount: number;
  amountRefunded: number;
  currency: string;
  purpose: string;
  cause?: { slug: string; title: string } | null;
  createdAt: string;
  failureReason: string | null;
  canRetry: boolean;
  gatewayChecked: boolean;
  // Present only once Razorpay has confirmed the capture:
  donorName?: string;
  donorEmail?: string;
  paymentId?: string | null;
  paymentMethod?: string | null;
  capturedAt?: string | null;
  receiptNumber?: string | null;
  receiptAvailable?: boolean;
  taxExemption?: { verified: boolean };
}

export interface SubmissionResult {
  referenceId: string;
}

export interface EventsShowcase {
  enabled: boolean;
  eyebrow: string;
  title: string;
  /** auto = event cover photos + gallery images; custom = `slides`. */
  source: 'auto' | 'custom';
  slides: { image: string; title: string; link: string }[];
}
