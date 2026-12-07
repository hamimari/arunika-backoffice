import api from './client';

export const usersApi = {
  list: (params: { search?: string; page?: number; per_page?: number }) =>
    api.get('/admin/users', { params }).then((r) => r.data),
  get: (id: string) => api.get(`/admin/users/${id}`).then((r) => r.data.data),
  updatePermission: (id: string, action: 'grant' | 'revoke', duration_days?: number) =>
    api.patch(`/admin/users/${id}/permission`, { action, duration_days }).then((r) => r.data),
};

export type LoginProvider = 'password' | 'google';

/** One way a user can sign in. Never carries a secret; Google ids are masked. */
export interface LoginMethod {
  provider: LoginProvider;
  email: string;
  subject_masked?: string;
  linked_via: string;
  created_at: string;
  last_used_at: string | null;
  removable: boolean;
}

export interface UserConsent {
  id: string;
  document: 'TERMS' | 'PRIVACY' | 'PARENTAL';
  version: string;
  accepted_at: string;
  channel: string;
}

export interface AuthEvent {
  id: string;
  provider: string;
  result: string;
  reason?: string;
  device?: string;
  created_at: string;
}

/** Akun pengguna: sign-in methods, consents and sign-in history (PRD B2–B5). */
export const accountApi = {
  loginMethods: (id: string): Promise<LoginMethod[]> =>
    api.get(`/admin/users/${id}/login-methods`).then((r) => r.data.data ?? []),
  consents: (id: string): Promise<UserConsent[]> =>
    api.get(`/admin/users/${id}/consents`).then((r) => r.data.data ?? []),
  authEvents: (id: string, limit = 100): Promise<AuthEvent[]> =>
    api.get(`/admin/users/${id}/auth-events`, { params: { limit } }).then((r) => r.data.data ?? []),
  unlinkGoogle: (id: string, reason: string) =>
    api.delete(`/admin/users/${id}/login-methods/google`, { data: { reason } }),
  sendPasswordReset: (id: string) => api.post(`/admin/users/${id}/password-reset`),
};

export const paymentsApi = {
  list: (params: { status?: string; search?: string; page?: number; per_page?: number }) =>
    api.get('/admin/payments', { params }).then((r) => r.data),
  get: (id: string) => api.get(`/admin/payments/${id}`).then((r) => r.data.data),
};

export type CampaignChannel = 'push' | 'email' | 'both';
export type CampaignSegment = 'all_devices' | 'all' | 'subscribers';
export type CampaignLinkType = 'none' | 'ar_card' | 'dongeng';

export interface CampaignInput {
  title: string;
  body: string;
  channel: CampaignChannel;
  segment: CampaignSegment;
  image_url?: string;
  link_type: CampaignLinkType;
  link_id?: string;
}

export interface Campaign {
  id: string;
  title: string;
  body: string;
  image_url: string;
  channel: CampaignChannel;
  segment: CampaignSegment;
  link_type: CampaignLinkType;
  link_id: string;
  status: 'SENDING' | 'COMPLETED' | 'FAILED';
  sent: number;
  failed: number;
  error: string;
  created_at: string;
  completed_at?: string;
}

export const campaignsApi = {
  dispatch: (payload: CampaignInput): Promise<Campaign> =>
    api.post('/admin/campaigns', payload).then((r) => r.data.data),
  list: (params: { page?: number; per_page?: number }): Promise<{ data: Campaign[]; total: number }> =>
    api.get('/admin/campaigns', { params }).then((r) => r.data),
};

export interface FeatureFlag {
  key: string;
  name: string;
  description: string;
  is_enabled: boolean;
  updated_at: string;
}

export const featureFlagsApi = {
  list: (): Promise<{ data: FeatureFlag[] }> => api.get('/admin/feature-flags').then((r) => r.data),
  toggle: (key: string, isEnabled: boolean): Promise<{ data: FeatureFlag }> =>
    api.patch(`/admin/feature-flags/${key}`, { is_enabled: isEnabled }).then((r) => r.data),
};

export type StrikeMode = 'NONE' | 'PERCENT' | 'FIXED';
export type StrikeScope = 'AR_CARD' | 'DONGENG' | 'PACKAGE';
export type StrikeStatus = 'OFF' | 'SCHEDULED' | 'ACTIVE' | 'ENDED';

/** A global promotional strike-price rule for one scope. */
export interface StrikePriceRule {
  scope: StrikeScope;
  mode: StrikeMode;
  value: number;
  starts_at: string | null;
  ends_at: string | null;
  updated_at: string;
  status: StrikeStatus;
}

export interface StrikePriceRuleInput {
  mode: StrikeMode;
  value: number;
  starts_at: string | null;
  ends_at: string | null;
}

/**
 * Per-product / per-package strike-price override. A null (or absent)
 * strike_mode means the item inherits its scope's global rule.
 */
