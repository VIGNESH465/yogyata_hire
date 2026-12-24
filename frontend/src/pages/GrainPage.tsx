import NavigationHeroAndCustomer from '../sections/navigation-hero-and-customer/App.jsx';
import '../sections/navigation-hero-and-customer/style.css';
import UniversalMeetingCapture from '../sections/universal-meeting-capture/App.jsx';
import '../sections/universal-meeting-capture/style.css';
import MeetingContextForAi from '../sections/meeting-context-for-ai/App.jsx';
import '../sections/meeting-context-for-ai/style.css';
import AiAgentIntegrations from '../sections/ai-agent-integrations/App.jsx';
import '../sections/ai-agent-integrations/style.css';
import TeamCollaboration from '../sections/team-collaboration/App.jsx';
import '../sections/team-collaboration/style.css';
import ProductivityResults from '../sections/productivity-results/App.jsx';
import '../sections/productivity-results/style.css';
import IntegrationsAndAi from '../sections/integrations-and-ai/App.jsx';
import '../sections/integrations-and-ai/style.css';
import FrequentlyAskedQuestions from '../sections/frequently-asked-questions/App.jsx';
import '../sections/frequently-asked-questions/style.css';
import FreePlanCallToAction from '../sections/free-plan-call-to-action/App.jsx';
import '../sections/free-plan-call-to-action/style.css';
import Footer from '../sections/footer/App.jsx';
import '../sections/footer/style.css';
import '../sections/grain-shared.css';

export default function GrainPage() {
  return (
    <div className="grain-page">
      <div className="navigation-hero-and-customer-root"><NavigationHeroAndCustomer /></div>
      <div className="universal-meeting-capture-root"><UniversalMeetingCapture /></div>
      <div className="meeting-context-for-ai-root"><MeetingContextForAi /></div>
      <div className="ai-agent-integrations-root"><AiAgentIntegrations /></div>
      <div className="team-collaboration-root"><TeamCollaboration /></div>
      <div className="productivity-results-root"><ProductivityResults /></div>
      <div className="integrations-and-ai-root"><IntegrationsAndAi /></div>
      <div className="frequently-asked-questions-root"><FrequentlyAskedQuestions /></div>
      <div className="free-plan-call-to-action-root"><FreePlanCallToAction /></div>
      <div className="footer-root"><Footer /></div>
    </div>
  );
}
