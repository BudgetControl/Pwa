<template>
    <div>
        <div class="block w-full overflow-x-auto" id="entries-table">

            <!-- Slot per controlli personalizzati -->
            <div class="container px-4 mx-auto py-3">
                <slot name="controls" :togglePlanned="handleTogglePlanned" :showPlanned="actualShowPlanned">
                    <!-- Nessun fallback - se non viene fornito controllo esterno, non mostra nulla -->
                </slot>
            </div>

            <div v-if="entries.length === 0">
                <div class="text-center">
                    <p class="text-slate-400 text-lg">{{ $t('labels.no_entries_found') }}</p>
                </div>
            </div>

            <div v-for="(entry, i) in entries" :key="entry.id || i">
                <div v-if="shouldShowWeekSummary(i)" class="weekly-summary" data-testid="weekly-summary"
                    :aria-busy="weeklyLoading" :title="$t('labels.weekly_balance_hint')">
                    <span>{{ weekLabel(entry) }}</span>
                    <span class="weekly-summary-balances">
                        <span class="weekly-summary-caption">{{ weeklySummary(entry)?.forecast ? $t('labels.weekly_forecast') : $t('labels.weekly_balance') }}</span>
                        <template v-if="weeklySummary(entry)?.balances.length">
                            <span v-for="balance in weeklySummary(entry).balances" :key="balance.currency_id"
                                class="amount weekly-summary-amount" :class="{ 'weekly-summary-negative': balance.total < 0 }">
                                {{ formatWeeklyBalance(balance) }}
                            </span>
                        </template>
                        <span v-else class="weekly-summary-amount" :aria-label="$t('labels.weekly_balance_unavailable')">—</span>
                    </span>
                </div>
                <div v-if="(entry.planned && actualShowPlanned) || (!entry.planned)"
                    class="container px-4 mx-auto py-3 border border-solid border-slate-100 shadow" :class="[
                        entry.type == 'debit'
                            ? 'bg-slate-200'
                            : '',
                        entry.type == 'transfer'
                            ? 'transfer-color'
                            : '',
                        entry.type == 'saving'
                            ? 'bg-teal-100'
                            : ''
                    ]">
                    <div class="flex flex-wrap">
                        <div class="flex-l w-full px-4">
                            <span v-if="isModel == false" class="text-xs block text-emerald-500 rounded ">{{ entry.date
                                }}</span>
                            <span v-if="isModel == true" class="text-xs block uppercase font-bold rounded ">{{
                                entry.name }}</span>
                        </div>
                    </div>
                    <div class="flex">
                        <div class="w-full px-4 flex-1">
                            <i v-on:click="$router.push(`/app/entries?filter_planned=0&filter_category=${entry.category.id}`)"
                                :class="'text-sky-400 ' + entry.category.icon"> </i> <span
                                class="px-2  text-xs text-slate-700">
                                {{ entry.category.name }} </span>
                            <span class="text-xs rounded block"
                                :class="[entry.type == 'debit' ? 'text-slate-900' : 'text-slate-400']">( {{ entry.wallet }}
                                )
                                {{
                                    entry.payee
                                }}</span>

                                <span v-if="entry.type == 'saving'" class="text-xs rounded block text-slate-900">
                                {{ $t('labels.your_goal') }}: <span v-if="entry.goal_name">{{ entry.goal_name }}</span><span v-else>-</span>
                                </span>
                        </div>
                        <div class="w-full px-4 flex-1 text-right">
                            <span v-on:click="$router.push(`/app/entries?filter_planned=0&filter_type=${entry.type_amount}`)"
                                class="text-sm block text-slate-700 rounded amount">
                                {{ entry.amount }} <i :class="'fas fa-circle ' + entry.color_amount + ' mr-2'"></i>
                            </span>

                        </div>
                        <div class="flex-l">
                            <EntryActionDropdown>
                                <Action :onAction="() => goToRoute(i)" :label="$t('labels.edit')"
                                    iconClass="fa-solid fa-pen-to-square" />
                                <Action :onAction="() => deleteItem(i)" :label="$t('labels.delete')"
                                    iconClass="fa-solid fa-trash text-red-400" />
                            </EntryActionDropdown>
                        </div>
                    </div>

                    <div class="flex flex-wrap">
                        <div class="flex-l w-full px-4">
                            <span class="text-xs block text-slate-700 rounded ">{{ entry.note }}</span>
                        </div>

                        <div class="w-full px-4 flex-1">
                            <span class="text-xs mt-2 text-slate-700 rounded ">
                                <span v-for="(label, i) in entry.labels"
                                    v-on:click="$router.push(`/app/entries?filter_planned=0&filter_label=${label.id}`)" :key="i"
                                    class="text-xs font-semibold justify-center py-1 px-2 uppercase rounded text-white-600 last:mr-0 mr-1"
                                    :style="'color: #fff; background-color: ' + label.color">{{
                                        label.name
                                    }}</span>
                            </span>
                        </div>

                        <div class="w-full px-4 flex-1 text-right">
                            <span class="text-xs mt-2 block text-slate-700 rounded ">
                                <span v-if="entry.planned == true"
                                    class="'text-xs font-semibold justify-center py-1 px-2 uppercase rounded text-white-600 last:mr-0 mr-1 bg-red-200">{{
                                        $t("labels.planned_entry") }}</span>
                            </span>
                        </div>

                    </div>

                </div>
            </div>

        </div>
        <ConfirmModal ref="confirmModal" />
    </div>
