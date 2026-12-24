<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  ArrowDownToLine,
  ArrowUpRight,
  Boxes,
  CircleCheck,
  CircleDollarSign,
  Clock3,
  Package,
  ShoppingBag,
  TrendingUp,
} from 'lucide-vue-next'
import { getOrders } from '../../services/orderService'
import { getProducts } from '../../services/productService'
import { language } from '../../localization'
const orders = ref([])
const products = ref([])
const loading = ref(true)
const error = ref('')
const revenue = computed(() => orders.value.reduce((sum, order) => sum + Number(order.total), 0))
const topProducts = computed(() => {
  const units = new Map()
  for (const order of orders.value) {
    for (const item of order.items || []) {
      units.set(item.name, (units.get(item.name) || 0) + Number(item.quantity || 0))
    }
  }
  return [...units.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
})
const maxProductUnits = computed(() => Math.max(1, ...topProducts.value.map(([, units]) => units)))
const healthRows = computed(() => [
  { label: 'Products in catalog', value: products.value.length, icon: Boxes, tone: 'green' },
  { label: 'Items awaiting fulfilment', value: orders.value.filter((order) => order.status === 'Processing').length, icon: Clock3, tone: 'amber' },
  { label: 'Completed deliveries', value: orders.value.filter((order) => order.status === 'Delivered').length, icon: CircleCheck, tone: 'blue' },
])

async function loadReports() {
  loading.value = true
  error.value = ''
  try {
    const [orderData, productData] = await Promise.all([getOrders(), getProducts()])
    orders.value = orderData
    products.value = productData
  } catch (e) {
    error.value = e.response?.data?.error || e.message || 'Could not load reports.'
  } finally {
    loading.value = false
  }
}

function download() {
  const rows = [['Order', 'Date', 'Customer', 'Items', 'Total', 'Status'], ...orders.value.map((order) => [
    order.id,
    order.created_at ? new Date(order.created_at).toLocaleDateString(language.value === 'km' ? 'km-KH' : 'en-US') : '',
    order.customer?.email || '',
    order.items?.length || 0,
    order.total,
    order.status,
  ])]
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const link = document.createElement('a'); link.href = url; link.download = 'maison-orders-report.csv'; link.click(); URL.revokeObjectURL(url)
}

onMounted(loadReports)
</script>
<template>
  <div class="reports-page">
    <header class="page-title">
    <div class="title-copy">
      <span class="eyebrow"><TrendingUp :size="14" /> {{ $t('The bigger picture') }}</span>
      <h1 class="serif">{{ $t('Reports') }}</h1>
    </div>
    <button class="btn export-button" :disabled="loading || !!error" @click="download">
      <ArrowDownToLine :size="16" />
      {{ $t('Export orders') }}
      <ArrowUpRight class="export-arrow" :size="14" />
    </button>
    </header>

    <p v-if="loading" class="state-message">
    <span class="loading-mark"><TrendingUp :size="18" /></span>
    {{ $t('Loading reports...') }}
    </p>
    <div v-else-if="error" class="state-message error">
    <p>{{ $t(error) }}</p>
    <button class="btn retry" @click="loadReports">{{ $t('Try again') }}</button>
    </div>
    <template v-else>
    <div class="stats">
      <article class="metric-card metric-card--revenue">
        <div class="metric-heading"><span>{{ $t('Revenue') }}</span><span class="metric-icon"><CircleDollarSign :size="19" /></span></div>
        <strong>${{ revenue.toFixed(2) }}</strong>
        <small>{{ $t('All recorded sales') }}</small>
      </article>
      <article class="metric-card metric-card--orders">
        <div class="metric-heading"><span>{{ $t('Orders') }}</span><span class="metric-icon"><ShoppingBag :size="19" /></span></div>
        <strong>{{ orders.length }}</strong>
        <small>{{ $t('All time') }}</small>
      </article>
      <article class="metric-card metric-card--average">
        <div class="metric-heading"><span>{{ $t('Average order') }}</span><span class="metric-icon"><TrendingUp :size="19" /></span></div>
        <strong>${{ orders.length ? (revenue / orders.length).toFixed(2) : '0.00' }}</strong>
        <small>{{ $t('Per order') }}</small>
      </article>
      <article class="metric-card metric-card--catalog">
        <div class="metric-heading"><span>{{ $t('Catalog size') }}</span><span class="metric-icon"><Package :size="19" /></span></div>
        <strong>{{ products.length }}</strong>
        <small>{{ $t('Active products') }}</small>
      </article>
    </div>
      <div class="report-grid">
      <section class="report-panel">
        <header class="panel-heading">
          <div><span class="eyebrow">{{ $t('Most loved') }}</span><h2 class="serif">{{ $t('Top products') }}</h2></div>
          <span class="panel-icon panel-icon--orange"><ShoppingBag :size="18" /></span>
        </header>
        <ol v-if="topProducts.length" class="product-list">
          <li v-for="(row, index) in topProducts" :key="row[0]" class="product-row">
            <span class="product-rank">{{ String(index + 1).padStart(2, '0') }}</span>
            <div class="product-info">
              <strong>{{ row[0] }}</strong>
              <div class="sales-track" role="meter" :aria-valuenow="row[1]" :aria-valuemin="0" :aria-valuemax="maxProductUnits" :aria-label="`${row[0]} ${$t('Units sold')}`">
                <span :style="{ width: `${(row[1] / maxProductUnits) * 100}%` }"></span>
              </div>
            </div>
            <span class="units-sold"><strong>{{ row[1] }}</strong><small>{{ $t('Units sold') }}</small></span>
          </li>
        </ol>
        <div v-else class="empty">
          <span class="empty-icon"><ShoppingBag :size="20" /></span>
          <p>{{ $t('Sales will appear here once orders are placed.') }}</p>
        </div>
        </section>
      <section class="report-panel health-panel">
        <header class="panel-heading">
          <div><span class="eyebrow">{{ $t('At a glance') }}</span><h2 class="serif">{{ $t('Store health') }}</h2></div>
          <span class="panel-icon panel-icon--green"><TrendingUp :size="18" /></span>
        </header>
        <div class="health">
          <div v-for="row in healthRows" :key="row.label" class="health-row">
            <span class="health-icon" :class="`health-icon--${row.tone}`"><component :is="row.icon" :size="16" /></span>
            <span class="health-label">{{ $t(row.label) }}</span>
            <strong>{{ row.value }}</strong>
          </div>
        </div>
        </section>
      </div>
    </template>
  </div>
</template>
<style scoped>
.reports-page{color:#1f1f1b}
.page-title{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:28px;padding:0 0 22px;border-bottom:1px solid #e8e4dc}
.title-copy .eyebrow{display:flex;align-items:center;gap:7px;color:#a35c3f}
.page-title h1{font-size:38px;font-weight:500;line-height:1.15;margin:9px 0 0}
.export-button{min-height:44px;padding:0 16px;background:#1f1f1b;border-color:#1f1f1b;font-size:10px;letter-spacing:.04em}
.export-button:hover:not(:disabled){background:#9c5538;border-color:#9c5538;transform:translateY(-1px)}
.export-button:focus-visible,.retry:focus-visible{outline:2px solid #b86b4b;outline-offset:3px}
.export-arrow{margin-left:3px;opacity:.7}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}
.metric-card{--metric-accent:#b86b4b;--metric-tint:#f8efe9;position:relative;min-height:154px;padding:19px 20px 17px;background:#fff;border:1px solid #e9e5dd;border-radius:4px;box-shadow:0 5px 18px rgba(31,31,27,.035);overflow:hidden;transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
.metric-card:before{position:absolute;inset:0 auto 0 0;width:3px;background:var(--metric-accent);content:""}
.metric-card:hover{transform:translateY(-3px);border-color:color-mix(in srgb,var(--metric-accent) 35%,#e9e5dd);box-shadow:0 12px 26px rgba(31,31,27,.08)}
.metric-card--orders{--metric-accent:#2b6cb0;--metric-tint:#ebf4ff}
.metric-card--average{--metric-accent:#7c5c8a;--metric-tint:#f4eef7}
.metric-card--catalog{--metric-accent:#2f7a5c;--metric-tint:#eaf6f0}
.metric-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;color:#6b665f;font-size:11px}
.metric-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--metric-tint);color:var(--metric-accent)}
.metric-card>strong{display:block;margin:15px 0 8px;color:#1f1f1b;font:500 30px/1.1 "Playfair Display",serif;font-variant-numeric:tabular-nums}
.metric-card>small{color:#858075;font-size:10px}
.report-grid{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr);gap:18px;margin-top:24px}
.report-panel{min-width:0;padding:20px 22px;background:#fff;border:1px solid #e9e5dd;border-radius:4px;box-shadow:0 5px 18px rgba(31,31,27,.035)}
.panel-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px}
.panel-heading .eyebrow{font-size:9px;letter-spacing:.14em}
.report-panel h2{font-size:23px;font-weight:500;margin:6px 0 0}
.panel-icon{display:grid;place-items:center;width:38px;height:38px;border-radius:50%}
.panel-icon--orange{background:#f8efe9;color:#b86b4b}
.panel-icon--green{background:#eaf6f0;color:#2f7a5c}
.product-list{list-style:none;padding:0;margin:13px 0 0}
.product-row{display:grid;grid-template-columns:35px minmax(0,1fr) auto;align-items:center;gap:13px;padding:15px 0;border-bottom:1px solid #f0eee9}
.product-row:last-child{border-bottom:0}
.product-rank{color:#b86b4b;font:500 13px "Playfair Display",serif}
.product-info{min-width:0}
.product-info>strong{display:block;overflow:hidden;color:#34342e;font-size:11px;font-weight:500;text-overflow:ellipsis;white-space:nowrap}
.sales-track{height:4px;margin-top:9px;overflow:hidden;background:#f0eee9;border-radius:8px}
.sales-track span{display:block;height:100%;min-width:4px;background:linear-gradient(90deg,#b86b4b,#d79a79);border-radius:8px}
.units-sold{text-align:right;white-space:nowrap}
.units-sold strong{display:block;color:#1f1f1b;font-size:13px;font-weight:600}
.units-sold small{display:block;margin-top:3px;color:#918b80;font-size:8px}
.health{padding-top:7px}
.health-row{display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:11px;padding:14px 0;border-bottom:1px solid #f0eee9}
.health-row:last-child{border-bottom:0}
.health-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:50%}
.health-icon--green{background:#eaf6f0;color:#2f7a5c}
.health-icon--amber{background:#fbf1df;color:#a96b12}
.health-icon--blue{background:#ebf4ff;color:#2b6cb0}
.health-label{color:#68665f;font-size:10px}
.health-row strong{display:grid;place-items:center;min-width:31px;height:31px;padding:0 8px;background:#f7f5f0;border-radius:20px;color:#1f1f1b;font-size:12px}
.empty{display:flex;align-items:center;gap:12px;min-height:130px;padding:18px;color:#77786e;font-size:11px}
.empty p{margin:0}
.empty-icon{display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:50%;background:#f8efe9;color:#b86b4b}
.state-message{display:flex;align-items:center;gap:12px;min-height:82px;padding:20px;background:#fff;border:1px solid #e9e5dd;border-radius:4px;color:#77786e;font-size:12px}
.loading-mark{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#f8efe9;color:#b86b4b}
.state-message.error{display:block;color:#a34835}
.retry{font-size:10px}
.export-button:disabled{opacity:.55;cursor:not-allowed}
:global(:root[data-theme="dark"]) .reports-page{color:#eeede6}
:global(:root[data-theme="dark"]) .page-title{border-color:#44453c}
:global(:root[data-theme="dark"]) .metric-card,
:global(:root[data-theme="dark"]) .report-panel,
:global(:root[data-theme="dark"]) .state-message{background:#24251f;border-color:#44453c;color:#eeede6}
:global(:root[data-theme="dark"]) .metric-heading,
:global(:root[data-theme="dark"]) .metric-card>small,
:global(:root[data-theme="dark"]) .product-info>strong,
:global(:root[data-theme="dark"]) .units-sold strong,
:global(:root[data-theme="dark"]) .health-label{color:#d5d3ca}
:global(:root[data-theme="dark"]) .metric-card>strong,
:global(:root[data-theme="dark"]) .health-row strong{color:#eeede6}
:global(:root[data-theme="dark"]) .product-row,
:global(:root[data-theme="dark"]) .health-row{border-color:#383930}
:global(:root[data-theme="dark"]) .sales-track,
:global(:root[data-theme="dark"]) .health-row strong{background:#303129}
@media(max-width:1050px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:800px){.report-grid{grid-template-columns:1fr}}
@media(max-width:560px){.page-title{align-items:flex-start;flex-direction:column}.page-title h1{font-size:32px}.export-button{min-height:42px}.stats{gap:10px}.metric-card{min-height:137px;padding:16px}.metric-card>strong{font-size:26px}.report-panel{padding:17px}.report-panel h2{font-size:21px}}
@media(prefers-reduced-motion:reduce){.metric-card,.export-button{transition:none}}
</style>
