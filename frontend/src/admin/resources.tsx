import { FadeImg } from '@/components/ui/Img';
import { Users } from 'lucide-react';
import { imageUrl } from '@/utils';
import type { Column } from './components/DataTable';
import type { FieldDef } from './components/ResourceForm';
import { fmtDate, fmtINR, Pill } from './components/ui';
import type { Lookups, ResourceDef } from './pages/ResourcePage';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = { id: number } & Record<string, any>;

const thumb = (src?: string | null) =>
  src ? <FadeImg src={imageUrl(src, 160)} alt="" loading="lazy" className="h-11 w-16 shrink-0 rounded-lg object-cover" /> : <span className="h-11 w-16 shrink-0 rounded-lg bg-cream" />;

const titleCell = (img: string, sub?: (r: Row) => React.ReactNode): Column<Row> => ({
  key: 'title',
  header: 'Title',
  sortKey: 'title',
  mobile: 'title',
  cell: (r) => (
    <div className="flex min-w-0 items-center gap-3">
      {thumb(r[img])}
      <div className="min-w-0">
        <p className="truncate font-semibold text-forest">{r.title}</p>
        {sub && <p className="truncate text-xs text-muted">{sub(r)}</p>}
      </div>
      {r.isSample && <Pill value="SAMPLE" />}
    </div>
  ),
});

const opts = (items: { id: number; title: string }[]) => items.map((i) => ({ value: String(i.id), label: i.title }));
const enumOpts = (...v: string[]) => v.map((x) => ({ value: x, label: x.charAt(0) + x.slice(1).toLowerCase().replace(/_/g, ' ') }));
const publishedFilter = { key: 'isPublished', label: 'Visibility', options: [{ value: 'true', label: 'Published' }, { value: 'false', label: 'Hidden' }] };
export const TEAM_SECTION_OPTIONS = [
  { value: 'LEADERSHIP', label: 'The Team (leaders)' },
  { value: 'BOARD', label: 'Board of Directors' },
  { value: 'TRAINER', label: 'Trainers' },
  { value: 'COORDINATOR', label: 'District Coordinators' },
];

export const ICONS = ['GraduationCap', 'HeartPulse', 'Utensils', 'Sparkles', 'Baby', 'Leaf', 'Users', 'Heart'];

// ───────── Causes ─────────
export const causesDef: ResourceDef<Row> = {
  key: 'causes',
  endpoint: '/causes',
  title: 'Causes',
  singular: 'Cause',
  description: 'Focus areas shown on the homepage and Causes page.',
  defaultSort: { sort: 'sortOrder', order: 'asc' },
  reorderable: true,
  toggle: { field: 'isActive', label: 'Active' },
  viewUrl: (r) => `/causes/${r.slug}`,
  columns: [
    titleCell('coverImage', (r) => r.category),
    { key: 'featured', header: 'Featured', cell: (r) => (r.isFeatured ? 'Yes' : '—'), mobile: 'meta' },
    { key: 'updated', header: 'Updated', sortKey: 'updatedAt', cell: (r) => fmtDate(r.updatedAt), mobile: 'meta' },
  ],
  defaults: { isActive: true, isFeatured: false, icon: 'Heart', sortOrder: 0 },
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'category', label: 'Category', type: 'text', required: true, hint: 'Used for filtering, e.g. Education' },
    { name: 'slug', label: 'URL slug', type: 'text', hint: 'Leave empty to generate from the title' },
    { name: 'icon', label: 'Icon', type: 'select', required: true, options: ICONS.map((i) => ({ value: i, label: i })) },
    { name: 'shortDescription', label: 'Short description', type: 'textarea', required: true, rows: 2 },
    { name: 'description', label: 'Full description', type: 'textarea', required: true, rows: 6 },
    { name: 'objectives', label: 'Objectives', type: 'list' },
    { name: 'activities', label: 'Activities', type: 'list' },
    { name: 'coverImage', label: 'Cover image', type: 'image', required: true },
    { name: 'isFeatured', label: 'Featured on homepage', type: 'switch' },
    { name: 'isActive', label: 'Active (visible)', type: 'switch' },
    { name: 'sortOrder', label: 'Sort order', type: 'number', min: 0 },
  ],
};

