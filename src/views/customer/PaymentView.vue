<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import QRCode from 'qrcode'
import { useRouter } from 'vue-router'
import { useCartStore } from '../../stores/cart'
import {
  checkBakongPayment,
  createBakongPayment,
  createOrder,
} from '../../services/orderService'
import {
  calculateShippingFee,
  getDeliveryPricing,
  getTotalQuantity,
} from '../../services/deliveryService'

const router   = useRouter()
const cart     = useCartStore()
const method   = ref('cod')
const card     = ref('')
const error    = ref('')
const pricingError = ref('')
const loading  = ref(false)
const pricingLoading = ref(true)
const checkingPayment = ref(false)
const customer = JSON.parse(sessionStorage.getItem('maison-checkout') || '{}')
const deliveryRules = ref([])
const paymentMethods = ref([])
const bakongQrImage = ref('')
const bakongStatus = ref('')
const bakongExpiresAt = ref('')
const bakongOrderId = ref('')
const bakongAmount = ref(null)
const bakongAccountName = ref('')
const bakongSummary = ref(null)
const bakongLoading = ref(false)
const BAKONG_SESSION_KEY = 'maison-pending-bakong-payment'
let bakongPolling = null
const totalQuantity = computed(() => getTotalQuantity(cart.items))
const deliveryFee = computed(() => calculateShippingFee(totalQuantity.value, customer.delivery, deliveryRules.value))
const total = computed(() => deliveryFee.value === null ? null : cart.subtotal + deliveryFee.value)
const displayTotal = computed(() => bakongSummary.value?.total ?? total.value)
const enabledPaymentMethods = computed(() => paymentMethods.value.filter((item) => item.enabled))
const codEnabled = computed(() => enabledPaymentMethods.value.some((item) => item.id === 'cod'))
const abaEnabled = computed(() => enabledPaymentMethods.value.some((item) => item.id === 'aba'))
const cardEnabled = computed(() => enabledPaymentMethods.value.some((item) => item.id === 'card'))

onMounted(async () => {
  try {
    const pricing = await getDeliveryPricing()
    deliveryRules.value = pricing.rules
    paymentMethods.value = pricing.paymentMethods
    if (!enabledPaymentMethods.value.some((item) => item.id === method.value)) {
      method.value = enabledPaymentMethods.value[0]?.id || ''
    }
    if (!enabledPaymentMethods.value.length) {
      pricingError.value = 'No payment methods are currently available.'
    }
  } catch (requestError) {
    pricingError.value = requestError.response?.data?.error || 'Could not load delivery settings.'
  } finally {
    pricingLoading.value = false
  }
  restoreBakongPayment()
})

onUnmounted(() => {
  stopBakongPolling()
})

watch(method, (nextMethod) => {
  if (nextMethod !== 'aba') {
    stopBakongPolling()
  }
})

function stopBakongPolling() {
  if (bakongPolling) {
    window.clearInterval(bakongPolling)
    bakongPolling = null
  }
}

async function loadBakongPayment(orderId, amount = bakongAmount.value) {
  if (bakongLoading.value) return
  bakongOrderId.value = orderId
  bakongLoading.value = true
  error.value = ''
  bakongQrImage.value = ''
  bakongStatus.value = ''
  try {
    const payment = await createBakongPayment(orderId)
    if (payment.status === 'paid') {
      await finishBakongPayment(orderId)
      return
    }
    if (!payment.qrString) {
      throw new Error('Bakong did not return a QR string.')
    }
    bakongAccountName.value = payment.accountName || ''
    bakongQrImage.value = await QRCode.toDataURL(payment.qrString, {
      width: 320,
      margin: 2,
    })
    bakongAmount.value = Number(payment.amount ?? amount)
    bakongStatus.value = payment.status || 'pending'
    bakongExpiresAt.value = payment.expiresAt || ''
    savePendingBakongPayment()
    await cart.clear()
    stopBakongPolling()
    await pollBakongPayment(orderId)
    if (bakongStatus.value === 'pending') {
      bakongPolling = window.setInterval(() => pollBakongPayment(orderId), 5000)
    }
  } catch (requestError) {
    bakongStatus.value = ''
    error.value = requestError.response?.data?.error || 'Could not initialize Bakong payment.'
  } finally {
    bakongLoading.value = false
  }
}

