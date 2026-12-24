<script setup>
import { ref } from 'vue'
import { Heart, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-vue-next'
import { useCartStore } from '../../stores/cart'
import { useWishlistStore } from '../../stores/wishlist'
import { useAuthStore } from '../../stores/auth'
import PreferenceControls from './PreferenceControls.vue'
const cart = useCartStore()
const wishlist = useWishlistStore()
const auth = useAuthStore()
const menuOpen = ref(false)
</script>

<template>
  <header class="nav-shell">
    <div class="container nav-row">
      <button class="icon-button mobile-menu" :aria-label="$t('Toggle menu')" @click="menuOpen = !menuOpen"><Menu v-if="!menuOpen" :size="20" /><X v-else :size="20" /></button>
      <RouterLink to="/" class="brand-logo" aria-label="Fashion Store home">
        <img class="brand-mark" src="/images/fashion-shop-mark.png" alt="">
        <span class="brand-name">Fashion-shop</span>
      </RouterLink>
      <nav class="desktop-links">
        <RouterLink to="/shop">{{ $t('Shop all') }}</RouterLink>
        <RouterLink to="/shop?category=Clothing">{{ $t('Clothing') }}</RouterLink>
        <RouterLink to="/shop?category=Accessories">{{ $t('Accessories') }}</RouterLink>
        <RouterLink to="/support">{{ $t('Our story') }}</RouterLink>
      </nav>
      <div class="nav-actions">
        <PreferenceControls class="desktop-preferences" />
        <RouterLink to="/shop" class="icon-button" :aria-label="$t('Search')"><Search :size="19" /></RouterLink>
        <RouterLink to="/account" class="icon-button account-link" :aria-label="auth.user ? $t('Account profile') : $t('Account')">
          <img v-if="auth.user?.profile_image" class="account-avatar" :src="auth.user.profile_image" alt="">
          <UserRound v-else :size="19" />
        </RouterLink>
        <RouterLink to="/wishlist" class="icon-button wishlist-link" :aria-label="$t('Wishlist')"><Heart :size="19" /><span v-if="wishlist.count" class="nav-count">{{ wishlist.count }}</span></RouterLink>
        <RouterLink to="/cart" class="icon-button" :aria-label="$t('Shopping bag')"><ShoppingBag :size="19" /><span v-if="cart.count" class="nav-count">{{ cart.count }}</span></RouterLink>
      </div>
    </div>
    <nav v-if="menuOpen" class="mobile-links">
      <RouterLink @click="menuOpen = false" to="/shop">{{ $t('Shop all') }}</RouterLink><RouterLink @click="menuOpen = false" to="/shop?category=Clothing">{{ $t('Clothing') }}</RouterLink>
      <RouterLink @click="menuOpen = false" to="/shop?category=Accessories">{{ $t('Accessories') }}</RouterLink><RouterLink @click="menuOpen = false" to="/support">{{ $t('Our story') }}</RouterLink>
    <div class="mobile-preferences"><PreferenceControls /></div>
    </nav>
  </header>
</template>

<style scoped>
.announcement{height:31px;background:#5e6650;color:#fff;text-align:center;padding:8px 12px;font-size:10px;letter-spacing:.07em}
.nav-shell{background:#fff;border-bottom:1px solid #eeede8;position:relative;z-index:5}
.nav-row{height:84px;display:flex;align-items:center;justify-content:space-between}
.brand-logo{display:flex;align-items:center;gap:9px;text-decoration:none}.brand-mark{width:46px;height:46px;border-radius:50%;object-fit:cover}.brand-name{font-family:Georgia,"Times New Roman",serif;font-size:27px;font-weight:700;line-height:1;color:#b13551;letter-spacing:-.6px}
.desktop-links{display:flex;gap:28px;margin-left:66px}.desktop-links a,.mobile-links a{font-size:16px;color:#53544e}
.desktop-links a:hover,.router-link-active{color:#5e6650}
.nav-actions{display:flex;align-items:center;gap:3px}.nav-actions .icon-button{position:relative}
.nav-count{position:absolute;top:3px;right:2px;display:grid;place-items:center;min-width:15px;height:15px;border-radius:20px;background:#c1775c;color:white;font-size:9px}
.account-avatar{width:27px;height:27px;border-radius:50%;object-fit:cover}
.mobile-menu,.mobile-links{display:none}
@media(max-width:750px){.nav-row{height:66px}.brand-mark{width:38px;height:38px}.brand-name{font-size:20px}.brand-logo{gap:6px}.mobile-menu{display:grid}.desktop-links{display:none}.desktop-preferences{display:none!important}.mobile-links{display:flex;flex-direction:column;gap:0;padding:0 22px 14px}.mobile-links a{padding:13px 0;border-top:1px solid #eeede8}.mobile-preferences{display:flex;padding-top:12px;border-top:1px solid #eeede8}.account-link{display:none}}
</style>