// ───────── Projects ─────────
export const projectsDef: ResourceDef<Row> = {
  key: 'projects',
  endpoint: '/projects',
  title: 'Projects',
  singular: 'Project',
  description: 'Active, upcoming and completed projects.',
  defaultSort: { sort: 'updatedAt', order: 'desc' },
  toggle: { field: 'isPublished', label: 'Published' },
  viewUrl: (r) => `/projects/${r.slug}`,
  filters: [{ key: 'status', label: 'Status', options: enumOpts('ACTIVE', 'UPCOMING', 'COMPLETED') }, publishedFilter],
  columns: [
    titleCell('image', (r) => r.location),
    { key: 'status', header: 'Status', sortKey: 'status', cell: (r) => <Pill value={r.status} />, mobile: 'meta' },
    { key: 'progress', header: 'Progress', sortKey: 'progress', mobile: 'meta', cell: (r) => (
      <div className="flex items-center gap-2"><div className="h-1.5 w-16 overflow-hidden rounded-full bg-cream"><div className="h-full bg-gold" style={{ width: `${r.progress}%` }} /></div><span className="text-xs">{r.progress}%</span></div>
    ) },
    { key: 'cause', header: 'Cause', cell: (r) => r.cause?.title ?? '—', mobile: 'meta' },
  ],
  defaults: { status: 'UPCOMING', progress: 0, isPublished: true, isFeatured: false, isSample: false },
  fields: (l: Lookups): FieldDef[] => [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'slug', label: 'URL slug', type: 'text', hint: 'Leave empty to generate' },
    { name: 'status', label: 'Status', type: 'select', required: true, options: enumOpts('UPCOMING', 'ACTIVE', 'COMPLETED') },
    { name: 'causeId', label: 'Cause', type: 'select', options: opts(l.causes) },
    { name: 'location', label: 'Location', type: 'text', required: true },
    { name: 'progress', label: 'Progress (%)', type: 'number', min: 0, max: 100 },
    { name: 'startDate', label: 'Start date', type: 'date' },
    { name: 'endDate', label: 'End date', type: 'date' },
    { name: 'budget', label: 'Budget (₹)', type: 'number', min: 0 },
    { name: 'beneficiaries', label: 'Beneficiaries', type: 'number', min: 0, hint: 'Only enter verified numbers' },
    { name: 'summary', label: 'Summary', type: 'textarea', required: true, rows: 2 },
    { name: 'description', label: 'Description', type: 'textarea', required: true, rows: 7 },
    { name: 'image', label: 'Project image', type: 'image', required: true },
    { name: 'isFeatured', label: 'Featured on homepage', type: 'switch' },
    { name: 'isPublished', label: 'Published', type: 'switch' },
    { name: 'isSample', label: 'Sample content', type: 'switch', hint: 'Shows a “Sample” badge on the website' },
  ],
};

// ───────── Events ─────────
export const eventsDef: ResourceDef<Row> = {
  key: 'events',
  endpoint: '/events',
  title: 'Events',
  singular: 'Event',
  description: 'Upcoming and past events with registrations.',
  defaultSort: { sort: 'startDate', order: 'desc' },
  toggle: { field: 'isPublished', label: 'Published' },
  viewUrl: (r) => `/events/${r.slug}`,
  filters: [{ key: 'when', label: 'When', options: [{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }] }, publishedFilter],
  columns: [
    titleCell('image', (r) => r.location),
    { key: 'date', header: 'Date', sortKey: 'startDate', cell: (r) => fmtDate(r.startDate, true), mobile: 'subtitle' },
    { key: 'regs', header: 'Registrations', mobile: 'meta', cell: (r) => <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-muted" />{r._count?.registrations ?? 0}{r.capacity ? ` / ${r.capacity}` : ''}</span> },
    { key: 'open', header: 'Registration', mobile: 'meta', cell: (r) => <Pill value={r.registrationOpen ? 'ACTIVE' : 'DRAFT'} label={r.registrationOpen ? 'Open' : 'Closed'} /> },
  ],
  defaults: { registrationOpen: true, isPublished: true, isSample: false },
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'slug', label: 'URL slug', type: 'text', hint: 'Leave empty to generate' },
    { name: 'startDate', label: 'Starts', type: 'datetime', required: true },
    { name: 'endDate', label: 'Ends', type: 'datetime' },
    { name: 'location', label: 'Location', type: 'text', required: true },
    { name: 'venue', label: 'Venue', type: 'text' },
    { name: 'capacity', label: 'Capacity', type: 'number', min: 1, hint: 'Leave empty for unlimited' },
    { name: 'summary', label: 'Summary', type: 'textarea', required: true, rows: 2 },
    { name: 'description', label: 'Description', type: 'textarea', required: true, rows: 6 },
    { name: 'image', label: 'Event image', type: 'image', required: true },
    { name: 'registrationOpen', label: 'Registration open', type: 'switch' },
    { name: 'isPublished', label: 'Published', type: 'switch' },
    { name: 'isSample', label: 'Sample content', type: 'switch' },
  ],
};

