-- Golden Hours Trust - Madurai-based website content
-- Rewrites the organisation profile, causes, projects, events, page headings, hero slides
-- and SEO text so the whole site is centred on Madurai.
-- Safe to run more than once. Everything here can still be edited later in the admin panel.
-- Note: people's personal bios (Admin -> Team) are NOT changed.

-- ───────── Organisation (About Us & Organisation) ─────────
UPDATE `Organization` SET
  `city` = 'Madurai',
  `state` = 'Tamil Nadu',
  `tagline` = 'Serving Madurai with compassion — together, we can make a difference.',
  `shortDescription` = 'Golden Hours Trust is a Madurai-based non-profit working with families across Madurai city and district to expand access to education, healthcare, nutrition and dignified livelihoods.',
  `about` = 'Based in Madurai, Golden Hours Trust brings together volunteers, donors and local communities to address the everyday challenges faced by families in need — from the neighbourhoods of Madurai city to villages across the district such as Melur, Thirumangalam, Usilampatti and Vadipatti. We focus on practical, community-led programmes in education, healthcare, food security, women’s empowerment, child welfare and environmental care — always guided by transparency, respect and accountability.',
  `story` = REPLACE(REPLACE(REPLACE(`story`,
              'Golden Heart Trust was founded on a simple belief', 'Golden Hours Trust was founded in Madurai on a simple belief'),
              'to help families nearby', 'to help families in their own Madurai neighbourhoods'),
              'Golden Heart Trust', 'Golden Hours Trust'),
  `mission` = 'To empower underprivileged individuals and communities across Madurai by providing access to quality education, healthcare, nutrition and opportunities for sustainable livelihoods — with dignity, compassion and accountability.',
  `vision` = 'A compassionate and inclusive Madurai — and Tamil Nadu — where every person has the opportunity to live with dignity, health and hope for the future.'
WHERE `id` = (SELECT id FROM (SELECT MIN(id) AS id FROM `Organization`) o);

-- ───────── Causes ─────────
UPDATE `Cause` SET `shortDescription` = 'Helping children across Madurai learn, stay in school and build brighter futures.' WHERE `slug` = 'education-for-everyone';
UPDATE `Cause` SET `shortDescription` = 'Bringing basic healthcare, health awareness and medical support closer to families in Madurai’s neighbourhoods and villages.' WHERE `slug` = 'healthcare-support';
UPDATE `Cause` SET `shortDescription` = 'Ensuring no family in Madurai goes to bed hungry, through nutritious meals and food kits.' WHERE `slug` = 'food-for-everyone';
UPDATE `Cause` SET `shortDescription` = 'Building skills, confidence and financial independence for women and girls in Madurai.' WHERE `slug` = 'women-empowerment';
UPDATE `Cause` SET `shortDescription` = 'Protecting childhoods across Madurai with care, nutrition, safety and the chance to dream.' WHERE `slug` = 'child-welfare';
UPDATE `Cause` SET `shortDescription` = 'Caring for Madurai’s environment through tree planting, clean-ups, water conservation and sustainable habits.' WHERE `slug` = 'environmental-protection';
UPDATE `Cause` SET `shortDescription` = 'Strengthening communities across Madurai district with shared resources, awareness and local leadership.' WHERE `slug` = 'community-development';

UPDATE `Cause` SET `description` = CONCAT(`description`, '\n\nIn Madurai, we work with families in city neighbourhoods and nearby villages, alongside parents, teachers and volunteers, so that no child has to give up on learning.') WHERE `slug` = 'education-for-everyone' AND `description` NOT LIKE '%Madurai%';
UPDATE `Cause` SET `description` = CONCAT(`description`, '\n\nOur health camps are held in Madurai city and in villages across the district, bringing check-ups and awareness to people who find it hard to reach a hospital.') WHERE `slug` = 'healthcare-support' AND `description` NOT LIKE '%Madurai%';
UPDATE `Cause` SET `description` = CONCAT(`description`, '\n\nAcross Madurai, volunteers identify households in need and deliver food with dignity — including to elderly people living alone.') WHERE `slug` = 'food-for-everyone' AND `description` NOT LIKE '%Madurai%';
UPDATE `Cause` SET `description` = CONCAT(`description`, '\n\nWe run sessions for women in Madurai and nearby villages, building on local skills such as tailoring and small home businesses.') WHERE `slug` = 'women-empowerment' AND `description` NOT LIKE '%Madurai%';
UPDATE `Cause` SET `description` = CONCAT(`description`, '\n\nIn Madurai, we work with families, schools and local volunteers to keep children healthy, safe and learning.') WHERE `slug` = 'child-welfare' AND `description` NOT LIKE '%Madurai%';
UPDATE `Cause` SET `description` = CONCAT(`description`, '\n\nFrom tree planting in Madurai neighbourhoods to clean-up drives along the Vaigai, we invite everyone to care for the city we share.') WHERE `slug` = 'environmental-protection' AND `description` NOT LIKE '%Madurai%';
UPDATE `Cause` SET `description` = CONCAT(`description`, '\n\nAcross Madurai district, we help residents learn about and access government welfare schemes, and support local leaders who improve their own communities.') WHERE `slug` = 'community-development' AND `description` NOT LIKE '%Madurai%';

