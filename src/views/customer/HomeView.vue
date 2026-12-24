<script setup>
import { ref, onMounted } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import ProductCard from '../../components/product/ProductCard.vue'
import PromoHeroSlider from './PromoHeroSlider.vue'
import { getProducts } from '../../services/productService'
import { getActivePromotion, resolvePromotionImageUrl } from '../../services/promotionService'
import { imageUrl } from '../../data/products'

const picks   = ref([])
const loading = ref(true)
const err     = ref('')
const activePromo = ref(null)
const showPopup = ref(false)

onMounted(async () => {
  const [productsResult, promotionResult] = await Promise.allSettled([
    getProducts(),
    getActivePromotion(),
  ])
  if (productsResult.status === 'fulfilled') {
    picks.value = productsResult.value.slice(0, 4)
  } else {
    const e = productsResult.reason
    err.value = e.response?.data?.error || e.message || 'Cannot connect to server'
  }
  loading.value = false

  if (promotionResult.status === 'fulfilled') {
    activePromo.value = promotionResult.value
    if (activePromo.value?.display_mode === 'popup') {
      const dismissedKey = `promo-dismissed-${activePromo.value.id}`
      showPopup.value = !sessionStorage.getItem(dismissedKey)
    }
  } else {
    console.error('Could not load active promotion:', promotionResult.reason)
  }
})

function closePopup() {
  if (activePromo.value) {
    sessionStorage.setItem(`promo-dismissed-${activePromo.value.id}`, '1')
  }
  showPopup.value = false
}
</script>
<template>
  <div v-if="activePromo?.display_mode === 'top_bar'" class="promo-top-bar">
    <span>{{ activePromo.banner_title }}</span>
    <span v-if="activePromo.banner_subtitle">{{ activePromo.banner_subtitle }}</span>
    <RouterLink :to="activePromo.cta_primary_link || '/shop'">{{ activePromo.cta_primary_text || $t('Shop promotion') }} <ArrowRight :size="13" /></RouterLink>
  </div>

  <PromoHeroSlider />

  <section v-if="activePromo?.display_mode === 'below_hero'" class="promo-below-hero">
    <img class="promo-below-image" :src="resolvePromotionImageUrl(activePromo.banner_image_url)" :alt="activePromo.banner_title">
    <div class="promo-below-content">
      <span class="eyebrow">{{ $t('Promotion') }}</span>
      <h2 class="serif">{{ activePromo.banner_title }}</h2>
      <p v-if="activePromo.banner_subtitle">{{ activePromo.banner_subtitle }}</p>
      <RouterLink :to="activePromo.cta_primary_link || '/shop'" class="btn">{{ activePromo.cta_primary_text || $t('Shop promotion') }} <ArrowRight :size="16" /></RouterLink>
    </div>
  </section>

  <div
    v-if="showPopup && activePromo"
    class="promo-modal-backdrop"
    role="dialog"
    aria-modal="true"
    :aria-label="activePromo.banner_title"
    @click.self="closePopup"
  >
    <section class="promo-modal">
      <button class="promo-modal-close" type="button" :aria-label="$t('Close promotion')" @click="closePopup">×</button>
      <img :src="resolvePromotionImageUrl(activePromo.banner_image_url)" :alt="activePromo.banner_title">
      <div class="promo-modal-copy">
        <span class="eyebrow">{{ $t('Promotion') }}</span>
        <h2 class="serif">{{ activePromo.banner_title }}</h2>
        <p v-if="activePromo.banner_subtitle">{{ activePromo.banner_subtitle }}</p>
        <RouterLink :to="activePromo.cta_primary_link || '/shop'" class="btn" @click="closePopup">{{ activePromo.cta_primary_text || $t('Shop promotion') }} <ArrowRight :size="15" /></RouterLink>
      </div>
    </section>
  </div>

  <section class="container category-row">
    <RouterLink to="/shop?category=Clothing"    class="category-card"><img :src="imageUrl('photo-1483985988355-763728e1935b',900)" alt=""><span>01 / {{ $t('Clothing') }}</span><strong class="serif">{{ $t('Good things') }}<br>{{ $t('to get dressed in') }}</strong><em>{{ $t('Explore clothing') }} <ArrowRight :size="15"/></em></RouterLink>
    <RouterLink to="/shop?category=Accessories" class="category-card"><img :src="imageUrl('photo-1490481651871-ab68de25d43d',900)" alt=""><span>02 / {{ $t('THE EXTRAS') }}</span><strong class="serif">{{ $t('The finishing') }}<br>{{ $t('touches') }}</strong><em>{{ $t('Explore accessories') }} <ArrowRight :size="15"/></em></RouterLink>
    <RouterLink to="/shop?category=Home"        class="category-card"><img :src="imageUrl('photo-1616486338812-3dadae4b4ace',900)" alt=""><span>03 / {{ $t('AT HOME') }}</span><strong class="serif">{{ $t('Make room') }}<br>{{ $t('for slower days') }}</strong><em>{{ $t('Explore home') }} <ArrowRight :size="15"/></em></RouterLink>
  </section>

  <section class="container section-space edit-section">
    <div class="section-title">
      <div><h2 class="serif">{{ $t('A few current favourites') }}</h2></div>
      <RouterLink to="/shop">{{ $t('Shop all') }} <ArrowRight :size="15" /></RouterLink>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="loading-row">
      <div v-for="n in 4" :key="n" class="skeleton"></div>
    </div>

    <!-- Error -->
    <div v-else-if="err" class="api-error">
      ⚠ {{ $t(err) }} — {{ $t('make sure the server is running on port 3001.') }}
    </div>

    <!-- Products -->
    <div v-else class="product-grid">
      <ProductCard v-for="product in picks" :key="product.id" :product="product" />
    </div>
  </section>

  <section class="story-band">
    <div class="story-image"><img :src="imageUrl('photo-1485230895905-ec40ba36b9bc',1000)" alt=""></div>
    <div class="story-copy">
      <h2 class="serif">{{ $t('Fewer things.') }}<br><i>{{ $t('Better stories.') }}</i></h2>
      <p>{{ $t("We believe the best wardrobe isn't a crowded one. It's a collection of pieces you reach for again and again.") }}</p>
      <RouterLink class="text-link" to="/support">{{ $t('Get to know us') }} <ArrowRight :size="15" /></RouterLink>
    </div>
  </section>

  <section class="promise container">
    <div><span>01</span><strong>{{ $t('Thoughtful by nature') }}</strong><small>{{ $t('Better materials, considered always.') }}</small></div>
    <div><span>02</span><strong>{{ $t('Made to be lived in') }}</strong><small>{{ $t('Comfortable, useful, quietly lovely.') }}</small></div>
    <div><span>03</span><strong>{{ $t('A slower approach') }}</strong><small>{{ $t('Less noise. More of what matters.') }}</small></div>
  </section>
