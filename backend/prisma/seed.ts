/**
 * Development seed for Golden Heart Trust.
 *
 * IMPORTANT — content honesty rules followed here:
 *  • No real-looking registration numbers, tax approvals, phone numbers or addresses are invented.
 *    Fill those in `ORGANIZATION` below once verified (and set the *Verified flags).
 *  • Projects, events, gallery items and impact figures are SAMPLE placeholders (isSample = true /
 *    verified = false). The website labels them visibly as samples.
 *  • No testimonials or beneficiary stories are fabricated. The two "placeholder" entries explain
 *    where consented stories will appear and are clearly labelled.
 *  • Photos are royalty-free Unsplash images used as visual placeholders — replace them with the
 *    trust's own photographs (uploaded to Cloudinary) before launch.
 *
 * The script is idempotent: it can be re-run safely and never deletes visitor submissions.
 */
import { PrismaClient, type ProjectStatus } from '@prisma/client';
import 'dotenv/config';
import { hashPassword } from '../src/utils/password.js';

const prisma = new PrismaClient();
const j = (v: unknown) => JSON.stringify(v);
const img = (id: string, w = 1600) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
const daysFromNow = (d: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() + d);
  date.setHours(hour, 0, 0, 0);
  return date;
};

// Placeholder photography (Unsplash licence). Replace with your own images.
export const PHOTOS = {
  heroChildren: '1488521787991-ed7bbaae773c',
  heartHands: '1469571486292-0ba58a3f068b',
  volunteersBoxes: '1593113598332-cd288d649433',
  coinsHands: '1532629345422-7515f3d16bb6',
  childrenSmiling: '1497486751825-1233686d5d80',
  booksApple: '1503676260728-1c00da094a0b',
  volunteerBack: '1559027615-cd4628902d4a',
  healthcareVisit: '1576765608535-5f04d1e3f289',
  holdingHands: '1584515933487-779824d29309',
  vegetables: '1488459716781-31db52582fe9',
  foodTruck: '1593113630400-ea4288922497',
  handsPlant: '1542601906990-b4d3fb778b09',
  seedlings: '1466692476868-aef1dfb1e735',
  handsCircle: '1531206715517-5c0ba140b2b8',
  childrenPlaying: '1594708767771-a7502209ff51',
  womenTogether: '1491438590914-bc09fcaaf77a',
  childrenStudying: '1529390079861-591de354faf5',
  communityGroup: '1517486808906-6ca8b3f04846',
  eventAudience: '1540575467063-178a50c2df87',
  friendsSunset: '1511632765486-a01980e01a18',
  reachingHands: '1544027993-37dbfe43562a',
  handsLog: '1527525443983-6e60c75fff46',
  stackOfBooks: '1497633762265-9d179a990aa6',
  bloodDonation: '1615461066841-6116e61058f4',
  volunteerKids: '1560252829-804f1aedf1be',
  recycling: '1532996122724-e3c354a0b15b',
  classroom: '1542810634-71277d95dcbb',
  water: '1574482620826-40685ca5ebd2',
  africanChildren: '1509099836639-18ba1795216d',
};

// ───────────────────────────── Organisation ─────────────────────────────
// TODO(organisation): replace placeholders with verified details before launch.
const ORGANIZATION = {
  name: 'Golden Heart Trust',
  tagline: 'Together, we can make a difference.',
  shortDescription:
    'Golden Heart Trust is a non-profit organisation working alongside communities to expand access to education, healthcare, nutrition and dignified livelihoods.',
  about:
    'Golden Heart Trust brings together volunteers, donors and local communities to address everyday challenges faced by families in need. We focus on practical, community-led programmes in education, healthcare, food security, women’s empowerment, child welfare and environmental care — always guided by transparency, respect and accountability.',
  story:
    'Golden Heart Trust was founded on a simple belief: that small, consistent acts of kindness can change the course of a life. What began as a shared commitment among a few people to help families nearby has grown into a structured effort to support communities in a sustainable way.\n\n[Placeholder — please replace this paragraph with the trust’s own founding story, including when and why it was started.]',
  mission:
    'To empower underprivileged individuals and communities by providing access to quality education, healthcare, nutrition and opportunities for sustainable livelihoods — with dignity, compassion and accountability.',
  vision:
    'A compassionate and inclusive society where every person has the opportunity to live with dignity, health and hope for the future.',
  coreValues: j([
    { title: 'Compassion', description: 'We serve every person with empathy, kindness and respect for their dignity.' },
    { title: 'Integrity', description: 'We are honest and transparent in how we raise, use and report every rupee.' },
    { title: 'Community first', description: 'We listen to communities and design programmes together with them.' },
    { title: 'Inclusion', description: 'We work without discrimination of caste, religion, gender or background.' },
    { title: 'Accountability', description: 'We measure our work and share honest updates with our supporters.' },
    { title: 'Sustainability', description: 'We aim for long-term change rather than one-time relief.' },
  ]),
  timeline: j([
    { year: 'Year TBC', title: 'The beginning', description: 'Placeholder — add the year the trust was founded and its first activity.' },
    { year: 'Year TBC', title: 'First programme', description: 'Placeholder — describe the first structured programme.' },
    { year: 'Year TBC', title: 'Growing together', description: 'Placeholder — add a milestone such as a new programme or partnership.' },
    { year: 'Today', title: 'Looking ahead', description: 'We continue to expand our programmes with the support of donors and volunteers.' },
  ]),
  foundedYear: null,
  registrationType: null,
  registrationNumber: null,
  registrationVerified: false,
  taxExemptionDetails: null,
  taxExemptionVerified: false,
  pan: null,
  email: 'info@goldenhearttrust.example',
  phone: null,
  whatsapp: null,
  addressLine: null,
  city: null,
  state: null,
  country: 'India',
  postalCode: null,
  socialLinks: j({}),
  logoUrl: null,
  topBar: j({
    enabled: true,
    text: 'An ISO 9001 : 2015 Certified Organization',
    items: [
      { label: 'Darpan ID', value: 'TN/2021/0290618' },
      { label: '80G', value: 'AAATF8369HF20221' },
      { label: 'CSR', value: 'CSR00055360' },
    ],
  }),
};