-- ───────── Projects ─────────
UPDATE `Project` SET `location` = 'Sellur, Madurai', `summary` = 'An after-school learning space in Madurai offering study support, books and mentoring for children.' WHERE `slug` = 'community-learning-centre';
UPDATE `Project` SET `location` = 'Madurai City', `summary` = 'Monthly dry-ration kits for families facing food insecurity and elderly people living alone in Madurai.' WHERE `slug` = 'monthly-ration-kit-drive';
UPDATE `Project` SET `location` = 'Melur & Thirumangalam, Madurai District', `summary` = 'A series of free health check-up camps in villages across Madurai district, with qualified doctors and follow-up support.' WHERE `slug` = 'rural-health-camp-series';
UPDATE `Project` SET `location` = 'Vaigai riverbank, Madurai', `summary` = 'Tree planting and care with Madurai residents and school eco-clubs.' WHERE `slug` = 'green-neighbourhoods';
UPDATE `Project` SET `location` = 'Thiruparankundram, Madurai', `summary` = 'Vocational tailoring training with financial-literacy sessions for women in Madurai.' WHERE `slug` = 'women-skills-tailoring-programme';
UPDATE `Project` SET `location` = 'Usilampatti, Madurai District', `summary` = 'Community sessions on safe drinking water, sanitation and hygiene in Madurai district villages.' WHERE `slug` = 'clean-water-awareness';

-- ───────── Events ─────────
UPDATE `Event` SET `location` = 'Madurai City', `summary` = 'Free general health check-ups and wellness guidance for families in Madurai.' WHERE `slug` = 'community-health-camp';
UPDATE `Event` SET `location` = 'Vaigai riverbank, Madurai', `summary` = 'Plant native saplings with us and help make Madurai’s neighbourhoods greener.' WHERE `slug` = 'tree-plantation-drive';
UPDATE `Event` SET `location` = '159C, Kamarajar Salai, Madurai', `summary` = 'Meet the team at our Madurai office, learn about our programmes and find the best way for you to help.' WHERE `slug` = 'volunteer-orientation-day';
UPDATE `Event` SET `location` = 'Madurai', `summary` = 'Distribution of school bags, notebooks and stationery to Madurai children before the academic year.' WHERE `slug` = 'school-kit-distribution';
UPDATE `Event` SET `location` = 'Madurai', `summary` = 'Volunteers packed and distributed ration kits to families in need across Madurai.' WHERE `slug` = 'food-relief-drive';

