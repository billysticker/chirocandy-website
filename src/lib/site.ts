export const PIXEL_ID = '1677430622530607';

export const SITE = {
  name: 'ChiroCandy Marketing, LLC',
  title: 'ChiroCandy',
  url: 'https://chirocandy.com',
  description:
    'ChiroCandy is a founder-led marketing company for chiropractic and healthcare practices. Services include advertising, SEO, websites, AI visibility and inquiry follow-up.',
  phone: '+1-800-662-1745',
  phoneDisplay: '1-800-662-1745',
  scheduleUrl: '/schedule/',
  email: 'support@chirocandy.com',
  gaMeasurementId: 'G-Q7RJFLCYWB',
  facebookPixelId: PIXEL_ID,
  foundingYear: 2015,
  logo: '/images/logo-white.png',
  ogImage: '/images/og-card.jpg',
  address: {
    street: '2257 N Loop 336 W, Ste 140471',
    city: 'Conroe',
    region: 'TX',
    postalCode: '77304',
    country: 'US',
  },
  sameAs: [
    'https://www.facebook.com/chirocandy',
    'https://instagram.com/chirocandymarketing',
    'https://www.youtube.com/c/BillySticker',
    'https://twitter.com/billysticker',
    'https://www.linkedin.com/company/chirocandy',
  ],
  knowsAbout: [
    'Healthcare practice marketing',
    'Chiropractic marketing',
    'Patient acquisition',
    'Facebook ads for healthcare',
    'Google Ads for healthcare',
    'Local SEO',
    'Answer engine optimization',
    'AI campaign audits',
    'AI patient follow-up',
    'Voice AI for healthcare practices',
    'Practice websites',
    'Patient reactivation',
  ],
} as const;

export const BILLY_STICKER = {
  name: 'Billy Sticker',
  jobTitle: 'Founder & CEO',
  url: '/about/billy-sticker/',
  personalUrl: 'https://billysticker.com/',
  image: '/images/billy-speaking.jpg',
  description:
    'Billy Sticker founded ChiroCandy in 2015 and leads its marketing services for chiropractic and healthcare practices.',
} as const;

export const NAV = {
  services: [
    { href: '/services/facebook-advertising/', label: 'Facebook Ads' },
    { href: '/services/google-advertising/', label: 'Google Ads' },
    { href: '/services/search-engine-optimization/', label: 'SEO & AI Search' },
    { href: '/services/ai-visibility/', label: 'AI Visibility & AEO' },
    { href: '/services/web-design/', label: 'Web Design' },
    { href: '/services/ai-patient-coordinator/', label: 'AI CA™ Chat & SMS' },
    { href: '/services/voice-ai/', label: 'Voice AI' },
    { href: '/services/reactivation-campaigns/', label: 'Patient Reactivation' },
    {
      href: '/services/chiropractic-social-media-marketing/',
      label: 'Social Media Marketing',
    },
  ],
  programs: [
    { href: '/get-new-patients/', label: 'Get New Patients' },
    { href: '/done-for-you-program/', label: 'Done-For-You Program' },
    { href: '/training-program/', label: 'Training Program' },
  ],
  frameworks: [
    { href: '/frameworks/known-found-trusted/', label: 'Known / Found / Trusted' },
    { href: '/frameworks/perfect-patient-tribe-turbine/', label: 'Perfect Patient Tribe Turbine' },
    { href: '/frameworks/3d-x-framework/', label: '3D-X Framework' },
    { href: '/frameworks/7-11-4-framework/', label: '7-11-4 Framework' },
    { href: '/frameworks/4-o-framework/', label: '4-O Framework' },
  ],
  trainings: [
    {
      href: 'https://getpatients.com/ai-training/replay/',
      label: 'AI Visibility Training (Replay)',
    },
    {
      href: 'https://go.chirocandy.com/next-1-million-training',
      label: 'Your Next $1M',
    },
    {
      href: 'https://chirocandy.com/12-ways-recut',
      label: '12-Ways Training (Recut)',
    },
    {
      href: 'https://go.chirocandy.com/2026-workshop',
      label: '2026 Marketing Plan Workshop',
    },
    {
      href: 'https://go.chirocandy.com/aitlas-agent-training',
      label: 'Aitlas Agent',
    },
    {
      href: 'https://chatcandy.ai/local-seo-replay',
      label: 'Local SEO',
    },
    {
      href: 'https://go.chirocandy.com/hooks',
      label: 'Video Hooks',
    },
  ],
  resources: [
    { href: '/resources/', label: 'Resource Library' },
    { href: '/case-studies/', label: 'Case Studies' },
    { href: '/ai-website-workbook/', label: 'AI Website Workbook' },
    { href: '/blog/', label: 'Blog' },
    { href: '/podcasts/', label: 'Podcast' },
    { href: '/news-and-media/', label: 'News & Media' },
    { href: '/testimonials/', label: 'Testimonials' },
  ],
  company: [
    { href: '/about-us/', label: 'About Us' },
    { href: '/faqs/', label: 'FAQs' },
    { href: '/contact-us/', label: 'Contact' },
  ],
} as const;

export const HOME_FAQS = [
  {
    question: 'What is ChiroCandy?',
    answer:
      'ChiroCandy is a founder-led growth system for chiropractic and healthcare practices. Since 2015 it has combined ads, SEO, websites, CTV, reactivation, and AI so practices become known, found, and trusted in their market.',
  },
  {
    question: 'Who does ChiroCandy work with?',
    answer:
      'ChiroCandy works with chiropractic and healthcare practices evaluating marketing services and lead follow-up. Use the services guide to compare what each engagement can cover.',
  },
  {
    question: 'How does ChiroCandy help a practice get found by AI search?',
    answer:
      'ChiroCandy offers websites, local SEO and AI visibility work. Ask which pages, facts and reports the proposal covers. Search rankings and AI recommendations depend on the platform.',
  },
  {
    question: 'How does ChiroCandy use AI?',
    answer:
      'AI CA supports chat and SMS follow-up. Voice AI is a separate phone service. Confirm your channels, appointment workflow, staff handoff and data rules in the proposed scope.',
  },
  {
    question: 'What happens on a ChiroCandy strategy call?',
    answer:
      'Bring the outcomes you want, your current channels and who handles new inquiries. The call helps identify what to check and which next step fits.',
  },
  {
    question: 'How do I contact ChiroCandy?',
    answer:
      'Call 1-800-662-1745 or book a strategy call on chirocandy.com. Email support@chirocandy.com for existing-client support. Hours are Monday through Friday, 9:00 am to 5:00 pm Central.',
  },
] as const;