// ───────── Gallery ─────────
export const galleryDef: ResourceDef<Row> = {
  key: 'gallery',
  endpoint: '/gallery',
  title: 'Gallery',
  singular: 'Media item',
  description: 'Photos and videos for the gallery and project/event pages.',
  defaultSort: { sort: 'sortOrder', order: 'asc' },
  reorderable: true,
  toggle: { field: 'isPublished', label: 'Published' },
  filters: [{ key: 'type', label: 'Type', options: enumOpts('IMAGE', 'VIDEO') }, publishedFilter],
  columns: [
    titleCell('thumbnailUrl', (r) => r.category),
    { key: 'type', header: 'Type', cell: (r) => <Pill value={r.type === 'IMAGE' ? 'COMPLETED' : 'UPCOMING'} label={r.type.toLowerCase()} />, mobile: 'meta' },
    { key: 'created', header: 'Added', sortKey: 'createdAt', cell: (r) => fmtDate(r.createdAt), mobile: 'meta' },
  ],
  defaults: { type: 'IMAGE', isPublished: true, isSample: false, sortOrder: 0 },
  fields: (l: Lookups) => [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'category', label: 'Category', type: 'text', required: true, hint: 'e.g. Education, Events' },
    { name: 'type', label: 'Type', type: 'select', required: true, options: enumOpts('IMAGE', 'VIDEO') },
    { name: 'alt', label: 'Alt text (accessibility)', type: 'text', required: true, hint: 'Describe what is in the image' },
    { name: 'url', label: 'Image / video file', type: 'image', required: true, hint: 'For videos, paste the video URL' },
    { name: 'thumbnailUrl', label: 'Thumbnail (optional)', type: 'image' },
    { name: 'description', label: 'Caption', type: 'textarea', rows: 2 },
    { name: 'projectId', label: 'Related project', type: 'select', options: opts(l.projects) },
    { name: 'eventId', label: 'Related event', type: 'select', options: opts(l.events) },
    { name: 'cloudinaryPublicId', label: 'Cloudinary public ID', type: 'text', hint: 'Optional — enables automatic optimisation' },
    { name: 'sortOrder', label: 'Sort order', type: 'number', min: 0 },
    { name: 'isPublished', label: 'Published', type: 'switch' },
    { name: 'isSample', label: 'Sample / placeholder', type: 'switch' },
  ],
};

// ───────── Testimonials ─────────
const consentFields: FieldDef[] = [
  { name: 'consentObtained', label: 'Informed consent recorded', type: 'switch', hint: 'Required before publishing' },
  { name: 'photoConsent', label: 'Photo consent recorded', type: 'switch', hint: 'Photo is hidden without this' },
];

export const testimonialsDef: ResourceDef<Row> = {
  key: 'testimonials',
  endpoint: '/testimonials',
  title: 'Testimonials',
  singular: 'Testimonial',
  description: 'Short quotes. Only consented testimonials can be published.',
  defaultSort: { sort: 'sortOrder', order: 'asc' },
  reorderable: true,
  toggle: { field: 'isPublished', label: 'Published' },
  filters: [publishedFilter],
  columns: [
    { key: 'quote', header: 'Quote', mobile: 'title', cell: (r) => <p className="line-clamp-2 max-w-md text-sm">“{r.quote}”</p> },
    { key: 'name', header: 'Name', sortKey: 'name', mobile: 'subtitle', cell: (r) => (r.isAnonymous ? 'Anonymous' : (r.name ?? '—')) },
    { key: 'consent', header: 'Consent', mobile: 'meta', cell: (r) => <Pill value={r.consentObtained ? 'SUCCESS' : r.isSample ? 'SAMPLE' : 'FAILED'} label={r.consentObtained ? 'Recorded' : r.isSample ? 'Sample' : 'Missing'} /> },
  ],
  defaults: { isPublished: false, isAnonymous: false, consentObtained: false, photoConsent: false, isSample: false, sortOrder: 0 },
  fields: [
    { name: 'quote', label: 'Quote', type: 'textarea', required: true, rows: 4 },
    { name: 'name', label: 'Name', type: 'text' },
    { name: 'role', label: 'Role / relation', type: 'text', hint: 'e.g. Parent, Volunteer' },
    { name: 'location', label: 'Location', type: 'text' },
    { name: 'photoUrl', label: 'Photo', type: 'image' },
    { name: 'isAnonymous', label: 'Show as anonymous', type: 'switch' },
    ...consentFields,
    { name: 'isPublished', label: 'Published', type: 'switch' },
    { name: 'isSample', label: 'Placeholder', type: 'switch' },
    { name: 'sortOrder', label: 'Sort order', type: 'number', min: 0 },
  ],
};

