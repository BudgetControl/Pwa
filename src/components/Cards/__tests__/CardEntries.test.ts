import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import CardEntries from '../CardEntries.vue';
import EntriesTable from '../../Entry/EntriesTable.vue';

const api = vi.hoisted(() => ({ getEntry: vi.fn(), deleteEntry: vi.fn(), weeklyBalances: vi.fn() }));
vi.mock('../../../services/core.service', () => ({ default: class {
  getEntry = api.getEntry;
  deleteEntry = api.deleteEntry;
} }));
vi.mock('../../../services/stats.service', () => ({ default: class { weeklyBalances = api.weeklyBalances; } }));

const entry = (uuid: string, date_time: string, planned = false) => ({
  uuid, date_time, planned, amount: -10, currency: { icon: '€' }, labels: [], type: 'expenses',
  sub_category: { id: 1, slug: 'groceries', category: { icon: 'fas fa-shopping-cart' } },
  wallet: { name: 'Bank' },
});
const summaries = [
  { week_start: '2026-12-07', forecast: true, balances: [{ currency_id: '1', symbol: '€', total: -25.5 }, { currency_id: '2', symbol: '$', total: 70 }] },
  { week_start: '2026-11-30', forecast: true, balances: [{ currency_id: '1', symbol: '€', total: 924.75 }] },
  { week_start: '2026-11-23', forecast: false, balances: [{ currency_id: '1', symbol: '€', total: 1100 }] },
];

describe('weekly balances in the entries list', () => {
  let wrapper: VueWrapper<any>;
  let previousConfirm: typeof window.confirm;
  let query: Record<string, string>;

  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
    previousConfirm = window.confirm;
    query = { filter_wallet: '2' };
    api.getEntry.mockImplementation((filter: string) => Promise.resolve({
      data: filter.includes('filters[planned]=1')
        ? [entry('future', '2026-12-08T12:00:00Z', true)]
        : [entry('current', '2026-12-02T12:00:00Z'), entry('current-2', '2026-12-01T12:00:00Z'), entry('past', '2026-11-29T12:00:00Z')],
      last_page: 3,
    }));
    api.weeklyBalances.mockResolvedValue({ weeks: summaries });
    api.deleteEntry.mockResolvedValue({});
  });

  afterEach(() => {
    wrapper?.unmount();
    window.confirm = previousConfirm;
    vi.restoreAllMocks();
  });

  const load = async () => {
    wrapper = mount(CardEntries, { global: {
      mocks: { $route: { query }, $router: { push: vi.fn() } },
      stubs: {
        Paginator: { template: '<div />', data: () => ({ pagination: { hasMorePage: false } }) },
        EntryActionDropdown: { template: '<div><slot /></div>' },
        Action: true,
        ConfirmModal: { template: '<div />', methods: { show: () => Promise.resolve(true) } },
      },
    } });
    await flushPromises();
    return wrapper.findComponent(EntriesTable);
  };

  it('shows one compact row per week using server totals, with separate currencies and negative amounts', async () => {
    await load();
    expect(api.weeklyBalances).toHaveBeenCalledWith(['2026-12-07', '2026-11-30', '2026-11-23'], '2');
    const rows = wrapper.findAll('[data-testid="weekly-summary"]');
    expect(rows).toHaveLength(3);
    expect(rows[0].text()).toContain('-25.50 €');
    expect(rows[0].text()).toContain('70.00 $');
    expect(rows[0].find('.weekly-summary-negative').exists()).toBe(true);
    expect(rows[1].text()).toContain('924.75 €');
    expect(rows[1].text()).toContain('labels.weekly_forecast');
    expect(rows[2].text()).toContain('labels.weekly_balance');
    expect(rows[1].attributes('aria-busy')).toBe('false');
    expect(wrapper.vm.$refs._paginator.pagination.hasMorePage).toBe(true);
  });

  it('hides planned-only week rows when planned entries are hidden, while keeping the forecast totals', async () => {
    await load();
    await wrapper.setData({ action: { ...wrapper.vm.action, show_planned: false } });
    const rows = wrapper.findAll('[data-testid="weekly-summary"]');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain('924.75 €');
  });

  it('keeps weekly rows disabled for other uses of the shared table and for models', async () => {
    const table = await load();
    const entries = table.vm.entries;
    wrapper.unmount();
    wrapper = mount(EntriesTable, { props: { weeklyBalances: summaries }, global: {
      stubs: { ConfirmModal: true, EntryActionDropdown: { template: '<div />' }, Action: true },
    } });
    await wrapper.setData({ entries });
    expect(wrapper.findAll('[data-testid="weekly-summary"]')).toHaveLength(0);
    await wrapper.setProps({ showWeeklySummaries: true });
    expect(wrapper.findAll('[data-testid="weekly-summary"]')).toHaveLength(3);
    await wrapper.setProps({ isModel: true });
    expect(wrapper.findAll('[data-testid="weekly-summary"]')).toHaveLength(0);
  });

  it('shows an unavailable marker if the stats request fails instead of inventing a zero balance', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    api.weeklyBalances.mockRejectedValue(new Error('offline'));
    await load();
    const row = wrapper.find('[data-testid="weekly-summary"]');
    expect(row.text()).toContain('—');
    expect(row.find('[aria-label="labels.weekly_balance_unavailable"]').exists()).toBe(true);
    expect(row.find('.amount').exists()).toBe(false);
    expect(row.attributes('aria-busy')).toBe('false');
  });

  it('clears stale entries and summaries when the next page is empty', async () => {
    const table = await load();
    api.getEntry.mockResolvedValue({ data: [], last_page: 1 });
    api.weeklyBalances.mockClear();
    await wrapper.vm.invoke();
    expect(table.vm.entries).toEqual([]);
    expect(wrapper.findAll('[data-testid="weekly-summary"]')).toHaveLength(0);
    expect(api.weeklyBalances).not.toHaveBeenCalled();
    expect(wrapper.vm.$refs._paginator.pagination.hasMorePage).toBe(false);
  });

  it('ignores a late stats response from an earlier page', async () => {
    await load();
    let resolveOld!: (value: any) => void;
    api.weeklyBalances.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
    const oldRequest = wrapper.vm.invoke();
    await flushPromises();
    api.weeklyBalances.mockResolvedValue({ weeks: [summaries[1]] });
    await wrapper.vm.invoke();
    resolveOld({ weeks: summaries });
    await oldRequest;
    expect(wrapper.vm.weeklyBalances).toEqual([summaries[1]]);
  });

  it('refreshes the forecast only after a deletion succeeds and preserves the entry action index', async () => {
    const table = await load();
    api.weeklyBalances.mockClear();
    let finishDelete!: (value: any) => void;
    api.deleteEntry.mockImplementationOnce(() => new Promise(resolve => { finishDelete = resolve; }));
    const deletion = table.vm.deleteItem(1);
    await flushPromises();
    expect(api.deleteEntry).toHaveBeenCalledWith('current', undefined);
    expect(api.weeklyBalances).not.toHaveBeenCalled();
    finishDelete({});
    await deletion;
    await flushPromises();
    expect(api.weeklyBalances).toHaveBeenCalledTimes(1);
  });
});
