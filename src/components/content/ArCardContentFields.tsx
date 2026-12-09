import { Button, Form, Input, Select, Space, Typography } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import AssetField from './AssetField';
import { urlWarning } from './contentUtils';
import { FACT_ICONS, MAX_FACTS } from './arCardContent';

const audioRules = [
  {
    validator: async (_: unknown, value?: string) => {
      const url = value?.trim();
      if (!url) return;
      // Only the scheme blocks a save; the other warnings are advice.
      if (!url.toLowerCase().startsWith('https://')) throw new Error(urlWarning(url, 'audio') ?? 'URL harus diawali https://');
    },
  },
];

/** An audio link with a play button, usable as a Form.Item control. */
function AudioUrlInput({ label, value, onChange }: {
  label: string;
  value?: string;
  onChange?: (url: string) => void;
}) {
  return (
    <AssetField
      kind="audio"
      label={label}
      url={value ?? ''}
      onUrlChange={onChange}
      onUploaded={(asset) => onChange?.(asset.url)}
      placeholder="https://media.haloarunika.com/kartu/alpaka.mp3"
    />
  );
}

/** The content of the app's card detail page. Everything is optional; the app
 *  hides what is empty. */
export default function ArCardContentFields() {
  return (
    <>
      <Typography.Title level={5}>Card detail page</Typography.Title>
      <Form.Item name="english_name" label="English name">
        <Input maxLength={60} />
      </Form.Item>
      <Form.Item name="english_audio_url" rules={audioRules}>
        <AudioUrlInput label="English name audio" />
      </Form.Item>
      <Form.Item name="habitat" label="Home (Rumahnya)">
        <Input maxLength={24} placeholder="Gunung" />
      </Form.Item>
      <Form.Item name="food" label="Food (Makanannya)">
        <Input maxLength={24} placeholder="Rumput" />
      </Form.Item>
      <Form.Item name="height" label="Height (Tingginya)">
        <Input maxLength={24} placeholder="± 90 cm" />
      </Form.Item>

      <Typography.Paragraph type="secondary">
        Fun facts (Fakta seru), at most {MAX_FACTS}. Without any, the app shows the description.
      </Typography.Paragraph>
      <Form.List name="facts">
        {(fields, { add, remove, move }) => (
          <>
            {fields.map((field, index) => {
              const n = index + 1;
              return (
                <div key={field.key} style={{ border: '1px solid #ECE5DD', borderRadius: 12, padding: 12, marginBottom: 12 }}>
                  <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                    <Typography.Text strong>Fact {n}</Typography.Text>
                    <Space>
                      <Button size="small" type="text" icon={<ArrowUpOutlined />} aria-label={`Move fact ${n} up`}
                        disabled={index === 0} onClick={() => move(index, index - 1)} />
                      <Button size="small" type="text" icon={<ArrowDownOutlined />} aria-label={`Move fact ${n} down`}
                        disabled={index === fields.length - 1} onClick={() => move(index, index + 1)} />
                      <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`Remove fact ${n}`}
                        onClick={() => remove(field.name)} />
                    </Space>
                  </Space>
                  <Form.Item name={[field.name, 'text']} rules={[{ required: true, whitespace: true, message: 'Write the fact or remove it' }]}>
                    <Input.TextArea rows={2} maxLength={160} showCount aria-label={`Fact ${n} text`} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'icon']} label="Icon">
                    <Select options={FACT_ICONS} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'audio_url']} rules={audioRules} style={{ marginBottom: 0 }}>
                    <AudioUrlInput label={`Fact ${n} audio`} />
                  </Form.Item>
                </div>
              );
            })}
            <Button block type="dashed" icon={<PlusOutlined />} disabled={fields.length >= MAX_FACTS}
              onClick={() => add({ text: '', icon: 'star', audio_url: '' })} style={{ marginBottom: 24 }}>
              Add fact
            </Button>
          </>
        )}
      </Form.List>
    </>
  );
}
