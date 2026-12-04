export const DEVICE_TARGET = 0.75;
export const REPORT_LIMIT = 0.03;

export const number = (n: number) => n.toLocaleString('id-ID');
export const percent = (share: number) =>
  `${(share * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
