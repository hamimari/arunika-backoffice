import { describe, it, expect, beforeEach, afterEach, afterAll } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { message } from 'antd';
import api from '../../api/client';
import KontenPage from '../../pages/pp/KontenPage';

const mock = new MockAdapter(api);

const components = [
  { id: 'kasur', name: 'Kasur', layer: 'dalam' },
  { id: 'bunga', name: 'Bunga', layer: 'keduanya' },
  { id: 'perosotan', name: 'Perosotan', layer: 'luar' },
];
const riddle = (id: string, over: object = {}) => ({
  id, component_id: 'kasur', component_name: 'Kasur', text: `Teka-teki ${id}`, age_min: 3, age_max: 6,
  voice_asset_id: 'v1', voice_url: 'https://media.test/v.mp3', status: 'live', used_in_hunts: 412, ...over,
});
const template = {
  id: 'rumah_halaman', name: 'Rumah + halaman', description: 'Dalam dan luar', layers: ['dalam', 'luar'],
  doc: { schema: 1 }, premium: false, age_min: null, age_max: null, status: 'live', sort: 10,
};
const idea = {
  id: 'i1', name: 'Dari kamar ke halaman', age_min: 3, age_max: 6, premium: true, status: 'draft',
  steps: [
    { component_id: 'kasur', layer: 'dalam' },
    { component_id: 'perosotan', layer: 'luar' },
    { component_id: 'bunga', layer: 'luar' },
  ],
};

beforeEach(() => {
  mock.reset();
  mock.onGet('/admin/pp/components').reply(200, { data: components, total: 3 });
  mock.onGet('/admin/pp/riddles').reply(200, {
    data: [
      riddle('aman'),
      riddle('bisu', { status: 'draft', voice_asset_id: null, voice_url: null }),
      riddle('draf', { status: 'draft' }),
      riddle('tutup', { status: 'hidden' }),
    ],
    total: 4,
  });
  mock.onGet('/admin/pp/templates').reply(200, { data: [template], total: 1 });
  mock.onGet('/admin/pp/ideas').reply(200, { data: [idea], total: 1 });
});
afterEach(() => message.destroy());
afterAll(() => mock.restore());

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <KontenPage />
    </QueryClientProvider>,
  );

const drawer = async () => within(await screen.findByRole('dialog'));
const row = (text: string) => within(screen.getByText(text).closest('tr') as HTMLElement);
const choose = async (label: string, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  const found = await waitFor(() => {
    // The open dropdown is the last one in the document.
    const all = document.querySelectorAll(`.ant-select-item-option[title="${option}"]`);
    expect(all.length).toBeGreaterThan(0);
    return all[all.length - 1] as HTMLElement;
  });
  fireEvent.click(found);
};