export interface StrikeOverride {
  strike_mode?: StrikeMode | null;
  strike_value?: number | null;
  strike_starts_at?: string | null;
  strike_ends_at?: string | null;
}

/** The effective, display-only strike price the backend resolved right now. */
export interface StrikeDisplay {
  strike_price_idr: number | null;
  discount_percent: number | null;
  promo_ends_at: string | null;
}

export const strikePriceApi = {
  list: (): Promise<{ data: StrikePriceRule[] }> =>
    api.get('/admin/strike-price-rules').then((r) => r.data),
  update: (scope: StrikeScope, data: StrikePriceRuleInput): Promise<{ data: StrikePriceRule }> =>
    api.put(`/admin/strike-price-rules/${scope}`, data).then((r) => r.data),
};

export type PlaySyncStatus = 'NOT_MAPPED' | 'PENDING' | 'SYNCED' | 'MISMATCH' | 'FAILED';

/** What Google Play charges for a mapped item; gross includes PPN. */
export interface PlaySync {
  play_price_net_idr?: number | null;
  play_price_gross_idr?: number | null;
  play_sync_status?: PlaySyncStatus;
  play_sync_error?: string | null;
  play_synced_at?: string | null;
}

export const playSyncApi = {
  retry: (kind: 'products' | 'packages', id: string): Promise<{ data: PlaySync }> =>
    api.post(`/admin/${kind}/${id}/play-sync`).then((r) => r.data),
};

export interface PremiumPackage extends StrikeOverride, StrikeDisplay, PlaySync {
  id: string;
  name: string;
  subtitle: string;
  description: string | null;
  image_url: string | null;
  play_product_id: string | null;
  price_idr: number;
  type: 'content' | 'subscription';
  badge_label: string;
  is_best_value: boolean;
  is_active: boolean;
  sort_order: number;
  duration_days: number | null;
  created_at: string;
  updated_at: string;
}

export type PremiumPackageInput = Omit<
  PremiumPackage,
  'id' | 'created_at' | 'updated_at' | keyof StrikeDisplay | keyof PlaySync
>;

export const premiumPackagesApi = {
  list: (): Promise<{ data: PremiumPackage[] }> =>
    api.get('/admin/premium/packs').then((r) => r.data),
  create: (data: PremiumPackageInput): Promise<{ data: PremiumPackage }> =>
    api.post('/admin/premium/packs', data).then((r) => r.data),
  update: (id: string, data: PremiumPackageInput): Promise<{ data: PremiumPackage }> =>
    api.put(`/admin/premium/packs/${id}`, data).then((r) => r.data),
  remove: (id: string): Promise<void> =>
    api.delete(`/admin/premium/packs/${id}`).then(() => undefined),
  toggleVisibility: (id: string, isActive: boolean): Promise<{ data: PremiumPackage }> =>
    api.patch(`/admin/premium/packs/${id}/visibility`, { is_active: isActive }).then((r) => r.data),
};