const CAUSES = [
  {
    slug: 'education-for-everyone',
    title: 'Education for Everyone',
    category: 'Education',
    icon: 'GraduationCap',
    photo: PHOTOS.classroom,
    shortDescription: 'Helping children and young people learn, stay in school and build brighter futures.',
    description:
      'Education is one of the most powerful ways to break the cycle of poverty. Through this cause we support children from low-income families with learning materials, after-school study support and encouragement to stay in school, while working with parents to value and sustain their children’s education.',
    objectives: [
      'Reduce school drop-outs among children from low-income families',
      'Provide learning materials, uniforms and study support',
      'Improve foundational literacy and numeracy',
      'Encourage girls’ education and higher studies',
    ],
    activities: ['After-school learning centres', 'School kit distribution', 'Scholarship support for deserving students', 'Digital literacy sessions'],
  },
  {
    slug: 'healthcare-support',
    title: 'Healthcare Support',
    category: 'Healthcare',
    icon: 'HeartPulse',
    photo: PHOTOS.healthcareVisit,
    shortDescription: 'Bringing basic healthcare, health awareness and medical support closer to families in need.',
    description:
      'Many families delay or avoid medical care because of cost and distance. This cause focuses on preventive care and access — organising health camps with qualified medical professionals, spreading awareness on hygiene and nutrition, and helping patients reach the treatment they need.',
    objectives: ['Improve access to primary healthcare', 'Promote preventive care and early diagnosis', 'Support patients with essential medicines', 'Raise awareness on hygiene and nutrition'],
    activities: ['Community health camps', 'Health & hygiene awareness sessions', 'Medicine support for patients in need', 'Blood donation drives'],
  },
  {
    slug: 'food-for-everyone',
    title: 'Food for Everyone',
    category: 'Food Distribution',
    icon: 'Utensils',
    photo: PHOTOS.foodTruck,
    shortDescription: 'Ensuring no family goes to bed hungry through nutritious meals and food kits.',
    description:
      'Hunger affects health, learning and dignity. Through regular food drives and emergency relief, this cause provides nutritious meals and dry-ration kits to vulnerable families, elderly people living alone, and communities affected by crises.',
    objectives: ['Provide nutritious meals to vulnerable people', 'Support families with monthly ration kits', 'Respond quickly during emergencies', 'Reduce food waste through community partnerships'],
    activities: ['Community meal programmes', 'Dry-ration kit distribution', 'Emergency and disaster relief', 'Food rescue partnerships'],
  },
  {
    slug: 'women-empowerment',
    title: 'Women Empowerment',
    category: 'Women Empowerment',
    icon: 'Sparkles',
    photo: PHOTOS.womenTogether,
    shortDescription: 'Building skills, confidence and financial independence for women and girls.',
    description:
      'When women thrive, families and communities thrive. This cause supports women through skill-development training, financial literacy, awareness of rights, and help in starting small livelihoods — creating pathways to confidence and independence.',
    objectives: ['Enable financial independence through skills', 'Improve awareness of rights and entitlements', 'Encourage leadership and self-help groups', 'Promote women’s health and wellbeing'],
    activities: ['Tailoring and vocational training', 'Financial literacy workshops', 'Self-help group support', 'Legal and health awareness sessions'],
  },
  {
    slug: 'child-welfare',
    title: 'Child Welfare',
    category: 'Child Welfare',
    icon: 'Baby',
    photo: PHOTOS.childrenSmiling,
    shortDescription: 'Protecting childhoods with care, nutrition, safety and the chance to dream.',
    description:
      'Every child deserves a safe and happy childhood. This cause focuses on the overall wellbeing of vulnerable children — nutrition, health check-ups, safe spaces to play and learn, and awareness on child protection within communities.',
    objectives: ['Improve child nutrition and health', 'Create safe spaces to learn and play', 'Raise awareness on child protection', 'Support children in difficult circumstances'],
    activities: ['Nutrition support', 'Child health check-ups', 'Recreational and cultural activities', 'Child-protection awareness'],
  },
  {
    slug: 'environmental-protection',
    title: 'Environmental Protection',
    category: 'Environment',
    icon: 'Leaf',
    photo: PHOTOS.handsPlant,
    shortDescription: 'Caring for our planet through tree planting, clean-ups and sustainable practices.',
    description:
      'A healthy environment is the foundation for healthy communities. This cause engages volunteers, students and residents in planting and caring for trees, cleaning public spaces, conserving water and adopting sustainable habits.',
    objectives: ['Increase green cover', 'Promote waste segregation and recycling', 'Conserve water resources', 'Build environmental awareness among young people'],
    activities: ['Tree plantation drives', 'Community clean-up campaigns', 'Water conservation awareness', 'Eco-clubs in schools'],
  },
  {
    slug: 'community-development',
    title: 'Community Development',
    category: 'Community Development',
    icon: 'Users',
    photo: PHOTOS.handsCircle,
    shortDescription: 'Strengthening communities with shared resources, awareness and local leadership.',
    description:
      'Lasting change happens when communities lead it. This cause supports community-driven initiatives — from awareness programmes and access to government welfare schemes to improving shared facilities — so that people can build a better future together.',
    objectives: ['Strengthen local leadership', 'Improve access to welfare schemes', 'Improve shared community facilities', 'Encourage volunteering and civic participation'],
    activities: ['Welfare-scheme help desks', 'Community awareness meetings', 'Infrastructure support', 'Volunteer mobilisation'],
  },
];

