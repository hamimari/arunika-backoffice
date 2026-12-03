import { Alert, Button, Card, Form, Input, Modal, Space, Table, Tag, Tooltip, message } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { accountApi } from '../../api/admin';
import type { AuthEvent, LoginMethod, UserConsent } from '../../api/admin';

/**
 * Akun pengguna (PRD B2–B6): how a user signs in, what they agreed to, and
 * their recent sign-in attempts. Nothing here shows or changes a password,
 * and Google account ids arrive masked from the backend.
 */

const PROVIDER_LABELS: Record<string, string> = {
  password: 'Email + password',
  google: 'Google',
};

const LINKED_VIA_LABELS: Record<string, string> = {
  signup: 'Saat daftar',
  settings: 'Dihubungkan di aplikasi',
  auto_link: 'Ditautkan otomatis',
  password_confirm: 'Ditautkan dengan password',
  migration: 'Akun lama',
};

const DOCUMENT_LABELS: Record<string, string> = {
  TERMS: 'Syarat & Ketentuan',
  PRIVACY: 'Kebijakan Privasi',
  PARENTAL: 'Persetujuan data anak',
};

const CHANNEL_LABELS: Record<string, string> = {
  email_signup: 'Daftar dengan email',
  google_signup: 'Daftar dengan Google',
  invite: 'Undangan',
  in_app: 'Di aplikasi',
};

const RESULT_LABELS: Record<string, { label: string; color: string }> = {
  success: { label: 'Berhasil', color: 'green' },
  cancelled: { label: 'Dibatalkan', color: 'default' },
  wrong_password: { label: 'Password salah', color: 'orange' },
  rejected_token: { label: 'Token ditolak', color: 'red' },
  locked: { label: 'Terkunci', color: 'red' },
  error: { label: 'Error', color: 'red' },
};

const dateTime = (v?: string | null) =>
  v ? new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error || fallback;

