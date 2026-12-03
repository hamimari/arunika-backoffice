import { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { arCardsApi } from '../../api/content';
import {
  GROUPS,
  MAX_FACT_CHARS,
  SAFETY_LABELS,
  natureApi,
  natureErrorText,
  type Clip,
  type GroupCode,
  type SafetyLevel,
  type SpeciesDetail,
} from '../../api/nature';
import { useCanPublish } from '../../store/authStore';
import AppPreview from './AppPreview';
import ClipField from './ClipField';
import { SafetyTag, SpeciesStatusTag } from './NatureTags';
import { allowedLevels, groupLabel, missingForSubmit } from './natureUtils';

const { Text, Paragraph, Title } = Typography;

/** The editable shape of one version, kept in local state while editing. */
interface Draft {
  scientific_name: string;
  rank: string;
  group_code: GroupCode;
  gbif_key: number | null;
  safety_level: SafetyLevel;
  never_safe: boolean;
  ar_card_id: string | null;
  child_name: string;
  other_names: string[];
  name_clip: Clip;
  safety_message: string;
  safety_clip: Clip;
  first_aid_note: string;
  talk_prompt: string;
  facts_young: Clip[];
  facts_older: Clip[];
}

const emptyClip: Clip = { text: '', url: '' };

function threeClips(clips: Clip[]): Clip[] {
  const out = clips.slice(0, 3).map((c) => ({ ...c }));
  while (out.length < 3) out.push({ ...emptyClip });
  return out;
}

function draftOf(sp: SpeciesDetail): Draft {
  return {
    scientific_name: sp.scientific_name,
    rank: sp.rank,
    group_code: sp.group_code,
    gbif_key: sp.gbif_key,
    safety_level: sp.safety_level,
    never_safe: sp.never_safe,
    ar_card_id: sp.ar_card_id,
    child_name: sp.content.child_name ?? '',
    other_names: sp.content.other_names ?? [],
    name_clip: { ...emptyClip, ...sp.content.name_clip },
    safety_message: sp.content.safety_message ?? '',
    safety_clip: { ...emptyClip, ...sp.content.safety_clip },
    first_aid_note: sp.content.first_aid_note ?? '',
    talk_prompt: sp.content.talk_prompt ?? '',
    facts_young: threeClips(sp.content.facts_young ?? []),
    facts_older: threeClips(sp.content.facts_older ?? []),
  };
}

interface ArCard {
  id: string;
  title: string;
}

/**
 * 'Tanya Alam › Edit spesies'.
 *
 * Saving writes a new version; what children hear only changes when an
 * approver approves it. The page says which of the two is on screen, and keeps
 * the approve button away from reviewers — the backend checks the role again
 * anyway.
 */
export default function SpeciesEditorPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canApprove = useCanPublish();
  // Edits live here until they are saved; otherwise the fetched species is the
  // draft, so a refetch after saving or approving shows what the backend has.
  const [localDraft, setLocalDraft] = useState<Draft | null>(null);
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState('');
  const [lookalikeOpen, setLookalikeOpen] = useState(false);
  const [lookalikeSearch, setLookalikeSearch] = useState('');

  const { data: species, isLoading } = useQuery({
    queryKey: ['nature-species', id],
    queryFn: () => natureApi.getSpecies(id),
    enabled: !!id,
  });

  const { data: cards } = useQuery({
    queryKey: ['ar-cards-for-nature'],
    queryFn: () =>
      arCardsApi
        .list({ per_page: 200 })
        .then((r) => (r.data ?? []) as ArCard[]),
  });

  const { data: lookalikeOptions } = useQuery({
    queryKey: ['nature-species-lookalike', lookalikeSearch],
    queryFn: () =>
      natureApi.listSpecies({ q: lookalikeSearch || undefined, per_page: 30 }),
    enabled: lookalikeOpen,
  });

  const draft = localDraft ?? (species ? draftOf(species) : null);
  const baseVersion = species?.content.version ?? 0;

  const refresh = (sp: SpeciesDetail) => {
    queryClient.setQueryData(['nature-species', id], sp);
    queryClient.invalidateQueries({ queryKey: ['nature-species'] });
    setLocalDraft(null);
  };

  const save = useMutation({
    mutationFn: () => {
      if (!draft) throw new Error('no draft');
      return natureApi.saveSpecies(id, {
        scientific_name: draft.scientific_name,
        rank: draft.rank,
        group_code: draft.group_code,
        gbif_key: draft.gbif_key,
        safety_level: draft.safety_level,
        never_safe: draft.never_safe,
        ar_card_id: draft.ar_card_id,
        base_version: baseVersion,
        content: {
          child_name: draft.child_name,
          other_names: draft.other_names,
          name_clip: { text: draft.name_clip.text, url: draft.name_clip.url },
          safety_message: draft.safety_message,
          safety_clip: {
            text: draft.safety_clip.text,
            url: draft.safety_clip.url,
          },
          first_aid_note: draft.first_aid_note,
          talk_prompt: draft.talk_prompt,
          facts_young: draft.facts_young.map((f) => ({
            text: f.text,
            url: f.url,
          })),
          facts_older: draft.facts_older.map((f) => ({
            text: f.text,
            url: f.url,
          })),
        },
      });
    },
    onSuccess: (sp) => {
      message.success('Tersimpan sebagai versi baru.');
      refresh(sp);
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const submit = useMutation({
    mutationFn: () => natureApi.submitSpecies(id),
    onSuccess: (sp) => {
      message.success('Diajukan ke approver.');
      refresh(sp);
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const approve = useMutation({
    mutationFn: () => natureApi.approveSpecies(id),
    onSuccess: (sp) => {
      message.success('Disetujui. Versi ini yang didengar anak-anak sekarang.');
      refresh(sp);
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const sendBack = useMutation({
    mutationFn: () => natureApi.returnSpecies(id, reason),
    onSuccess: (sp) => {
      setReturning(false);
      setReason('');
      message.success('Dikembalikan ke penulis.');
      refresh(sp);
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const setLookalikes = useMutation({
    mutationFn: (ids: string[]) => natureApi.setLookalikes(id, ids),
    onSuccess: (sp) => {
      message.success('Kembaran disimpan.');
      refresh(sp);
    },
    onError: (err) => message.error(natureErrorText(err)),
  });

  const missing = useMemo(
    () => (draft ? missingForSubmit(draft) : []),
    [draft],
  );
  const tooLong = useMemo(
    () =>
      draft
        ? [...draft.facts_young, ...draft.facts_older].some(
            (f) => f.text.length > MAX_FACT_CHARS,
          )
        : false,
    [draft],
  );
  const badClips = useMemo(() => {
    if (!species) return [] as string[];
    const out: string[] = [];
    const check = (name: string, clip?: Clip) => {
      if (clip?.stale) out.push(`${name}: teks berubah setelah direkam`);
      else if (clip?.missing) out.push(`${name}: belum ada rekaman`);
    };
    check('Nama', species.content.name_clip);
    check('Pesan keamanan', species.content.safety_clip);
    species.content.facts_young?.forEach((f, i) =>
      check(`Fakta kecil ${i + 1}`, f),
    );
    species.content.facts_older?.forEach((f, i) =>
      check(`Fakta besar ${i + 1}`, f),
    );
    return out;
  }, [species]);

  if (isLoading || !draft || !species) return <Card loading />;

  const levels = allowedLevels(draft.group_code);
  const lowering =
    species.status === 'live' &&
    (levels.indexOf(draft.safety_level) <
      levels.indexOf(species.safety_level) ||
      (species.never_safe && !draft.never_safe) ||
      species.group_code !== draft.group_code);

  const update = (patch: Partial<Draft>) => setLocalDraft({ ...draft, ...patch });
  const setFact = (
    set: 'facts_young' | 'facts_older',
    index: number,
    clip: Clip,
  ) => {
    const next = [...draft[set]];
    next[index] = clip;
    update({ [set]: next } as Partial<Draft>);
  };

  return (
    <>
      <Space
        style={{
          width: '100%',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
        wrap
      >
        <Space direction='vertical' size={0}>
          <Title level={4} style={{ margin: 0 }}>
            {draft.child_name || draft.scientific_name}
          </Title>
          <Space size={4} wrap>
            <SpeciesStatusTag
              status={species.status}
              pending={species.pending_review}
            />
            <SafetyTag
              level={species.safety_level}
              neverSafe={species.never_safe}
            />
            <Text type='secondary'>versi {species.content.version ?? 0}</Text>
          </Space>
        </Space>
        <Space wrap>
          <Button onClick={() => navigate('/nature/species')}>Kembali</Button>
          <Button
            type='primary'
            loading={save.isPending}
            onClick={() => save.mutate()}
          >
            Simpan versi
          </Button>
          <Button
            loading={submit.isPending}
            disabled={missing.length > 0 || tooLong}
            onClick={() => submit.mutate()}
          >
            Ajukan review
          </Button>
          {canApprove && species.pending_review && (
            <>
              <Button
                type='primary'
                loading={approve.isPending}
                disabled={badClips.length > 0}
                onClick={() => approve.mutate()}
              >
                Setujui
              </Button>
              <Button danger onClick={() => setReturning(true)}>
                Kembalikan
              </Button>
            </>
          )}
        </Space>
      </Space>

      {species.status === 'live' && species.pending_review && (
        <Alert
          type='info'
          showIcon
          style={{ marginBottom: 12 }}
          message='Versi baru menunggu approver.'
          description='Anak-anak masih mendengar versi yang sudah disetujui sampai versi ini disetujui.'
        />
      )}
      {missing.length > 0 && (
        <Alert
          type='warning'
          showIcon
          style={{ marginBottom: 12 }}
          message={`Belum bisa diajukan: ${missing.join(', ')}.`}
        />
      )}
      {badClips.length > 0 && (
        <Alert
          type='warning'
          showIcon
          style={{ marginBottom: 12 }}
          message='Rekaman belum siap, jadi belum bisa disetujui.'
          description={
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {badClips.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          }
        />
      )}
      {lowering && (
        <Alert
          type='error'
          showIcon
          style={{ marginBottom: 12 }}
          message='Perubahan ini membuat spesies yang sudah tayang jadi kurang aman.'
          description='Hanya approver atau admin yang boleh menyimpannya.'
        />
      )}

      <Row gutter={16}>
        <Col xs={24} lg={14}>
          <Card title='Spesies' size='small' style={{ marginBottom: 16 }}>
            <Space direction='vertical' style={{ width: '100%' }} size={8}>
              <label htmlFor='scientific-name'>Nama ilmiah</label>
              <Input
                id='scientific-name'
                value={draft.scientific_name}
                onChange={(e) => update({ scientific_name: e.target.value })}
              />
              <Row gutter={8}>
                <Col span={12}>
                  <label htmlFor='group-code'>Grup</label>
                  <Select
                    id='group-code'
                    style={{ width: '100%' }}
                    value={draft.group_code}
                    onChange={(g: GroupCode) => {
                      const next = allowedLevels(g);
                      update({
                        group_code: g,
                        safety_level: next.includes(draft.safety_level)
                          ? draft.safety_level
                          : next[0],
                        never_safe: next.length < 4 ? true : draft.never_safe,
                      });
                    }}
                    options={GROUPS.map((g) => ({
                      value: g,
                      label: groupLabel(g),
                    }))}
                  />
                </Col>
                <Col span={12}>
                  <label htmlFor='safety-level'>Tingkat keamanan</label>
                  <Select
                    id='safety-level'
                    style={{ width: '100%' }}
                    value={draft.safety_level}
                    onChange={(l: SafetyLevel) => update({ safety_level: l })}
                    options={levels.map((l) => ({
                      value: l,
                      label: SAFETY_LABELS[l],
                    }))}
                  />
                </Col>
              </Row>
              <Row gutter={8}>
                <Col span={12}>
                  <label htmlFor='gbif-key'>GBIF key</label>
                  <Input
                    id='gbif-key'
                    value={draft.gbif_key ?? ''}
                    placeholder='3010441'
                    onChange={(e) => {
                      const n = Number(e.target.value.trim());
                      update({
                        gbif_key:
                          e.target.value.trim() && !Number.isNaN(n) ? n : null,
                      });
                    }}
                  />
                </Col>
                <Col span={12}>
                  <label htmlFor='ar-card'>Kartu Koleksi</label>
                  <Select
                    id='ar-card'
                    style={{ width: '100%' }}
                    allowClear
                    showSearch
                    optionFilterProp='label'
                    placeholder='Tidak ada'
                    value={draft.ar_card_id ?? undefined}
                    onChange={(v) => update({ ar_card_id: v ?? null })}
                    options={(cards ?? []).map((c) => ({
                      value: c.id,
                      label: c.title,
                    }))}
                  />
                </Col>
              </Row>
              <label htmlFor='other-names'>Nama lain (dipisah koma)</label>
              <Input
                id='other-names'
                value={draft.other_names.join(', ')}
                onChange={(e) =>
                  update({
                    other_names: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </Space>
          </Card>

          <Card
            title='Kata untuk anak'
            size='small'
            style={{ marginBottom: 16 }}
          >
            <ClipField
              label='Nama anak'
              maxChars={60}
              clip={{ ...draft.name_clip, text: draft.child_name }}
              onChange={(c) =>
                update({
                  child_name: c.text,
                  name_clip: { ...draft.name_clip, url: c.url },
                })
              }
              placeholder='Bunga Mawar'
            />
            <ClipField
              label='Pesan keamanan'
              maxChars={200}
              textArea
              clip={{ ...draft.safety_clip, text: draft.safety_message }}
              onChange={(c) =>
                update({
                  safety_message: c.text,
                  safety_clip: { ...draft.safety_clip, url: c.url },
                })
              }
              placeholder='Jangan dipegang ya. Panggil Ayah atau Ibu.'
            />
            <Space
              direction='vertical'
              size={2}
              style={{ width: '100%', marginBottom: 12 }}
            >
              <Text strong>Catatan pertolongan pertama</Text>
              <Input.TextArea
                aria-label='Catatan pertolongan pertama'
                value={draft.first_aid_note}
                autoSize={{ minRows: 2, maxRows: 3 }}
                onChange={(e) => update({ first_aid_note: e.target.value })}
              />
            </Space>
            <Space direction='vertical' size={2} style={{ width: '100%' }}>
              <Text strong>Ajakan ngobrol</Text>
              <Input
                aria-label='Ajakan ngobrol'
                value={draft.talk_prompt}
                onChange={(e) => update({ talk_prompt: e.target.value })}
              />
            </Space>
          </Card>

          <Card
            title='Fakta usia 3–5'
            size='small'
            style={{ marginBottom: 16 }}
          >
            {draft.facts_young.map((f, i) => (
              <ClipField
                key={`young-${i}`}
                label={`Fakta ${i + 1}`}
                clip={f}
                onChange={(c) => setFact('facts_young', i, c)}
              />
            ))}
          </Card>

          <Card title='Fakta usia 6+' size='small' style={{ marginBottom: 16 }}>
            {draft.facts_older.map((f, i) => (
              <ClipField
                key={`older-${i}`}
                label={`Fakta ${i + 1}`}
                clip={f}
                onChange={(c) => setFact('facts_older', i, c)}
              />
            ))}
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Space direction='vertical' size={16} style={{ width: '100%' }}>
            <AppPreview
              ageLabel='usia 3–5'
              childName={draft.child_name}
              safetyLevel={draft.safety_level}
              safetyMessage={draft.safety_message}
              firstAidNote={draft.first_aid_note}
              facts={draft.facts_young}
              talkPrompt={draft.talk_prompt}
            />

            <Card
              size='small'
              title='Kembaran'
              extra={
                <Button size='small' onClick={() => setLookalikeOpen(true)}>
                  Ubah
                </Button>
              }
            >
              <Paragraph type='secondary' style={{ marginBottom: 8 }}>
                Jawaban anak memakai tingkat keamanan paling ketat di antara
                spesies ini dan kembarannya.
              </Paragraph>
              {species.lookalikes.length === 0 && (
                <Text type='secondary'>Belum ada.</Text>
              )}
              <Space direction='vertical' size={4} style={{ width: '100%' }}>
                {species.lookalikes.map((l) => (
                  <Space key={l.id} size={4}>
                    <Text>{l.child_name || l.scientific_name}</Text>
                    <SafetyTag level={l.safety_level} />
                  </Space>
                ))}
              </Space>
            </Card>

            {species.template_preview && (
              <Card
                size='small'
                title='Kalau belum tayang, anak mendengar templat grup'
              >
                <Space direction='vertical' size={2}>
                  <Text strong>{species.template_preview.child_name}</Text>
                  <SafetyTag level={species.template_preview.safety_level} />
                  <Text>{species.template_preview.safety_message}</Text>
                </Space>
              </Card>
            )}

            <Card size='small' title='Riwayat versi'>
              <Table
                size='small'
                rowKey='id'
                pagination={false}
                dataSource={species.versions.slice(0, 8)}
                columns={[
                  { title: 'Versi', dataIndex: 'version', key: 'version' },
                  {
                    title: 'Penulis',
                    dataIndex: 'created_by',
                    key: 'created_by',
                  },
                  {
                    title: '',
                    key: 'state',
                    render: (_, row) => (
                      <>
                        {row.current && <Tag color='green'>tayang</Tag>}
                        {row.submitted && (
                          <Tag color='processing'>diajukan</Tag>
                        )}
                      </>
                    ),
                  },
                ]}
              />
            </Card>
          </Space>
        </Col>
      </Row>

      <Modal
        open={returning}
        title='Kembalikan ke penulis'
        okText='Kembalikan'
        onCancel={() => setReturning(false)}
        onOk={() => sendBack.mutate()}
        okButtonProps={{ danger: true, loading: sendBack.isPending }}
      >
        <Input.TextArea
          aria-label='Alasan'
          value={reason}
          placeholder='Apa yang perlu diperbaiki?'
          autoSize={{ minRows: 3 }}
          onChange={(e) => setReason(e.target.value)}
        />
      </Modal>

      <Modal
        open={lookalikeOpen}
        title='Kembaran'
        footer={null}
        onCancel={() => setLookalikeOpen(false)}
      >
        <Input.Search
          placeholder='Cari spesies'
          allowClear
          onSearch={setLookalikeSearch}
          style={{ marginBottom: 12 }}
        />
        <Select
          mode='multiple'
          style={{ width: '100%' }}
          placeholder='Pilih kembaran'
          value={species.lookalikes.map((l) => l.id)}
          onChange={(ids: string[]) => setLookalikes.mutate(ids)}
          optionFilterProp='label'
          options={(lookalikeOptions?.rows ?? [])
            .filter((r) => r.id !== id)
            .map((r) => ({
              value: r.id,
              label: `${r.child_name || r.scientific_name} (${r.safety_level})`,
            }))}
        />
      </Modal>
    </>
  );
}