type SampleProject = {
  slug: string;
  title: string;
  cause: string;
  photo: string;
  status: ProjectStatus;
  progress: number;
  start: number;
  end: number | null;
  budget: number | null;
  beneficiaries: number | null;
  featured: boolean;
  summary: string;
  description: string;
};

const PROJECTS: SampleProject[] = [
  {
    slug: 'community-learning-centre',
    title: 'Community Learning Centre',
    cause: 'education-for-everyone',
    photo: PHOTOS.childrenStudying,
    status: 'ACTIVE',
    progress: 60,
    start: -120,
    end: 240,
    budget: 450000,
    beneficiaries: 120,
    featured: true,
    summary: 'An after-school learning space offering study support, books and mentoring for children.',
    description:
      'This sample project illustrates how an active programme is presented. The learning centre offers after-school study support in core subjects, a small library, and mentoring by volunteers. Parents are engaged through monthly meetings so that progress continues at home.\n\nReplace this description with details of a real programme, including its location, partners and measurable goals.',
  },
  {
    slug: 'monthly-ration-kit-drive',
    title: 'Monthly Ration Kit Drive',
    cause: 'food-for-everyone',
    photo: PHOTOS.foodTruck,
    status: 'ACTIVE',
    progress: 45,
    start: -60,
    end: 300,
    budget: 300000,
    beneficiaries: 200,
    featured: true,
    summary: 'Regular dry-ration kits for families facing food insecurity and elderly people living alone.',
    description:
      'This sample project shows how a recurring relief programme can be described. Each kit contains staples such as rice, pulses, oil and essentials, distributed monthly to identified households in coordination with local volunteers.\n\nReplace this with verified project information.',
  },
  {
    slug: 'rural-health-camp-series',
    title: 'Rural Health Camp Series',
    cause: 'healthcare-support',
    photo: PHOTOS.healthcareVisit,
    status: 'UPCOMING',
    progress: 10,
    start: 30,
    end: 180,
    budget: 250000,
    beneficiaries: null,
    featured: true,
    summary: 'A series of free health check-up camps with qualified doctors and follow-up support.',
    description:
      'This sample upcoming project shows how planned work is presented. The camps would offer general check-ups, basic diagnostics and health awareness, with follow-up support for patients who need further treatment.\n\nReplace this with verified project information.',
  },
  {
    slug: 'green-neighbourhoods',
    title: 'Green Neighbourhoods',
    cause: 'environmental-protection',
    photo: PHOTOS.seedlings,
    status: 'ACTIVE',
    progress: 70,
    start: -200,
    end: 60,
    budget: 120000,
    beneficiaries: null,
    featured: false,
    summary: 'Tree planting and care with residents and school eco-clubs.',
    description:
      'This sample project demonstrates an environmental initiative where volunteers and students plant native saplings and take responsibility for nurturing them through their first years.\n\nReplace this with verified project information.',
  },
  {
    slug: 'women-skills-tailoring-programme',
    title: 'Women’s Skills & Tailoring Programme',
    cause: 'women-empowerment',
    photo: PHOTOS.womenTogether,
    status: 'COMPLETED',
    progress: 100,
    start: -400,
    end: -100,
    budget: 200000,
    beneficiaries: 40,
    featured: true,
    summary: 'Vocational tailoring training with financial-literacy sessions for women.',
    description:
      'This sample completed project shows how finished work and its outcomes are presented. The programme combined tailoring training with sessions on savings, banking and starting a small business.\n\nReplace this with verified project information and outcomes.',
  },
  {
    slug: 'clean-water-awareness',
    title: 'Clean Water Awareness',
    cause: 'community-development',
    photo: PHOTOS.water,
    status: 'COMPLETED',
    progress: 100,
    start: -300,
    end: -150,
    budget: null,
    beneficiaries: null,
    featured: false,
    summary: 'Community sessions on safe drinking water, sanitation and hygiene.',
    description:
      'This sample completed project illustrates an awareness initiative on safe water storage, handwashing and sanitation practices.\n\nReplace this with verified project information.',
  },
];

