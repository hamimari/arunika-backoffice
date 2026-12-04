import { describe, it, expect, beforeEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import api from '../../api/client';
import { reportApi, type ReportTipInput } from '../../api/report';

const mock = new MockAdapter(api);
beforeEach(() => mock.reset());

const input: ReportTipInput = {
  feature: 'umum', rule: 'umum', letters: [], age: null, text: 'Ajak {nama} bercerita.',
  min_age: null, max_age: null, status: 'draft',
};

describe('reportApi', () => {
  it('uses the admin report paths and params', async () => {
    mock.onAny().reply(200, { data: {} });
    await reportApi.tips({ feature: 'huruf' });
    await reportApi.createTip(input);
    await reportApi.updateTip(7, input);
    await reportApi.health(30);
    await reportApi.userState('u1');
    expect(mock.history.get.map((r) => [r.url, r.params])).toEqual([
      ['/admin/report/tips', { feature: 'huruf' }],
      ['/admin/report/health', { days: 30 }],
      ['/admin/users/u1/report-state', undefined],
    ]);
    expect(mock.history.post[0].url).toBe('/admin/report/tips');
    expect(mock.history.put[0].url).toBe('/admin/report/tips/7');
  });
});
