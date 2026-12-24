<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getOrder } from '../../services/orderService'
import { language } from '../../localization'
const route = useRoute()
const order = ref(null)
const loading = ref(true)
const error = ref('')
const stages = ['Placed', 'Processing', 'Shipped', 'Delivered']
const activeStage = computed(() => stages.indexOf(order.value?.status || 'Processing'))
const format = (amount) => `$${Number(amount).toFixed(2)}`

async function loadOrder(id) {
  loading.value = true
  error.value = ''
  order.value = null
  try {
    order.value = await getOrder(id)
  } catch (e) {
    error.value = e.response?.data?.error || 'We could not load this order.'
  } finally {
    loading.value = false
  }
}

watch(() => route.params.id, loadOrder, { immediate: true })
</script>
<template>
  <div class="container tracking">
    <div v-if="loading" class="track-state">{{ $t('Loading order details...') }}</div>
    <div v-else-if="order">
      <span class="eyebrow">{{ $t('Order') }} {{ order.id }}</span>
      <h1 class="serif">{{ $t('On its way to you.') }}</h1>
      <p class="muted">{{ $t('Thanks for letting us be part of your everyday.') }}</p>
      <div class="timeline">
        <div v-for="(stage, index) in stages" :key="stage" class="stage" :class="{ complete: index <= activeStage }">
          <span class="dot">{{ index < activeStage ? '✓' : String(index + 1).padStart(2, '0') }}</span>
          <div><strong>{{ $t(stage) }}</strong><small>{{ index === 0 ? new Date(order.created_at).toLocaleDateString(language === 'km' ? 'km-KH' : 'en-US') : index === activeStage ? $t('Current status') : $t('Coming up next') }}</small></div>
        </div>
      </div>
      <div class="track-info">
        <div><span class="eyebrow">{{ $t('Delivering to') }}</span><p>{{ order.customer?.name }}<br>{{ order.shipping?.address || order.customer?.address }}, {{ order.shipping?.city || order.customer?.city }}</p></div>
        <div><span class="eyebrow">{{ $t('Payment') }}</span><p>{{ $t(order.payment) }}<br>{{ format(order.total) }}</p></div>
      </div>
    </div>
    <div v-else class="empty-state"><h2>{{ $t(error || "We couldn't find that order.") }}</h2><RouterLink to="/my-orders" class="btn">{{ $t('View my orders') }}</RouterLink></div>
  </div>
</template>
<style scoped>
.tracking{max-width:760px;padding:60px 20px 90px}.tracking h1{font-size:42px;font-weight:500;margin:10px 0}.tracking>div>p{font-size:12px}.track-state{padding:30px 0;text-align:center;color:#777;font-size:12px}.timeline{display:flex;justify-content:space-between;margin:55px 0 45px;position:relative}.timeline:before{content:"";position:absolute;top:15px;left:8%;right:8%;height:1px;background:#ddd}.stage{z-index:1;display:flex;flex-direction:column;align-items:center;gap:12px;background:white;text-align:center;width:25%}.dot{width:31px;height:31px;border:1px solid #d5d5cd;border-radius:50%;display:grid;place-items:center;background:white;font-size:10px;color:#999}.stage.complete .dot{background:#5e6650;color:white;border-color:#5e6650}.stage strong{font-size:11px}.stage small{display:block;color:#777;font-size:9px;margin-top:5px}.track-info{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #e8e7e1;padding-top:20px}.track-info p{font-size:11px;line-height:1.9}
</style>
