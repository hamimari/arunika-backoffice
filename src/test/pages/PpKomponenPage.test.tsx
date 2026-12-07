import { describe, it, expect, beforeEach, afterEach, afterAll } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Modal, message } from 'antd';
import api from '../../api/client';
import type { PpComponent, PpGroup } from '../../api/pp';
import KomponenPage from '../../pages/pp/KomponenPage';

const mock = new MockAdapter(api);
const media = new MockAdapter(axios);

// The 32 seeded components (design p12), by group.
const SEED: Record<PpGroup, string[]> = {
  hiasan: ['kupu', 'bunga', 'batu'],
  alam: ['pohon', 'cemara', 'semak', 'kolam'],
  bangunan: ['rumah', 'sekolah', 'pagar', 'kotak_surat'],
  bermain: ['ayunan', 'perosotan', 'bangku'],
  jalur: ['jalan_setapak', 'jalan_raya'],
  perabot: ['kasur', 'sofa', 'lemari', 'tv', 'meja_makan', 'meja_belajar', 'rak_buku'],
  mainan: ['karpet', 'kotak_mainan', 'pot_tanaman'],
  ruang: ['kompor', 'bak_mandi', 'tangga', 'kulkas'],
  penanda: ['bendera', 'peti'],
};
const COMPONENTS: PpComponent[] = (Object.entries(SEED) as [PpGroup, string[]][]).flatMap(([grp, ids]) =>
  ids.map((id) => ({
    id,
    name: id === 'kulkas' ? 'Kulkas' : id === 'kolam' ? 'Kolam' : id === 'jalan_raya' ? 'Jalan raya' : `Nama ${id}`,
    grp,
    app_tab: 'gambar' as const,
    layer: 'dalam' as const,
    w: id === 'kolam' ? 2 : 1,
    h: 1,
    is_path: grp === 'jalur',
    unsafe: ['kolam', 'jalan_raya', 'kompor', 'bak_mandi', 'tangga'].includes(id),
    blocking: id === 'lemari' || id === 'kulkas',
    rotatable: false,
    connects: false,
    links_layer: false,
    visible: true,
    sort: 10,
    svg_url: id === 'kulkas' ? 'https://media.test/kulkas.svg' : null,
    svg_bytes: id === 'kulkas' ? 2048 : null,
    used_in_maps: id === 'kolam' ? 2018 : 0,
    in_pack: 3,
    changed_since_pack: id === 'kulkas',
  })),
);

function serve(components = COMPONENTS) {
  mock.onGet('/admin/pp/components').reply(200, { data: components, total: components.length });
  mock.onGet('/admin/pp/packs').reply(200, { data: [{ version: 2 }, { version: 3 }], total: 2 });
  mock.onGet('/admin/pp/bases').reply(200, {
    data: [{ id: 'halaman_v2', name: 'Halaman', kind: 'outside', svg_url: null, svg_bytes: null }],
    total: 1,
  });
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <KomponenPage />
    </QueryClientProvider>,
  );

const openTile = async (id: string) => {
  await userEvent.click(await screen.findByTestId(`pp-tile-${id}`));
  return within(await screen.findByTestId('pp-component-panel'));
};
const svgFile = (body = '<svg/>', name = 'kulkas.svg') => new File([body], name, { type: 'image/svg+xml' });

