import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { shallowMount, flushPromises, type VueWrapper } from '@vue/test-utils';
import Wallet from '../Wallet.vue';

const api = vi.hoisted(() => ({ accounts: vi.fn(), currencies: vi.fn(), setAccount: vi.fn() }));
vi.mock('../../../services/core.service', () => ({ default: vi.fn(() => api) }));
vi.mock('../../../services/api.service', () => ({
  default: class {
    instance = { post: vi.fn().mockResolvedValue({ data: { eligible: false } }) };
  }
}));

describe('Revolving wallet settings', () => {
  let wrapper: VueWrapper<any>;
  let originalAlert: typeof window.alert;

  beforeEach(async () => {
    originalAlert = window.alert;
    vi.clearAllMocks();
    api.accounts.mockResolvedValue([]);
    api.currencies.mockResolvedValue([]);
    api.setAccount.mockResolvedValue({});
    wrapper = shallowMount(Wallet, {
      global: {
        stubs: {
          'router-link': true,
          AlertModal: { template: '<div />', methods: { show: vi.fn() } }
        },
        mocks: { $t: (key: string, args?: { amount: string }) => args ? `${key}: ${args.amount}` : key }
      }
    });
    await flushPromises();
    await wrapper.setData({
      showAddWalletModal: true,
      currentWallet: {
        ...wrapper.vm.currentWallet,
        name: 'Revolving', type: 'credit-card-revolving', balance: -1000,
        invoiceDate: '2026-12-15', closingAccountDate: '2026-12-01', accountPayment: 1,
        installement_value: 100
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
    window.alert = originalAlert;
  });

  it('defaults to a fixed installment for existing wallets', async () => {
    api.accounts.mockResolvedValue([{ id: 2, type: 'credit-card-revolving', balance: -500, installement_value: 100 }]);
    wrapper.vm.loadWallets();
    await flushPromises();
    expect(wrapper.vm.wallets[0].installement_type).toBe('fixed');
    expect(wrapper.vm.currentWallet.installement_type).toBe('fixed');
    expect(wrapper.vm.installmentPreview).toBe(100);
  });

  it('recalculates the preview from the selected percentage and current debt', async () => {
    await wrapper.get('#wallet-installment-type').setValue('percentage');
    await wrapper.get('#wallet-installment-value').setValue('10');
    expect(wrapper.vm.installmentPreview).toBe(100);
    expect(wrapper.get('#wallet-installment-value').attributes('max')).toBe('100');

    await wrapper.setData({ currentWallet: { ...wrapper.vm.currentWallet, balance: -500 } });
    expect(wrapper.vm.installmentPreview).toBe(50);
    expect(wrapper.get('[data-testid="installment-preview"]').text()).toContain('50,00');
  });

  it('rounds fractional rates to cents and caps a fixed payment at the debt', async () => {
    await wrapper.setData({ currentWallet: { ...wrapper.vm.currentWallet, balance: -123.45, installement_type: 'percentage', installement_value: 12.5 } });
    expect(wrapper.vm.installmentPreview).toBe(15.43);
    await wrapper.setData({ currentWallet: { ...wrapper.vm.currentWallet, balance: -100.75, installement_value: 10 } });
    expect(wrapper.vm.installmentPreview).toBe(10.08);
    await wrapper.get('#wallet-installment-type').setValue('fixed');
    await wrapper.get('#wallet-installment-value').setValue('500');
    expect(wrapper.vm.installmentPreview).toBe(100.75);
  });

  it('saves the mode and percentage rather than the calculated amount', async () => {
    await wrapper.get('#wallet-installment-type').setValue('percentage');
    await wrapper.get('#wallet-installment-value').setValue('12.5');
    wrapper.vm.saveWallet();
    await flushPromises();
    expect(api.setAccount).toHaveBeenCalledWith(expect.objectContaining({
      installement_type: 'percentage', installement_value: 12.5, exclude_from_stats: false
    }), null);
    expect(wrapper.vm.currentWallet.installement_type).toBe('fixed');
  });

  it('preserves the percentage when reopening an existing wallet', async () => {
    api.accounts.mockResolvedValue([{ id: 2, uuid: 'card', type: 'credit-card-revolving', balance: -1000, installement_type: 'percentage', installement_value: 10 }]);
    wrapper.vm.loadWallets();
    await flushPromises();
    wrapper.vm.editWallet(wrapper.vm.wallets[0]);
    await wrapper.vm.$nextTick();
    expect((wrapper.get('#wallet-installment-type').element as HTMLSelectElement).value).toBe('percentage');
    expect(wrapper.vm.installmentPreview).toBe(100);
  });

  it.each([0, -1, 100.01, 'invalid', ''])('rejects invalid percentages: %s', async (value) => {
    await wrapper.setData({ currentWallet: { ...wrapper.vm.currentWallet, installement_type: 'percentage', installement_value: value } });
    wrapper.vm.saveWallet();
    await flushPromises();
    expect(api.setAccount).not.toHaveBeenCalled();
  });

  it('does not charge a card with no outstanding debt', async () => {
    await wrapper.setData({ currentWallet: { ...wrapper.vm.currentWallet, balance: 50, installement_type: 'percentage', installement_value: 10 } });
    expect(wrapper.vm.installmentPreview).toBe(0);
  });
});