-- ───────── Home page sections & hero slides ─────────
UPDATE `PageSection` SET `subtitle` = 'Every act of kindness creates a better future. Join Golden Hours Trust in building stronger communities across Madurai and transforming lives.' WHERE `page` = 'home' AND `key` IN ('hero', 'slide-1');
UPDATE `PageSection` SET `ctaLabel` = 'Madurai · Education · Child welfare' WHERE `page` = 'home' AND `key` = 'slide-1';
UPDATE `PageSection` SET `subtitle` = 'Learning centres, school kits and mentoring that help Madurai’s children stay in school and dream bigger.' WHERE `page` = 'home' AND `key` = 'slide-2';
UPDATE `PageSection` SET `subtitle` = 'Nutritious meals and ration kits delivered with dignity to the Madurai families who need them most.' WHERE `page` = 'home' AND `key` = 'slide-3';
UPDATE `PageSection` SET `subtitle` = 'Tree planting, clean-ups and eco-clubs that bring Madurai together for the planet.' WHERE `page` = 'home' AND `key` = 'slide-4';
UPDATE `PageSection` SET `title` = 'Compassion in action, rooted in Madurai.', `subtitle` = 'About Golden Hours Trust' WHERE `page` = 'home' AND `key` = 'about';
UPDATE `PageSection` SET `subtitle` = 'Six focus areas, one purpose — helping Madurai families move from hardship to hope with dignity.' WHERE `page` = 'home' AND `key` = 'causes';
UPDATE `PageSection` SET `title` = 'Real work, on the ground in Madurai' WHERE `page` = 'home' AND `key` = 'projects';
UPDATE `PageSection` SET `title` = 'A future where every life in Madurai is lived with dignity' WHERE `page` = 'home' AND `key` = 'mission_vision';
UPDATE `PageSection` SET `title` = 'Voices from the Madurai communities we serve' WHERE `page` = 'home' AND `key` = 'stories';
UPDATE `PageSection` SET `subtitle` = 'Share your time, skills and compassion. Whether you can teach, organise, design, heal or simply lend a hand — there is a place for you in our Madurai volunteer family.' WHERE `page` = 'home' AND `key` = 'volunteer_cta';
UPDATE `PageSection` SET `title` = 'Join us in person in Madurai' WHERE `page` = 'home' AND `key` = 'events';
UPDATE `PageSection` SET `title` = 'Moments that move us, across Madurai' WHERE `page` = 'home' AND `key` = 'gallery';
UPDATE `PageSection` SET `subtitle` = 'Every rupee is used with care and accountability — for education, healthcare, nutrition and dignified livelihoods across Madurai.' WHERE `page` = 'home' AND `key` = 'donation_cta';
UPDATE `PageSection` SET `subtitle` = 'Occasional updates on our work in Madurai, upcoming events and ways to help. No spam — unsubscribe anytime.' WHERE `page` = 'home' AND `key` = 'newsletter';

-- ───────── Inner page headers ─────────
UPDATE `PageSection` SET `subtitle` = 'Together, we can make a difference in Madurai.' WHERE `page` = 'about' AND `key` = 'hero';
UPDATE `PageSection` SET `subtitle` = 'Each cause is a commitment to the people and communities of Madurai. Learn what we do, why it matters and how you can help.' WHERE `page` = 'causes' AND `key` = 'hero';
UPDATE `PageSection` SET `subtitle` = 'Every project is planned with Madurai communities, delivered with care and reported transparently.' WHERE `page` = 'projects' AND `key` = 'hero';
UPDATE `PageSection` SET `subtitle` = 'We believe supporters deserve transparent, verified reporting. Here is how your support turns into change in Madurai.' WHERE `page` = 'impact' AND `key` = 'hero';
UPDATE `PageSection` SET `subtitle` = 'A glimpse into our programmes and events across Madurai, and the people who make them possible.' WHERE `page` = 'gallery' AND `key` = 'hero';
UPDATE `PageSection` SET `subtitle` = 'Join our community events across Madurai and see the difference we make together.' WHERE `page` = 'events' AND `key` = 'hero';
UPDATE `PageSection` SET `subtitle` = 'Questions, partnerships, ideas or a story to share — visit us on Kamarajar Salai, Madurai, or reach out and our team will respond as soon as possible.' WHERE `page` = 'contact' AND `key` = 'hero';
UPDATE `PageSection` SET `subtitle` = 'Your donation helps us reach more families across Madurai with education, healthcare, nutrition and hope.' WHERE `page` = 'donate' AND `key` = 'hero';
UPDATE `PageSection` SET `subtitle` = 'Your time and skills can change lives in Madurai. Join our volunteer family — we will find the role that fits you.' WHERE `page` = 'volunteer' AND `key` = 'hero';

-- ───────── SEO (Admin -> SEO Settings) ─────────
UPDATE `SeoSetting` SET `title` = 'Golden Hours Trust, Madurai — Together, We Can Make a Difference',
  `description` = 'Golden Hours Trust is a Madurai-based NGO working with communities across Madurai to expand access to education, healthcare, food security, women’s empowerment, child welfare and environmental care.' WHERE `path` = '/';
UPDATE `SeoSetting` SET `description` = 'Make a secure online donation to Golden Hours Trust, Madurai, and support education, healthcare, food security and more across Madurai.' WHERE `path` = '/donate';
UPDATE `SeoSetting` SET `description` = 'Volunteer with Golden Hours Trust in Madurai. Share your time and skills in education, healthcare, food distribution, environment and community programmes.' WHERE `path` = '/volunteer';

-- ───────── Old name in placeholder texts ─────────
UPDATE `Testimonial` SET `quote` = REPLACE(`quote`, 'Golden Heart Trust', 'Golden Hours Trust') WHERE `quote` LIKE '%Golden Heart Trust%';
