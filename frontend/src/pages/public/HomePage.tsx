import { PublicLayout } from '../../layouts/PublicLayout';
import { HeroSection } from './sections/HeroSection';
import { PlatformHighlightsSection } from './sections/PlatformHighlightsSection';
import { AICapabilitiesSection } from './sections/AICapabilitiesSection';
import { RecruitmentLifecycleSection } from './sections/RecruitmentLifecycleSection';
import { SolutionsSection } from './sections/SolutionsSection';
import { PracticalAssessmentBanner } from './sections/PracticalAssessmentBanner';
import { WorkflowToolsSection } from './sections/WorkflowToolsSection';
import { RecruitmentFeaturesSection } from './sections/RecruitmentFeaturesSection';
import { SamplePerspectivesSection } from './sections/SamplePerspectivesSection';
import { SignupCTASection } from './sections/SignupCTASection';
import { TrustPrinciplesSection } from './sections/TrustPrinciplesSection';
import { FooterSection } from './sections/FooterSection';

export function HomePage() {
  return (
    <PublicLayout>
      <HeroSection />
      <PlatformHighlightsSection />
      <AICapabilitiesSection />
      <RecruitmentLifecycleSection />
      <SolutionsSection />
      <PracticalAssessmentBanner />
      <WorkflowToolsSection />
      <RecruitmentFeaturesSection />
      <SamplePerspectivesSection />
      <SignupCTASection />
      <TrustPrinciplesSection />
      <FooterSection />
    </PublicLayout>
  );
}
