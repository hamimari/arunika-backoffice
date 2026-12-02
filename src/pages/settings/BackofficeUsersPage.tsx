import { useState } from 'react';
import { Alert, Button, Form, Input, Modal, Popconfirm, Select, Table, Typography, message } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnsType } from 'antd/es/table';
import { adminsApi, type AdminAccount } from '../../api/admins';
import type { AdminRole } from '../../api/auth';
import { errorCode } from '../../api/huruf';
import { useIsAdmin } from '../../store/authStore';

const { Paragraph } = Typography;

type NewRole = Exclude<AdminRole, 'admin'>;

const ROLE_LABEL: Record<AdminRole, string> = {
  admin: 'Admin',
  approver: 'Approver',
  reviewer: 'Reviewer',
};

/** "Pengguna": who can sign in to the backoffice and what they may do. Admin only. */
export default function BackofficeUsersPage() {
  const isAdmin = useIsAdmin();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [form] = Form.useForm<{ email: string; role: NewRole }>();
  const { data, isLoading } = useQuery({
    queryKey: ['admins'],
    queryFn: adminsApi.list,
    enabled: isAdmin,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admins'] });

  const setRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: AdminRole }) => adminsApi.setRole(id, role),
    onSuccess: (a) => {
      message.success(`${a.email} sekarang ${ROLE_LABEL[a.role]}`);
      refresh();
    },
    onError: (err) =>
      message.error(
        errorCode(err) === 'LAST_ADMIN' ? 'Minimal harus ada satu Admin' : 'Gagal mengubah peran',
      ),
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminsApi.remove(id),
    onSuccess: () => {
      message.success('Pengguna dihapus');
      refresh();
    },
    onError: (err) =>
      message.error(
        errorCode(err) === 'LAST_ADMIN' ? 'Minimal harus ada satu Admin' : 'Gagal menghapus pengguna',
      ),
  });

  const create = useMutation({
    mutationFn: ({ email, role }: { email: string; role: NewRole }) => adminsApi.create(email, role),
    onSuccess: (a) => {
      message.success(`${a.email} ditambahkan. Masuk dengan email dan kata sandi bawaan.`);
      setAdding(false);
      form.resetFields();
      refresh();
    },
    onError: (err) => {
      const code = errorCode(err);
      message.error(
        code === 'EMAIL_TAKEN'
          ? 'Email sudah dipakai'
          : code === 'INVALID_EMAIL'
            ? 'Email tidak valid'
            : code === 'DEFAULT_PASSWORD_MISSING'
              ? 'Kata sandi bawaan belum diatur di server'
              : 'Gagal menambah pengguna',
      );
    },
  });

  if (!isAdmin) {
    return <Alert type="info" showIcon title="Hanya Admin yang bisa mengatur pengguna." />;
  }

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
          style={{ width: 160 }}
          onChange={(role) => setRole.mutate({ id: a.id, role })}
          options={(Object.keys(ROLE_LABEL) as AdminRole[]).map((value) => ({
            value,
            label: ROLE_LABEL[value],
          }))}
        />
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 120,
      render: (_: unknown, a: AdminAccount) => (
        <Popconfirm
          title={`Hapus ${a.email}?`}
          okText="Hapus"
          cancelText="Batal"
          onConfirm={() => remove.mutate(a.id)}
        >
          <Button danger type="link" aria-label={`Hapus ${a.email}`}>
            Hapus
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Pengguna</h2>
        <Button type="primary" onClick={() => setAdding(true)}>
          Tambah pengguna
        </Button>
      </div>
      <Paragraph type="secondary">
        Reviewer bisa mengubah draft dan mengunggah file. Approver juga bisa menerbitkan,
        menyetujui, menyembunyikan, mengubah urutan, dan mengembalikan versi. Admin juga bisa
        mengatur pengguna. Pengguna baru masuk dengan email dan kata sandi bawaan.
      </Paragraph>
      <Table rowKey="id" columns={columns} dataSource={data ?? []} loading={isLoading} pagination={false} />
      <Modal
        title="Tambah pengguna"
        open={adding}
        okText="Tambah"
        cancelText="Batal"
        confirmLoading={create.isPending}
        onOk={() => form.submit()}
        onCancel={() => setAdding(false)}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ role: 'reviewer' }}
          onFinish={(v) => create.mutate(v)}
        >
          <Form.Item
            label="Email"
            name="email"
            rules={[{ required: true, type: 'email', message: 'Isi email yang valid' }]}
          >
            <Input autoComplete="off" />
          </Form.Item>
          <Form.Item label="Peran" name="role" rules={[{ required: true }]}>
            <Select<NewRole>
              aria-label="Peran pengguna baru"
              options={[
                { value: 'reviewer', label: 'Reviewer' },
                { value: 'approver', label: 'Approver' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