export interface Product extends StrikeOverride, StrikeDisplay, PlaySync {
  id: string;
  feature_id: string;
  feature_code: 'AR_CARD' | 'DONGENG' | '';
  display_name: string;
  content_id: string;
  price_idr: number;
  /** Google Play SKU selling this product; null = not purchasable via Play. */
  play_product_id?: string | null;
  is_active: boolean;
  /** The AR card / dongeng this sells is flagged free: kept, but nobody needs it. */
  content_is_free?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateProductInput {
  feature_code: 'AR_CARD' | 'DONGENG';
  price_idr: number;
  play_product_id?: string;
  ar_card_id?: string;
  dongeng_id?: string;
}

export const productsApi = {
  list: (): Promise<{ data: Product[] }> => api.get('/admin/products').then((r) => r.data),
  create: (data: CreateProductInput): Promise<{ data: Product }> =>
    api.post('/admin/products', data).then((r) => r.data),
  /**
   * `playProductId`: omit to leave the Google Play mapping alone; null (or
   * blank) clears it; a string sets it.
   */
  update: (
    id: string,
    priceIdr: number,
    strike: StrikeOverride = {},
    playProductId?: string | null,
  ): Promise<{ data: Product }> =>
    api
      .put(`/admin/products/${id}`, {
        price_idr: priceIdr,
        ...strike,
        ...(playProductId !== undefined ? { play_product_id: playProductId } : {}),
      })
      .then((r) => r.data),
  remove: (id: string): Promise<void> =>
    api.delete(`/admin/products/${id}`).then(() => undefined),
  toggleActive: (id: string, isActive: boolean): Promise<void> =>
    api.patch(`/admin/products/${id}/active`, { is_active: isActive }).then(() => undefined),
};

export interface PremiumPackageItem {
  package_id: string;
  product_id: string;
  created_at: string;
}

export const packageItemsApi = {
  list: (packageId: string): Promise<{ data: PremiumPackageItem[] }> =>
    api.get(`/admin/premium/packs/${packageId}/items`).then((r) => r.data),
  add: (packageId: string, productId: string): Promise<void> =>
    api.post(`/admin/premium/packs/${packageId}/items`, { product_id: productId }).then(() => undefined),
  remove: (packageId: string, productId: string): Promise<void> =>
    api.delete(`/admin/premium/packs/${packageId}/items/${productId}`).then(() => undefined),
};

export interface Order {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_phone: string;
  product_id: string | null;
  product_name: string | null;
  package_id: string | null;
  package_name: string | null;
  package_type?: 'content' | 'subscription' | null;
  amount_idr: number;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED' | 'REFUNDED';
  provider: 'midtrans' | 'google_play';
  has_purchase_token: boolean;
  refund_count?: number;
  /** Keranjang Belanja: cart orders carry their items. */
  is_cart?: boolean;
  phase?: OrderPhase;
  items?: OrderItem[];
  granted_at?: string | null;
  created_at: string;
  updated_at: string;
}

/** The PRD's order state, derived by the backend. */
export type OrderPhase = 'menunggu' | 'diproses' | 'diberikan' | 'gagal' | 'kedaluwarsa' | 'dikembalikan';

/** One item of a cart order, with its locked price. */
export interface OrderItem {
  product_id: string;
  title: string;
  item_type: 'ar_card' | 'dongeng';
  normal_idr: number;
  price_idr: number;
}

export interface StoreProduct {
  id: string;
  store: 'google';
  play_product_id: string;
  price_idr: number;
  active: boolean;
  created_at: string;
}

export interface StoreProductCoverage {
  products: StoreProduct[];
  missing_totals: number[];
  max_cart_items: number;
  max_cart_total_idr: number;
  price_step_idr: number;
}

export const storeProductsApi = {
  coverage: (): Promise<{ data: StoreProductCoverage }> => api.get('/admin/store-products').then((r) => r.data),
};

export type RefundType = 'FULL' | 'PRORATED';

/** One refund of a Google Play order — issued here or reported by Google. */
export interface OrderRefund {
  id: string;
  order_id: string;
  source: 'ADMIN' | 'GOOGLE_VOIDED' | 'GOOGLE_RTDN';
  refund_type: RefundType;
  revoked: boolean;
  reason: string | null;
  admin_id: string | null;
  admin_email?: string | null;
  play_order_id: string | null;
  order_amount_idr: number;
  refunded_total: number | null;
  refunded_tax: number | null;
  currency: string | null;
  play_order_state: string | null;
  play_refund_reason: string | null;
  voided_source: number | null;
  voided_reason: number | null;
  status: 'REQUESTED' | 'SUCCEEDED' | 'FAILED';
  error: string | null;
  requested_at: string;
  completed_at: string | null;
}

export const orderRefundsApi = {
  /** Re-reads a refund's amounts and state from Google. */
  sync: (id: string): Promise<{ data: OrderRefund }> =>
    api.post(`/admin/order-refunds/${id}/sync`).then((r) => r.data),
};

export const ordersApi = {
  list: (params: {
    status?: string;
    search?: string;
    page?: number;
    per_page?: number;
    cart?: boolean;
    from?: string;
    to?: string;
  }): Promise<{
    data: Order[];
    total: number;
  }> => api.get('/admin/orders', { params }).then((r) => r.data),
  sync: (id: string): Promise<{ data: Order }> =>
    api.post(`/admin/orders/${id}/sync`).then((r) => r.data),
  // Manually settles a Google Play purchase against a purchase token
  // obtained out-of-band (e.g. from a support case) — for an order stuck
  // PENDING because the app never called verify.
  recoverPlay: (id: string, purchaseToken: string): Promise<{ data: Order }> =>
    api.post(`/admin/orders/${id}/recover-play`, { purchase_token: purchaseToken }).then((r) => r.data),
  // Polls Google Play's Voided Purchases API and revokes entitlement for
  // any PAID order since refunded/canceled/charged-back, including
  // Google's own automatic refund of a purchase left unacknowledged for 3
  // days. Also runs automatically every 6h on the backend.
  reconcilePlay: (): Promise<{ data: { reconciled: number } }> =>
    api.post('/admin/orders/reconcile-play').then((r) => r.data),
  /** Refunds a PAID Google Play order through Google and removes its access. */
  refund: (id: string, body: { reason: string; refund_type: RefundType }): Promise<{ data: OrderRefund }> =>
    api.post(`/admin/orders/${id}/refund`, body).then((r) => r.data),
  refunds: (id: string): Promise<{ data: OrderRefund[] }> =>
    api.get(`/admin/orders/${id}/refunds`).then((r) => r.data),
  /** "Berikan ulang": retries the grant of an order paid but not granted. */
  regrant: (id: string): Promise<{ data: Order }> => api.post(`/admin/orders/${id}/regrant`).then((r) => r.data),
};
