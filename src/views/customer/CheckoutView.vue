<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useCartStore } from '../../stores/cart'
import { useAuthStore } from '../../stores/auth'
import { calculateShippingFee, getDeliveryPricing, getTotalQuantity } from '../../services/deliveryService'

const cart = useCartStore()
const router = useRouter()
const auth = useAuthStore()
const error = ref('')
const pricingError = ref('')
const pricingLoading = ref(true)
const deliveryRules = ref([])
sessionStorage.removeItem('maison-promotion')
const form = reactive({
  name: auth.user?.name || '',
  email: auth.user?.email || '',
  phone: '',
  address: '',
  city: '',
  delivery: 'standard',
})
const totalQuantity = computed(() => getTotalQuantity(cart.items))
const standardShippingFee = computed(() => calculateShippingFee(totalQuantity.value, 'standard', deliveryRules.value))
const expressShippingFee = computed(() => calculateShippingFee(totalQuantity.value, 'express', deliveryRules.value))
const deliveryFee = computed(() => calculateShippingFee(totalQuantity.value, form.delivery, deliveryRules.value))
const total = computed(() => deliveryFee.value === null ? null : cart.subtotal + deliveryFee.value)

onMounted(async () => {
  try {
    const pricing = await getDeliveryPricing()
    deliveryRules.value = pricing.rules
  } catch (requestError) {
    pricingError.value = requestError.response?.data?.error || 'Could not load delivery pricing.'
  } finally {
    pricingLoading.value = false
  }
})

function continueToPayment() {
  if (!cart.items.length) { router.push('/shop'); return }
  if (pricingLoading.value || pricingError.value || deliveryFee.value === null) {
    error.value = pricingError.value || 'No active delivery rule matches the cart quantity.'
    return
  }
  sessionStorage.setItem('maison-checkout', JSON.stringify(form))
  error.value = ''
  router.push('/payment')
}
</script>
<template>
  <div class="container checkout-page"><div class="checkout-head"><span class="eyebrow">{{ $t('Almost yours') }}</span><h1 class="serif">{{ $t('Delivery details') }}</h1><div class="steps"><span class="active">01 &nbsp; {{ $t('DELIVERY') }}</span><span>02 &nbsp; {{ $t('PAYMENT') }}</span><span>03 &nbsp; {{ $t('CONFIRMATION') }}</span></div></div>
    <div class="checkout-grid">
      <form class="checkout-form" @submit.prevent="continueToPayment">
        <h2>{{ $t('Where should we send it?') }}</h2>
        <div class="form-grid">
          <label>{{ $t('Full name') }}<input v-model.trim="form.name" class="field" required autocomplete="name"></label>
          <label>{{ $t('Email address') }}<input v-model.trim="form.email" type="email" class="field" required autocomplete="email"></label>
          <label>{{ $t('Phone number') }}<input v-model.trim="form.phone" type="tel" class="field" required autocomplete="tel"></label>
          <label>{{ $t('City / Province') }}<input v-model.trim="form.city" class="field" required></label>
          <label class="wide">{{ $t('Street address') }}<input v-model.trim="form.address" class="field" required autocomplete="street-address"></label>
        </div>
        <h2 class="delivery-title">{{ $t('Choose delivery') }}</h2>
        <label class="delivery-option"><input v-model="form.delivery" type="radio" value="standard"><span><strong>{{ $t('Standard delivery') }}</strong><small>{{ $t('2–4 business days') }}</small></span><b v-if="pricingLoading">{{ $t('Loading...') }}</b><b v-else-if="standardShippingFee === null">{{ $t('Unavailable') }}</b><b v-else-if="standardShippingFee === 0">{{ $t('Free') }} ($0.00)</b><b v-else>${{ standardShippingFee.toFixed(2) }}</b></label>
        <label class="delivery-option"><input v-model="form.delivery" type="radio" value="express"><span><strong>{{ $t('Express delivery') }}</strong><small>{{ $t('Next business day') }}</small></span><b v-if="pricingLoading">{{ $t('Loading...') }}</b><b v-else-if="expressShippingFee === null">{{ $t('Unavailable') }}</b><b v-else-if="expressShippingFee === 0">{{ $t('Free') }} ($0.00)</b><b v-else>${{ expressShippingFee.toFixed(2) }}</b></label>
        <p v-if="pricingError" class="error">{{ $t(pricingError) }}</p>
        <p v-else-if="!pricingLoading && deliveryFee === null" class="error">{{ $t('No active delivery rule matches the cart quantity.') }}</p>
        <p v-if="error" class="error">{{ $t(error) }}</p>
        <button class="btn continue" :disabled="pricingLoading || pricingError || deliveryFee === null">{{ $t('Continue to payment →') }}</button>
        <RouterLink to="/cart" class="back">← {{ $t('Return to bag') }}</RouterLink>
      </form>
      <aside class="order-summary">
        <h2 class="serif">{{ $t('In your bag') }}</h2>
        <div v-for="item in cart.items" :key="`${item.id}-${item.size}`" class="mini-item"><span>{{ item.quantity }} × {{ item.name }} <small>({{ $t(item.size) }})</small></span><strong>${{ (item.price * item.quantity).toFixed(2) }}</strong></div>
        <div class="mini-line"><span>{{ $t('Subtotal') }}</span><span>${{ cart.subtotal.toFixed(2) }}</span></div>
        <div class="mini-line"><span>{{ $t('Delivery') }}</span><span v-if="pricingLoading">{{ $t('Loading...') }}</span><span v-else-if="deliveryFee === null">{{ $t('Unavailable') }}</span><span v-else-if="deliveryFee === 0">{{ $t('Free') }} ($0.00)</span><span v-else>${{ deliveryFee.toFixed(2) }}</span></div>
        <div class="mini-line total"><strong>{{ $t('Total') }}</strong><strong v-if="total === null">—</strong><strong v-else>${{ total.toFixed(2) }}</strong></div>
        <p>{{ $t('Taxes included · Secure checkout') }}</p>
      </aside>
    </div>
  </div>
