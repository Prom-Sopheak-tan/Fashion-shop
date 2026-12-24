<script setup>
import AdminSidebar from '../components/admin/AdminSidebar.vue'
import PreferenceControls from '../components/common/PreferenceControls.vue'
</script>
<template>
  <div class="admin-layout">
    <AdminSidebar />
    <main class="admin-main">
      <header class="admin-top">
        <span class="eyebrow">{{ $t('Fashion Studio / Admin') }}</span>
        <div class="admin-top-actions"><PreferenceControls /><RouterLink to="/" class="store-link">{{ $t('View storefront ↗') }}</RouterLink></div>
      </header>
      <RouterView />
    </main>
  </div>
</template>
<style scoped>
.admin-layout{display:flex;min-height:100vh;background:#f7f5f0}
.admin-main{flex:1;min-width:0;padding:0 36px 50px}
.admin-top{height:76px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e6e5df;margin-bottom:32px}
.admin-top-actions{display:flex;align-items:center;gap:18px}
.store-link{font-size:11px;text-decoration:underline;color:#5e6650}
@media(max-width:780px){.admin-main{padding:0 18px 35px}.admin-top{margin-bottom:24px}}
</style>
