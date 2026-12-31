import { PageHeader } from '../../components/common/PageHeader';
import { SecuritySettings } from '../../components/settings/SecuritySettings';

export function RecruiterSecurityPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Account & Security"
        subtitle="Update your password and manage your active session security."
      />
      <SecuritySettings />
    </div>
  );
}