</template>
<style scoped>
.checkout-page{padding:50px 0 80px}.checkout-head{text-align:center}.checkout-head h1{font-size:40px;font-weight:500;margin:8px 0 22px}.steps{display:flex;justify-content:center;gap:38px;border-bottom:1px solid #e9e8e2;padding-bottom:17px;color:#aaa;font-size:9px;letter-spacing:.08em}.steps .active{color:#5e6650}.checkout-grid{display:grid;grid-template-columns:1fr 330px;gap:70px;max-width:1040px;margin:42px auto 0}.checkout-form h2{font-size:15px;font-weight:600;margin:0 0 18px}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.form-grid label{font-size:10px;color:#777;display:flex;flex-direction:column;gap:7px}.form-grid .wide{grid-column:span 2}.field{font-size:12px}.delivery-title{margin-top:34px!important}.delivery-option{display:flex;align-items:center;gap:12px;border:1px solid #e5e4de;padding:13px;margin:9px 0;font-size:11px}.delivery-option input{accent-color:#5e6650}.delivery-option span{display:flex;flex-direction:column;gap:4px;flex:1}.delivery-option small{font-size:10px;color:#777}.delivery-option b{font-weight:500}.continue{width:100%;margin-top:17px}.back{display:block;text-align:center;margin:15px;font-size:11px}.order-summary{background:#f7f5f0;padding:23px;height:max-content}.order-summary h2{font-size:24px;font-weight:500;margin:0 0 20px}.mini-item,.mini-line{display:flex;justify-content:space-between;gap:12px;font-size:10px;margin:14px 0}.mini-item strong,.mini-line strong{white-space:nowrap}.mini-item small,.order-summary>p{color:#777;font-size:9px}.mini-line{padding-top:13px;border-top:1px solid #e2e1da}.mini-line.total{font-size:14px}.order-summary>p{text-align:center}.error{color:#a34835;font-size:11px}
@media(max-width:800px){.checkout-grid{grid-template-columns:1fr;gap:27px;margin-top:30px}.steps{gap:10px;font-size:8px}.checkout-page{padding-top:35px}}
</style>
