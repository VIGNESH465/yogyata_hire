import { PublicLayout } from '../../layouts/PublicLayout';
import { LandingHero } from '../../components/public/LandingHero';
import { PlatformShowcase } from '../../components/public/PlatformShowcase';
import { RolesSection } from '../../components/public/RolesSection';
import { AboutSection } from '../../components/public/AboutSection';
import { FaqSection } from '../../components/public/FaqSection';
import { CtaSection } from '../../components/public/CtaSection';

export function HomePage() {
  return (
    <PublicLayout>
      <LandingHero />
      <PlatformShowcase />
      <RolesSection />
      <AboutSection />
      <FaqSection />
      <CtaSection />
    </PublicLayout>
  );
}