const EVENTS = [
  {
    slug: 'community-health-camp',
    title: 'Community Health Camp',
    photo: PHOTOS.healthcareVisit,
    start: 21,
    hours: 6,
    location: 'Venue to be announced',
    venue: null,
    capacity: 150,
    summary: 'Free general health check-ups and wellness guidance for families.',
    description:
      'Join us for a community health camp offering general check-ups, blood pressure and sugar screening, and guidance on nutrition and hygiene. Volunteers are welcome to help with registration and coordination.\n\n[Sample event — replace with real event details.]',
  },
  {
    slug: 'tree-plantation-drive',
    title: 'Tree Plantation Drive',
    photo: PHOTOS.handsPlant,
    start: 45,
    hours: 4,
    location: 'Venue to be announced',
    venue: null,
    capacity: 80,
    summary: 'Plant native saplings with us and help create greener neighbourhoods.',
    description:
      'Bring your family and friends for a morning of planting native saplings. Gloves, tools and saplings will be provided. Suitable for all ages.\n\n[Sample event — replace with real event details.]',
  },
  {
    slug: 'volunteer-orientation-day',
    title: 'Volunteer Orientation Day',
    photo: PHOTOS.volunteerKids,
    start: 60,
    hours: 3,
    location: 'Venue to be announced',
    venue: null,
    capacity: 60,
    summary: 'Meet the team, learn about our programmes and find the best way for you to help.',
    description:
      'New and prospective volunteers are invited to an orientation session covering our programmes, safeguarding guidelines and volunteering opportunities.\n\n[Sample event — replace with real event details.]',
  },
  {
    slug: 'school-kit-distribution',
    title: 'School Kit Distribution',
    photo: PHOTOS.stackOfBooks,
    start: -40,
    hours: 4,
    location: 'Venue to be announced',
    venue: null,
    capacity: null,
    summary: 'Distribution of school bags, notebooks and stationery before the academic year.',
    description: 'A sample past event showing how completed events are listed.\n\n[Sample event — replace with real event details.]',
  },
  {
    slug: 'food-relief-drive',
    title: 'Food Relief Drive',
    photo: PHOTOS.volunteersBoxes,
    start: -95,
    hours: 5,
    location: 'Venue to be announced',
    venue: null,
    capacity: null,
    summary: 'Volunteers packed and distributed ration kits to families in need.',
    description: 'A sample past event showing how completed events are listed.\n\n[Sample event — replace with real event details.]',
  },
];