export default function AccountAccess({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [form] = Form.useForm<{ reason: string }>();

  const methods = useQuery({
    queryKey: ['user-login-methods', userId],
    queryFn: () => accountApi.loginMethods(userId),
  });
  const consents = useQuery({
    queryKey: ['user-consents', userId],
    queryFn: () => accountApi.consents(userId),
  });
  const events = useQuery({
    queryKey: ['user-auth-events', userId],
    queryFn: () => accountApi.authEvents(userId),
  });

  const unlink = useMutation({
    mutationFn: (reason: string) => accountApi.unlinkGoogle(userId, reason),
    onSuccess: () => {
      message.success('Tautan Google dilepas. Pengguna sudah diberi tahu lewat email.');
      setUnlinkOpen(false);
      form.resetFields();
      qc.invalidateQueries({ queryKey: ['user-login-methods', userId] });
    },
    onError: (err) => message.error(errorMessage(err, 'Gagal melepas tautan Google')),
  });

  const reset = useMutation({
    mutationFn: () => accountApi.sendPasswordReset(userId),
    onSuccess: () =>
      message.success('Email reset password dikirim (hanya jika alamat email sudah terverifikasi).'),
    onError: (err) => message.error(errorMessage(err, 'Gagal mengirim reset password')),
  });

  const hasPassword = methods.data?.some((m) => m.provider === 'password') ?? false;

  return (
    <>
      <Card title="Metode masuk" style={{ marginBottom: 24 }}>
        {methods.isError && <Alert type="error" showIcon message="Gagal memuat metode masuk" />}
        <Table<LoginMethod>
          dataSource={methods.data}
          rowKey="provider"
          loading={methods.isLoading}
          pagination={false}
          columns={[
            {
              title: 'Metode',
              dataIndex: 'provider',
              render: (v: string) => PROVIDER_LABELS[v] ?? v,
            },
            {
              title: 'Identitas',
              key: 'identity',
              render: (_, m) => (
                <Space direction="vertical" size={0}>
                  <span>{m.email || '-'}</span>
                  {m.subject_masked && (
                    <span style={{ color: '#888', fontSize: 12 }}>ID Google {m.subject_masked}</span>
                  )}
                </Space>
              ),
            },
            {
              title: 'Ditambahkan',
              key: 'added',
              render: (_, m) => (
                <Space direction="vertical" size={0}>
                  <span>{dateTime(m.created_at)}</span>
                  <span style={{ color: '#888', fontSize: 12 }}>
                    {LINKED_VIA_LABELS[m.linked_via] ?? m.linked_via}
                  </span>
                </Space>
              ),
            },
            { title: 'Terakhir dipakai', dataIndex: 'last_used_at', render: dateTime },
            {
              title: 'Aksi',
              key: 'action',
              render: (_, m) => {
                if (m.provider === 'password') {
                  return (
                    <Button
                      size="small"
                      loading={reset.isPending}
                      onClick={() =>
                        Modal.confirm({
                          title: 'Kirim reset password',
                          content: `Kirim email reset password ke ${m.email}?`,
                          okText: 'Kirim',
                          onOk: () => reset.mutateAsync(),
                        })
                      }
                    >
                      Kirim reset password
                    </Button>
                  );
                }
                if (m.provider === 'google') {
                  const button = (
                    <Button size="small" danger disabled={!m.removable} onClick={() => setUnlinkOpen(true)}>
                      Lepas tautan
                    </Button>
                  );
                  return m.removable ? (
                    button
                  ) : (
                    <Tooltip title="Ini satu-satunya metode masuk pengguna, jadi tidak bisa dilepas.">
                      {button}
                    </Tooltip>
                  );
                }
                return null;
              },
            },
          ]}
        />
        {!methods.isLoading && !hasPassword && (methods.data?.length ?? 0) > 0 && (
          <p style={{ marginTop: 12, color: '#888' }}>
            Pengguna ini belum punya password. Mereka bisa membuatnya sendiri di Keamanan akun.
          </p>
        )}
      </Card>

      <Card title="Persetujuan" style={{ marginBottom: 24 }}>
        <Table<UserConsent>
          dataSource={consents.data}
          rowKey="id"
          loading={consents.isLoading}
          pagination={false}
          locale={{ emptyText: 'Belum ada persetujuan tercatat' }}
          columns={[
            { title: 'Dokumen', dataIndex: 'document', render: (v: string) => DOCUMENT_LABELS[v] ?? v },
            { title: 'Versi', dataIndex: 'version' },
            { title: 'Diterima', dataIndex: 'accepted_at', render: dateTime },
            { title: 'Kanal', dataIndex: 'channel', render: (v: string) => CHANNEL_LABELS[v] ?? v ?? '-' },
          ]}
        />
      </Card>

      <Card title="Riwayat masuk (90 hari)" style={{ marginBottom: 24 }}>
        <Table<AuthEvent>
          dataSource={events.data}
          rowKey="id"
          loading={events.isLoading}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          locale={{ emptyText: 'Belum ada riwayat masuk' }}
          columns={[
            { title: 'Waktu', dataIndex: 'created_at', render: dateTime },
            { title: 'Metode', dataIndex: 'provider', render: (v: string) => PROVIDER_LABELS[v] ?? v },
            { title: 'Perangkat', dataIndex: 'device', render: (v?: string) => v || '-' },
            {
              title: 'Hasil',
              dataIndex: 'result',
              render: (v: string) => {
                const r = RESULT_LABELS[v] ?? { label: v, color: 'default' };
                return <Tag color={r.color}>{r.label}</Tag>;
              },
            },
          ]}
        />
      </Card>

      <Modal
        title="Lepas tautan Google"
        open={unlinkOpen}
        okText="Lepas tautan"
        okButtonProps={{ danger: true }}
        confirmLoading={unlink.isPending}
        onOk={() =>
          form
            .validateFields()
            .then((v) => unlink.mutate(v.reason.trim()))
            .catch(() => undefined)
        }
        onCancel={() => {
          setUnlinkOpen(false);
          form.resetFields();
        }}
      >
        <p>
          Pengguna tidak bisa lagi masuk dengan akun Google ini. Alasannya dicatat di riwayat admin, dan
          pengguna diberi tahu lewat email.
        </p>
        <Form form={form} layout="vertical">
          <Form.Item
            name="reason"
            label="Alasan"
            rules={[
              { required: true, whitespace: true, message: 'Alasan wajib diisi' },
              { max: 500, message: 'Maksimal 500 karakter' },
            ]}
          >
            <Input.TextArea rows={3} placeholder="Contoh: pengguna kehilangan akses ke akun Google lama" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
