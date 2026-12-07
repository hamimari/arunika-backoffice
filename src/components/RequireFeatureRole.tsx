import { useEffect } from 'react';
import { Alert, Spin } from 'antd';
import type { PpFeatureRole } from '../api/pp';
import { useAuthStore } from '../store/authStore';

interface Props {
  /** Any one of these opens the page. */
  roles: PpFeatureRole[];
  children: React.ReactNode;
}

/** Hides a page from admins without the role. The server checks every call. */
export default function RequireFeatureRole({ roles, children }: Props) {
  const mine = useAuthStore((s) => s.featureRoles);
  const loaded = useAuthStore((s) => s.featureRolesLoaded);
  const load = useAuthStore((s) => s.loadFeatureRoles);

  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  if (!loaded) return <Spin aria-label="Memuat peran" />;
  if (!roles.some((r) => mine.includes(r))) {
    // Alert, not Result: Result pulls its illustrations into the bundle.
    return (
      <Alert
        type="warning"
        showIcon
        title="Tidak punya akses"
        description="Halaman ini butuh peran Peta Petualangan. Minta Publisher menambahkannya di Pengaturan & peran."
      />
    );
  }
  return <>{children}</>;
}
