import { Link, useLocation } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { FacebookIcon, InstagramIcon, LinkedinIcon, XIcon, YoutubeIcon } from '@/components/ui/SocialIcons';
import { Logo } from '@/components/Logo';
import { NewsletterForm } from '@/components/NewsletterForm';
import { useOrganization, useSiteName } from '@/context/OrganizationContext';
import { NAV_LINKS } from './Navbar';

const CAUSE_LINKS = [
  { to: '/causes/education-for-everyone', label: 'Education for Everyone' },
  { to: '/causes/healthcare-support', label: 'Healthcare Support' },
  { to: '/causes/food-for-everyone', label: 'Food for Everyone' },
  { to: '/causes/women-empowerment', label: 'Women Empowerment' },
  { to: '/causes/child-welfare', label: 'Child Welfare' },
  { to: '/causes/environmental-protection', label: 'Environmental Protection' },
];

const SOCIAL = [
  { key: 'facebook', icon: FacebookIcon, label: 'Facebook' },
  { key: 'instagram', icon: InstagramIcon, label: 'Instagram' },
  { key: 'x', icon: XIcon, label: 'X (Twitter)' },
  { key: 'youtube', icon: YoutubeIcon, label: 'YouTube' },
  { key: 'linkedin', icon: LinkedinIcon, label: 'LinkedIn' },
] as const;

export function Footer() {
  const { org } = useOrganization();
  const siteName = useSiteName();
  const year = new Date().getFullYear();
  // The homepage has its own newsletter section, so the footer band is hidden there.
  const showNewsletter = useLocation().pathname !== '/';
  const socials = SOCIAL.filter((s) => org?.socialLinks?.[s.key]);

  return (
    <footer className="grain relative overflow-hidden bg-deep text-white/75">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full bg-gold/10 blur-3xl" />

      {/* Newsletter band */}
      {showNewsletter && (
      <div className="container-page relative border-b border-white/10 py-16">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <span className="eyebrow eyebrow-light">Newsletter</span>
            <h2 className="mt-4 text-3xl font-semibold text-white sm:text-4xl">Stay close to the stories you make possible.</h2>
          </div>
          <NewsletterForm source="footer" />
        </div>
      </div>
      )}

      <div className="container-page relative grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo light />
          <p className="mt-6 max-w-sm leading-relaxed">
            {org?.shortDescription ??
              `${siteName} works alongside communities to expand access to education, healthcare, nutrition and dignified livelihoods.`}
          </p>
          {socials.length > 0 && (
            <ul className="mt-8 flex gap-3" aria-label="Social media">
              {socials.map(({ key, icon: Icon, label }) => (
                <li key={key}>
                  <a
                    href={org!.socialLinks[key]}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="grid h-11 w-11 place-items-center rounded-full border border-white/15 transition hover:-translate-y-0.5 hover:border-gold hover:bg-gold hover:text-deep"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label="Footer quick links" className="lg:col-span-2">
          <h3 className="font-sans text-sm font-bold uppercase tracking-[0.2em] text-gold">Quick Links</h3>
          <ul className="mt-6 space-y-3">
            {[...NAV_LINKS.slice(1), { to: '/volunteer', label: 'Volunteer' }, { to: '/donate', label: 'Donate' }].map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="transition-colors hover:text-gold">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Our causes" className="lg:col-span-3">
          <h3 className="font-sans text-sm font-bold uppercase tracking-[0.2em] text-gold">Our Causes</h3>
          <ul className="mt-6 space-y-3">
            {CAUSE_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="transition-colors hover:text-gold">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="lg:col-span-3">
          <h3 className="font-sans text-sm font-bold uppercase tracking-[0.2em] text-gold">Contact</h3>
          <ul className="mt-6 space-y-4">
            <li className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
              <span>{org?.contact.address && org.contact.hasAddress ? org.contact.address : 'Office address will be published soon.'}</span>
            </li>
            {org?.contact.phone && (
              <li className="flex gap-3">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
                <a href={`tel:${org.contact.phone.replace(/\s/g, '')}`} className="hover:text-gold">
                  {org.contact.phone}
                </a>
              </li>
            )}
            {org?.contact.email && (
              <li className="flex gap-3">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
                <a href={`mailto:${org.contact.email}`} className="break-words hover:text-gold">
                  {org.contact.email}
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-4 py-7 text-sm sm:flex-row">
          <p>© {year} {siteName}. All rights reserved.</p>
          <ul className="flex gap-6">
            <li>
              <Link to="/privacy-policy" className="hover:text-gold">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-gold">
                Terms &amp; Conditions
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
