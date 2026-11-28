import { useState } from 'react';
import { Alert, Button, Form, Image, Input, Modal, Table, Tag, message } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnsType } from 'antd/es/table';
import { categoriesApi } from '../../api/content';
import { urlWarning } from '../../components/content/contentUtils';

/**
 * Menu Belajar: the four fixed cards on the app's Belajar hub (backend table
 * `categories`, one row per `key`). Only a card's name, subtitle and icon
 * image are edited here; turning a card on or off is done on the Feature Flags page.
 */
interface MenuRow {
  id: string;
  key: string | null;
  name: string;
  description: string;
  image_url: string;
}

const FLAG_FOR_KEY: Record<string, string> = {
  kartu_ar: 'belajar_kartu_ar',
  dongeng: 'belajar_dongeng',
  angka: 'belajar_angka',
  huruf: 'belajar_huruf',
};

export default function CategoriesPage() {
  const qc = useQueryClient();
  const [form] = Form.useForm();
  const [editItem, setEditItem] = useState<MenuRow | null>(null);
  const imageUrl = Form.useWatch('image_url', form) as string | undefined;

  const query = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list({ page: 1, per_page: 100 }),
  });
  const rows = ((query.data?.data ?? []) as MenuRow[]).filter((r) => r.key);

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string; description: string; image_url: string } }) =>
      categoriesApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] });
      message.success('Updated');
      setEditItem(null);
    },
    onError: () => message.error('Failed to update'),
  });

  const columns: ColumnsType<MenuRow> = [
    { title: 'Key', dataIndex: 'key', key: 'key', render: (k: string) => <Tag>{k}</Tag> },
    { title: 'Name', dataIndex: 'name', key: 'name' },
    { title: 'Subtitle', dataIndex: 'description', key: 'description' },
    {
      title: 'Image',
      dataIndex: 'image_url',
      key: 'image_url',
      render: (url: string) =>
        url ? <Image src={url} width={48} height={48} style={{ objectFit: 'contain' }} /> : <span>Default icon</span>,
    },
    {
      title: 'On/off flag',
      key: 'flag',
      render: (_, r) => <code>{FLAG_FOR_KEY[r.key ?? ''] ?? '-'}</code>,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 80,
      render: (_, r) => (
        <Button
          size="small"
          aria-label={`Edit ${r.name}`}
          icon={<EditOutlined />}
          onClick={() => {
            form.setFieldsValue({ name: r.name, description: r.description ?? '', image_url: r.image_url });
            setEditItem(r);
          }}
        />
      ),
    },
  ];

  const handleSave = async () => {
    const values = await form.validateFields();
    if (!editItem) return;
    update.mutate({
      id: editItem.id,
      data: {
        name: values.name.trim(),
        description: (values.description ?? '').trim(),
        image_url: (values.image_url ?? '').trim(),
      },
    });
  };

  const warning = imageUrl?.trim() ? urlWarning(imageUrl, 'image') : null;

  return (
    <>
      <h2>Menu Belajar</h2>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Set each Belajar card's name, subtitle and icon image. Leave the subtitle or image empty to use the app's built-in one. To turn a card on or off, use its flag on the Feature Flags page."
      />
      {query.isError ? (
        <Alert type="error" showIcon message="Failed to load the Belajar menu" />
      ) : (
        <Table<MenuRow>
          rowKey="id"
          dataSource={rows}
          columns={columns}
          loading={query.isLoading}
          pagination={false}
        />
      )}
      <Modal
        title={editItem ? `Edit ${editItem.key}` : ''}
        open={!!editItem}
        onOk={handleSave}
        onCancel={() => setEditItem(null)}
        confirmLoading={update.isPending}
        forceRender
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Subtitle" extra="Short line under the name. Empty = built-in subtitle.">
            <Input maxLength={80} />
          </Form.Item>
          <Form.Item
            name="image_url"
            label="Image URL"
            extra="https link to a PNG, JPG, WebP or GIF. Empty = built-in icon."
            validateStatus={warning ? 'warning' : undefined}
            help={warning ?? undefined}
          >
            <Input placeholder="https://media.haloarunika.com/belajar/huruf.png" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