</template>
<script>
import bootstrap from "@/assets/img/bootstrap.jpg";
import angular from "@/assets/img/angular.jpg";
import sketch from "@/assets/img/sketch.jpg";
import react from "@/assets/img/react.jpg";
import vue from "@/assets/img/react.jpg";
import EntryActionDropdown from "@/components/Dropdowns/EntryActionDropdown.vue";
import Action from "@/components/Dropdowns/Action.vue";
import ConfirmModal from '@/components/GenericComponents/ConfirmModal.vue';
import CoreService from "../../services/core.service";
import { useRefreshStore } from "../../storage/refresh";
import { weekStartForDate, weekRangeLabel } from '../../utils/entry-weeks';

export default {
    props: {
        showWeeklySummaries: { type: Boolean, default: false },
        weeklyBalances: { type: Array, default: () => [] },
        weeklyLoading: { type: Boolean, default: false },
        showPlanned: {
            required: false,
            default: false,
            type: Boolean
        },
        isModel: {
            required: false,
            default: false,
            type: Boolean
        },
        // Nuova prop per controllare externamente
        externalShowPlanned: {
            type: Boolean,
            default: null
        }
    },
    components: {
        EntryActionDropdown, Action, ConfirmModal
    },
    setup() {
        const refreshApp = useRefreshStore()
        const apiService = new CoreService()

        return {
            apiService, refreshApp
        }
    },
    data() {
        return {
            vue,
            react,
            sketch,
            angular,
            bootstrap,
            entries: [],
            filter: "",
            planned: false,
            wallet: null,
            selected: {
                wallet: 0
            },
            action: {
                reset: false,
                show_planned: true,
            },
            input: {
                tags: [],
                wallet: [],
            }
        };
    },
    
    created() {
        window.confirm = (message) => {
            return this.$refs.confirmModal.show(message);
        };
    },
    computed: {
        weeklyBalancesByStart() {
            return Object.fromEntries(this.weeklyBalances.map(week => [week.week_start, week]));
        },
        actualShowPlanned() {
            // Se externalShowPlanned è definito, usa quello, altrimenti usa lo stato interno
            return this.externalShowPlanned !== null ? this.externalShowPlanned : this.action.show_planned
        }
    },
    methods: {
        weeklySummary(entry) {
            return this.weeklyBalancesByStart[weekStartForDate(entry.date_time)];
        },
        weekLabel(entry) {
            return weekRangeLabel(weekStartForDate(entry.date_time), this.$i18n.locale);
        },
        shouldShowWeekSummary(index) {
            const entry = this.entries[index];
            if (!this.showWeeklySummaries || this.isModel || (entry.planned && !this.actualShowPlanned)) return false;
            const week = weekStartForDate(entry.date_time);
            if (!week) return false;
            for (let previous = index - 1; previous >= 0; previous--) {
                if (!this.entries[previous].planned || this.actualShowPlanned) {
                    return weekStartForDate(this.entries[previous].date_time) !== week;
                }
            }
            return true;
        },
        formatWeeklyBalance(balance) {
            return `${new Intl.NumberFormat(this.$i18n.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(balance.total)} ${balance.symbol}`;
        },
        async deleteItem(index) {
            const isPlanned = this.isPlanned
            const isModel = this.isModel

            const userConfirmed = await window.confirm(this.$t('messages.delete_entry'));
            if (userConfirmed) {
                const entryUuid = this.entries[index].id
                if (isModel) {
                    await this.apiService.deleteModel(entryUuid)
                } else {
                    await this.apiService.deleteEntry(entryUuid, isPlanned)
                }
                this.refreshApp.set(true)
                this.deleteItemFromArray(index)
                this.$emit('entries-changed')
            }

        },
        deleteItemFromArray(index) {
            this.entries.splice(index, 1);
        },
        goToRoute(index) {
            const entryUuid = this.entries[index].id
            const isModel = this.isModel
            if (isModel) {
                this.$router.push({ "path": `/app/model/${entryUuid}` })
            } else {
                this.$router.push({ "path": `/app/entry/${entryUuid}` })
            }

        },
        getwallet() {
            let _this = this

            this.apiService.wallets().then((res) => {
                let data = res
                data.forEach(function (r) {
                    _this.input.wallet.push(r)
                })
            })
        },
        buildEntriesTable(res) {
            this.entries = []

            let data = res

            let _this = this
            if (data !== undefined) {
                data.forEach(function (r) {

                    let labels = []
                    r.labels.forEach((l) => {
                        if (l.name != "") {
                            labels.push(
                                {
                                    id: l.id,
                                    name: l.name,
                                    color: l.color
                                }
                            )
                        }
                    });



                    const currency = r.currency

                    let formattedDate = null
                    if (r.date_time != null) {
                        const date_time = new Date(r.date_time)
                        formattedDate = new Intl.DateTimeFormat(_this.$i18n.locale, {
                            year: 'numeric', month: '2-digit', day: '2-digit',
                            hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
                        }).format(date_time)
                    }

                    let info = {
                        uuid: r.uuid,
                        id: r.uuid,
                        date: formattedDate,
                        date_time: r.date_time,
                        amount: parseFloat(r.amount).toFixed(2) + " " + currency.icon,
                        color_amount: r.amount <= 0 ? "text-red-500" : "text-emerald-500",
                        type_amount: r.amount <= 0 ? "expenses" : "incoming",
                        note: r.note,
                        planned: r.planned == 0 || r.planned == undefined ? false : true,
                        category: {
                            id: r.sub_category.id,
                            icon: r.sub_category.category.icon,
                            name: _this.$t('app.' + r.sub_category.slug)
                        },
                        labels: labels,
                        payee: null,
                        transfer: r.type == 'transfer' ? true : false,
                        type: r.type,
                        name: r.name,
                        goal_name: r.goal ? r.goal.name : null,
                    }

                    if(r.wallet != null) {
                        info.wallet = r.wallet.name
                    } else {
                        info.wallet = _this.$t('labels.out_of_wallet')
                    }

                    if (r.transfer_to != null) {
                        info.wallet = r.wallet.name + " <-> " + r.transfer_to.name
                    }

                    if (r.payee != null) {
                        info.payee = "[ debit: " + r.payee.name + "]"
                    }

                    _this.entries.push(info)
                })
            }

        },
        togglePlanned() {
            this.action.show_planned = !this.action.show_planned
        },
        handleTogglePlanned() {
            if (this.externalShowPlanned !== null) {
                // Se è controllato externamente, emetti un evento
                this.$emit('toggle-planned')
            } else {
                // Altrimenti gestisci internamente
                this.action.show_planned = !this.action.show_planned
            }
        },
    }
};
</script>

<style scoped>
.transfer-color {
    background-color: #ffe08738;
}
.weekly-summary {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    min-height: 18px;
    padding: 2px 16px;
    background: #e5e7eb;
    color: #475569;
    font-size: 10px;
    line-height: 14px;
}
.weekly-summary-balances {
    display: flex;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 4px 8px;
}
.weekly-summary-amount {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.weekly-summary-negative { color: #b91c1c; }
@media (max-width: 380px) {
    .weekly-summary { padding-inline: 8px; }
    .weekly-summary-caption { display: none; }
}
</style>
