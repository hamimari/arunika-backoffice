import '@testing-library/jest-dom';
import { act, cleanup, configure } from '@testing-library/react';
import { ConfigProvider, Modal, message, notification } from 'antd';
import { createElement } from 'react';
import { afterAll, afterEach } from 'vitest';

configure({ asyncUtilTimeout: 10000 });

// jsdom doesn't implement matchMedia — antd's responsive grid/breakpoint
// hooks call it on every mount, so any page test using antd components
// needs this polyfill.
// jsdom also doesn't implement ResizeObserver, which antd's Select/dropdown
// positioning relies on.
if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

if (!window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;
}

// Empty the CSS antd injects. jsdom re-resolves every rule for each element when
// *ByRole checks visibility, which costs seconds per query and times out on CI.
// No test depends on these styles; inline styles still apply.
const emptied = (node: Node | string) => {
  if (node instanceof HTMLStyleElement) node.textContent = '';
  return node;
};
const head = document.head;
const appendChild = head.appendChild.bind(head);
const insertBefore = head.insertBefore.bind(head);
const prepend = head.prepend.bind(head);
head.appendChild = <T extends Node>(node: T) => appendChild(emptied(node) as T);
head.insertBefore = <T extends Node>(node: T, ref: Node | null) => insertBefore(emptied(node) as T, ref);
head.prepend = (...nodes: (Node | string)[]) => prepend(...nodes.map(emptied));

// message/notification/Modal.confirm render into React roots of their own, which
// RTL's cleanup() never unmounts. Their timers and animations would keep
// rendering after jsdom is gone, so turn motion off and close them per test.
ConfigProvider.config({
  holderRender: (children) => createElement(ConfigProvider, { theme: { token: { motion: false } } }, children),
});

async function closeStaticPopups() {
  await act(async () => {
    Modal.destroyAll();
    // destroy() mounts a holder if none exists, so only call it when needed.
    if (document.querySelector('.ant-message-notice')) message.destroy();
    if (document.querySelector('.ant-notification-notice')) notification.destroy();
  });
}

// React's scheduler fires work via setImmediate. On a slow runner that work can
// land after jsdom is torn down ("window is not defined"), so unmount and let
// it drain while the window still exists.
const drainScheduler = () => new Promise<void>((resolve) => setImmediate(resolve));

afterEach(async () => {
  cleanup();
  await closeStaticPopups();
  await drainScheduler();
});

afterAll(async () => {
  await drainScheduler();
  await drainScheduler();
});
