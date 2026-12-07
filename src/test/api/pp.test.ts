import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from '../../api/client';
import { holdMediaPath, ppApi, type PpComponentFields, type PpIdeaFields, type PpRiddleFields, type PpTemplateFields } from '../../api/pp';
import { errorBody, errorText, packReasonText, statusTag, svgFileError, svgReasonText } from '../../pages/pp/ppUtils';

const mock = new MockAdapter(api);
beforeEach(() => mock.reset());
afterAll(() => mock.restore());

const component: PpComponentFields = {
  name: 'Kasur', grp: 'perabot', app_tab: 'perabot', layer: 'dalam', w: 1, h: 2, is_path: false,
  unsafe: false, blocking: false, rotatable: true, connects: false, links_layer: false, visible: true, sort: 10,
};
const riddle: PpRiddleFields = { component_id: 'kasur', text: 'Aku empuk', age_min: 3, age_max: 6, voice_asset_id: null, status: 'draft' };
const template: PpTemplateFields = { name: 'Halaman', description: '', layers: ['luar'], doc: { schema: 1 }, premium: false, age_min: null, age_max: null, status: 'draft', sort: 0 };
const idea: PpIdeaFields = { name: 'Ide', steps: [{ component_id: 'kasur', layer: 'dalam' }], age_min: 3, age_max: 8, premium: false, status: 'draft' };

/** Method, path, call, expected JSON body. */
const CALLS: ['get' | 'post' | 'put', string, () => Promise<unknown>, unknown?][] = [
  ['put', '/admin/admins/a1/feature-roles', () => ppApi.setFeatureRoles('a1', ['pp_moderator']), { roles: ['pp_moderator'] }],
  ['get', '/admin/pp/components/kasur', () => ppApi.getComponent('kasur')],
  ['post', '/admin/pp/components', () => ppApi.createComponent({ id: 'kasur', ...component }), { id: 'kasur', ...component }],
  ['put', '/admin/pp/components/kasur', () => ppApi.updateComponent('kasur', component), component],
  ['get', '/admin/pp/components/kasur/unsafe-impact', () => ppApi.unsafeImpact('kasur')],
  ['post', '/admin/pp/bases', () => ppApi.createBase({ id: 'b1', name: 'B', kind: 'inside' }), { id: 'b1', name: 'B', kind: 'inside' }],
  ['post', '/admin/pp/packs/validate', () => ppApi.validatePack(), {}],
  ['post', '/admin/pp/packs', () => ppApi.publishPack(true), { confirm_unsafe_changes: true }],
  ['post', '/admin/pp/riddles', () => ppApi.createRiddle(riddle), riddle],
  ['put', '/admin/pp/riddles/r1', () => ppApi.updateRiddle('r1', riddle), riddle],
  ['post', '/admin/pp/templates', () => ppApi.createTemplate({ id: 'halaman', ...template }), { id: 'halaman', ...template }],
  ['put', '/admin/pp/templates/halaman', () => ppApi.updateTemplate('halaman', template), template],
  ['post', '/admin/pp/ideas', () => ppApi.createIdea(idea), idea],
  ['put', '/admin/pp/ideas/i1', () => ppApi.updateIdea('i1', idea), idea],
  ['get', '/admin/pp/holds/h1', () => ppApi.getHold('h1')],
  ['post', '/admin/pp/holds/h1/decide', () => ppApi.decideHold('h1', 'hide'), { decision: 'hide' }],
];

