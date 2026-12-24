import type { ReactNode } from 'react';
import { PublicNavbar } from '../components/navigation/PublicNavbar';

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-brand-900">
      <PublicNavbar />
      <main>{children}</main>
    </div>
  );
}