</template>
<style scoped>
.promo-top-bar{display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;padding:11px 20px;background:#25251f;color:#fff;text-align:center;font-size:10px;letter-spacing:.04em}.promo-top-bar strong{letter-spacing:.1em}.promo-top-bar a{display:inline-flex;align-items:center;gap:5px;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid #fff;padding-bottom:2px}
.promo-below-hero{display:grid;grid-template-columns:1fr 1fr;min-height:380px;overflow:hidden;background:#f3f1eb;color:#25251f}.promo-below-image{display:block;width:100%;height:100%;min-height:380px;object-fit:cover}.promo-below-content{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:clamp(28px,6vw,80px)}.promo-below-content .eyebrow{color:#77786e}.promo-below-content h2{font-size:clamp(36px,5vw,62px);font-weight:500;line-height:1.08;margin:14px 0}.promo-below-content p{font-size:13px;line-height:1.8;margin:0 0 22px;color:#73746c}.promo-below-content .btn{background:#25251f;color:#fff;border-color:#25251f}
.hero{height:min(680px,72vw);min-height:500px;position:relative;background:#b9b2a1;color:#fff;overflow:hidden}.hero-image,.hero-shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hero-image{object-position:center 42%}.hero-shade{background:linear-gradient(90deg,#1d211bb8 0%,#1d211b55 47%,transparent 100%)}.hero-content{position:relative;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding-bottom:15px}.hero-content .eyebrow{color:#f1ede4}.hero h1{font-size:clamp(54px,7vw,92px);line-height:1.04;font-weight:500;letter-spacing:-.04em;margin:20px 0}.hero h1 i{font-weight:500}.hero p{font-size:13px;line-height:1.8;margin:0 0 26px;color:#eeede5}.hero .btn{background:#f7f5f0;color:#25251f;border-color:#f7f5f0}.hero .btn:hover{background:#5e6650;color:white;border-color:#5e6650}.hero-note{position:absolute;right:5.5%;bottom:35px;font-size:9px;letter-spacing:.13em;display:flex;align-items:center;gap:12px}
.promo-modal-backdrop{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:#111b}.promo-modal{position:relative;width:min(560px,100%);background:#fff;color:#25251f;box-shadow:0 20px 80px #0005}.promo-modal>img{display:block;width:100%;height:280px;object-fit:cover}.promo-modal-close{position:absolute;top:10px;right:10px;width:34px;height:34px;border:0;border-radius:50%;background:#fff;color:#25251f;font-size:23px;line-height:1;cursor:pointer}.promo-modal-copy{padding:25px}.promo-modal-copy h2{font-size:32px;font-weight:500;margin:10px 0}.promo-modal-copy p{font-size:12px;line-height:1.7;color:#73746c;margin:0 0 18px}
.category-row{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding-top:68px}.category-card{height:320px;position:relative;overflow:hidden;color:white;display:flex;flex-direction:column;justify-content:flex-end;padding:25px}.category-card:after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,#171711a8,transparent 75%)}.category-card img{position:absolute;width:100%;height:100%;inset:0;object-fit:cover;transition:transform .4s}.category-card:hover img{transform:scale(1.04)}.category-card>*{position:relative;z-index:1}.category-card span{font-size:9px;letter-spacing:.13em;margin-bottom:12px}.category-card strong{font-size:30px;font-weight:500;line-height:1.15}.category-card em{font-size:10px;font-style:normal;text-transform:uppercase;letter-spacing:.08em;display:flex;align-items:center;gap:8px;margin-top:18px}
.section-title{display:flex;justify-content:space-between;align-items:end;margin-bottom:28px}.section-title h2{font-size:36px;font-weight:500;margin:8px 0 0}.section-title>a,.text-link{display:flex;align-items:center;gap:9px;font-size:11px;text-transform:uppercase;letter-spacing:.07em;border-bottom:1px solid #25251f;padding-bottom:7px}.product-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:17px}
.loading-row{display:grid;grid-template-columns:repeat(4,1fr);gap:17px}.skeleton{height:360px;background:linear-gradient(90deg,#f0efeb 25%,#e8e7e2 50%,#f0efeb 75%);background-size:200% 100%;animation:shimmer 1.4s infinite}.api-error{padding:30px;background:#fdf3f0;border:1px solid #f5d5cb;color:#a34835;font-size:12px;border-radius:4px}
@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
.story-band{display:grid;grid-template-columns:1fr 1fr;background:#f3f1eb;min-height:470px}.story-image img{width:100%;height:100%;max-height:590px;object-fit:cover}.story-copy{padding:70px 12%;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}.story-copy h2{font-size:49px;line-height:1.12;font-weight:500;margin:18px 0}.story-copy i{font-weight:500}.story-copy p{font-size:13px;line-height:1.9;color:#73746c;max-width:380px;margin:0 0 25px}.promise{padding-top:48px;padding-bottom:48px;display:grid;grid-template-columns:repeat(3,1fr);gap:25px}.promise>div{display:grid;grid-template-columns:30px 1fr;gap:2px 12px}.promise span{grid-row:span 2;color:#c1775c;font:italic 16px "Playfair Display",serif}.promise strong{font-size:12px;font-weight:600}.promise small{font-size:11px;color:#77786e}
@media(max-width:750px){.hero{height:590px;min-height:0}.promo-below-hero{grid-template-columns:1fr}.promo-below-image{height:320px;min-height:0}.promo-below-content{padding:34px 24px}.promo-top-bar{gap:7px}.promo-top-bar>span:nth-child(2){flex-basis:100%}.promo-modal>img{height:220px}.promo-modal-copy{padding:20px}.category-row{grid-template-columns:1fr 1fr;padding-top:35px;gap:10px}.category-card:last-child{grid-column:span 2;height:230px}.product-grid,.loading-row{grid-template-columns:repeat(2,1fr);gap:26px 12px}.section-title h2{font-size:28px}.story-band{grid-template-columns:1fr}.story-image{height:320px}.story-copy{padding:44px 28px}.story-copy h2{font-size:40px}.promise{grid-template-columns:1fr;padding-top:32px;padding-bottom:32px;gap:20px}}
</style>