describe('PpKontenPage', () => {
  it('three tabs and drawers', async () => {
    show();
    expect(await screen.findByText('Teka-teki aman')).toBeInTheDocument();
    for (const name of ['Teka-teki', 'Template peta', 'Ide perburuan']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument();
    }
    expect(screen.getByText(/Ruangan tidak aman: Dapur/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '+ Teka-teki baru' }));
    expect((await drawer()).getByText('Teka-teki baru')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    await userEvent.click(screen.getByRole('tab', { name: 'Template peta' }));
    expect(await screen.findByText('Rumah + halaman')).toBeInTheDocument();
    expect(row('Rumah + halaman').getByText('Dalam + Luar')).toBeInTheDocument();
    expect(row('Rumah + halaman').getByText('Aman')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Rumah + halaman'));
    expect((await drawer()).getByText('Ubah template peta')).toBeInTheDocument();
  });

  it('Perlu suara tag', async () => {
    show();
    await screen.findByText('Teka-teki aman');
    expect(row('Teka-teki aman').getByText('Aman')).toBeInTheDocument();
    expect(row('Teka-teki aman').getByText('412')).toBeInTheDocument();
    expect(row('Teka-teki bisu').getByText('Perlu suara')).toBeInTheDocument();
    expect(row('Teka-teki draf').getByText('Draf')).toBeInTheDocument();
    expect(row('Teka-teki tutup').getByText('Disembunyikan')).toBeInTheDocument();
  });

  it('saves a new riddle as a draft without voice', async () => {
    mock.onPost('/admin/pp/riddles').reply(201, { data: riddle('baru') });
    show();
    await screen.findByText('Teka-teki aman');
    await userEvent.click(screen.getByRole('button', { name: '+ Teka-teki baru' }));
    await drawer();
    await choose('Benda', 'Kasur');
    await userEvent.type(screen.getByRole('textbox', { name: /Teka-teki/ }), 'Aku punya bantal');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toEqual({
      component_id: 'kasur', text: 'Aku punya bantal', age_min: 3, age_max: 6, voice_asset_id: null, status: 'draft',
    });
  });

  it('shows filter and voice errors inline', async () => {
    mock.onPut('/admin/pp/riddles/bisu').replyOnce(422, { code: 'RIDDLE_TEXT_FLAGGED', reasons: ['UNSAFE_PLACE', 'PHONE'] });
    mock.onPut('/admin/pp/riddles/bisu').replyOnce(422, { code: 'VOICE_REQUIRED' });
    mock.onPut('/admin/pp/riddles/bisu').replyOnce(500);
    show();
    await userEvent.click(await screen.findByText('Teka-teki bisu'));
    const d = await drawer();
    await userEvent.click(d.getByRole('button', { name: 'Simpan' }));
    expect(await d.findByRole('alert')).toHaveTextContent('Teks ditolak: Tempat tidak aman, Nomor HP terdeteksi');
    await userEvent.click(d.getByRole('button', { name: /Simpan/ }));
    await waitFor(() => expect(d.getByRole('alert')).toHaveTextContent('kalau sudah ada rekaman suara'));
    await userEvent.click(d.getByRole('button', { name: /Simpan/ }));
    await waitFor(() => expect(d.getByRole('alert')).toHaveTextContent('Gagal menyimpan'));
  });

  it('attaches a voice through the asset upload', async () => {
    mock.onPost('/admin/assets').replyOnce(422, { code: 'INVALID_ASSET', reason: 'TOO_LONG' });
    mock.onPost('/admin/assets').replyOnce(201, { data: { id: 'asset-9', url: 'https://media.test/n.mp3' } });
    mock.onPut('/admin/pp/riddles/bisu').reply(200, { data: riddle('bisu') });
    show();
    await userEvent.click(await screen.findByText('Teka-teki bisu'));
    const d = await drawer();
    const input = d.getByLabelText('Unggah suara', { selector: 'input' });
    const mp3 = new File(['id3'], 'a.mp3', { type: 'audio/mpeg' });
    await userEvent.upload(input, mp3);
    expect(await d.findByRole('alert')).toHaveTextContent('Suara maksimal 10 detik');
    await userEvent.upload(input, mp3);
    expect(await d.findByLabelText('Rekaman teka-teki')).toHaveAttribute('src', 'https://media.test/n.mp3');
    expect((mock.history.post[1].data as FormData).get('kind')).toBe('audio');
    await userEvent.click(d.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0].data).voice_asset_id).toBe('asset-9');
  });

  it('removes a voice and filters the list', async () => {
    show();
    await userEvent.click(await screen.findByText('Teka-teki aman'));
    const d = await drawer();
    await userEvent.click(d.getByRole('button', { name: 'Hapus suara' }));
    expect(d.queryByLabelText('Rekaman teka-teki')).not.toBeInTheDocument();
    await userEvent.click(d.getByRole('button', { name: 'Close' }));
    await choose('Saring benda', 'Kasur');
    await choose('Saring status', 'Tayang');
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Saring usia' }), '4');
    await waitFor(() =>
      expect(mock.history.get.at(-1)!.params).toMatchObject({ component_id: 'kasur', status: 'live', age: 4, page: 1 }),
    );
  });

  it('shows server problems of a template document by path', async () => {
    mock.onPost('/admin/pp/templates').replyOnce(422, {
      code: 'DOC_INVALID', problems: [{ path: 'layers[0].items[3].c', code: 'DOC_UNKNOWN_COMPONENT' }],
    });
    mock.onPost('/admin/pp/templates').replyOnce(201, { data: template });
    show();
    await userEvent.click(await screen.findByRole('tab', { name: 'Template peta' }));
    await userEvent.click(screen.getByRole('button', { name: '+ Template peta' }));
    const d = await drawer();
    await userEvent.type(d.getByRole('textbox', { name: 'ID' }), 'apartemen');
    await userEvent.type(d.getByRole('textbox', { name: 'Nama' }), 'Apartemen');
    const doc = d.getByRole('textbox', { name: 'Dokumen peta (JSON)' });
    fireEvent.change(doc, { target: { value: '{oops' } });
    await userEvent.click(d.getByRole('button', { name: 'Simpan' }));
    expect(await d.findByText('Dokumen peta bukan JSON yang sah.')).toBeInTheDocument();
    expect(mock.history.post).toHaveLength(0);

    fireEvent.change(doc, { target: { value: '{"schema":1}' } });
    await userEvent.click(d.getByRole('checkbox', { name: 'Luar' }));
    await userEvent.click(d.getByRole('switch', { name: 'Premium' }));
    await userEvent.click(d.getByRole('button', { name: 'Simpan' }));
    expect(await d.findByTestId('pp-doc-problems')).toHaveTextContent('layers[0].items[3].c: DOC_UNKNOWN_COMPONENT');
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({
      id: 'apartemen', layers: ['dalam', 'luar'], premium: true, doc: { schema: 1 }, status: 'draft',
    });
    await userEvent.click(d.getByRole('button', { name: /Simpan/ }));
    expect(await screen.findByText('Template disimpan')).toBeInTheDocument();
  });

  it('updates a template without sending its id', async () => {
    mock.onPut('/admin/pp/templates/rumah_halaman').reply(200, { data: template });
    show();
    await userEvent.click(await screen.findByRole('tab', { name: 'Template peta' }));
    await userEvent.click(await screen.findByText('Rumah + halaman'));
    const d = await drawer();
    await userEvent.click(d.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0].data)).not.toHaveProperty('id');
  });

  it('idea steps', async () => {
    mock.onPut('/admin/pp/ideas/i1').replyOnce(422, { code: 'VALIDATION_FAILED', field: 'steps', reason: 'unknown_component' });
    mock.onPut('/admin/pp/ideas/i1').reply(200, { data: idea });
    show();
    await userEvent.click(await screen.findByRole('tab', { name: 'Ide perburuan' }));
    expect(await screen.findByText('Kasur (dalam) → Perosotan (luar) → Bunga (luar)')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Dari kamar ke halaman'));
    const d = await drawer();
    expect(d.getByTestId('pp-step-3')).toHaveTextContent('Harta');
    // Three is the fewest steps.
    expect(d.getByRole('button', { name: 'Hapus langkah 1' })).toBeDisabled();
    await userEvent.click(d.getByRole('button', { name: '+ Tambah langkah' }));
    expect(d.getByRole('button', { name: 'Simpan' })).toBeDisabled();
    await choose('Benda langkah 4', 'Kasur');
    await userEvent.click(d.getByRole('button', { name: 'Naikkan langkah 4' }));
    await userEvent.click(d.getByRole('button', { name: 'Turunkan langkah 1' }));
    await userEvent.click(d.getByRole('button', { name: 'Hapus langkah 4' }));
    await userEvent.click(d.getByRole('button', { name: 'Simpan' }));
    expect(await d.findByRole('alert')).toHaveTextContent('Isian "steps" ditolak (unknown_component)');
    expect(JSON.parse(mock.history.put[0].data).steps).toEqual([
      { component_id: 'perosotan', layer: 'luar' },
      { component_id: 'kasur', layer: 'dalam' },
      { component_id: 'kasur', layer: 'dalam' },
    ]);
    await userEvent.click(d.getByRole('button', { name: /Simpan/ }));
    expect(await screen.findByText('Ide perburuan disimpan')).toBeInTheDocument();
  });

  it('allows at most eleven steps in a new idea', async () => {
    show();
    await userEvent.click(await screen.findByRole('tab', { name: 'Ide perburuan' }));
    await userEvent.click(screen.getByRole('button', { name: '+ Ide perburuan' }));
    const d = await drawer();
    const add = d.getByRole('button', { name: '+ Tambah langkah' });
    for (let i = 3; i < 11; i += 1) fireEvent.click(add);
    expect(d.getAllByTestId(/^pp-step-/)).toHaveLength(11);
    expect(add).toBeDisabled();
  });

  it('reports a failed load', async () => {
    mock.reset();
    mock.onGet().reply(500);
    show();
    expect(await screen.findByText('Gagal memuat konten')).toBeInTheDocument();
  });
});