beforeEach(() => {
  mock.reset();
  media.reset();
  media.onGet(/media\.test/).reply(200, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>');
});
afterEach(() => {
  message.destroy();
  Modal.destroyAll();
});
afterAll(() => {
  mock.restore();
  media.restore();
});

describe('PpKomponenPage', () => {
  it('tabs and 32 tiles', async () => {
    serve();
    show();
    expect(await screen.findByRole('tab', { name: 'Semua (32)' })).toBeInTheDocument();
    expect(await screen.findAllByTestId(/^pp-tile-/)).toHaveLength(32);
    for (const name of ['Stiker & hewan (3)', 'Alam (4)', 'Bangunan (4)', 'Perabot (7)', 'Ruang khusus (4)', 'Penanda (2)']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument();
    }
    const kolam = within(screen.getByTestId('pp-tile-kolam'));
    expect(kolam.getByText('2×1 · dipakai 2.018')).toBeInTheDocument();
    expect(kolam.getByText('TIDAK AMAN')).toBeInTheDocument();
    expect(within(screen.getByTestId('pp-tile-jalan_raya')).getByText(/garis/)).toBeInTheDocument();
    expect(screen.getByText('paket v3 terbit, v4 draf')).toBeInTheDocument();
    expect(screen.getByText(/Panduan gaya/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Alam (4)' }));
    expect(screen.getAllByTestId(/^pp-tile-/)).toHaveLength(4);
  });

  it('panel toggles incl. Menghalangi', async () => {
    serve();
    mock.onPut('/admin/pp/components/kulkas').reply(200, { data: COMPONENTS.find((c) => c.id === 'kulkas') });
    show();
    const panel = await openTile('kulkas');
    for (const name of ['Area tidak aman', 'Bisa diputar', 'Menyambung otomatis', 'Tampil di aplikasi']) {
      expect(panel.getByRole('switch', { name })).toBeInTheDocument();
    }
    const blocking = panel.getByRole('switch', { name: 'Menghalangi (tidak bisa dijangkau)' });
    expect(blocking).toBeChecked();
    await userEvent.click(blocking);
    await userEvent.click(panel.getByRole('button', { name: 'Simpan komponen' }));
    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    const body = JSON.parse(mock.history.put[0].data);
    expect(body).toMatchObject({ name: 'Kulkas', blocking: false, visible: true });
    // Only editable fields go out: the server rejects unknown keys.
    expect(Object.keys(body).sort()).toEqual(
      ['app_tab', 'blocking', 'connects', 'grp', 'h', 'is_path', 'layer', 'links_layer', 'name', 'rotatable', 'sort', 'unsafe', 'visible', 'w'],
    );
  });

  it('shows the grid preview through an img', async () => {
    serve();
    show();
    const panel = await openTile('kulkas');
    const img = await within(panel.getByTestId('pp-grid-preview')).findByAltText('Gambar Kulkas');
    expect(img.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  });

  it('upload rejected reason', async () => {
    serve();
    mock.onPost('/admin/pp/components/kulkas/svg').reply(422, { code: 'SVG_INVALID', reason: 'element:script' });
    show();
    const panel = await openTile('kulkas');
    const input = panel.getByLabelText('Unggah ilustrasi (SVG)', { selector: 'input' });
    await userEvent.upload(input, svgFile());
    expect(await panel.findByRole('alert')).toHaveTextContent('Elemen <script> tidak diizinkan');
    // The old art stays.
    expect(await panel.findByAltText('Gambar Kulkas')).toBeInTheDocument();
  });

  it('refuses a wrong or oversized file before sending it', async () => {
    serve();
    show();
    const panel = await openTile('kulkas');
    const input = panel.getByLabelText('Unggah ilustrasi (SVG)', { selector: 'input' });
    const user = userEvent.setup({ applyAccept: false });
    await user.upload(input, svgFile('x', 'a.png'));
    expect(await panel.findByRole('alert')).toHaveTextContent('File harus berformat .svg');
    await user.upload(input, svgFile('x'.repeat(40_961)));
    expect(panel.getByRole('alert')).toHaveTextContent('maksimal 40 KB');
    expect(mock.history.post).toHaveLength(0);
  });

  it('uploads art for a component and a base', async () => {
    serve();
    mock.onPost(/svg$/).reply(200, { data: { svg_url: '/x.svg', svg_bytes: 6, svg_sha256: 'a' } });
    show();
    const panel = await openTile('kulkas');
    await userEvent.upload(panel.getByLabelText('Unggah ilustrasi (SVG)', { selector: 'input' }), svgFile());
    await userEvent.upload(screen.getByLabelText('Unggah SVG Halaman', { selector: 'input' }), svgFile());
    await waitFor(() => expect(mock.history.post).toHaveLength(2));
    expect(await screen.findAllByText('Ilustrasi diunggah')).not.toHaveLength(0);
  });

  it('creates a component and a base, and explains a taken id', async () => {
    serve();
    mock.onPost('/admin/pp/components').replyOnce(409, { code: 'COMPONENT_EXISTS' });
    mock.onPost('/admin/pp/bases').reply(201, { data: {} });
    show();
    await screen.findByTestId('pp-tile-kolam');
    await userEvent.click(screen.getByRole('button', { name: '+ Komponen baru' }));
    const panel = within(await screen.findByTestId('pp-component-panel'));
    await userEvent.type(panel.getByLabelText('ID (huruf kecil, angka, _)'), 'kolam');
    await userEvent.type(panel.getByLabelText('Nama di aplikasi'), 'Kolam');
    await userEvent.click(panel.getByRole('switch', { name: 'Berupa garis' }));
    expect(panel.getByLabelText('Lebar')).toBeDisabled();
    await userEvent.click(panel.getByRole('button', { name: 'Simpan komponen' }));
    expect(await panel.findByRole('alert')).toHaveTextContent('ID komponen sudah dipakai.');
    expect(JSON.parse(mock.history.post[0].data)).toMatchObject({ id: 'kolam', is_path: true, w: 1, h: 1 });

    await userEvent.type(screen.getByLabelText('ID dasar'), 'denah_x');
    await userEvent.type(screen.getByLabelText('Nama dasar'), 'Denah X');
    await userEvent.click(screen.getByRole('button', { name: 'Tambah dasar' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(2));
    expect(JSON.parse(mock.history.post[1].data)).toEqual({ id: 'denah_x', name: 'Denah X', kind: 'inside' });
  });

  it('unsafe impact and confirm', async () => {
    serve();
    mock.onGet('/admin/pp/components/kulkas/unsafe-impact').reply(200, { data: { hunts: 14, maps: 9 } });
    mock.onPost('/admin/pp/packs/validate').reply(200, {
      data: { ok: true, errors: [], size_bytes: 1024, unsafe_turned_on: [{ component_id: 'kulkas', hunts: 14 }] },
    });
    mock.onPost('/admin/pp/packs').reply(201, { data: { version: 4, hunts_marked_needs_review: 14 } });
    show();
    const panel = await openTile('kulkas');
    expect(mock.history.get.some((r) => r.url?.endsWith('unsafe-impact'))).toBe(false);
    await userEvent.click(panel.getByRole('switch', { name: 'Area tidak aman' }));
    // Shown before anything is saved.
    expect(await panel.findByText('14 perburuan punya titik di dekat komponen ini')).toBeInTheDocument();
    expect(mock.history.put).toHaveLength(0);

    await userEvent.click(screen.getByRole('button', { name: 'Terbitkan paket v4' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByTestId('pp-unsafe-changes')).toHaveTextContent('Kulkas: 14 perburuan');
    expect(mock.history.post.map((r) => r.url)).toEqual(['/admin/pp/packs/validate']);
    await userEvent.click(dialog.getByRole('button', { name: 'Ya, terbitkan' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(2));
    expect(JSON.parse(mock.history.post[1].data)).toEqual({ confirm_unsafe_changes: true });
  });

  it('validate then publish', async () => {
    serve();
    mock.onPost('/admin/pp/packs/validate').replyOnce(200, {
      data: { ok: false, errors: [{ component_id: 'kolam', reason: 'missing_svg' }], size_bytes: 0, unsafe_turned_on: [] },
    });
    show();
    await screen.findByTestId('pp-tile-kolam');
    await userEvent.click(screen.getByRole('button', { name: 'Periksa paket' }));
    expect(await screen.findByTestId('pp-pack-check')).toHaveTextContent('Kolam: belum punya ilustrasi SVG');

    // A failing check never reaches publishing.
    mock.onPost('/admin/pp/packs/validate').replyOnce(200, {
      data: { ok: false, errors: [], size_bytes: 0, unsafe_turned_on: [] },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Terbitkan paket v4' }));
    await waitFor(() => expect(mock.history.post).toHaveLength(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mock.history.post.some((r) => r.url === '/admin/pp/packs')).toBe(false);
  });

  it('publish', async () => {
    serve();
    mock.onPost('/admin/pp/packs/validate').reply(200, {
      data: { ok: true, errors: [], size_bytes: 912_345, unsafe_turned_on: [] },
    });
    mock.onPost('/admin/pp/packs').reply(201, { data: { version: 4, hunts_marked_needs_review: 0 } });
    show();
    await screen.findByTestId('pp-tile-kolam');
    await userEvent.click(screen.getByRole('button', { name: 'Terbitkan paket v4' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ya, terbitkan' }));
    expect(await screen.findByText(/Paket v4 terbit/)).toBeInTheDocument();
    const publish = mock.history.post.find((r) => r.url === '/admin/pp/packs')!;
    expect(JSON.parse(publish.data)).toEqual({ confirm_unsafe_changes: false });
  });

  it('checks again when the server asks for confirmation', async () => {
    serve();
    mock.onPost('/admin/pp/packs/validate').replyOnce(200, { data: { ok: true, errors: [], size_bytes: 1, unsafe_turned_on: [] } });
    mock.onPost('/admin/pp/packs/validate').reply(200, {
      data: { ok: true, errors: [], size_bytes: 1, unsafe_turned_on: [{ component_id: 'kulkas', hunts: 2 }] },
    });
    mock.onPost('/admin/pp/packs').replyOnce(422, { code: 'CONFIRM_REQUIRED' });
    show();
    await screen.findByTestId('pp-tile-kolam');
    await userEvent.click(screen.getByRole('button', { name: 'Terbitkan paket v4' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ya, terbitkan' }));
    expect(await screen.findByTestId('pp-unsafe-changes')).toHaveTextContent('Kulkas: 2 perburuan');
  });

  it('lists the errors of a refused publish', async () => {
    serve();
    mock.onPost('/admin/pp/packs/validate').reply(200, { data: { ok: true, errors: [], size_bytes: 1, unsafe_turned_on: [] } });
    mock.onPost('/admin/pp/packs').reply(422, { code: 'PACK_INVALID', errors: [{ component_id: 'kolam', reason: 'doctype' }] });
    show();
    await screen.findByTestId('pp-tile-kolam');
    await userEvent.click(screen.getByRole('button', { name: 'Terbitkan paket v4' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ya, terbitkan' }));
    await waitFor(() => expect(screen.getByTestId('pp-pack-check')).toHaveTextContent('Kolam: File berisi DOCTYPE'));
  });

  it('words pack-level and template errors without a component name', async () => {
    serve();
    mock.onPost('/admin/pp/packs/validate').reply(200, {
      data: {
        ok: false, size_bytes: 4_000_000, unsafe_turned_on: [],
        errors: [{ component_id: '', reason: 'pack_too_large' }, { component_id: 'sekolah_t', reason: 'template:DOC_LIMIT' }],
      },
    });
    show();
    await screen.findByTestId('pp-tile-kolam');
    await userEvent.click(screen.getByRole('button', { name: 'Periksa paket' }));
    const lines = within(await screen.findByTestId('pp-pack-check')).getAllByRole('listitem');
    expect(lines.map((l) => l.textContent)).toEqual([
      'Ukuran paket melebihi 3 MB',
      'sekolah_t: dokumen template: melewati batas jumlah',
    ]);
  });

  it('reports a failed load and a failed check', async () => {
    mock.onGet('/admin/pp/components').reply(403, { code: 'ROLE_REQUIRED' });
    mock.onGet('/admin/pp/packs').reply(200, { data: [], total: 0 });
    mock.onGet('/admin/pp/bases').reply(200, { data: [], total: 0 });
    mock.onPost('/admin/pp/packs/validate').reply(500);
    show();
    expect(await screen.findByText('Gagal memuat komponen')).toBeInTheDocument();
    expect(screen.getByText('belum ada paket terbit')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Periksa paket' }));
    expect(await screen.findByText('Gagal memeriksa paket')).toBeInTheDocument();
  });
});
