<script setup>
import { onMounted } from 'vue'
import ProductCard from '../../components/product/ProductCard.vue'
import { useWishlistStore } from '../../stores/wishlist'

const wishlist = useWishlistStore()
onMounted(() => wishlist.load())
</script>
<template>
  <div class="container wishlist-page">
    <header class="page-heading"><span class="eyebrow">{{ $t('Kept close') }}</span><h1 class="serif">{{ $t('Your saved pieces') }}</h1></header>
    <div v-if="wishlist.items.length" class="product-grid">
      <ProductCard v-for="product in wishlist.items" :key="product.product_id" :product="{ ...product, id: product.product_id }" />
    </div>
    <div v-else class="empty-state">
      <h2>{{ $t('A little list of things you love.') }}</h2>
      <p class="muted">{{ $t('Tap the heart on any piece to save it here.') }}</p>
      <RouterLink to="/shop" class="btn">{{ $t('Explore the collection') }}</RouterLink>
    </div>
  </div>
</template>
<style scoped>
.wishlist-page{padding-bottom:80px}.page-heading h1{font-size:40px;font-weight:500;margin:8px 0}.product-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
@media(max-width:700px){.product-grid{grid-template-columns:repeat(2,1fr);gap:26px 12px}}
</style>
