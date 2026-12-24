<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowDownRight, ArrowRight } from 'lucide-vue-next'
import { getActivePromotions, resolvePromotionImageUrl } from '../../services/promotionService'
import { imageUrl } from '../../data/products'

const slides = ref([])
const currentIndex = ref(0)
const activeSlide = computed(() => slides.value[currentIndex.value] || null)
let timer

function nextSlide() {
  currentIndex.value = (currentIndex.value + 1) % slides.value.length
}

function previousSlide() {
  currentIndex.value = (currentIndex.value - 1 + slides.value.length) % slides.value.length
}

function startRotation() {
  if (timer) clearInterval(timer)
  if (slides.value.length > 1) {
    timer = setInterval(nextSlide, 6000)
  }
}

function selectSlide(index) {
  currentIndex.value = index
  startRotation()
}

onMounted(async () => {
  try {
    const activePromotions = await getActivePromotions()
    slides.value = Array.isArray(activePromotions)
      ? activePromotions
          .filter((promotion) => promotion?.banner_image_url)
          .map((promotion) => ({
            ...promotion,
            banner_badge: promotion.banner_badge || promotion.badge || '',
            banner_title: promotion.banner_title || promotion.title_prefix || '',
            banner_subtitle: promotion.banner_subtitle || promotion.subtitle || '',
          }))
      : []
  } catch (error) {
    console.error('Could not load active promotion slides:', error)
  }
  startRotation()
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <section class="promo-slider">
    <div v-if="activeSlide" class="slider-hero" aria-live="polite">
      <img
        class="slider-image"
        :src="resolvePromotionImageUrl(activeSlide.banner_image_url)"
        :alt="activeSlide.banner_title || $t('Promotion')"
      >
      <div class="slider-shade"></div>
      <div class="container slider-content">
        <span v-if="activeSlide.banner_badge" class="slider-badge">{{ activeSlide.banner_badge }}</span>
        <h1 class="serif">
          <span>{{ activeSlide.banner_title }}</span>
          <i v-if="activeSlide.title_highlight">{{ activeSlide.title_highlight }}</i>
        </h1>
        <p v-if="activeSlide.banner_subtitle">{{ activeSlide.banner_subtitle }}</p>
        <div class="slider-actions">
          <RouterLink :to="activeSlide.cta_primary_link || '/shop'" class="btn">
            {{ activeSlide.cta_primary_text || $t('Shop Now') }} <ArrowRight :size="16" />
          </RouterLink>
          <RouterLink
            v-if="activeSlide.cta_secondary_text"
            :to="activeSlide.cta_secondary_link || '/support'"
            class="slider-secondary"
          >
            {{ activeSlide.cta_secondary_text }} <ArrowRight :size="15" />
          </RouterLink>
        </div>
      </div>

      <button
        v-if="slides.length > 1"
        class="slider-arrow slider-arrow-previous"
        type="button"
        :aria-label="$t('Previous promotion')"
        @click="previousSlide"
      >
        ‹
      </button>
      <button
        v-if="slides.length > 1"
        class="slider-arrow slider-arrow-next"
        type="button"
        :aria-label="$t('Next promotion')"
        @click="nextSlide"
      >
        ›
      </button>
      <div v-if="slides.length > 1" class="slider-dots">
        <button
          v-for="(slide, index) in slides"
          :key="slide.id"
          type="button"
          :aria-label="$t('Show promotion') + ` ${index + 1}`"
          :aria-current="index === currentIndex ? 'true' : undefined"
          :class="{ active: index === currentIndex }"
          @click="selectSlide(index)"
        ></button>
      </div>
    </div>

    <section v-else class="hero">
      <img class="hero-image" :src="imageUrl('photo-1483985988355-763728e1935b', 2000)" alt="">
      <div class="hero-shade"></div>
      <div class="container hero-content">
        <h1 class="serif">{{ $t('Wear what') }}<br>{{ $t('feels like') }} <i>{{ $t('you.') }}</i></h1>
        <p>{{ $t('Considered pieces for all the little moments that make a life.') }}</p>
        <RouterLink to="/shop" class="btn">{{ $t('Discover the collection') }} <ArrowRight :size="16" /></RouterLink>
      </div>
      <div class="hero-note">{{ $t('MADE FOR YOUR EVERYDAY') }} <ArrowDownRight :size="14" /></div>
    </section>

    <div class="feature-strip">
      <div>{{ $t('Free Delivery (2+ Items)') }}</div>
      <div>{{ $t('Secure Payment') }}</div>
      <div>{{ $t('Easy Returns') }}</div>
    </div>
  </section>
</template>

<style scoped>
.slider-hero{height:min(680px,72vw);min-height:500px;position:relative;background:#b9b2a1;color:#fff;overflow:hidden}.slider-image,.slider-shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.slider-image{object-position:center 42%}.slider-shade{background:linear-gradient(90deg,#1d211bb8 0%,#1d211b55 55%,#1d211b12 100%)}.slider-content{position:relative;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding-bottom:15px}.slider-badge{display:inline-flex;align-items:center;background:#c1775c;color:#fff;border-radius:20px;padding:8px 14px;font-size:9px;font-weight:600;letter-spacing:.13em;text-transform:uppercase}.slider-content h1{max-width:720px;font-size:clamp(54px,7vw,92px);line-height:1.04;font-weight:500;letter-spacing:-.04em;margin:20px 0}.slider-content h1 i{display:block;color:#e4b46a;font-weight:500;font-style:normal}.slider-content p{max-width:500px;font-size:13px;line-height:1.8;margin:0 0 26px;color:#eeede5}.slider-actions{display:flex;align-items:center;gap:22px;flex-wrap:wrap}.slider-content .btn{display:inline-flex;align-items:center;gap:10px;background:#f7f5f0;color:#25251f;border-color:#f7f5f0}.slider-content .btn:hover{background:#5e6650;color:white;border-color:#5e6650}.slider-secondary{display:inline-flex;align-items:center;gap:8px;color:#fff;font-size:10px;letter-spacing:.08em;text-transform:uppercase;border-bottom:1px solid #ffffffa6;padding-bottom:7px}.slider-arrow{position:absolute;top:50%;transform:translateY(-50%);width:42px;height:42px;border:1px solid #ffffff80;border-radius:50%;background:#ffffff24;color:#fff;font-size:27px;line-height:1;cursor:pointer;transition:background .2s}.slider-arrow:hover{background:#ffffff52}.slider-arrow-previous{left:24px}.slider-arrow-next{right:24px}.slider-dots{position:absolute;right:5.5%;bottom:32px;display:flex;align-items:center;gap:8px}.slider-dots button{width:9px;height:9px;padding:0;border:0;border-radius:10px;background:#ffffff70;cursor:pointer;transition:all .2s}.slider-dots button.active{width:28px;background:#fff}.hero{height:min(680px,72vw);min-height:500px;position:relative;background:#b9b2a1;color:#fff;overflow:hidden}.hero-image,.hero-shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hero-image{object-position:center 42%}.hero-shade{background:linear-gradient(90deg,#1d211bb8 0%,#1d211b55 47%,transparent 100%)}.hero-content{position:relative;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding-bottom:15px}.hero h1{font-size:clamp(54px,7vw,92px);line-height:1.04;font-weight:500;letter-spacing:-.04em;margin:20px 0}.hero h1 i{font-weight:500}.hero p{font-size:13px;line-height:1.8;margin:0 0 26px;color:#eeede5}.hero .btn{display:inline-flex;align-items:center;gap:10px;background:#f7f5f0;color:#25251f;border-color:#f7f5f0}.hero-note{position:absolute;right:5.5%;bottom:35px;font-size:9px;letter-spacing:.13em;display:flex;align-items:center;gap:12px}.feature-strip{display:grid;grid-template-columns:repeat(3,1fr);gap:15px;padding:18px 24px;border-bottom:1px solid #ebeae5;background:#fff;text-align:center;color:#25251f;font-size:10px;font-weight:600;letter-spacing:.04em}
@media(max-width:750px){.slider-hero,.hero{height:590px;min-height:0}.slider-content{padding-left:28px;padding-right:28px}.slider-content h1,.hero h1{font-size:clamp(44px,11vw,64px)}.slider-arrow{width:36px;height:36px}.slider-arrow-previous{left:12px}.slider-arrow-next{right:12px}.slider-dots{right:28px;bottom:22px}.feature-strip{grid-template-columns:1fr;gap:8px;padding:14px}}
</style>