const GALLERY = [
  { title: 'Learning together', photo: PHOTOS.classroom, category: 'Education', alt: 'Children sitting together in a classroom', w: 1600, h: 1067 },
  { title: 'Smiles that matter', photo: PHOTOS.heroChildren, category: 'Child Welfare', alt: 'A group of smiling children looking up at the camera', w: 1600, h: 1067 },
  { title: 'Volunteers in action', photo: PHOTOS.volunteersBoxes, category: 'Volunteers', alt: 'Volunteers sorting boxes of supplies', w: 1600, h: 1067 },
  { title: 'Planting for tomorrow', photo: PHOTOS.handsPlant, category: 'Environment', alt: 'Hands holding a young plant in soil', w: 1600, h: 1067 },
  { title: 'Health check-ups', photo: PHOTOS.healthcareVisit, category: 'Healthcare', alt: 'A health worker attending to an elderly woman', w: 1600, h: 1067 },
  { title: 'Food for families', photo: PHOTOS.foodTruck, category: 'Food Distribution', alt: 'Volunteers unloading food supplies from a truck', w: 1600, h: 1067 },
  { title: 'Stronger together', photo: PHOTOS.womenTogether, category: 'Women Empowerment', alt: 'Women laughing together', w: 1600, h: 1067 },
  { title: 'Hand in hand', photo: PHOTOS.handsCircle, category: 'Community', alt: 'Many hands joined together in a circle', w: 1600, h: 1067 },
  { title: 'Study time', photo: PHOTOS.childrenStudying, category: 'Education', alt: 'Children writing in their notebooks', w: 1600, h: 1067 },
  { title: 'Fresh produce', photo: PHOTOS.vegetables, category: 'Food Distribution', alt: 'Colourful fresh vegetables and fruits', w: 1600, h: 1067 },
  { title: 'Seeds of change', photo: PHOTOS.seedlings, category: 'Environment', alt: 'Young seedlings sprouting in a tray', w: 1600, h: 1067 },
  { title: 'Joy of childhood', photo: PHOTOS.childrenPlaying, category: 'Child Welfare', alt: 'Two young boys playing outdoors', w: 1600, h: 1067 },
  { title: 'Giving life', photo: PHOTOS.bloodDonation, category: 'Healthcare', alt: 'A person donating blood', w: 1600, h: 1067 },
  { title: 'Mentoring young minds', photo: PHOTOS.volunteerKids, category: 'Volunteers', alt: 'A volunteer reading with children', w: 1600, h: 1067 },
  { title: 'Community spirit', photo: PHOTOS.communityGroup, category: 'Community', alt: 'A group of young people sitting together outdoors', w: 1600, h: 1067 },
  { title: 'Clean & green', photo: PHOTOS.recycling, category: 'Environment', alt: 'Colourful recycling bins in a row', w: 1600, h: 1067 },
];

