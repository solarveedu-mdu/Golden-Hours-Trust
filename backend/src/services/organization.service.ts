import { prisma } from '../config/prisma.js';
import { parseJson } from '../utils/json.js';

type Org = NonNullable<Awaited<ReturnType<typeof prisma.organization.findFirst>>>;

let cache: { at: number; value: Org | null } | null = null;
const TTL = 60_000;

/** Used only until the organisation record has been read (e.g. an empty database). */
export const DEFAULT_ORGANIZATION_NAME = 'Golden Heart Trust';
let lastKnownName = DEFAULT_ORGANIZATION_NAME;

/** Organisation record (cached briefly — it changes rarely). */
export async function getOrganization(): Promise<Org | null> {
  if (cache && Date.now() - cache.at < TTL) return cache.value;
  const value = await prisma.organization.findFirst({ orderBy: { id: 'asc' } });
  cache = { at: Date.now(), value };
  if (value?.name?.trim()) lastKnownName = value.name.trim();
  return value;
}

/** The organisation name as set in Admin → About Us & Organisation (synchronous, for email templates). */
export const organizationName = () => lastKnownName;

/** Load the organisation name at startup so the first emails already use the admin-set name. */
export async function warmOrganizationName() {
  try {
    await getOrganization();
  } catch {
    /* database not reachable yet — the default name is used until the next read */
  }
}

/** Call after admin edits so the public site and emails reflect changes immediately. */
export function clearOrganizationCache() {
  cache = null;
  void warmOrganizationName();
}

/** Text that marks content as an unfinished placeholder (kept for admins, hidden publicly). */
const PLACEHOLDER_RE = /placeholder|\bTBC\b|to be added|replace (this|with)/i;

function withoutPlaceholders(text: string | null): string | null {
  if (!text) return null;
  const kept = text.split(/\n\s*\n/).filter((p) => !PLACEHOLDER_RE.test(p));
  return kept.length ? kept.join('\n\n') : null;
}

export function serializeOrganization(org: Org) {
  return {
    name: org.name,
    tagline: org.tagline,
    shortDescription: org.shortDescription,
    about: org.about,
    story: withoutPlaceholders(org.story),
    mission: org.mission,
    vision: org.vision,
    coreValues: parseJson<{ title: string; description: string }[]>(org.coreValues, []),
    timeline: parseJson<{ year: string; title: string; description: string }[]>(org.timeline, []).filter(
      (t) => !PLACEHOLDER_RE.test(`${t.year} ${t.title} ${t.description}`),
    ),
    foundedYear: org.foundedYear,
    // Registration and tax details are only exposed once they are marked verified.
    registration: org.registrationVerified
      ? { type: org.registrationType, number: org.registrationNumber, verified: true }
      : { type: null, number: null, verified: false },
    taxExemption: org.taxExemptionVerified
      ? { verified: true, details: org.taxExemptionDetails }
      : { verified: false, details: null },
    contact: {
      email: org.email,
      phone: org.phone,
      whatsapp: org.whatsapp,
      address: [org.addressLine, org.city, org.state, org.postalCode, org.country].filter(Boolean).join(', ') || null,
      hasAddress: Boolean(org.addressLine || org.city),
      latitude: org.latitude ? Number(org.latitude) : null,
      longitude: org.longitude ? Number(org.longitude) : null,
    },
    socialLinks: parseJson<Record<string, string>>(org.socialLinks, {}),
    logoUrl: org.logoUrl,
    topBar: publicTopBar(org.topBar),
  };
}

type TopBar = { enabled: boolean; text: string; items: { label: string; value: string }[] };

/** Top certification strip — null when switched off or empty, so the website hides it. */
function publicTopBar(raw: string | null): Omit<TopBar, 'enabled'> | null {
  const bar = parseJson<TopBar | null>(raw, null);
  if (!bar?.enabled) return null;
  const items = (bar.items ?? []).filter((i) => i?.label && i?.value);
  const text = bar.text?.trim() ?? '';
  return text || items.length ? { text, items } : null;
}