function savePendingBakongPayment() {
  if (!bakongOrderId.value || !bakongSummary.value) return
  sessionStorage.setItem(BAKONG_SESSION_KEY, JSON.stringify({
    orderId: bakongOrderId.value,
    summary: bakongSummary.value,
  }))
}

function restoreBakongPayment() {
  const savedPayment = sessionStorage.getItem(BAKONG_SESSION_KEY)
  if (!savedPayment) return

  let pendingPayment
  try {
    pendingPayment = JSON.parse(savedPayment)
  } catch {
    sessionStorage.removeItem(BAKONG_SESSION_KEY)
    return
  }

  const summary = pendingPayment?.summary
  if (
    typeof pendingPayment?.orderId !== 'string' ||
    !pendingPayment.orderId ||
    !summary ||
    !Number.isFinite(Number(summary.total))
  ) {
    sessionStorage.removeItem(BAKONG_SESSION_KEY)
    return
  }

  bakongOrderId.value = pendingPayment.orderId
  bakongSummary.value = {
    total: Number(summary.total),
    subtotal: Number(summary.subtotal) || 0,
    deliveryFee: Number(summary.deliveryFee) || 0,
    count: Number(summary.count) || 0,
  }
  bakongAmount.value = bakongSummary.value.total
  method.value = 'aba'
  loadBakongPayment(bakongOrderId.value, bakongAmount.value)
}

async function pollBakongPayment(orderId) {
  if (!bakongQrImage.value || bakongStatus.value === 'expired' || checkingPayment.value) return
  checkingPayment.value = true
  try {
    const result = await checkBakongPayment(orderId)
    bakongStatus.value = result.status
    if (result.status === 'paid') {
      await finishBakongPayment(orderId)
    } else if (result.status === 'expired') {
      stopBakongPolling()
    }
  } catch (requestError) {
    if (bakongStatus.value !== 'expired') {
      error.value = requestError.response?.data?.error || 'Bakong payment status could not be checked.'
    }
  } finally {
    checkingPayment.value = false
  }
}

async function finishBakongPayment(orderId) {
  stopBakongPolling()
  bakongStatus.value = 'paid'
  sessionStorage.removeItem(BAKONG_SESSION_KEY)
  try {
    await cart.clear()
  } catch (clearError) {
    error.value = clearError.response?.data?.error || 'Payment was verified, but the shopping bag could not be refreshed.'
  }
  sessionStorage.removeItem('maison-checkout')
  sessionStorage.removeItem('maison-promotion')
  router.push(`/order-confirmation/${orderId}`)
}

