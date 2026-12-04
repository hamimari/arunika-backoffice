import { useRef, useState } from 'react';
import { Button, Col, Modal, Row, Space, Table, Tag, Typography, message } from 'antd';
import { PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnsType } from 'antd/es/table';
import { useLocation } from 'react-router-dom';
import { bhApi, type BhImportResult, type BhWord, type BhWordInput } from '../../api/bh';
import { useCanPublish } from '../../store/authStore';
import WordEditor from './WordEditor';
import { LETTERS, emptyWord, saveErrorText, toInput, wordStatus } from './bhUtils';

const { Text, Title } = Typography;

/** "Berburu Huruf › Bank kata": the closed list of words a photo can be. */
export default function BankKataPage() {
  const canPublish = useCanPublish();
  const queryClient = useQueryClient();
  // "Tambah ke bank" on Mutu pengenalan arrives with a prefilled word.
  const prefill = (useLocation().state as { prefill?: Partial<BhWordInput> } | null)?.prefill;
  const [letter, setLetter] = useState(prefill?.letter ?? 'A');
  const [selected, setSelected] = useState<number | 'new' | null>(prefill ? 'new' : null);
  const [initialNew, setInitialNew] = useState<BhWordInput>({ ...emptyWord(prefill?.letter), ...prefill });
  const file = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['bh-words', letter],
    queryFn: () => bhApi.words(letter),
  });
  const words = data?.words ?? [];
  const current = typeof selected === 'number' ? words.find((w) => w.id === selected) : undefined;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['bh-words'] });

  const showImport = (r: BhImportResult) =>
    Modal.info({
      title: `Impor selesai: ${r.created} baru, ${r.updated} diperbarui, ${r.rejected.length} ditolak`,
      content: r.rejected.map((x) => (
        <div key={x.line}>
          Baris {x.line} ({x.word || '—'}): {x.reason}
        </div>
      )),
    });

  const importCsv = useMutation({
    mutationFn: (f: File) => bhApi.importCsv(f),
    onSuccess: (r) => {
      showImport(r);
      refresh();
    },
    onError: (err) => message.error(saveErrorText(err)),
  });

  const columns: ColumnsType<BhWord> = [
    { title: 'Kata', dataIndex: 'word', render: (w: string) => <Text strong>{w}</Text> },
    { title: 'Suku kata', key: 'syllables', render: (_, w) => w.syllables.join('-') },
    { title: 'English', dataIndex: 'english' },
    {
      title: 'Label pengenalan',
      key: 'labels',
      render: (_, w) => <Text type="secondary">{w.model_labels.join(', ')}</Text>,
    },
    {
      title: 'Status',
      key: 'status',
      render: (_, w) => {
        const s = wordStatus(w);
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
  ];

  return (
    <>
      <Text type="secondary">Berburu Huruf / Bank kata</Text>
      <Row justify="space-between" align="bottom">
        <div>
          <Title level={3} style={{ marginBottom: 0 }}>
            Bank kata benda
          </Title>
          <Text type="secondary">
            {data?.total ?? 0} kata · {data?.letters ?? 0} huruf · hanya kata di bank ini yang bisa jadi jawaban
          </Text>
        </div>
        <Space>
          <Button icon={<UploadOutlined />} loading={importCsv.isPending} onClick={() => file.current?.click()}>
            Impor CSV
          </Button>
          <input
            ref={file}
            type="file"
            accept=".csv,text/csv"
            aria-label="File CSV"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importCsv.mutate(f);
              e.target.value = '';
            }}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setInitialNew(emptyWord(letter));
              setSelected('new');
            }}
          >
            Kata baru
          </Button>
        </Space>
      </Row>
      <Space wrap style={{ margin: '16px 0' }}>
        {LETTERS.map((l) => (
          <Button
            key={l}
            size="small"
            type={l === letter ? 'primary' : 'default'}
            aria-pressed={l === letter}
            onClick={() => {
              setLetter(l);
              setSelected(null);
            }}
          >
            {l}
          </Button>
        ))}
      </Space>
      <Row gutter={16}>
        <Col xs={24} xl={16}>
          <Table
            rowKey="id"
            size="middle"
            loading={isLoading}
            columns={columns}
            dataSource={words}
            pagination={false}
            onRow={(w) => ({ onClick: () => setSelected(w.id), style: { cursor: 'pointer' } })}
            rowClassName={(w) => (w.id === selected ? 'ant-table-row-selected' : '')}
          />
        </Col>
        <Col xs={24} xl={8}>
          {(current || selected === 'new') && (
            <WordEditor
              key={current ? `${current.id}` : `new-${initialNew.word}`}
              word={current}
              initial={current ? toInput(current) : initialNew}
              canPublish={canPublish}
              onSaved={(w) => {
                setLetter(w.letter);
                setSelected(w.id);
                refresh();
              }}
            />
          )}
        </Col>
      </Row>
    </>
  );
}
