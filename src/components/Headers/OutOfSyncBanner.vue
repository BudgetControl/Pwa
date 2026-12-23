<template>
  <div v-if="visible.length" role="alert" data-testid="out-of-sync-banner"
    class="out-of-sync mx-2 mb-4 rounded shadow px-4 py-3 flex items-center gap-3">
    <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
    <p class="flex-1 text-sm">{{ message }}
      <router-link to="/app/settings/open-banking" class="font-semibold underline whitespace-nowrap">{{ text.action }}</router-link>
    </p>
    <button type="button" class="p-2" :title="text.close" :aria-label="text.close" @click="dismiss">
      <i class="fas fa-times" aria-hidden="true"></i>
    </button>
  </div>
</template>
<script>
const STORAGE_KEY = 'dismissed-out-of-sync-wallets';
const messages = {
  it: { one: 'Il wallet {names} non è più sincronizzato con la banca.', many: 'I wallet {names} non sono più sincronizzati con la banca.', action: 'Ricollega il conto', close: 'Chiudi avviso' },
  en: { one: 'Wallet {names} is no longer synchronized with the bank.', many: 'Wallets {names} are no longer synchronized with the bank.', action: 'Reconnect the account', close: 'Dismiss notice' }
};

export default {
  props: {
    // null until loaded, so dismissed notices are not forgotten before the answer arrives
    wallets: { type: Array, default: null }
  },
  data() {
    return { dismissed: this.read() };
  },
  computed: {
    text() { return messages[this.$i18n.locale] || messages.en; },
    visible() { return (this.wallets || []).filter(wallet => !this.dismissed.includes(wallet.id)); },
    message() {
      const names = this.visible.map(wallet => wallet.name).join(', ');
      return (this.visible.length === 1 ? this.text.one : this.text.many).replace('{names}', () => names);
    }
  },
  watch: {
    // A reconnected wallet must be announced again the next time it stops synchronizing.
    wallets(wallets) {
      if (wallets) this.save(this.dismissed.filter(id => wallets.some(wallet => wallet.id === id)));
    }
  },
  methods: {
    read() {
      try {
        const ids = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(ids) ? ids : [];
      } catch (error) { return []; }
    },
    save(ids) {
      this.dismissed = ids;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch (error) { /* storage unavailable */ }
    },
    dismiss() { this.save((this.wallets || []).map(wallet => wallet.id)); }
  }
};
</script>
<style scoped>
.out-of-sync {
  background-color: #fef3c7;
  color: #78350f;
}
</style>
