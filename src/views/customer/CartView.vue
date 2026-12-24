<script setup>
import { computed, onMounted, ref } from 'vue'
import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-vue-next'
import { useCartStore } from '../../stores/cart'
import { imageUrl } from '../../data/products'
import {
  calculateShippingFee,
  getDeliveryPricing,
  getTotalQuantity,
} from '../../services/deliveryService'

const cart = useCartStore()
const deliveryRules = ref([])
const pricingError = ref('')
const totalQuantity = computed(() => getTotalQuantity(cart.items))
const deliveryFee = computed(() => calculateShippingFee(totalQuantity.value, 'standard', deliveryRules.value))
const total = computed(() => deliveryFee.value === null ? null : cart.subtotal + deliveryFee.value)
const format = (amount) => `$${Number(amount).toFixed(2)}`

onMounted(async () => {
  await Promise.all([
    cart.load(),
    getDeliveryPricing()
      .then((pricing) => { deliveryRules.value = pricing.rules })
      .catch((requestError) => {
        pricingError.value = requestError.response?.data?.error || 'Could not load delivery pricing.'
      }),
  ])
})
</script>
<template>
  <div class="container cart-page">
    <header class="page-heading"><span class="eyebrow">{{ $t('Your selection') }}</span><h1 class="serif">{{ $t('Your bag') }}<span v-if="cart.count"> ({{ cart.count }})</span></h1></header>
    <div v-if="cart.items.length" class="cart-grid">
      <section class="cart-items">
        <div class="cart-head"><span>{{ $t('Product') }}</span><span>{{ $t('Quantity') }}</span><span>{{ $t('Total') }}</span></div>
        <article v-for="item in cart.items" :key="`${item.id}-${item.size}`" class="cart-item">
          <RouterLink :to="`/product/${item.product_id || item.id}`" class="item-image"><img :src="imageUrl(item.image, 300)" :alt="item.name"></RouterLink>
          <div class="item-info">
            <RouterLink :to="`/product/${item.product_id || item.id}`"><strong>{{ item.name }}</strong></RouterLink>
            <span>{{ item.color }} · {{ item.size }}</span>
            <small>{{ format(item.price) }}</small>
            <button class="remove-mobile" @click="cart.remove(item.id)">{{ $t('Remove') }}</button>
          </div>
          <div class="qty-control">
            <button @click="cart.setQuantity(item.id, item.quantity - 1)">−</button>
            <span>{{ item.quantity }}</span>
            <button @click="cart.setQuantity(item.id, item.quantity + 1)">+</button>
          </div>
          <strong class="line-total">{{ format(item.price * item.quantity) }}</strong>
          <button class="remove" :aria-label="$t('Remove item')" @click="cart.remove(item.id)"><Trash2 :size="15" /></button>
        </article>
        <RouterLink to="/shop" class="back"><ArrowLeft :size="14" /> {{ $t('Continue shopping') }}</RouterLink>
      </section>
      <aside class="summary">
        <h2 class="serif">{{ $t('Order summary') }}</h2>
        <div><span>{{ $t('Subtotal') }}</span><span>{{ format(cart.subtotal) }}</span></div>
        <div><span>{{ $t('Delivery') }}</span><span v-if="pricingError">{{ $t(pricingError) }}</span><span v-else-if="deliveryFee === null">{{ $t('Unavailable') }}</span><span v-else-if="deliveryFee === 0">{{ $t('Free') }} ($0.00)</span><span v-else>{{ format(deliveryFee) }}</span></div>
        <small>{{ $t('Taxes included. Delivery calculated at checkout.') }}</small>
        <div class="total"><strong>{{ $t('Total') }}</strong><strong v-if="total !== null">{{ format(total) }}</strong><strong v-else>—</strong></div>
        <RouterLink to="/checkout" class="btn checkout">{{ $t('Continue to checkout') }} <ArrowRight :size="15" /></RouterLink>
        <p>{{ $t('Secure checkout · Easy 30-day returns') }}</p>
      </aside>
    </div>
    <div v-else class="empty-state">
      <span class="eyebrow">{{ $t('Nothing in your bag') }}</span>
      <h2>{{ $t('Your next favourite is waiting.') }}</h2>
      <p class="muted">{{ $t('Take a look around and find something you love.') }}</p>
      <RouterLink to="/shop" class="btn">{{ $t('Explore the collection') }}</RouterLink>
    </div>
  </div>
</template>
<style scoped>
.cart-page{padding-bottom:80px}.page-heading h1{font-size:42px;font-weight:500;margin:8px 0}.page-heading h1 span{font:400 18px "DM Sans",sans-serif;color:#777}.cart-grid{display:grid;grid-template-columns:1fr 340px;gap:58px}.cart-head{display:grid;grid-template-columns:1fr 100px 75px 30px;padding:0 0 13px;border-bottom:1px solid #dcdcd5;text-transform:uppercase;letter-spacing:.1em;color:#777;font-size:9px}.cart-head span:nth-child(2){text-align:center}.cart-head span:nth-child(3){text-align:right}.cart-item{display:grid;grid-template-columns:88px 1fr 100px 75px 30px;gap:16px;align-items:center;padding:18px 0;border-bottom:1px solid #e9e8e2}.item-image{height:106px;background:#f3f1ec}.item-image img{height:100%;width:100%;object-fit:cover}.item-info{display:flex;flex-direction:column;gap:7px}.item-info strong{font-size:12px;font-weight:500}.item-info span,.item-info small{font-size:10px;color:#777}.qty-control{display:flex;align-items:center;justify-content:space-between;border:1px solid #e0dfd9;padding:7px;font-size:11px}.qty-control button{border:0;background:white;font-size:16px}.line-total{font-size:12px;text-align:right}.remove{border:0;background:none;color:#777}.remove-mobile{display:none}.back{display:flex;align-items:center;gap:8px;font-size:11px;margin-top:24px}.summary{background:#f7f5f0;padding:24px;height:max-content}.summary h2{font-size:24px;font-weight:500;margin:0 0 22px}.summary>div{display:flex;justify-content:space-between;margin:14px 0;font-size:11px}.summary>small{font-size:9px;color:#777}.summary .total{border-top:1px solid #deddd6;padding-top:17px;margin-top:18px;font-size:14px}.checkout{width:100%;font-size:10px;margin-top:8px}.summary>p{text-align:center;font-size:9px;color:#777;margin-bottom:0}
@media(max-width:800px){.cart-grid{grid-template-columns:1fr;gap:30px}.cart-item{grid-template-columns:72px 1fr 78px 28px;gap:10px}.cart-head{grid-template-columns:1fr 78px 28px}.cart-head span:nth-child(3){display:none}.line-total{display:none}.qty-control{grid-column:3;grid-row:1}.remove{grid-column:4;grid-row:1}.item-image{height:90px}.remove-mobile{display:block;border:0;background:none;text-decoration:underline;text-align:left;padding:0;font-size:10px;color:#777}}
</style>
