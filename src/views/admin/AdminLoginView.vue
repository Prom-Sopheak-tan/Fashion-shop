<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import PreferenceControls from '../../components/common/PreferenceControls.vue'

const auth   = useAuthStore()
const router = useRouter()
const form   = reactive({ email: 'admin@fashio.com', password: 'admin123' })
const error  = ref('')
const showPassword = ref(false)

async function submit() {
  error.value = ''
  try {
    await auth.signIn(form.email, form.password)
    if (!auth.isAdmin) { error.value = 'This account does not have admin access.'; auth.signOut(); return }
    router.push('/admin')
  } catch (e) {
    error.value = e.response?.data?.error || e.message
  }
}
</script>
<template>
  <main class="login-page">
    <PreferenceControls class="login-preferences" />
    <RouterLink to="/" class="wordmark"><span>fashion-store.</span></RouterLink>
    <form @submit.prevent="submit">
      <span class="eyebrow">{{ $t('Studio access') }}</span>
      <h1 class="serif">{{ $t('Welcome back.') }}</h1>
      <p>{{ $t('Sign in to manage your fashion store.') }}</p>
      <label>{{ $t('Email address') }}<input v-model="form.email" class="field" type="email" required></label>
      <label>
        {{ $t('Password') }}
        <span class="password-field">
          <input v-model="form.password" class="field" :type="showPassword ? 'text' : 'password'" required>
          <button type="button" class="password-toggle" :aria-label="$t(showPassword ? 'Hide password' : 'Show password')" @click="showPassword = !showPassword">
            {{ $t(showPassword ? 'Hide' : 'Show') }}
          </button>
        </span>
      </label>
      <p v-if="error" class="error">{{ $t(error) }}</p>
      <button class="btn" :disabled="auth.loading">{{ auth.loading ? $t('Signing in...') : $t('Sign in to dashboard') }}</button>
      <small>{{ $t('Demo: admin@fashio.com / admin123') }}</small>
    </form>
    <RouterLink to="/" class="back">← {{ $t('Return to the store') }}</RouterLink>
  </main>
</template>
<style scoped>
.login-page{min-height:100vh;background:#f7f5f0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:25px}.wordmark{font:600 32px "Playfair Display",serif;margin-bottom:25px}.wordmark span{color:#c1775c}.login-page form{width:min(420px,100%);background:#fff;padding:36px}.login-page h1{font-size:34px;font-weight:500;margin:10px 0}.login-page form>p{font-size:11px;color:#777;margin-bottom:24px}.login-page label{display:block;font-size:10px;color:#777;margin:15px 0}.login-page input{margin-top:7px}.password-field{position:relative;display:block}.password-field input{padding-right:58px}.password-toggle{position:absolute;right:10px;top:50%;transform:translateY(-35%);border:0;background:none;color:#777;font-size:10px;text-decoration:underline;cursor:pointer}.login-page .btn{width:100%;margin-top:8px;cursor:pointer}.login-page .btn:disabled{opacity:.6;cursor:not-allowed}.login-page small{display:block;text-align:center;font-size:9px;color:#888;margin-top:16px}.login-page .back{font-size:10px;margin-top:20px;text-decoration:underline}.error{color:#a34835!important}
.login-preferences{position:fixed;top:18px;right:18px}
:global(:root[data-theme="dark"] .login-page){background:#181915}
:global(:root[data-theme="dark"] .login-page form){background:#24251f;color:#eeede6}
</style>
