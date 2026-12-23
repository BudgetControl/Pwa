import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import HeaderStats from '../HeaderStats.vue';

const post = vi.hoisted(() => vi.fn());
vi.mock('../../../services/api.service', () => ({ default: class { instance = { post }; } }));
vi.mock('../../../services/stats.service', () => {
  const total = () => Promise.resolve({ total: 0, percentage: 0 });
  const wallet = (id: number, name: string) => ({ id, uuid: `w${id}`, name, type: 'bank', balance: 1, color: '#fff', currency: { icon: '€' } });
  return {
    default: class {
      total = total; health = total; planned = total; incoming = total; expenses = total;
      totalDebitsNegative = total; totalDebitsPositive = total;
      wallets = () => Promise.resolve([wallet(1, 'Active'), wallet(2, 'Expired'), wallet(3, 'Manual')]);
    }
  };
});

let outOfSync: { id: number; name: string }[];
let syncError: unknown;

async function render() {
  const wrapper = mount(HeaderStats, {
    global: {
      mocks: { $t: (key: string) => key, $i18n: { locale: 'it' } },
      stubs: {
        'router-link': { props: ['to'], template: '<span :data-to="to"><slot href="#" :navigate="() => {}" /></span>' },
        CardStats: true,
        AlertModal: { template: '<div />', methods: { show: vi.fn() } }
      }
    }
  });
  await flushPromises();
  return wrapper;
}

describe('Wallet synchronization in the header', () => {
  beforeEach(() => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value)
    });
    setActivePinia(createPinia());
    outOfSync = [{ id: 2, name: 'Expired' }];
    syncError = null;
    post.mockReset().mockImplementation((url: string) => {
      if (url.endsWith('eligibility')) return Promise.resolve({ data: { eligible: true } });
      if (url.endsWith('connections')) return Promise.resolve({ data: { wallet_ids: [1], out_of_sync_wallets: outOfSync, connections: [] } });
      return syncError ? Promise.reject(syncError) : Promise.resolve({ data: { balance_updated: true } });
    });
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  it('shows the sync action only on linked wallets and reconnect on expired ones', async () => {
    const wrapper = await render();
    expect(wrapper.findAll('[data-testid="wallet-sync"]')).toHaveLength(1);
    expect(wrapper.findAll('[data-testid="wallet-reconnect"]')).toHaveLength(1);
    expect(wrapper.get('[data-testid="wallet-reconnect"]').attributes('data-to')).toBe('/app/settings/open-banking');
    expect(wrapper.get('[data-testid="out-of-sync-banner"]').text()).toContain('Il wallet Expired non è più sincronizzato');
  });

  it('synchronizes the selected wallet', async () => {
    const wrapper = await render();
    await wrapper.get('[data-testid="wallet-sync"]').trigger('click');
    await flushPromises();
    expect(post).toHaveBeenCalledWith('/api/sync/sync', { account_id: 1 });
  });

  it('shows the notice as soon as a manual sync finds an expired consent', async () => {
    outOfSync = [];
    const wrapper = await render();
    expect(wrapper.find('[data-testid="out-of-sync-banner"]').exists()).toBe(false);
    syncError = { response: { data: { error: 'Bank consent expired; reconnect' } } };
    outOfSync = [{ id: 1, name: 'Active' }];
    await wrapper.get('[data-testid="wallet-sync"]').trigger('click');
    await flushPromises();
    expect(wrapper.get('[data-testid="out-of-sync-banner"]').text()).toContain('Active');
  });

  it('remembers a dismissed notice until the wallet is reconnected', async () => {
    const first = await render();
    await first.get('[data-testid="out-of-sync-banner"] button').trigger('click');
    expect(first.find('[data-testid="out-of-sync-banner"]').exists()).toBe(false);
    expect((await render()).find('[data-testid="out-of-sync-banner"]').exists()).toBe(false);
    const expired = outOfSync;
    outOfSync = [];
    await render();
    outOfSync = expired;
    expect((await render()).find('[data-testid="out-of-sync-banner"]').exists()).toBe(true);
  });
});
