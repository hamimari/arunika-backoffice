import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Row,
  Select,
  Space,
  Typography,
  message,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  GROUP_FLOORS,
  SAFETY_LABELS,
  natureApi,
  natureErrorText,
  type Clip,
  type GroupCode,
  type SafetyLevel,
  type TemplateView,
} from '../../api/nature';
import { useCanPublish } from '../../store/authStore';
import ClipField from './ClipField';
import { SafetyTag } from './NatureTags';
import { allowedLevels, groupLabel } from './natureUtils';

const { Paragraph, Text, Title } = Typography;

const emptyClip: Clip = { text: '', url: '' };

/**
 * 'Tanya Alam › Templat grup': what a child hears when the library has no
 * entry for what the photo shows. These go live the moment they are saved, so
 * only approvers may write them.
 */
export default function TemplatesPage() {
  const canApprove = useCanPublish();
  const queryClient = useQueryClient();
  const [group, setGroup] = useState<GroupCode | null>(null);
  const [edited, setEdited] = useState<TemplateView | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['nature-templates'],
    queryFn: natureApi.templates,
  });
  const templates = data ?? [];
  const current =
    edited ?? templates.find((t) => t.group_code === group) ?? null;

  const save = useMutation({
    mutationFn: () => {
      if (!current) throw new Error('nothing to save');
      return natureApi.saveTemplate(current.group_code, {
        child_name: current.child_name,
        safety_level: current.safety_level,
        safety_message: current.safety_message,
        safety_clip: {
          text: current.safety_clip.text,
          url: current.safety_clip.url,
        },
        facts: current.facts.map((f) => ({ text: f.text, url: f.url })),
      });
    },
    onSuccess: () => {
      message.success('Templat disimpan dan langsung dipakai.');
      setEdited(null);
      queryClient.invalidateQueries({ queryKey: ['nature-templates'] });
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const facts = current
    ? [0, 1, 2].map((i) => current.facts[i] ?? { ...emptyClip })
    : [];

  return (
    <>
      <Title level={4}>Templat grup</Title>
      <Paragraph type='secondary'>
        Dipakai saat pustaka belum punya spesiesnya. Perubahan di sini langsung
        didengar anak-anak, jadi hanya approver yang boleh menyimpan.
      </Paragraph>

      <Row gutter={16}>
        <Col xs={24} lg={10}>
          <Card size='small' title='Grup' loading={isLoading}>
            <Space direction='vertical' size={6} style={{ width: '100%' }}>
              {templates.map((t) => (
                <Button
                  key={t.group_code}
                  type={
                    t.group_code === current?.group_code ? 'primary' : 'default'
                  }
                  block
                  style={{ textAlign: 'left' }}
                  onClick={() => {
                    setGroup(t.group_code);
                    setEdited(null);
                  }}
                >
                  <Space>
                    {groupLabel(t.group_code)}
                    <SafetyTag
                      level={t.safety_level}
                      neverSafe={t.never_safe}
                    />
                  </Space>
                </Button>
              ))}
            </Space>
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          {!current && <Card size='small'>Pilih grup dulu ya.</Card>}
          {current && (
            <Card
              size='small'
              title={`Templat ${groupLabel(current.group_code)}`}
              extra={
                canApprove && (
                  <Button
                    type='primary'
                    loading={save.isPending}
                    onClick={() => save.mutate()}
                  >
                    Simpan
                  </Button>
                )
              }
            >
              {!canApprove && (
                <Alert
                  type='info'
                  showIcon
                  style={{ marginBottom: 12 }}
                  message='Hanya approver atau admin yang boleh mengubah templat.'
                />
              )}
              {GROUP_FLOORS[current.group_code] && (
                <Alert
                  type='warning'
                  showIcon
                  style={{ marginBottom: 12 }}
                  message={`Grup ini selalu dianggap bahaya: tingkatnya tidak bisa di bawah "${
                    SAFETY_LABELS[
                      GROUP_FLOORS[current.group_code] as SafetyLevel
                    ]
                  }".`}
                />
              )}
              <Space direction='vertical' style={{ width: '100%' }} size={8}>
                <Text strong>Tingkat keamanan</Text>
                <Select
                  aria-label='Tingkat keamanan templat'
                  style={{ width: '100%' }}
                  disabled={!canApprove}
                  value={current.safety_level}
                  onChange={(l: SafetyLevel) =>
                    setEdited({ ...current, safety_level: l })
                  }
                  options={allowedLevels(current.group_code).map((l) => ({
                    value: l,
                    label: SAFETY_LABELS[l],
                  }))}
                />
                <ClipField
                  label='Nama grup untuk anak'
                  maxChars={60}
                  disabled={!canApprove}
                  clip={{ text: current.child_name, url: '' }}
                  onChange={(c) =>
                    setEdited({ ...current, child_name: c.text })
                  }
                />
                <ClipField
                  label='Pesan keamanan'
                  maxChars={200}
                  textArea
                  disabled={!canApprove}
                  clip={{
                    ...current.safety_clip,
                    text: current.safety_message,
                  }}
                  onChange={(c) =>
                    setEdited({
                      ...current,
                      safety_message: c.text,
                      safety_clip: { ...current.safety_clip, url: c.url },
                    })
                  }
                />
                {facts.map((f, i) => (
                  <ClipField
                    key={i}
                    label={`Fakta ${i + 1}`}
                    disabled={!canApprove}
                    clip={f}
                    onChange={(c) => {
                      const next = [...facts];
                      next[i] = c;
                      setEdited({ ...current, facts: next });
                    }}
                  />
                ))}
              </Space>
            </Card>
          )}
        </Col>
      </Row>
    </>
  );
}