async function placeOrder() {
  if (loading.value || bakongLoading.value) return
  if (method.value === 'aba' && bakongOrderId.value) {
    await loadBakongPayment(bakongOrderId.value, bakongSummary.value?.total)
    return
  }
  if (!cart.items.length) { router.push('/shop'); return }
  if (pricingLoading.value || pricingError.value || deliveryFee.value === null || !method.value) {
    error.value = pricingError.value || 'No active delivery rule matches the cart quantity.'
    return
  }
  if (method.value === 'card' && card.value.replace(/\s/g, '').length < 12) {
    error.value = 'Please enter a valid card number.'; return
  }
  loading.value = true
  try {
    const order = await createOrder({
      customer,
      shipping: { method: customer.delivery, address: customer.address, city: customer.city },
      paymentMethodId: method.value,
    })
    if (method.value === 'aba') {
      bakongOrderId.value = order.id
      bakongSummary.value = {
        total: Number(order.total),
        subtotal: Number(order.subtotal),
        deliveryFee: Number(order.delivery_fee),
        count: cart.count,
      }
      savePendingBakongPayment()
      await loadBakongPayment(order.id, order.total)
      return
    }
    await cart.clear()
    sessionStorage.removeItem('maison-checkout')
    sessionStorage.removeItem('maison-promotion')
    router.push(`/order-confirmation/${order.id}`)
  } catch (e) {
    error.value = e.response?.data?.error || 'Something went wrong. Please try again.'
  } finally {
    loading.value = false
  }
}
</script>
<template>
  <div class="container payment-page">
    <div class="payment-head"><span class="eyebrow">{{ $t('Step 02 / 03') }}</span><h1 class="serif">{{ $t('Payment') }}</h1><p>{{ $t("A few final details and it's yours.") }}</p></div>
    <div class="payment-grid">
      <section>
        <div class="methods">
          <button v-if="codEnabled" :class="{ selected: method === 'cod' }" :disabled="pricingLoading || Boolean(bakongOrderId)" @click="method = 'cod'"><span class="radio"></span><span><strong>{{ $t('Cash on delivery') }}</strong><small>{{ $t('Pay when your order arrives') }}</small></span><b>COD</b></button>
          <button v-if="abaEnabled" :class="{ selected: method === 'aba' }" :disabled="pricingLoading || Boolean(bakongOrderId)" @click="method = 'aba'"><span class="radio"></span><span><strong>ABA / KHQR</strong><small>{{ $t('Scan to pay with your banking app') }}</small></span><b class="aba">ABA</b></button>
          <button v-if="cardEnabled" :class="{ selected: method === 'card' }" :disabled="pricingLoading || Boolean(bakongOrderId)" @click="method = 'card'"><span class="radio"></span><span><strong>{{ $t('Credit or debit card') }}</strong><small>{{ $t('Visa, Mastercard and more') }}</small></span><b>▰</b></button>
        </div>
        <div v-if="method === 'card'" class="card-input"><label>{{ $t('Card number') }}<input v-model="card" class="field" inputmode="numeric" placeholder="0000 0000 0000 0000"></label></div>
        <div v-if="method === 'aba'" class="khqr">
          <div v-if="bakongStatus === 'pending' && bakongQrImage" class="qr-wrap">
            <img class="qr-image" :src="bakongQrImage" :alt="$t('Dynamic KHQR payment code')">
          </div>
          <div v-else-if="bakongStatus === 'expired'" class="khqr-details">
            <strong>{{ $t('KHQR expired') }}</strong>
            <button class="retry-button" type="button" :disabled="bakongLoading" @click="loadBakongPayment(bakongOrderId)">
              {{ $t('Generate a new QR') }}
            </button>
          </div>
          <div v-else-if="bakongLoading" class="khqr-details">
            <strong>{{ $t('Preparing payment QR...') }}</strong>
          </div>
          <div v-else-if="!bakongStatus" class="khqr-details">
            <strong>KHQR<span v-if="bakongAccountName"> · {{ bakongAccountName }}</span></strong>
            <span>{{ $t('Place the order to generate a dynamic payment QR.') }}</span>
            <button v-if="bakongOrderId" class="retry-button" type="button" :disabled="bakongLoading" @click="loadBakongPayment(bakongOrderId)">
              {{ $t('Try again') }}
            </button>
          </div>
          <div class="khqr-details">
            <strong>KHQR<span v-if="bakongAccountName"> · {{ bakongAccountName }}</span></strong>
            <span>{{ $t('Scan with ABA or another supported banking app.') }}</span>
            <b>{{ $t('Amount to pay') }}: <span v-if="bakongAmount !== null">${{ bakongAmount.toFixed(2) }}</span><span v-else-if="total !== null">${{ total.toFixed(2) }}</span><span v-else>{{ $t('Unavailable') }}</span></b>
            <small v-if="bakongStatus === 'pending'">{{ $t('Waiting for verified Bakong payment.') }}</small>
            <small v-else-if="!bakongStatus">{{ $t('Check the merchant name and amount before confirming.') }}</small>
            <button
              v-if="bakongStatus === 'pending'"
              class="retry-button"
              type="button"
              :disabled="checkingPayment"
              @click="pollBakongPayment(bakongOrderId)"
            >
              {{ checkingPayment ? $t('Checking...') : $t('Check payment status') }}
            </button>
          </div>
        </div>
        <p v-if="pricingError" class="error">{{ $t(pricingError) }}</p>
        <p v-else-if="!pricingLoading && deliveryFee === null && !bakongOrderId" class="error">{{ $t('No active delivery rule matches the cart quantity.') }}</p>
        <p v-if="error" class="error">{{ $t(error) }}</p>
        <button class="btn place-order" :disabled="loading || bakongLoading || bakongStatus === 'pending' || pricingLoading || (deliveryFee === null && !bakongOrderId) || !method" @click="placeOrder">
          {{ bakongStatus === 'pending' ? $t('Waiting for payment...') : loading || bakongLoading ? $t('Placing order...') : displayTotal === null ? $t('Place order') : `${$t('Place order')} · $${displayTotal.toFixed(2)}` }}
        </button>
        <RouterLink to="/checkout" class="back">← {{ $t('Back to delivery details') }}</RouterLink>
        <p class="secure">🔒 {{ $t('Your information is protected and secure.') }}</p>
      </section>
      <aside>
        <span class="eyebrow">{{ $t('Your total') }}</span>
        <strong v-if="displayTotal !== null" class="serif">${{ displayTotal.toFixed(2) }}</strong>
        <strong v-else class="serif">—</strong>
        <span>{{ bakongSummary?.count ?? cart.count }} {{ $t('items') }} · {{ $t(customer.delivery === 'express' ? 'Express delivery' : 'Standard delivery') }}</span>
        <div class="payment-summary-line"><span>{{ $t('Subtotal') }}</span><span>${{ (bakongSummary?.subtotal ?? cart.subtotal).toFixed(2) }}</span></div>
        <div class="payment-summary-line"><span>{{ $t('Delivery') }}</span><span v-if="pricingLoading">{{ $t('Loading...') }}</span><span v-else-if="bakongSummary && bakongSummary.deliveryFee === 0">{{ $t('Free') }} ($0.00)</span><span v-else-if="bakongSummary">${{ bakongSummary.deliveryFee.toFixed(2) }}</span><span v-else-if="deliveryFee === null">{{ $t('Unavailable') }}</span><span v-else-if="deliveryFee === 0">{{ $t('Free') }} ($0.00)</span><span v-else>${{ deliveryFee.toFixed(2) }}</span></div>
      </aside>
    </div>
  </div>
