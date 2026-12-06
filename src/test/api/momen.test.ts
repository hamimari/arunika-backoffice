import { describe, it, expect, beforeEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from '../../api/client';
import { momenApi } from '../../api/momen';

const mock = new MockAdapter(api);
beforeEach(() => mock.reset());

describe('momenApi', () => {
  it('lists content with filters', async () => {
    mock.onGet('/admin/momen/content').reply(200, { data: { items: [], counts: { idea: 8, event: 8, reminder: 4, theme: 6 } } });
    const r = await momenApi.listContent({ type: 'idea', status: 'live', q: 'foto' });
    expect(r.counts.idea).toBe(8);
    expect(mock.history.get[0].params).toEqual({ type: 'idea', status: 'live', q: 'foto' });
  });

  it('creates, updates, publishes and deactivates', async () => {
    const item = { id: 'c1' };
    mock.onPost('/admin/momen/content').reply(201, { data: item });
    mock.onPut('/admin/momen/content/c1').reply(200, { data: item });
    mock.onPost('/admin/momen/content/c1/publish').reply(200, { data: item });
    mock.onPost('/admin/momen/content/c1/deactivate').reply(200, { data: item });
    const payload = { min_months: 0, max_months: 1, text: 'Foto pertama', milestone_label: null, tag: 'bebas' as const };
    await momenApi.createContent({ type: 'idea', payload, sort: 10 });
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ type: 'idea', payload, sort: 10 });
    await momenApi.updateContent('c1', { payload, sort: 10 });
    await momenApi.publishContent('c1');
    await momenApi.deactivateContent('c1');
    expect(mock.history.put).toHaveLength(1);
    expect(mock.history.post).toHaveLength(3);
  });

  it('reads usage and support state and posts the actions', async () => {
    mock.onGet('/admin/momen/usage').reply(200, { data: { days: 7 } });
    mock.onGet('/admin/users/u1/momen-state').reply(200, { data: { uses_momen: false } });
    mock.onPost('/admin/users/u1/momen/resync').reply(204);
    mock.onPost('/admin/users/u1/momen/drive-guide').reply(204);
    expect((await momenApi.usage(7)).days).toBe(7);
    expect(mock.history.get[0].params).toEqual({ days: 7 });
    expect((await momenApi.state('u1')).uses_momen).toBe(false);
    await momenApi.requestResync('u1', 'd1');
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ device_id: 'd1' });
    await momenApi.sendDriveGuide('u1');
    expect(mock.history.post).toHaveLength(2);
  });
});
