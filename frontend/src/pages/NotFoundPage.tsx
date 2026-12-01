import { motion } from 'framer-motion';
import { Home, HeartHandshake } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { ButtonLink } from '@/components/ui/Button';
import { Img } from '@/components/ui/Img';
import { NOT_FOUND_IMAGE } from '@/assets/images';

export default function NotFoundPage() {
  return (
    <>
      <Seo title="Page not found" description="The page you are looking for could not be found." noindex />
      <section className="relative isolate grid min-h-screen place-items-center overflow-hidden bg-deep px-5 py-32 text-center">
        <Img src={NOT_FOUND_IMAGE} alt="" priority className="absolute inset-0 -z-10 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-deep/60 to-deep" aria-hidden />
        <div>
          <motion.p
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-[8rem] font-bold leading-none text-gold sm:text-[12rem]"
          >
            404
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-4 text-4xl font-semibold text-white sm:text-5xl">
            This page has wandered off.
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mx-auto mt-4 max-w-md text-white/70">
            The page you're looking for doesn't exist or may have moved. Let's get you back on track.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <ButtonLink to="/" icon={<Home className="h-4 w-4" />}>
              Back to Home
            </ButtonLink>
            <ButtonLink to="/donate" variant="outline-light" icon={<HeartHandshake className="h-4 w-4" />}>
              Make a Donation
            </ButtonLink>
          </motion.div>
        </div>
      </section>
    </>
  );
}