describe('ppApi', () => {
  it.each(CALLS)('%s %s sends the contract body and unwraps data', async (method, path, call, body) => {
    mock.onAny(path).reply(200, { data: { marker: 1 } });
    await expect(call()).resolves.toEqual({ marker: 1 });
    const sent = mock.history[method];
    expect(sent.map((r) => r.url)).toEqual([path]);
    if (body !== undefined) expect(JSON.parse(sent[0].data)).toEqual(body);
  });

  it('reads my feature roles', async () => {
    mock.onGet('/admin/me/feature-roles').reply(200, { data: { roles: ['pp_content'] } });
    await expect(ppApi.myFeatureRoles()).resolves.toEqual(['pp_content']);
  });

  it('keeps data and total on lists and passes the query', async () => {
    const paths = ['components', 'bases', 'packs', 'riddles', 'templates', 'ideas', 'holds'];
    for (const p of paths) mock.onGet(`/admin/pp/${p}`).reply(200, { data: [], total: 3 });
    const results = await Promise.all([
      ppApi.listComponents({ grp: 'alam' }), ppApi.listBases(), ppApi.listPacks(),
      ppApi.listRiddles({ component_id: 'kasur', status: 'live', age: 4, page: 2 }),
      ppApi.listTemplates(), ppApi.listIdeas(), ppApi.listHolds({ status: 'open' }),
    ]);
    results.forEach((r) => expect(r).toEqual({ data: [], total: 3 }));
    expect(mock.history.get[3].params).toEqual({ component_id: 'kasur', status: 'live', age: 4, page: 2 });
    expect(mock.history.get[6].params).toEqual({ status: 'open' });
    mock.onGet('/admin/pp/stats').reply(200, { data: { codes_created: 1 } });
    await ppApi.stats(30);
    expect(mock.history.get.at(-1)!.params).toEqual({ days: 30 });
  });

  it('reads every page of a whole list', async () => {
    mock.onGet('/admin/pp/components').reply((c) => [200, { data: [{ id: `c${c.params.page}` }], total: 2 }]);
    await expect(ppApi.allComponents()).resolves.toEqual([{ id: 'c1' }, { id: 'c2' }]);
    expect(mock.history.get[0].params).toEqual({ page: 1, page_size: 200 });
    mock.onGet('/admin/pp/bases').reply(200, { data: [], total: 9 });
    await expect(ppApi.allBases()).resolves.toEqual([]);
    mock.onGet('/admin/pp/packs').reply(200, { data: [{ version: 1 }], total: 1 });
    await expect(ppApi.allPacks()).resolves.toHaveLength(1);
  });

  it('uploads SVG as multipart field "file"', async () => {
    mock.onPost(/svg$/).reply(200, { data: { svg_url: '/media/a.svg' } });
    const file = new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' });
    await ppApi.uploadComponentSvg('kasur', file);
    await ppApi.uploadBaseSvg('halaman_v2', file);
    expect(mock.history.post.map((r) => r.url)).toEqual([
      '/admin/pp/components/kasur/svg',
      '/admin/pp/bases/halaman_v2/svg',
    ]);
    for (const r of mock.history.post) expect((r.data as FormData).get('file')).toBeInstanceOf(File);
  });

  it('maps errors to Indonesian and keeps the server body', async () => {
    mock.onPost('/admin/pp/packs').reply(409, { error: 'x', code: 'PACK_UNCHANGED' });
    const err = await ppApi.publishPack(false).catch((e: unknown) => e);
    expect(errorBody(err).code).toBe('PACK_UNCHANGED');
    expect(errorText(err)).toBe('Tidak ada perubahan sejak paket terakhir.');
    expect(errorText({ response: { data: { code: 'VALIDATION_FAILED', field: 'name', reason: 'too_long' } } }))
      .toBe('Isian "name" ditolak (too_long)');
    expect(errorText(new Error('network'), 'cadangan')).toBe('cadangan');
  });

  it('only ever asks our own API for held voice media', async () => {
    expect(holdMediaPath('https://api.example.test/admin/pp/media/tok.en')).toBe('/admin/pp/media/tok.en');
    expect(holdMediaPath('/admin/pp/media/abc')).toBe('/admin/pp/media/abc');
    expect(() => holdMediaPath('https://evil.test/steal')).toThrow();
    expect(() => holdMediaPath('/admin/pp/media/')).toThrow();
    expect(() => holdMediaPath('/admin/pp/media/../users')).toThrow();
    mock.onGet('/admin/pp/media/abc').reply(200, new Blob(['aac']));
    await ppApi.holdMedia('https://evil.test/admin/pp/media/abc');
    // The foreign host is dropped, so the admin token stays with our API.
    expect(mock.history.get[0].url).toBe('/admin/pp/media/abc');
    await expect(ppApi.holdMedia('https://evil.test/x')).rejects.toThrow('Not an admin media URL');
    expect(mock.history.get).toHaveLength(1);
  });
});

describe('ppUtils', () => {
  it('explains SVG and pack reasons in Indonesian', () => {
    expect(svgReasonText('element:script')).toBe('Elemen <script> tidak diizinkan');
    expect(svgReasonText('attr:xlink:href')).toBe('Atribut "xlink:href" tidak diizinkan');
    expect(svgReasonText('no_viewbox')).toBe('viewBox tidak ada atau tidak sah');
    expect(svgReasonText('brand_new')).toBe('Ditolak server (brand_new)');
    expect(packReasonText('missing_svg')).toBe('belum punya ilustrasi SVG');
    expect(packReasonText('doctype')).toBe('File berisi DOCTYPE');
    expect(packReasonText('element:script')).toBe('Elemen <script> tidak diizinkan');
    expect(packReasonText('template:DOC_BAD_REF')).toBe('dokumen template: ada rujukan yang tidak ditemukan');
  });

  // Every reason the backend's pack build and SVG check can answer.
  it.each([
    'missing_svg', 'unreadable_store', 'unreadable', 'hash_mismatch', 'too_large', 'not_svg', 'doctype',
    'entity', 'cdata', 'malformed', 'processing_instruction', 'element:image', 'attr:onload', 'href', 'url',
    'style', 'no_viewbox', 'too_many_elements', 'too_deep', 'template:DOC_BAD_JSON',
    'template:DOC_UNKNOWN_COMPONENT', 'pack_too_large', 'too_many_entries',
  ])('has readable text for pack reason %s', (reason) => {
    const text = packReasonText(reason);
    expect(text).not.toBe(reason);
    expect(text).not.toContain('Ditolak server');
    expect(text).not.toMatch(/DOC_|[a-z]_[a-z]/);
  });

  it('pre-checks SVG files and labels statuses', () => {
    expect(svgFileError(new File(['x'], 'a.png'), 40_960)).toBe('File harus berformat .svg');
    expect(svgFileError(new File(['x'.repeat(40_961)], 'a.svg'), 40_960)).toBe('Ukuran file SVG maksimal 40 KB');
    expect(svgFileError(new File(['x'], 'A.SVG'), 40_960)).toBeNull();
    expect(statusTag('live').label).toBe('Aman');
    expect(statusTag('draft').label).toBe('Draf');
    expect(statusTag('draft', false).label).toBe('Perlu suara');
    expect(statusTag('hidden', false).label).toBe('Disembunyikan');
  });
});