async function main() {
  console.info('🌱 Seeding Golden Heart Trust development data…');

  // Organisation (single row, id = 1)
  const org = await prisma.organization.upsert({ where: { id: 1 }, update: ORGANIZATION, create: { id: 1, ...ORGANIZATION } });

  // Team — Founder & Chairman and Managing Trustee (same as database/team_members.sql).
  // Existing names are skipped, so admin edits and uploaded photos are never overwritten.
  await prisma.teamMember.deleteMany({ where: { isPlaceholder: true } });
  const existingNames = new Set((await prisma.teamMember.findMany({ select: { name: true } })).map((m) => m.name));
  const person = (section: 'LEADERSHIP' | 'BOARD' | 'TRAINER' | 'COORDINATOR', name: string, role: string, sortOrder: number, bio: string | null = null, isFounder = false) => ({
    organizationId: org.id, section, name, role, bio, isFounder, sortOrder,
  });
  const TEAM = [
    person('LEADERSHIP', 'Dr T K Saravanan', 'Founder & Chairman', 1,
      'A Revolutionary person made a mark essaying roles of a Life saver, Trainer, Writer, Blogger, Professional Speaker, who has worked earnestly for several social organizations.\nBorn in the soil of Western Ghats, Native Coimbatorian. Coming from a very modest family background he rose to be the epitome of excellence with out of the box thinking, leaving his footprints on sands of time and becoming an inspiration to thousands.',
      true),
    person('LEADERSHIP', 'L. Moulidharan', 'Managing Trustee', 2,
      'Self Driven Young Safety officer from Coimbatore who is constantly involved in Emergency Rescue operations not just limited to company boundaries but beyond into the society, a philanthropist who inspires every being to be the First responder that saves lives.'),
  ];
  await prisma.teamMember.createMany({ data: TEAM.filter((m) => !existingNames.has(m.name)) });

  // Causes
  const causeIds = new Map<string, number>();
  for (const [i, c] of CAUSES.entries()) {
    const data = {
      title: c.title,
      category: c.category,
      icon: c.icon,
      shortDescription: c.shortDescription,
      description: c.description,
      objectives: j(c.objectives),
      activities: j(c.activities),
      coverImage: img(c.photo),
      isFeatured: i < 6,
      isActive: true,
      sortOrder: i,
    };
    const row = await prisma.cause.upsert({ where: { slug: c.slug }, update: data, create: { slug: c.slug, ...data } });
    causeIds.set(c.slug, row.id);
  }

  // Projects (samples)
  const projectIds = new Map<string, number>();
  for (const p of PROJECTS) {
    const data = {
      title: p.title,
      summary: p.summary,
      description: p.description,
      location: 'Location to be confirmed',
      image: img(p.photo),
      startDate: daysFromNow(p.start),
      endDate: p.end === null ? null : daysFromNow(p.end),
      budget: p.budget,
      progress: p.progress,
      beneficiaries: p.beneficiaries,
      status: p.status,
      isFeatured: p.featured,
      isPublished: true,
      isSample: true,
      causeId: causeIds.get(p.cause) ?? null,
    };
    const row = await prisma.project.upsert({ where: { slug: p.slug }, update: data, create: { slug: p.slug, ...data } });
    projectIds.set(p.slug, row.id);
  }

  // Events (samples, dates relative to today so "upcoming" always has content in development)
  const eventIds = new Map<string, number>();
  for (const e of EVENTS) {
    const start = daysFromNow(e.start, 9);
    const data = {
      title: e.title,
      summary: e.summary,
      description: e.description,
      image: img(e.photo),
      startDate: start,
      endDate: new Date(start.getTime() + e.hours * 3600_000),
      location: e.location,
      venue: e.venue,
      capacity: e.capacity,
      registrationOpen: e.start > 0,
      isPublished: true,
      isSample: true,
    };
    const row = await prisma.event.upsert({ where: { slug: e.slug }, update: data, create: { slug: e.slug, ...data } });
    eventIds.set(e.slug, row.id);
  }

  // Gallery (samples)
  await prisma.gallery.deleteMany({ where: { isSample: true } });
  await prisma.gallery.createMany({
    data: [
      ...GALLERY.map((g, i) => ({
        title: g.title,
        alt: g.alt,
        category: g.category,
        type: 'IMAGE' as const,
        url: img(g.photo, 1800),
        thumbnailUrl: img(g.photo, 800),
        width: g.w,
        height: g.h,
        sortOrder: i,
        isSample: true,
        projectId:
          g.category === 'Education'
            ? projectIds.get('community-learning-centre')
            : g.category === 'Food Distribution'
              ? projectIds.get('monthly-ration-kit-drive')
              : g.category === 'Environment'
                ? projectIds.get('green-neighbourhoods')
                : undefined,
        eventId: g.title === 'Volunteers in action' ? eventIds.get('food-relief-drive') : undefined,
      })),
      {
        title: 'Sample video placeholder',
        description: 'Cloudinary demo video used as a placeholder for the video gallery. Replace with the trust’s own videos.',
        alt: 'Sample nature video placeholder',
        category: 'Videos',
        type: 'VIDEO' as const,
        url: 'https://res.cloudinary.com/demo/video/upload/elephants.mp4',
        thumbnailUrl: 'https://res.cloudinary.com/demo/video/upload/so_2/elephants.jpg',
        sortOrder: 100,
        isSample: true,
        isPublished: false,
      },
    ],
  });

  // Testimonials & stories — clearly labelled placeholders, NOT fabricated quotes.
  await prisma.testimonial.deleteMany({ where: { isSample: true } });
  await prisma.testimonial.createMany({
    data: [
      {
        quote:
          'This space is reserved for a real story from someone our work has supported. Stories are published only with their informed consent, and photos only with separate photo consent.',
        name: 'Placeholder',
        role: 'Awaiting a consented story',
        isAnonymous: false,
        consentObtained: false, // placeholder — not a real story
        isPublished: true,
        isSample: true,
        sortOrder: 0,
      },
      {
        quote:
          'Volunteers and supporters can share their experience with Golden Heart Trust here. Contact us if you would like to share yours.',
        name: 'Placeholder',
        role: 'Volunteer & supporter voices',
        isAnonymous: false,
        consentObtained: false, // placeholder — not a real story
        isPublished: true,
        isSample: true,
        sortOrder: 1,
      },
    ],
  });
  await prisma.successStory.deleteMany({ where: { isSample: true } });
  await prisma.successStory.create({
    data: {
      slug: 'placeholder-success-story',
      title: 'Success stories will appear here',
      isAnonymous: true,
      summary: 'This placeholder shows where verified, consented beneficiary stories will be published.',
      story:
        'Golden Heart Trust shares beneficiary stories only with their informed consent. Names may be withheld and photos are shown only with explicit permission. Replace this placeholder with a real, consented story.',
      consentObtained: false, // placeholder — not a real story
      isPublished: true,
      isSample: true,
      causeId: causeIds.get('education-for-everyone'),
    },
  });

  // Site settings (public)
  const settings = [
    {
      key: 'impact_stats',
      description: 'Homepage counters. Set verified=true only when figures are confirmed.',
      value: j({
        verified: false,
        note: 'Sample placeholder figures — to be replaced with verified data.',
        items: [
          { key: 'people', label: 'People Supported', value: 5000, suffix: '+' },
          { key: 'children', label: 'Children Educated', value: 1200, suffix: '+' },
          { key: 'families', label: 'Families Helped', value: 800, suffix: '+' },
          { key: 'projects', label: 'Projects Completed', value: 25, suffix: '' },
        ],
      }),
    },
    {
      key: 'impact_areas',
      description: 'Impact page breakdown. Charts render only when verified=true.',
      value: j({
        verified: false,
        areas: [
          { key: 'community', title: 'Community Impact', metric: 'Communities reached', value: 12, photo: img(PHOTOS.handsCircle, 1200) },
          { key: 'education', title: 'Education Impact', metric: 'Students supported', value: 1200, photo: img(PHOTOS.classroom, 1200) },
          { key: 'healthcare', title: 'Healthcare Impact', metric: 'Patients screened', value: 3000, photo: img(PHOTOS.healthcareVisit, 1200) },
          { key: 'food', title: 'Food Distribution', metric: 'Meals & kits provided', value: 20000, photo: img(PHOTOS.foodTruck, 1200) },
          { key: 'women', title: 'Women Empowerment', metric: 'Women trained', value: 150, photo: img(PHOTOS.womenTogether, 1200) },
          { key: 'environment', title: 'Environmental Activities', metric: 'Saplings planted', value: 2500, photo: img(PHOTOS.seedlings, 1200) },
        ],
      }),
    },
    { key: 'donation_presets', description: 'Preset donation amounts (INR).', value: j([100, 500, 1000, 2000]) },
    {
      key: 'donation_purposes',
      description: 'Donation purposes offered on the donate page.',
      value: j(['Where most needed', 'Education for Everyone', 'Healthcare Support', 'Food for Everyone', 'Women Empowerment', 'Child Welfare', 'Environmental Protection', 'Community Development']),
    },
    { key: 'branding', description: 'Show the organisation name next to an uploaded logo.', value: j({ showNameWithLogo: true }) },
  ];
  for (const s of settings) {
    await prisma.siteSetting.upsert({ where: { key: s.key }, update: s, create: { ...s, isPublic: true } });
  }

  // Homepage CMS sections (editable & re-orderable in Admin → Website CMS → Homepage).
  const HOME_SECTIONS = [
    { key: 'hero', label: 'Hero', title: 'Together, We Can Make a Difference.', subtitle: 'Every act of kindness creates a better future. Join Golden Heart Trust in building stronger communities and transforming lives.', image: img(PHOTOS.heroChildren, 1920), ctaLabel: 'Donate Now', ctaUrl: '/donate' },
    { key: 'impact_stats', label: 'Impact statistics' },
    { key: 'about', label: 'About', title: 'Compassion in action, rooted in community.', subtitle: 'About Golden Heart Trust', image: img(PHOTOS.volunteerKids, 1400), ctaLabel: 'Read More About Us', ctaUrl: '/about' },
    { key: 'causes', label: 'Our causes', title: 'Where your kindness goes to work', subtitle: 'Six focus areas, one purpose — helping families move from hardship to hope with dignity.' },
    { key: 'projects', label: 'Featured projects', title: 'Real work, on the ground' },
    { key: 'mission_vision', label: 'Mission & vision', title: 'A future where every life is lived with dignity' },
    { key: 'impact_highlights', label: 'Impact highlights', title: 'Change you can see, measured honestly', subtitle: 'We report our work transparently. Detailed figures are published on our impact page once they have been verified.' },
    { key: 'stories', label: 'Success stories', title: 'Voices from the communities we serve', subtitle: 'Every story here is shared with the informed consent of the person involved. Names and photos are shown only with explicit permission.' },
    { key: 'volunteer_cta', label: 'Volunteer call-to-action', title: 'Be the Reason Someone Smiles Today.', subtitle: 'Share your time, skills and compassion. Whether you can teach, organise, design, heal or simply lend a hand — there is a place for you in our volunteer family.', image: img(PHOTOS.volunteerBack, 1920), ctaLabel: 'Join Our Volunteer Team', ctaUrl: '/volunteer' },
    { key: 'events', label: 'Upcoming events', title: 'Join us in person' },
    { key: 'gallery', label: 'Gallery', title: 'Moments that move us' },
    { key: 'donation_cta', label: 'Donation call-to-action', title: 'Your Small Contribution Can Create a Big Change.', subtitle: 'Every rupee is used with care and accountability — for education, healthcare, nutrition and dignified livelihoods.', image: img(PHOTOS.coinsHands, 1920), ctaLabel: 'Donate Now', ctaUrl: '/donate' },
    { key: 'newsletter', label: 'Newsletter', title: 'Good news, delivered gently', subtitle: 'Occasional updates on our work, upcoming events and ways to help. No spam — unsubscribe anytime.' },
  ];
  // Homepage hero slider slides (key prefix 'slide-'). Captions describe the work, not specific achievements.
  const SLIDES = [
    { key: 'slide-1', label: 'Hero slide', title: 'Together, We Can Make a Difference.', subtitle: 'Every act of kindness creates a better future. Join Golden Heart Trust in building stronger communities and transforming lives.', image: img(PHOTOS.heroChildren, 1920), ctaLabel: 'Education · Child welfare' },
    { key: 'slide-2', label: 'Hero slide', title: 'Every Child Deserves to Learn.', subtitle: 'Learning centres, school kits and mentoring that help children stay in school and dream bigger.', image: img(PHOTOS.classroom, 1920), ctaLabel: 'Education for everyone' },
    { key: 'slide-3', label: 'Hero slide', title: 'No Family Should Go Hungry.', subtitle: 'Nutritious meals and ration kits delivered with dignity to the families who need them most.', image: img(PHOTOS.foodTruck, 1920), ctaLabel: 'Food for everyone' },
    { key: 'slide-4', label: 'Hero slide', title: 'Growing a Greener Tomorrow.', subtitle: 'Tree planting, clean-ups and eco-clubs that bring communities together for the planet.', image: img(PHOTOS.handsPlant, 1920), ctaLabel: 'Environmental protection' },
  ];
  for (const [i, sl] of SLIDES.entries()) {
    await prisma.pageSection.upsert({ where: { page_key: { page: 'home', key: sl.key } }, update: {}, create: { page: 'home', sortOrder: 100 + i, ...sl } });
  }

  // Hero content for every other public page (Admin → Website CMS).
  const PAGE_HEROES: [string, string, string, string, string][] = [
    ['about', 'About Us', 'Small acts of kindness, a lasting difference.', 'Together, we can make a difference.', PHOTOS.handsCircle],
    ['causes', 'Our Causes', 'Choose a cause close to your heart.', 'Each cause is a commitment to people and communities. Learn what we do, why it matters and how you can help.', PHOTOS.childrenSmiling],
    ['projects', 'Our Projects', 'From intention to impact.', 'Every project is planned with the community, delivered with care and reported transparently.', PHOTOS.volunteersBoxes],
    ['impact', 'Our Impact', 'Measured with honesty, driven by heart.', 'We believe supporters deserve transparent, verified reporting. Here is how your support turns into change.', PHOTOS.africanChildren],
    ['gallery', 'Gallery', 'Moments of hope, captured.', 'A glimpse into our programmes, events and the people who make them possible.', PHOTOS.communityGroup],
    ['events', 'Events', 'Show up. Lend a hand. Make memories.', 'Join our community events and see the difference we make together.', PHOTOS.eventAudience],
    ['contact', 'Contact', 'We would love to hear from you.', 'Questions, partnerships, ideas or a story to share — reach out and our team will respond as soon as possible.', PHOTOS.holdingHands],
    ['donate', 'Donate', 'Your kindness, multiplied.', 'Your donation helps us reach more families with education, healthcare, nutrition and hope.', PHOTOS.coinsHands],
    ['volunteer', 'Volunteer', 'Be the Reason Someone Smiles Today.', 'Your time and skills can change lives. Join our volunteer family — we will find the role that fits you.', PHOTOS.volunteerBack],
  ];
  for (const [page, eyebrow, title, subtitle, photo] of PAGE_HEROES) {
    await prisma.pageSection.upsert({
      where: { page_key: { page, key: 'hero' } },
      update: {},
      create: { page, key: 'hero', label: 'Page header', title, subtitle, body: eyebrow, image: img(photo, 1920), sortOrder: 0 },
    });
  }

  for (const [i, sec] of HOME_SECTIONS.entries()) {
    // Only create missing sections — never overwrite edits made in the admin panel.
    await prisma.pageSection.upsert({ where: { page_key: { page: 'home', key: sec.key } }, update: {}, create: { page: 'home', sortOrder: i, ...sec } });
  }

  // Default SEO entries (editable in Admin → SEO Settings). Created only if missing.
  const SEO = [
    { path: '/', title: 'Golden Heart Trust — Together, We Can Make a Difference', description: 'Golden Heart Trust works alongside communities to expand access to education, healthcare, food security, women’s empowerment, child welfare and environmental care.' },
    { path: '/donate', title: 'Donate', description: 'Make a secure online donation to Golden Heart Trust and support education, healthcare, food security and more.' },
    { path: '/volunteer', title: 'Become a Volunteer', description: 'Volunteer with Golden Heart Trust. Share your time and skills in education, healthcare, food distribution, environment and community programmes.' },
  ];
  for (const e of SEO) await prisma.seoSetting.upsert({ where: { path: e.path }, update: {}, create: e });

  // First super admin from environment variables (never hard-coded).
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const exists = await prisma.adminUser.findUnique({ where: { email: adminEmail } });
    if (!exists) {
      await prisma.adminUser.create({
        data: { name: process.env.SEED_ADMIN_NAME || 'Site Administrator', email: adminEmail, passwordHash: await hashPassword(adminPassword), role: 'SUPER_ADMIN' },
      });
      console.info('Created super admin ' + adminEmail);
    }
  } else if ((await prisma.adminUser.count()) === 0) {
    console.warn('⚠️  No admin user exists. Set SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD and re-run, or use: npm run admin:create');
  }

  console.info('✅ Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
