import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ComponentPreview from '../../pages/pp/ComponentPreview';

const media = new MockAdapter(axios);
beforeEach(() => {
  media.reset();
  localStorage.setItem('admin_access_token', 'secret-token');
});
afterAll(() => media.restore());

const HOSTILE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" onload="window.pwned=1"><script>window.pwned=1</script></svg>';

const show = (url: string | null) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ComponentPreview url={url} name="Kompor" cells={{ w: 2, h: 1 }} />
    </QueryClientProvider>,
  );

describe('ComponentPreview', () => {
  it('img only', async () => {
    media.onGet('https://media.test/pp/svg/a.svg').reply(200, HOSTILE);
    const { container } = show('https://media.test/pp/svg/a.svg');
    const img = await screen.findByAltText('Gambar Kompor');
    await waitFor(() => expect(img.getAttribute('src')).toMatch(/^data:image\/svg\+xml/));
    expect(decodeURIComponent(img.getAttribute('src')!.split(',')[1])).toBe(HOSTILE);
    // Nothing from the file becomes part of the page.
    expect(container.querySelector('svg, script, object, embed, iframe')).toBeNull();
    expect((window as unknown as { pwned?: number }).pwned).toBeUndefined();
    // The media host never sees the admin token.
    expect(media.history.get[0].headers?.Authorization).toBeUndefined();
  });

  it('lets <img> load the public file when the cross-origin read fails', async () => {
    media.onGet('https://media.test/pp/svg/b.svg').networkError();
    const { container } = show('https://media.test/pp/svg/b.svg');
    expect(await screen.findByAltText('Gambar Kompor')).toHaveAttribute('src', 'https://media.test/pp/svg/b.svg');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('says so when there is no art, and asks for nothing', () => {
    show(null);
    expect(screen.getByText('Belum ada gambar')).toBeInTheDocument();
    expect(media.history.get).toHaveLength(0);
  });

  it('has no raw HTML injection anywhere in the pp screens', () => {
    const dir = join(__dirname, '..', '..', 'pages', 'pp');
    for (const file of readdirSync(dir)) {
      expect(readFileSync(join(dir, file), 'utf8'), file).not.toMatch(
        /dangerouslySetInnerHTML|innerHTML|insertAdjacentHTML|DOMParser/,
      );
    }
  });
});
