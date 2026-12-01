import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { Notice } from '@/components/ui/Elements';
import { Reveal } from '@/components/ui/Motion';
import { useOrganization, useSiteName } from '@/context/OrganizationContext';
import { LEGAL_HERO } from '@/assets/images';

type Section = { h: string; p: string[] };

const PRIVACY: Section[] = [
  {
    h: 'Information we collect',
    p: [
      'We collect only the information you choose to give us through our forms: your name, email address and mobile number, and — depending on the form — your donation details, volunteer application details (such as date of birth, address, skills and availability), event registration details or the content of your message.',
      'We do not collect or store card numbers, UPI IDs, bank account details or any other payment credentials. Payments are processed by our payment partner, Razorpay, and we store only the payment reference and status needed to confirm your donation and issue a receipt.',
    ],
  },
  {
    h: 'How we use your information',
    p: [
      'To process donations, verify payments and send receipts; to process volunteer applications and event registrations; to respond to enquiries; and, if you subscribe, to send our newsletter.',
      'We do not sell, rent or trade your personal information. We do not share it with third parties for their marketing.',
    ],
  },
  {
    h: 'Beneficiary stories and photographs',
    p: [
      'We publish beneficiary stories only with informed consent. Names may be withheld, and photographs are published only with separate, explicit permission.',
    ],
  },
  {
    h: 'Data retention and security',
    p: [
      'We keep personal information only as long as necessary for the purpose it was collected for, or as required by law (for example, financial records for donations). We use reasonable technical and organisational safeguards to protect it.',
    ],
  },
  {
    h: 'Your choices',
    p: [
      'You can unsubscribe from our newsletter at any time using the link in every email. You may request access to, correction of or deletion of your personal information by contacting us.',
    ],
  },
  {
    h: 'Cookies',
    p: ['This website does not use advertising or tracking cookies. Essential technical storage may be used by our payment partner during checkout.'],
  },
];

const TERMS: Section[] = [
  {
    h: 'Use of this website',
    p: ['By using this website you agree to use it lawfully and not to misuse its forms, attempt to disrupt the service or access data that is not intended for you.'],
  },
  {
    h: 'Donations',
    p: [
      'Donations are voluntary contributions to Golden Heart Trust. Donations are applied to the purpose you select wherever possible; where a programme is fully funded, contributions may be used where they are most needed within our charitable objectives.',
      'Tax exemption is applicable only if the organisation holds a valid approval under the applicable law (for example Section 80G of the Income Tax Act, 1961). Unless such an approval is stated on your receipt, donations should not be assumed to be tax-deductible.',
      'If you believe a donation was made in error or you were charged incorrectly, please contact us within 7 days with your reference ID. Refunds are considered on a case-by-case basis and processed to the original payment method.',
    ],
  },
  {
    h: 'Content',
    p: [
      'Content on this website is provided for information and is updated regularly by Golden Heart Trust. While we aim to keep it accurate, programme details may change.',
    ],
  },
  {
    h: 'Changes',
    p: ['We may update these terms from time to time. The latest version will always be available on this page.'],
  },
];

export default function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { org } = useOrganization();
  const siteName = useSiteName();
  const isPrivacy = kind === 'privacy';
  const sections = isPrivacy ? PRIVACY : TERMS;
  const title = isPrivacy ? 'Privacy Policy' : 'Terms & Conditions';

  return (
    <>
      <Seo title={title} description={isPrivacy ? 'How Golden Heart Trust collects, uses and protects your personal information.' : 'Terms and conditions for using the Golden Heart Trust website and making donations.'} />
      <PageHero eyebrow="Legal" title={title} image={LEGAL_HERO} crumbs={[{ label: title }]} compact />
      <section className="section">
        <div className="container-page max-w-3xl">
          <Notice className="mb-12">This document is a starting template and should be reviewed by the trust (and a legal adviser) before the website goes live.</Notice>
          {sections.map((s, i) => (
            <Reveal key={s.h} delay={i * 0.03} className="mb-12">
              <h2 className="text-3xl font-semibold">
                <span className="mr-3 text-gold-deep">{String(i + 1).padStart(2, '0')}</span>
                {s.h}
              </h2>
              {s.p.map((p, j) => (
                <p key={j} className="mt-4 leading-relaxed text-muted">
                  {p.split('Golden Heart Trust').join(siteName)}
                </p>
              ))}
            </Reveal>
          ))}
          <Reveal>
            <h2 className="text-3xl font-semibold">Contact</h2>
            <p className="mt-4 leading-relaxed text-muted">
              For any questions, contact us at{' '}
              {org?.contact.email ? (
                <a href={`mailto:${org.contact.email}`} className="font-semibold text-forest underline decoration-gold underline-offset-2">
                  {org.contact.email}
                </a>
              ) : (
                'the email address on our contact page'
              )}
              .
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
