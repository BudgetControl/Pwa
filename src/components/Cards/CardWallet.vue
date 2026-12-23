<template>
    <div class="relative mr-4 px-3 rounded border border-solid border-slate-100 shadow-lg flex items-center"
        :style="'background-color:'+statColor">
        <router-link :to="'/app/entries?filter_planned=0&filter_wallet=' + statIdWallet" custom v-slot="{ href, navigate }">
            <a :href="href" @click="navigate" class="block flex-1 py-4">
                <span
                    class="text-xs font-semibold block text-center py-1 px-2 uppercase rounded-full uppercase last:mr-0 min-w">
                    {{ statTitle }}
                </span>
                <span class="text-sm block text-center amount">{{ statWallet }} {{ currency }}</span>
            </a>
        </router-link>
        <router-link v-if="outOfSync" to="/app/settings/open-banking" data-testid="wallet-reconnect"
            class="wallet-action wallet-action-warning" :title="reconnectLabel" :aria-label="reconnectLabel">
            <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
        </router-link>
        <button v-else-if="syncAvailable" type="button" data-testid="wallet-sync"
            class="wallet-action"
            :disabled="syncing" :aria-busy="syncing" :title="syncLabel" :aria-label="syncLabel" @click="$emit('sync')">
            <i :class="['fas', 'fa-sync-alt', { 'fa-spin': syncing }]" aria-hidden="true"></i>
        </button>
    </div>
</template>
<script>
export default {
    name: "card-wallet",
    emits: ['sync'],
    props: {
        statTitle: {
            type: String,
            default: "Credit card",
            required: true
        },
        statWallet: {
            type: Number,
            default: 0,
            required: true
        },
        statColor: {
            type: String,
            default: "text-emerald-600 bg-emerald-200",
        },
        statIdWallet: {
            type: Number,
            required: true
        },
        currency: {
            type: String,
            default: "€",
        },
        syncAvailable: { type: Boolean, default: false },
        syncing: { type: Boolean, default: false },
        syncLabel: { type: String, default: 'Sync wallet' },
        outOfSync: { type: Boolean, default: false },
        reconnectLabel: { type: String, default: 'Reconnect bank' },
    },
};
</script>
<style scoped>
.min-w {
    min-width: 187px;
}

.wallet-action {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    margin-left: 0.5rem;
    border-radius: 9999px;
    background-color: #fff;
    color: #047857;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.wallet-action:hover {
    background-color: #ecfdf5;
}

.wallet-action:disabled {
    opacity: 0.6;
}

.wallet-action-warning,
.wallet-action-warning:hover {
    background-color: #fef3c7;
    color: #92400e;
}
</style>
