import { PageHeader } from '../../components/common/PageHeader';
import { SecuritySettings } from '../../components/settings/SecuritySettings';

export function AdminProfilePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Account Security"
        subtitle="Manage your administrator account password and session security."
      />
      <SecuritySettings />
    </div>
  );
}
