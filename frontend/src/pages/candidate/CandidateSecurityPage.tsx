import { PageHeader } from '../../components/common/PageHeader';
import { SecuritySettings } from '../../components/settings/SecuritySettings';

export function CandidateSecurityPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Account and Security"
        subtitle="Update your password and manage your active session security."
      />
      <SecuritySettings />
    </div>
  );
}
