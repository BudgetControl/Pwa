<template>
    <div class="relative mr-4">
    <router-link :to="'/app/entries?filter_planned=0&filter_wallet=' + statIdWallet" v-slot="{ href, navigate, isActive }">
        <a :href="href" @click="navigate"
            :class="[
                isActive
                    ? 'border-solid border-black'
                    : '',
            ]">
            <div
                class="px-4 flex-1 rounded border border-solid border-slate-100 block p-4 shadow-lg"
                :style="'background-color:'+statColor"
                >
                <span
                    class="text-xs font-semibold block text-center py-1 px-2 uppercase rounded-full uppercase last:mr-0 min-w">
                    {{ statTitle }}
                </span>
                <span class="text-sm block text-center amount">{{ statWallet }} {{ currency }}</span>
            </div>

        </a>
    </router-link>
    <button v-if="syncAvailable" type="button" class="absolute top-1 right-2 p-2 text-slate-700 disabled:opacity-50"
        :disabled="syncing" :title="syncLabel" :aria-label="syncLabel" @click="$emit('sync')">
        <i :class="['fas', 'fa-sync-alt', { 'fa-spin': syncing }]" aria-hidden="true"></i>
    </button>
    </div>
</template>
<script>
export default {
    name: "card-stats",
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
    },
};
</script>
<style scoped>
.min-w {
    min-width: 187px;
}
</style>
