<script setup>
import { computed, ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { Printer } from 'lucide-vue-next'
import { getOrder } from '../../services/orderService'
import { imageUrl } from '../../data/products'
import { language } from '../../localization'

const route = useRoute()
const order = ref(null)
const loading = ref(true)
const error = ref('')
const itemsSubtotal = computed(() => (order.value?.items || []).reduce(
  (sum, item) => sum + Number(item.price) * Number(item.quantity),
  0
))
const subtotal = computed(() => Number(order.value?.subtotal) || itemsSubtotal.value)
const discount = computed(() => Number(order.value?.discount || 0))
const deliveryFee = computed(() => order.value?.promo_code
  ? Number(order.value.delivery_fee || 0)
  : Math.max(0, Number(order.value?.total || 0) - subtotal.value))
const format = (amount) => `$${Number(amount).toFixed(2)}`

onMounted(async () => {
  try {
    order.value = await getOrder(route.params.id)
  } catch (e) {
    error.value = e.response?.data?.error || 'We could not load this order.'
  } finally {
    loading.value = false
  }
})

function printInvoice() {
  window.print()
}
</script>
<template>
  <div class="container confirmation">
    <div class="check">✓</div>
    <span class="eyebrow">{{ $t('Thank you for choosing fashion') }}</span>
    <h1 class="serif">{{ $t("It's on its way") }}<br><i>{{ $t('to becoming yours.') }}</i></h1>
    <p class="intro">{{ $t("We've received your order and will send a confirmation to") }} {{ order?.customer?.email || $t('your email') }}.</p>
    <p v-if="loading" class="order-state">{{ $t('Loading your invoice...') }}</p>
    <p v-else-if="error" class="order-state error">{{ $t(error) }}</p>
    <div v-if="order" class="invoice">
      <div class="invoice-heading">
        <div><span class="eyebrow">Fashion Store</span><h2 class="serif">{{ $t('Order invoice') }}</h2></div>
        <button class="print-button" @click="printInvoice"><Printer :size="15" /> {{ $t('Print / Save PDF') }}</button>
      </div>
      <div class="invoice-top">
        <div><small>{{ $t('ORDER NUMBER') }}</small><strong>{{ order.id }}</strong></div>
        <div><small>{{ $t('ORDER DATE') }}</small><strong>{{ new Date(order.created_at).toLocaleDateString(language === 'km' ? 'km-KH' : 'en-US') }}</strong></div>
        <div><small>{{ $t('PAYMENT') }}</small><strong>{{ $t(order.payment) }}</strong></div>
      </div>
      <div class="invoice-customer">
        <div><small>{{ $t('Customer') }}</small><strong>{{ order.customer?.name || $t('Customer') }}</strong><span>{{ order.customer?.email }}</span><span v-if="order.customer?.phone">{{ order.customer.phone }}</span></div>
        <div><small>{{ $t('Shipping address') }}</small><strong>{{ order.shipping?.address || order.customer?.address }}</strong><span>{{ order.shipping?.city || order.customer?.city }}</span><span>{{ $t(order.shipping?.method === 'express' ? 'Express delivery' : 'Standard delivery') }}</span></div>
      </div>
      <div class="invoice-table-head"><span>{{ $t('Item') }}</span><span>{{ $t('Qty') }}</span><span>{{ $t('Unit price') }}</span><span>{{ $t('Amount') }}</span></div>
      <div v-for="item in order.items" :key="`${item.product_id}-${item.size}`" class="invoice-item">
        <img :src="imageUrl(item.image, 160)" :alt="item.name">
        <span class="item-name">{{ item.name }}<small>{{ $t(item.size) }}</small></span>
        <span class="item-quantity">{{ item.quantity }}</span>
        <span class="item-price">{{ format(item.price) }}</span>
        <b>{{ format(Number(item.price) * Number(item.quantity)) }}</b>
      </div>
      <div class="invoice-summary">
        <div><span>{{ $t('Subtotal') }}</span><span>{{ format(subtotal) }}</span></div>
        <div v-if="order.promo_code"><span>{{ $t('Promotion discount') }} ({{ order.promo_code }})</span><span>-{{ format(discount) }}</span></div>
        <div><span>{{ $t('Delivery') }}</span><span>{{ deliveryFee ? format(deliveryFee) : $t('Free') }}</span></div>
        <div class="invoice-total"><strong>{{ $t('Order total') }}</strong><strong>{{ format(order.total) }}</strong></div>
      </div>
    </div>
    <div class="confirmation-actions">
      <RouterLink to="/shop" class="btn">{{ $t('Continue exploring') }}</RouterLink>
      <RouterLink v-if="order" :to="`/track/${order.id}`" class="btn btn-outline">{{ $t('Track your order') }}</RouterLink>
    </div>
  </div>
</template>
<style scoped>
.confirmation{max-width:760px;text-align:center;padding:65px 20px 85px}.check{margin:0 auto 20px;width:44px;height:44px;border-radius:50%;background:#e8ebe2;color:#5e6650;display:grid;place-items:center;font-size:19px}.confirmation>h1{font-size:48px;font-weight:500;line-height:1.13;margin:13px 0}.confirmation h1 i{font-weight:500}.intro,.order-state{font-size:12px;color:#777;line-height:1.7}.order-state.error{color:#a34835}.invoice{border:1px solid #e8e7e1;text-align:left;margin:35px 0;background:#fff}.invoice-heading{display:flex;justify-content:space-between;align-items:center;padding:22px 24px;border-bottom:1px solid #e8e7e1}.invoice-heading h2{font-size:27px;font-weight:500;margin:5px 0 0}.print-button{display:flex;align-items:center;gap:7px;background:#fff;border:1px solid #d8d7d0;padding:10px 12px;font-size:10px;cursor:pointer}.invoice-top{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:16px 24px;background:#f7f5f0}.invoice-top div,.invoice-customer div{display:flex;flex-direction:column;gap:5px}.invoice-top small,.invoice-customer small{color:#777;font-size:8px;text-transform:uppercase;letter-spacing:.08em}.invoice-top strong,.invoice-customer strong{font-size:10px;font-weight:500}.invoice-customer{display:grid;grid-template-columns:1fr 1fr;gap:20px;padding:18px 24px;border-bottom:1px solid #eee}.invoice-customer span{font-size:10px;color:#777}.invoice-table-head{display:grid;grid-template-columns:44px minmax(0,1fr) 55px 90px 90px;gap:10px;padding:12px 24px;color:#777;font-size:8px;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid #eee}.invoice-table-head span:first-child{grid-column:span 2}.invoice-item{display:grid;grid-template-columns:44px minmax(0,1fr) 55px 90px 90px;align-items:center;gap:10px;padding:12px 24px;border-bottom:1px solid #eee;font-size:10px}.invoice-item img{width:40px;height:48px;object-fit:cover}.item-name small{display:block;color:#777;margin-top:4px}.item-quantity,.item-price{color:#555}.invoice-item b{font-weight:500;text-align:right}.invoice-summary{width:min(300px,100%);margin:0 24px 18px auto}.invoice-summary>div{display:flex;justify-content:space-between;padding:9px 0;font-size:10px;color:#666}.invoice-summary .invoice-total{border-top:1px solid #deddd6;padding-top:13px;color:#25251f;font-size:13px}.confirmation-actions{display:flex;justify-content:center;gap:10px}.confirmation-actions .btn{font-size:9px}
@media(max-width:550px){.confirmation{padding-top:45px}.confirmation>h1{font-size:38px}.confirmation-actions{flex-direction:column}.invoice-heading{padding:16px;gap:10px}.invoice-heading h2{font-size:22px}.print-button{font-size:9px;padding:8px}.invoice-top{grid-template-columns:1fr 1fr;padding:14px 16px}.invoice-customer{padding:16px;gap:12px}.invoice-table-head{grid-template-columns:34px minmax(0,1fr) 36px 62px 62px;gap:6px;padding:10px 12px;font-size:7px}.invoice-table-head span:first-child{grid-column:span 2}.invoice-item{grid-template-columns:34px minmax(0,1fr) 36px 62px 62px;gap:6px;padding:10px 12px;font-size:9px}.invoice-item img{width:32px;height:40px}.invoice-summary{margin-right:12px}}
@media print{@page{margin:14mm}:global(body *){visibility:hidden!important}.invoice,.invoice *{visibility:visible!important}.invoice{position:absolute;left:0;top:0;width:100%;margin:0;border:0}.print-button{display:none!important}.confirmation{max-width:none;padding:0}.invoice-heading{padding:0 0 12px}.invoice-customer,.invoice-item,.invoice-top,.invoice-table-head{break-inside:avoid}}
</style>
