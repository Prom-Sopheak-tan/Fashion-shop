<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowUpRight, Boxes, CircleDollarSign, ClipboardList, Users } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { getDashboardStats } from '../../services/adminService'
import { getOrders } from '../../services/orderService'
import { language } from '../../localization'

const stats = ref({ revenue: 0, orders: 0, products: 0, customers: 0 })
const orders = ref([])
const loading = ref(true)
const error = ref('')
const route = useRoute()
const ACTIVE_KPI_STORAGE_KEY = 'fashion_store_active_kpi'
const activeCard = ref(sessionStorage.getItem(ACTIVE_KPI_STORAGE_KEY) || 'revenue')
const currentYear = new Date().getFullYear()
const previousYear = currentYear - 1
const monthLabels = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const greeting = computed(() => {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : 'Good evening.'
})
const kpiCards = computed(() => [
  {
    key: 'revenue',
    label: 'Total revenue',
    value: `$${Number(stats.value.revenue).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    note: 'From all placed orders',
    to: '/admin/reports',
    icon: CircleDollarSign,
  },
  {
    key: 'orders',
    label: 'Total orders',
    value: stats.value.orders,
    note: 'Across all time',
    to: '/admin/orders',
    icon: ClipboardList,
  },
  {
    key: 'products',
    label: 'Products',
    value: stats.value.products,
    note: 'In your collection',
    to: '/admin/products',
    icon: Boxes,
  },
  {
    key: 'customers',
    label: 'Customers',
    value: stats.value.customers,
    note: 'Unique shoppers',
    to: '/admin/customers',
    icon: Users,
  },
])
const formattedDate = computed(() => new Date().toLocaleDateString(
  language.value === 'km' ? 'km-KH' : 'en-US',
  { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }
))
const recentOrders = computed(() => orders.value.slice(0, 5))
const deliveredOrders = computed(() => orders.value.filter((order) => order.status === 'Delivered').length)
const activeOrders = computed(() => orders.value.filter((order) =>
  ['Processing', 'Shipped'].includes(order.status)
).length)
const cancelledOrders = computed(() => orders.value.filter((order) => order.status === 'Cancelled').length)
const completionRate = computed(() => orders.value.length
  ? Math.round((deliveredOrders.value / orders.value.length) * 100)
  : 0)
const donutStyle = computed(() => ({
  background: orders.value.length
    ? `conic-gradient(#b86b4b 0% ${completionRate.value}%, #1f1f1b ${completionRate.value}% 100%)`
    : '#e9e7e1',
}))
const monthlySales = computed(() => {
  const revenueByMonth = new Map()
  for (const order of orders.value) {
    if (order.status === 'Cancelled' || !order.created_at) continue
    const date = order.created_at instanceof Date
      ? order.created_at
      : new Date(String(order.created_at).replace(' ', 'T'))
    if (!Number.isFinite(date.getTime())) continue
    const key = `${date.getFullYear()}-${date.getMonth()}`
    revenueByMonth.set(key, (revenueByMonth.get(key) || 0) + Number(order.total || 0))
  }

  const months = monthLabels.map((label, month) => ({
    label,
    current: revenueByMonth.get(`${currentYear}-${month}`) || 0,
    previous: revenueByMonth.get(`${previousYear}-${month}`) || 0,
  }))
  const maxRevenue = Math.max(0, ...months.flatMap((month) => [month.current, month.previous]))
  return months.map((month) => ({
    ...month,
    currentHeight: maxRevenue ? (month.current / maxRevenue) * 132 : 0,
    previousHeight: maxRevenue ? (month.previous / maxRevenue) * 132 : 0,
  }))
})

async function loadDashboard() {
  loading.value = true
  error.value = ''
  try {
    const [statsData, orderData] = await Promise.all([getDashboardStats(), getOrders()])
    stats.value = statsData
    orders.value = orderData
  } catch (requestError) {
    error.value = requestError.response?.data?.error || requestError.message || 'Could not load dashboard data.'
  } finally {
    loading.value = false
  }
}

watch(() => route.path, (path) => {
  const matchedCard = kpiCards.value.find((card) =>
    path === card.to || path.startsWith(`${card.to}/`)
  )
  if (matchedCard) {
    activeCard.value = matchedCard.key
    sessionStorage.setItem(ACTIVE_KPI_STORAGE_KEY, matchedCard.key)
  } else if (path === '/admin') {
    activeCard.value = sessionStorage.getItem(ACTIVE_KPI_STORAGE_KEY) || 'revenue'
  }
}, { immediate: true })

function activateCard(key) {
  activeCard.value = key
  sessionStorage.setItem(ACTIVE_KPI_STORAGE_KEY, key)
}

onMounted(loadDashboard)
</script>

<template>
  <div class="dashboard">
    <header class="heading">
      <div>
        <span class="eyebrow">{{ formattedDate }}</span>
        <h1 class="serif">{{ $t(greeting) }}</h1>
        <p>{{ $t("Here's what's happening at fashion store today.") }}</p>
      </div>
      <RouterLink to="/admin/reports" class="report-link">
        {{ $t('View reports') }} <ArrowUpRight :size="15" />
      </RouterLink>
    </header>

    <p v-if="loading" class="dashboard-state">{{ $t('Loading dashboard...') }}</p>
    <div v-else-if="error" class="dashboard-state error-state" role="alert">
      <p>{{ $t(error) }}</p>
      <button class="retry-button" @click="loadDashboard">{{ $t('Try again') }}</button>
    </div>
    <template v-else>
      <section class="stats">
        <RouterLink
          v-for="card in kpiCards"
          :key="card.key"
          :to="card.to"
          class="kpi-card"
          :class="['kpi-card--' + card.key, { 'is-active': activeCard === card.key }]"
          :aria-label="`${$t(card.label)}: ${card.value}`"
          :aria-current="route.path === card.to ? 'page' : undefined"
          @click="activateCard(card.key)"
        >
          <div class="kpi-label">
            <span>{{ $t(card.label) }}</span>
            <span class="kpi-actions">
              <span class="kpi-icon-badge"><component :is="card.icon" :size="17" /></span>
              <ArrowUpRight :size="13" class="kpi-arrow" aria-hidden="true" />
            </span>
          </div>
          <strong>{{ card.value }}</strong>
          <small>{{ $t(card.note) }}</small>
        </RouterLink>
      </section>

      <section class="dashboard-grid">
        <div class="primary-column">
          <article class="panel sales-panel">
            <div class="panel-heading">
              <div>
                <span class="eyebrow">{{ $t('Annual statistics') }}</span>
                <h2>{{ $t('Sales performance') }}</h2>
              </div>
              <RouterLink to="/admin/orders" class="check-link">{{ $t('Check now') }}</RouterLink>
            </div>
            <div class="legend">
              <span><i class="current-legend"></i>{{ currentYear }}</span>
              <span><i class="previous-legend"></i>{{ previousYear }}</span>
            </div>
            <div class="chart" role="img" :aria-label="$t('Monthly revenue comparison')">
              <div v-for="month in monthlySales" :key="month.label" class="month-column">
                <div class="bar-pair">
                  <div
                    class="bar current-bar"
                    :style="{ height: `${month.currentHeight}px` }"
                    :title="`${currentYear}: $${month.current.toFixed(2)}`"
                  ></div>
                  <div
                    class="bar previous-bar"
                    :style="{ height: `${month.previousHeight}px` }"
                    :title="`${previousYear}: $${month.previous.toFixed(2)}`"
                  ></div>
                </div>
                <span>{{ month.label }}</span>
              </div>
            </div>
          </article>

          <article class="panel orders-panel">
            <div class="panel-heading">
              <div>
                <span class="eyebrow">{{ $t('The latest') }}</span>
                <h2>{{ $t('Recent orders') }}</h2>
              </div>
              <RouterLink to="/admin/orders" class="all-link">{{ $t('All orders') }} →</RouterLink>
            </div>
            <div v-if="recentOrders.length" class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{{ $t('Order') }}</th>
                    <th>{{ $t('Customer') }}</th>
                    <th>{{ $t('Date') }}</th>
                    <th>{{ $t('Total') }}</th>
                    <th>{{ $t('Status') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="order in recentOrders" :key="order.id">
                    <td class="order-id">{{ order.id }}</td>
                    <td>{{ order.customer?.name || $t('Guest') }}</td>
                    <td>{{ order.created_at ? new Date(order.created_at).toLocaleDateString(language === 'km' ? 'km-KH' : 'en-US') : '—' }}</td>
                    <td class="order-total">${{ Number(order.total).toFixed(2) }}</td>
                    <td><span class="status-pill">{{ $t(order.status) }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="empty-orders">
              <ClipboardList :size="22" />
              <span>{{ $t('No orders just yet. Your next one is around the corner.') }}</span>
            </div>
          </article>
        </div>

        <aside class="panel fulfillment-panel">
          <div class="donut" :style="donutStyle">
            <div class="donut-center">
              <strong>{{ completionRate }}%</strong>
              <span>{{ $t('Delivered orders') }}</span>
            </div>
          </div>
          <div class="fulfillment-stats">
            <div><span class="status-label"><i class="status-dot status-dot--delivered"></i>{{ $t('Delivered') }}</span><strong>{{ deliveredOrders }}</strong></div>
            <div><span class="status-label"><i class="status-dot status-dot--progress"></i>{{ $t('In progress') }}</span><strong>{{ activeOrders }}</strong></div>
            <div><span class="status-label"><i class="status-dot status-dot--cancelled"></i>{{ $t('Cancelled') }}</span><strong>{{ cancelledOrders }}</strong></div>
          </div>
          <RouterLink to="/admin/products" class="manage-link">
            {{ $t('Manage products') }} <ArrowUpRight :size="14" />
          </RouterLink>
        </aside>
      </section>
    </template>
  </div>
</template>

<style scoped>
.dashboard{color:#1f1f1b;background:#f7f5f0}
.heading{display:flex;justify-content:space-between;align-items:end;margin-bottom:26px}
.heading h1{font-size:34px;font-weight:500;margin:7px 0}
.heading p{font-size:11px;color:#777;margin:0}
.report-link{display:flex;align-items:center;gap:7px;padding:10px 14px;background:#1f1f1b;color:white;font-size:10px}
.report-link:hover{background:#32322c}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.kpi-card{--card-accent:#b86b4b;--card-active-bg:#b86b4b;--card-tint:#f8efe9;min-height:128px;padding:18px;background:#fff;color:#1f1f1b;border:1px solid #e8e5de;border-top:3px solid var(--card-accent);display:flex;flex-direction:column;justify-content:space-between;text-align:left;font:inherit;cursor:pointer;transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease,background-color .2s ease,color .2s ease}
.kpi-card:hover{transform:translateY(-2px);border-color:var(--card-accent);box-shadow:0 10px 24px rgba(31,31,27,.08)}
.kpi-card:focus-visible{outline:2px solid #b86b4b;outline-offset:2px}
.kpi-card.is-active{background:var(--card-active-bg);border-color:var(--card-active-bg);color:#fff;box-shadow:0 12px 26px rgba(31,31,27,.14)}
.kpi-label{display:flex;justify-content:space-between;align-items:center;color:#777;font-size:11px}
.kpi-actions{display:flex;align-items:center;gap:6px}
.kpi-card--revenue{--card-accent:#b86b4b;--card-active-bg:#b86b4b;--card-tint:#f8efe9}
.kpi-card--orders{--card-accent:#2b6cb0;--card-active-bg:#2b6cb0;--card-tint:#ebf4ff}
.kpi-card--products{--card-accent:#2f7a5c;--card-active-bg:#2f7a5c;--card-tint:#eaf6f0}
.kpi-card--customers{--card-accent:#7c5c8a;--card-active-bg:#7c5c8a;--card-tint:#f4eef7}
.kpi-icon-badge{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--card-tint);color:var(--card-accent);transition:background-color .18s ease,color .18s ease}
.kpi-icon-badge svg{color:inherit}
.kpi-arrow{opacity:.65;transition:transform .16s ease}
.kpi-card:hover .kpi-arrow{transform:translate(2px,-2px)}
.kpi-card>strong{font-size:28px;font-weight:600;line-height:1.1;font-variant-numeric:tabular-nums}
.kpi-card>small{font-size:9px;color:#888}
.kpi-card.is-active .kpi-label{color:rgba(255,255,255,.88)}
.kpi-card.is-active .kpi-icon-badge{background:rgba(255,255,255,.22);color:white}
.kpi-card.is-active .kpi-arrow{color:rgba(255,255,255,.9);opacity:1}
.kpi-card.is-active>small{color:rgba(255,255,255,.82)}
.dashboard-grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(230px,1fr);align-items:start;gap:20px;margin-top:22px}
.primary-column{display:flex;flex-direction:column;gap:20px;min-width:0}
.panel{background:white;border:1px solid #e8e5de;padding:20px}
.panel-heading{display:flex;justify-content:space-between;align-items:center;gap:12px}
.panel-heading h2{font:500 21px "Playfair Display",serif;margin:5px 0 0}
.panel-heading .eyebrow{font-size:9px}
.check-link{background:linear-gradient(135deg,#b86b4b,#9c5538);color:white;padding:7px 12px;font-size:9px}
.check-link:hover,.manage-link:hover{opacity:.88}
.legend{display:flex;justify-content:flex-end;gap:16px;margin-top:12px;color:#777;font-size:9px}
.legend span{display:flex;align-items:center;gap:6px}
.legend i{width:8px;height:8px;display:inline-block}
.current-legend{background:#b86b4b}
.previous-legend{background:#1f1f1b}
.chart{height:185px;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:5px;align-items:end;border-bottom:1px solid #eeeae2;padding:10px 2px 0;margin-top:4px}
.month-column{height:100%;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:7px;color:#8a887f;font-size:8px}
.bar-pair{height:151px;width:100%;display:flex;align-items:flex-end;justify-content:center;gap:3px}
.bar{width:min(35%,12px);min-height:0;transition:height .25s ease}
.current-bar{background:#b86b4b}
.previous-bar{background:#1f1f1b}
.orders-panel{padding-bottom:8px}
.all-link{font-size:9px;text-decoration:underline;white-space:nowrap}
.table-wrap{overflow-x:auto;margin-top:13px}
.orders-panel table{width:100%;min-width:600px;border-collapse:collapse;text-align:left}
.orders-panel th{padding:9px 8px;border-bottom:1px solid #eeeae2;color:#86847c;font-size:8px;font-weight:500;text-transform:uppercase;letter-spacing:.08em}
.orders-panel td{padding:11px 8px;border-bottom:1px solid #f1efe9;color:#666;font-size:9px;white-space:nowrap}
.orders-panel tbody tr:last-child td{border-bottom:0}
.orders-panel .order-id,.orders-panel .order-total{color:#1f1f1b;font-weight:600}
.status-pill{display:inline-flex;padding:4px 8px;background:#f4f1eb;color:#665d50;border-radius:20px;font-size:8px}
.empty-orders{min-height:100px;display:flex;align-items:center;justify-content:center;gap:10px;color:#858279;font-size:10px}
.empty-orders svg{color:#b86b4b}
.fulfillment-panel{display:flex;flex-direction:column;align-items:center;align-self:start;justify-content:flex-start;gap:24px;overflow:visible;padding:24px 24px 32px}
.donut{width:min(180px,100%);aspect-ratio:1;border-radius:50%;display:grid;place-items:center}
.donut-center{width:70%;height:70%;border-radius:50%;background:white;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
.donut-center strong{font-size:28px;font-weight:600;font-variant-numeric:tabular-nums}
.donut-center span{max-width:90px;color:#888;font-size:8px;text-align:center}
.fulfillment-stats{width:100%;border-top:1px solid #eeeae2;padding-top:7px}
.fulfillment-stats div{display:flex;justify-content:space-between;padding:8px 0;color:#777;font-size:10px}
.status-label{display:flex;align-items:center;gap:8px}
.status-dot{width:8px;height:8px;flex:none;border-radius:50%}
.status-dot--delivered{background:#2f7a5c}
.status-dot--progress{background:#c97a16}
.status-dot--cancelled{background:#b84a39}
.fulfillment-stats strong{color:#1f1f1b;font-size:10px}
.manage-link{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;background:linear-gradient(135deg,#b86b4b,#9c5538);color:white;padding:9px 12px;font-size:9px}
.dashboard-state{padding:20px;background:white;border:1px solid #e8e5de;color:#777;font-size:11px}
.error-state{color:#a34835}
.retry-button{border:1px solid #b86b4b;background:white;color:#8f4e35;padding:7px 12px;font-size:10px}
@media(max-width:1050px){.dashboard-grid{grid-template-columns:minmax(0,1.7fr) minmax(210px,1fr)}.panel{padding:16px}}
@media(max-width:850px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.dashboard-grid{grid-template-columns:1fr}.fulfillment-panel{display:grid;grid-template-columns:150px 1fr;gap:16px}.donut{grid-row:span 2;width:140px}.manage-link{grid-column:2}}
@media(max-width:560px){.heading{align-items:flex-start;gap:14px;flex-direction:column}.heading h1{font-size:29px}.stats{grid-template-columns:1fr;gap:8px}.kpi-card{min-height:112px;padding:13px}.kpi-card>strong{font-size:24px}.dashboard-grid{margin-top:14px;gap:14px}.primary-column{gap:14px}.chart{gap:2px}.month-column{font-size:7px}.bar-pair{gap:2px}.panel-heading h2{font-size:18px}.fulfillment-panel{grid-template-columns:105px 1fr;padding:14px;gap:12px}.donut{width:100px}.donut-center strong{font-size:23px}.manage-link{grid-column:2}}
</style>
