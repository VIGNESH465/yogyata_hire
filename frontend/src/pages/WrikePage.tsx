import AnnouncementBannerMain from "../sections/announcement-banner-main/App.jsx"
import "../sections/announcement-banner-main/style.css"
import CustomerLogos from "../sections/customer-logos/App.jsx"
import "../sections/customer-logos/style.css"
import WrikeAiCapabilities from "../sections/wrike-ai-capabilities/App.jsx"
import "../sections/wrike-ai-capabilities/style.css"
import WorkLifecyclePlatform from "../sections/work-lifecycle-platform/App.jsx"
import "../sections/work-lifecycle-platform/style.css"
import SolutionsForTeams from "../sections/solutions-for-teams/App.jsx"
import "../sections/solutions-for-teams/style.css"
import Collaborate2026Promotion from "../sections/collaborate-2026-promotion/App.jsx"
import "../sections/collaborate-2026-promotion/style.css"
import Integrations from "../sections/integrations/App.jsx"
import "../sections/integrations/style.css"
import TemplatesAndProfessional from "../sections/templates-and-professional/App.jsx"
import "../sections/templates-and-professional/style.css"
import CustomerTestimonials from "../sections/customer-testimonials/App.jsx"
import "../sections/customer-testimonials/style.css"
import SignupCallToAction from "../sections/signup-call-to-action/App.jsx"
import "../sections/signup-call-to-action/style.css"
import AwardsAndCertifications from "../sections/awards-and-certifications/App.jsx"
import "../sections/awards-and-certifications/style.css"
import Footer from "../sections/footer/App.jsx"
import "../sections/footer/style.css"
import "../sections/wrike-shared.css"

export default function WrikePage() {
  return (
    <div className="wrike-page">
      <div className="announcement-banner-main-root"><AnnouncementBannerMain /></div>
      <div className="customer-logos-root"><CustomerLogos /></div>
      <div className="wrike-ai-capabilities-root"><WrikeAiCapabilities /></div>
      <div className="work-lifecycle-platform-root"><WorkLifecyclePlatform /></div>
      <div className="solutions-for-teams-root"><SolutionsForTeams /></div>
      <div className="collaborate-2026-promotion-root"><Collaborate2026Promotion /></div>
      <div className="integrations-root"><Integrations /></div>
      <div className="templates-and-professional-root"><TemplatesAndProfessional /></div>
      <div className="customer-testimonials-root"><CustomerTestimonials /></div>
      <div className="signup-call-to-action-root"><SignupCallToAction /></div>
      <div className="awards-and-certifications-root"><AwardsAndCertifications /></div>
      <div className="footer-root"><Footer /></div>
    </div>
  )
}
