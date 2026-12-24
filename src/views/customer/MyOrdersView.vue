<script setup>
import { ref, onMounted } from 'vue'
import { PackageSearch } from 'lucide-vue-next'
import { getOrders } from '../../services/orderService'
import { language } from '../../localization'

const orders  = ref([])
const loading = ref(true)

onMounted(async () => {
  try { orders.value = await getOrders() }
  finally { loading.value = false }
})
</script>
<template>
  <div class="container orders-page">
    <header class="page-heading"><span class="eyebrow">{{ $t('Your Maison account') }}</span><h1 class="serif">{{ $t('Order history') }}</h1></header>
    <div v-if="loading" class="empty-state"><p>{{ $t('Loading...') }}</p></div>
    <div v-else-if="orders.length" class="table-wrap">
      <table><thead><tr><th>{{ $t('Order') }}</th><th>{{ $t('Date') }}</th><th>{{ $t('Items') }}</th><th>{{ $t('Total') }}</th><th>{{ $t('Status') }}</th><th></th></tr></thead>
        <tbody>
          <tr v-for="order in orders" :key="order.id">
            <td>{{ order.id }}</td>
            <td>{{ new Date(order.created_at).toLocaleDateString(language === 'km' ? 'km-KH' : 'en-US') }}</td>
            <td>{{ order.items.length }} {{ $t('pieces') }}</td>
            <td>${{ Number(order.total).toFixed(2) }}</td>
            <td><span class="pill">{{ $t(order.status) }}</span></td>
            <td><RouterLink :to="`/track/${order.id}`" class="track">{{ $t('Track') }} →</RouterLink></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty-state">
      <PackageSearch :size="30" />
      <h2>{{ $t('Your story with us starts here.') }}</h2>
      <p class="muted">{{ $t('When you place an order, you’ll find its details here.') }}</p>
      <RouterLink to="/shop" class="btn">{{ $t('Find your first favourite') }}</RouterLink>
    </div>
  </div>
</template>
<style scoped>
.orders-page{padding-bottom:80px}.page-heading h1{font-size:40px;font-weight:500;margin:8px 0}.track{font-size:11px;text-decoration:underline}
</style>
