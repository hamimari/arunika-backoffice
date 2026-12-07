import { Alert, Checkbox, Select, Table, Typography, message } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnsType } from 'antd/es/table';
import { adminsApi, type AdminAccount } from '../../api/admins';
import type { AdminRole } from '../../api/auth';
import { errorCode } from '../../api/huruf';
import { ppApi, type PpFeatureRole } from '../../api/pp';
import { useAuthStore, useCanPublish } from '../../store/authStore';

const { Paragraph } = Typography;

const FEATURE_ROLES: { role: PpFeatureRole; label: string }[] = [
  { role: 'pp_content', label: 'Konten Peta (pp_content)' },
  { role: 'pp_moderator', label: 'Moderator Peta (pp_moderator)' },
];

/** "Pengaturan & peran": who may only edit drafts and who may publish. */
export default function RolesPage() {
  const canPublish = useCanPublish();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admins'], queryFn: adminsApi.list });

  const setRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: AdminRole }) => adminsApi.setRole(id, role),
    onSuccess: (a) => {
      message.success(`${a.email} sekarang ${a.role === 'publisher' ? 'Publisher' : 'Editor'}`);
      queryClient.invalidateQueries({ queryKey: ['admins'] });
    },
    onError: (err) =>
      message.error(
        errorCode(err) === 'LAST_PUBLISHER'
          ? 'Minimal harus ada satu Publisher'
          : 'Gagal mengubah peran',
      ),
  });

  const setFeatureRoles = useMutation({
    mutationFn: ({ id, roles }: { id: string; roles: PpFeatureRole[] }) =>
      ppApi.setFeatureRoles(id, roles),
    onSuccess: async ({ id }) => {
      message.success('Peran fitur disimpan');
      if (id === localStorage.getItem('admin_id')) void useAuthStore.getState().loadFeatureRoles();
      await queryClient.invalidateQueries({ queryKey: ['admins'] });
    },
    onError: (err) =>
      message.error(
        errorCode(err) === 'ROLE_REQUIRED'
          ? 'Hanya Publisher yang bisa mengubah peran'
          : 'Gagal mengubah peran fitur',
      ),
  });

  const unknown = data?.some((a) => !a.feature_roles);

  const columns: ColumnsType<AdminAccount> = [
    { title: 'Email', dataIndex: 'email', key: 'email' },
    {
      title: 'Peran',
      key: 'role',
      width: 200,
      render: (_: unknown, a: AdminAccount) => (
        <Select<AdminRole>
          aria-label={`Peran ${a.email}`}
          value={a.role}
          disabled={!canPublish}
          style={{ width: 160 }}
          onChange={(role) => setRole.mutate({ id: a.id, role })}
          options={[
            { value: 'editor', label: 'Editor' },
            { value: 'publisher', label: 'Publisher' },
          ]}
        />
      ),
    },
    {
      title: 'Peta Petualangan',
      key: 'feature_roles',
      render: (_: unknown, a: AdminAccount) =>
        FEATURE_ROLES.map(({ role, label }) => (
          <Checkbox
            key={role}
            aria-label={`${role} untuk ${a.email}`}
            checked={a.feature_roles?.includes(role) ?? false}
            // The save replaces the whole set, so it needs the current one.
            disabled={!canPublish || !a.feature_roles || setFeatureRoles.isPending}
            onChange={(e) =>
              setFeatureRoles.mutate({
                id: a.id,
                roles: FEATURE_ROLES.map((f) => f.role).filter((r) =>
                  r === role ? e.target.checked : a.feature_roles!.includes(r),
                ),
              })
            }
          >
            {label}
          </Checkbox>
        )),
    },
  ];

  return (
    <>
      <h2>Pengaturan &amp; peran</h2>
      <Paragraph type="secondary">
        Editor bisa mengubah draft dan mengunggah file. Publisher juga bisa menerbitkan,
        menyembunyikan, mengubah urutan, mengembalikan versi, dan mengatur peran.
      </Paragraph>
      {!canPublish && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          title="Hanya Publisher yang bisa mengubah peran."
        />
      )}
      {unknown && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          title="Server belum melaporkan peran Peta Petualangan, jadi belum bisa diubah di sini."
        />
      )}
      <Table rowKey="id" columns={columns} dataSource={data ?? []} loading={isLoading} pagination={false} />
    </>
  );
}
