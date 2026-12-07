import { useState } from 'react';
import { Button, Card, Input, Select, Space, Typography, message } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ppApi, type PpBaseFields } from '../../api/pp';
import ComponentPreview from './ComponentPreview';
import SvgUploadButton from './SvgUploadButton';
import { BASE_SVG_MAX, errorText } from './ppUtils';

const { Text } = Typography;
const KINDS = { inside: 'Dalam', outside: 'Luar' } as const;
const EMPTY: PpBaseFields = { id: '', name: '', kind: 'inside' };

/** Base art under each map layer (denah rumah, halaman). */
export default function BasesCard() {
  const client = useQueryClient();
  const bases = useQuery({ queryKey: ['pp-bases'], queryFn: ppApi.allBases });
  const [form, setForm] = useState<PpBaseFields>(EMPTY);
  const refresh = () => client.invalidateQueries({ queryKey: ['pp-bases'] });

  const create = async () => {
    try {
      await ppApi.createBase({ ...form, id: form.id.trim() });
      setForm(EMPTY);
      message.success('Dasar peta ditambahkan');
      await refresh();
    } catch (err) {
      message.error(errorText(err));
    }
  };

  return (
    <Card title="Dasar peta" style={{ marginTop: 16 }} loading={bases.isLoading}>
      <Space wrap align="start" size={16}>
        {bases.data?.map((b) => (
          <Space key={b.id} orientation="vertical" data-testid={`base-${b.id}`}>
            <ComponentPreview url={b.svg_url} name={b.name} size={96} />
            <Text>{b.name}</Text>
            <Text type="secondary">{KINDS[b.kind]} · {b.id}</Text>
            <SvgUploadButton
              label={`Unggah SVG ${b.name}`}
              maxBytes={BASE_SVG_MAX}
              upload={(file) => ppApi.uploadBaseSvg(b.id, file)}
              onUploaded={() => {
                message.success('Ilustrasi diunggah');
                void refresh();
              }}
            />
          </Space>
        ))}
      </Space>
      <Space wrap style={{ marginTop: 16 }}>
        <Input
          aria-label="ID dasar"
          placeholder="ID dasar"
          maxLength={32}
          value={form.id}
          onChange={(e) => setForm({ ...form, id: e.target.value })}
        />
        <Input
          aria-label="Nama dasar"
          placeholder="Nama dasar"
          maxLength={40}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Select<PpBaseFields['kind']>
          aria-label="Jenis dasar"
          value={form.kind}
          options={[
            { value: 'inside', label: KINDS.inside },
            { value: 'outside', label: KINDS.outside },
          ]}
          onChange={(kind) => setForm({ ...form, kind })}
        />
        <Button disabled={!form.id.trim() || !form.name.trim()} onClick={() => void create()}>
          Tambah dasar
        </Button>
      </Space>
    </Card>
  );
}