// ───────── Success stories ─────────
export const storiesDef: ResourceDef<Row> = {
  key: 'success-stories',
  endpoint: '/success-stories',
  title: 'Success Stories',
  singular: 'Story',
  description: 'Longer beneficiary stories. Consent is required to publish.',
  defaultSort: { sort: 'createdAt', order: 'desc' },
  toggle: { field: 'isPublished', label: 'Published' },
  filters: [publishedFilter],
  columns: [
    titleCell('photoUrl', (r) => r.cause?.title ?? r.location ?? ''),
    { key: 'consent', header: 'Consent', mobile: 'meta', cell: (r) => <Pill value={r.consentObtained ? 'SUCCESS' : r.isSample ? 'SAMPLE' : 'FAILED'} label={r.consentObtained ? 'Recorded' : r.isSample ? 'Sample' : 'Missing'} /> },
    { key: 'created', header: 'Created', sortKey: 'createdAt', mobile: 'meta', cell: (r) => fmtDate(r.createdAt) },
  ],
  defaults: { isAnonymous: true, isPublished: false, consentObtained: false, photoConsent: false, isSample: false },
  fields: (l: Lookups) => [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'slug', label: 'URL slug', type: 'text', hint: 'Leave empty to generate' },
    { name: 'beneficiaryName', label: 'Beneficiary name', type: 'text' },
    { name: 'location', label: 'Location', type: 'text' },
    { name: 'causeId', label: 'Cause', type: 'select', options: opts(l.causes) },
    { name: 'summary', label: 'Summary', type: 'textarea', required: true, rows: 2 },
    { name: 'story', label: 'Story', type: 'textarea', required: true, rows: 8 },
    { name: 'photoUrl', label: 'Photo', type: 'image' },
    { name: 'isAnonymous', label: 'Hide beneficiary name', type: 'switch' },
    ...consentFields,
    { name: 'isPublished', label: 'Published', type: 'switch' },
    { name: 'isSample', label: 'Placeholder', type: 'switch' },
  ],
};

// ───────── Team ─────────
export const teamDef: ResourceDef<Row> = {
  key: 'team',
  endpoint: '/team',
  title: 'Team',
  singular: 'Team member',
  description: 'People on the About page, grouped into The Team, Board of Directors, Trainers and District Coordinators. Choose the section for each person — it appears on the website as soon as you save.',
  defaultSort: { sort: 'sortOrder', order: 'asc' },
  reorderable: true,
  toggle: { field: 'isPublished', label: 'Published' },
  filters: [{ key: 'section', label: 'Section', options: TEAM_SECTION_OPTIONS }, publishedFilter],
  columns: [
    { key: 'name', header: 'Name', sortKey: 'name', mobile: 'title', cell: (r) => (
      <div className="flex items-center gap-3">{r.photoUrl ? <FadeImg src={imageUrl(r.photoUrl, 120)} alt="" className="h-10 w-10 rounded-full object-cover" /> : <span className="h-10 w-10 rounded-full bg-cream" />}<span className="font-semibold text-forest">{r.name}</span>{r.isPlaceholder && <Pill value="SAMPLE" label="Placeholder" />}</div>
    ) },
    { key: 'role', header: 'Role', mobile: 'subtitle', cell: (r) => r.role },
    { key: 'section', header: 'Section', mobile: 'meta', cell: (r) => TEAM_SECTION_OPTIONS.find((o) => o.value === r.section)?.label ?? '—' },
  ],
  defaults: { isPublished: true, isFounder: false, isPlaceholder: false, sortOrder: 0, section: 'LEADERSHIP' },
  fields: [
    { name: 'section', label: 'Section on About page', type: 'select', required: true, options: TEAM_SECTION_OPTIONS },
    { name: 'name', label: 'Name', type: 'text', required: true, placeholder: 'Mr. M. Parthipan' },
    { name: 'role', label: 'Role / district', type: 'text', required: true, hint: 'e.g. Founder & Chairman, Director, Trainer, or “Trichy District” for coordinators' },
    { name: 'bio', label: 'Short bio', type: 'textarea', rows: 4, hint: 'Shown only for “The Team” (leaders)' },
    { name: 'photoUrl', label: 'Photo', type: 'image', hint: 'Portrait (3:4) photo works best, e.g. 900×1200. Only with the person’s consent.' },
    { name: 'instagramUrl', label: 'Instagram link', type: 'url', placeholder: 'https://instagram.com/…', hint: 'Social links are shown for “The Team” (leaders)' },
    { name: 'linkedinUrl', label: 'LinkedIn link', type: 'url', placeholder: 'https://linkedin.com/in/…' },
    { name: 'facebookUrl', label: 'Facebook link', type: 'url', placeholder: 'https://facebook.com/…' },
    { name: 'xUrl', label: 'X (Twitter) link', type: 'url', placeholder: 'https://x.com/…' },
    { name: 'isFounder', label: 'Founder (shown first)', type: 'switch' },
    { name: 'isPublished', label: 'Published', type: 'switch' },
    { name: 'sortOrder', label: 'Sort order', type: 'number', min: 0 },
  ],
};