</template>
<style scoped>
.payment-page{padding:50px 0 90px}.payment-head{text-align:center}.payment-head h1{font-size:42px;font-weight:500;margin:8px}.payment-head p{font-size:12px;color:#777;margin:0}.payment-grid{display:grid;grid-template-columns:1fr 280px;gap:70px;max-width:870px;margin:42px auto}.methods{border:1px solid #e5e4de}.methods button{display:flex;align-items:center;text-align:left;gap:13px;padding:17px;width:100%;background:#fff;border:0;border-bottom:1px solid #e9e8e2}.methods button:last-child{border-bottom:0}.methods button.selected{background:#f8f7f3}.radio{height:15px;width:15px;border:1px solid #bcbdb3;border-radius:50%;position:relative}.selected .radio:after{content:"";position:absolute;inset:3px;border-radius:50%;background:#5e6650}.methods button span:nth-child(2){display:flex;flex-direction:column;gap:5px;flex:1}.methods strong{font-size:12px;font-weight:600}.methods small{font-size:10px;color:#777}.methods b{font-size:11px}.methods .aba{color:#1767a9}.card-input{margin-top:20px}.card-input label{font-size:10px;color:#777}.card-input input{margin-top:7px}.khqr{display:flex;align-items:center;gap:16px;background:#f7f5f0;padding:16px;margin-top:15px;color:#666}.qr-wrap{flex:none}.qr-image{width:150px;height:auto;object-fit:contain;background:white}.khqr-details{display:flex;flex-direction:column;gap:8px;font-size:10px}.khqr-details strong{color:#25251f;font-size:11px}.khqr-details b{font-size:12px;color:#25251f;font-weight:600}.khqr-details small{color:#8a5a31;font-size:9px;line-height:1.6}.retry-button{border:1px solid #d8d7d0;background:white;padding:8px;font-size:10px;cursor:pointer}.place-order{width:100%;margin-top:22px}.place-order:disabled{opacity:.6;cursor:not-allowed}.back{display:block;text-align:center;font-size:11px;margin:15px}.secure{text-align:center;color:#777;font-size:9px}.payment-grid aside{background:#f7f5f0;padding:24px;height:max-content;display:flex;flex-direction:column;gap:12px}.payment-grid aside>strong{font-size:34px;font-weight:500}.payment-grid aside>span:last-of-type{font-size:10px;color:#777}.payment-summary-line{width:100%;display:flex;justify-content:space-between;border-top:1px solid #e2e1da;padding-top:10px;font-size:10px}.error{color:#a34835;font-size:11px}
@media(max-width:700px){.payment-page{padding-top:34px}.payment-grid{grid-template-columns:1fr;gap:25px;margin-top:28px}.payment-grid aside{order:-1}}
@media(max-width:480px){.khqr{align-items:flex-start;gap:10px;padding:10px}.qr-image{width:120px}.khqr-details{font-size:9px}.khqr-details small{font-size:8px}}
</style>