// ───────── SEO ─────────
export const seoDef: ResourceDef<Row> = {
  key: 'seo',
  endpoint: '/seo',
  title: 'SEO Settings',
  singular: 'SEO entry',
  description: 'Override the page title and description that search engines and social networks show.',
  defaultSort: { sort: 'path', order: 'asc' },
  viewUrl: (r) => r.path,
  columns: [
    { key: 'path', header: 'Page', sortKey: 'path', mobile: 'title', cell: (r) => <code className="rounded bg-cream px-1.5 py-0.5 text-xs text-forest">{r.path}</code> },
    { key: 'title', header: 'Title', mobile: 'subtitle', cell: (r) => <span className="line-clamp-1">{r.title}</span> },
    { key: 'len', header: 'Description', mobile: 'meta', cell: (r) => <span className={r.description.length > 160 ? 'text-gold-deep' : ''}>{r.description.length} chars</span> },
    { key: 'noindex', header: 'Indexing', mobile: 'meta', cell: (r) => <Pill value={r.noindex ? 'FAILED' : 'SUCCESS'} label={r.noindex ? 'Noindex' : 'Indexed'} /> },
  ],
  defaults: { noindex: false },
  fields: [
    { name: 'path', label: 'Page path', type: 'text', required: true, placeholder: '/about', hint: 'e.g. / , /about, /causes/education-for-everyone' },
    { name: 'title', label: 'SEO title', type: 'text', required: true, hint: 'Ideally 50–60 characters' },
    { name: 'description', label: 'Meta description', type: 'textarea', required: true, rows: 3, hint: 'Ideally 120–160 characters' },
    { name: 'ogImage', label: 'Social share image', type: 'image', hint: '1200×630 recommended' },
    { name: 'noindex', label: 'Hide from search engines', type: 'switch' },
  ],
};

// ───────── Admin users ─────────
export const adminUsersDef: ResourceDef<Row> = {
  key: 'admin-users',
  endpoint: '/admin-users',
  title: 'Admin Users',
  singular: 'Admin user',
  description: 'People who can sign in to this dashboard. Super admins can manage users.',
  defaultSort: { sort: 'createdAt', order: 'asc' },
  columns: [
    { key: 'name', header: 'Name', sortKey: 'name', mobile: 'title', cell: (r) => <span className="font-semibold text-forest">{r.name}</span> },
    { key: 'email', header: 'Email', sortKey: 'email', mobile: 'subtitle', cell: (r) => r.email },
    { key: 'role', header: 'Role', mobile: 'meta', cell: (r) => <Pill value={r.role} label={r.role === 'SUPER_ADMIN' ? 'Super admin' : 'Editor'} /> },
    { key: 'active', header: 'Status', mobile: 'meta', cell: (r) => <Pill value={r.isActive ? 'SUCCESS' : 'FAILED'} label={r.isActive ? 'Active' : 'Disabled'} /> },
    { key: 'last', header: 'Last sign-in', sortKey: 'lastLoginAt', mobile: 'meta', cell: (r) => fmtDate(r.lastLoginAt, true) },
  ],
  defaults: { role: 'EDITOR', isActive: true },
  fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'role', label: 'Role', type: 'select', required: true, options: [{ value: 'EDITOR', label: 'Editor' }, { value: 'SUPER_ADMIN', label: 'Super admin' }] },
    { name: 'password', label: 'Password', type: 'password', required: true, hint: 'At least 10 characters with upper-case, lower-case and a number. Leave empty to keep the current password.' },
    { name: 'isActive', label: 'Account active', type: 'switch' },
  ],
};

export const money = fmtINR;
