<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Boxes, ChartNoAxesCombined, CircleHelp, ClipboardList, CirclePercent, Heart, LayoutDashboard, LogOut, MapPinned, Pencil, UserRound, Users } from 'lucide-vue-next'
import { useAuthStore } from '../../stores/auth'
import Modal from '../../components/common/Modal.vue'

const auth    = useAuthStore()
const router  = useRouter()
const mode    = ref('login')
const error   = ref('')
const success = ref('')
const showPassword = ref(false)
const form    = reactive({ name: '', email: '', password: '' })
const editOpen = ref(false)
const savingProfile = ref(false)
const profileError = ref('')
const profileForm = reactive({
  name: '',
  email: '',
  phone: '',
  address: '',
  profile_image: '',
  current_password: '',
  new_password: '',
  confirm_password: '',
})
const requiresCurrentPassword = computed(() =>
  profileForm.email.trim().toLowerCase() !== (auth.user?.email || '').toLowerCase() ||
  Boolean(profileForm.new_password)
)
const accountLinks = [
  { label: 'My orders', description: 'View your order history and track deliveries', to: '/my-orders', icon: ClipboardList, customerOnly: true },
  { label: 'Saved pieces', description: 'Browse the items you have saved', to: '/wishlist', icon: Heart, customerOnly: true },
  { label: 'Help & support', description: 'Find answers or get in touch with us', to: '/support', icon: CircleHelp },
  { label: 'Admin dashboard', description: 'Manage your store and view reports', to: '/admin', icon: LayoutDashboard, adminOnly: true },
  { label: 'Manage products', description: 'Update your product catalogue', to: '/admin/products', icon: Boxes, adminOnly: true },
  { label: 'Manage orders', description: 'Review and update customer orders', to: '/admin/orders', icon: ClipboardList, adminOnly: true },
  { label: 'Customers', description: 'View and manage customer accounts', to: '/admin/customers', icon: Users, adminOnly: true },
  { label: 'Payment & delivery', description: 'Manage delivery areas and payment options', to: '/admin/delivery', icon: MapPinned, adminOnly: true },
  { label: 'Promotions', description: 'Manage offers and discount campaigns', to: '/admin/promotions', icon: CirclePercent, adminOnly: true },
  { label: 'Reports & analytics', description: 'Review sales and store performance', to: '/admin/reports', icon: ChartNoAxesCombined, adminOnly: true },
]

function openProfileEditor() {
  profileForm.name = auth.user.name || ''
  profileForm.email = auth.user.email || ''
  profileForm.phone = auth.user.phone || ''
  profileForm.address = auth.user.address || ''
  profileForm.profile_image = auth.user.profile_image || ''
  profileForm.current_password = ''
  profileForm.new_password = ''
  profileForm.confirm_password = ''
  profileError.value = ''
  editOpen.value = true
}

function handleProfileImage(event) {
  const file = event.target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    profileError.value = 'Choose an image file.'
    event.target.value = ''
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    profileError.value = 'Choose an image smaller than 5 MB.'
    event.target.value = ''
    return
  }

  const reader = new FileReader()
  reader.onerror = () => { profileError.value = 'Could not read this image file.' }
  reader.onload = () => {
    const image = new Image()
    image.onerror = () => { profileError.value = 'Could not load this image file.' }
    image.onload = () => {
      const scale = Math.min(1, 512 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        profileError.value = 'Could not process this image file.'
        return
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      profileForm.profile_image = canvas.toDataURL('image/jpeg', 0.82)
      profileError.value = ''
    }
    if (typeof reader.result === 'string') image.src = reader.result
  }
  reader.readAsDataURL(file)
}

async function saveProfile() {
  savingProfile.value = true
  profileError.value = ''
  if (profileForm.new_password && profileForm.new_password !== profileForm.confirm_password) {
    profileError.value = 'New password and confirmation do not match.'
    savingProfile.value = false
    return
  }
  try {
    await auth.updateProfile({
      name: profileForm.name,
      email: profileForm.email,
      phone: profileForm.phone,
      address: profileForm.address,
      profile_image: profileForm.profile_image,
      current_password: profileForm.current_password,
      new_password: profileForm.new_password,
    })
    editOpen.value = false
  } catch (e) {
    profileError.value = e.response?.data?.error || 'Could not save your profile. Please try again.'
  } finally {
    savingProfile.value = false
  }
}

async function submit() {
  error.value = ''; success.value = ''
  try {
    if (mode.value === 'register') {
      await auth.signUp(form.name, form.email, form.password)
    } else {
      await auth.signIn(form.email, form.password)
    }
    // redirect admin to dashboard
    if (auth.isAdmin) {
      router.push('/admin')
    } else {
      const redirect = router.currentRoute.value.query.redirect
      if (typeof redirect === 'string') {
        router.replace(redirect)
      } else {
        success.value = 'You are signed in.'
      }
    }
  } catch (e) {
    error.value = e.response?.data?.error || e.message
  }
}
</script>
<template>
  <div class="container account-page">
    <!-- Logged in -->
    <div v-if="auth.isLoggedIn" class="account-panel">
      <header class="account-heading">
        <div class="avatar">
          <img v-if="auth.user.profile_image" :src="auth.user.profile_image" :alt="`${auth.user.name}'s profile`">
          <UserRound v-else :size="26" />
        </div>
        <div class="identity">
          <span class="eyebrow">{{ $t(auth.isAdmin ? 'Store administration' : 'Your Maison account') }}</span>
          <h1 class="serif">{{ auth.user.name }}</h1>
          <p>{{ auth.user.email }}</p>
        </div>
        <div class="identity-actions">
          <span class="role-badge">{{ $t(auth.isAdmin ? 'Admin' : 'Customer') }}</span>
          <button class="edit-profile" @click="openProfileEditor"><Pencil :size="13" /> {{ $t('Edit profile') }}</button>
        </div>
      </header>
      <section class="account-section">
        <div class="section-heading">
          <div><span class="eyebrow">{{ $t('Your shortcuts') }}</span><h2 class="serif">{{ $t(auth.isAdmin ? 'Manage your store' : 'Your account') }}</h2></div>
          <p>{{ $t(auth.isAdmin ? 'Everything you need to run your store.' : 'Orders, saved pieces, and a little help.') }}</p>
        </div>
        <nav class="account-links" :aria-label="$t('Account links')">
          <RouterLink v-for="link in accountLinks.filter((item) => (!item.customerOnly || !auth.isAdmin) && (!item.adminOnly || auth.isAdmin))" :key="link.to" :to="link.to" class="account-link">
            <span class="link-icon"><component :is="link.icon" :size="18" /></span>
            <span class="link-copy"><strong>{{ $t(link.label) }}</strong><small>{{ $t(link.description) }}</small></span>
            <ArrowRight :size="17" class="link-arrow" />
          </RouterLink>
        </nav>
      </section>
      <footer class="account-footer">
        <p>{{ $t('Signed in as') }} <strong>{{ auth.user.email }}</strong></p>
        <button class="btn btn-outline sign-out" @click="auth.signOut()"><LogOut :size="15" /> {{ $t('Sign out') }}</button>
      </footer>
      <Modal v-model="editOpen" :title="$t('Edit your profile')">
        <form class="profile-form" @submit.prevent="saveProfile">
          <div class="profile-image-preview">
            <img v-if="profileForm.profile_image" :src="profileForm.profile_image" :alt="`${profileForm.name || $t('Profile')} ${$t('preview')}`">
            <UserRound v-else :size="24" />
          </div>
          <label>{{ $t('Upload profile picture') }}<input class="field file-field" type="file" accept="image/jpeg,image/png,image/webp" @change="handleProfileImage"></label>
          <small class="form-hint">{{ $t('Choose a JPG, PNG, or WebP image up to 5 MB. It will be resized before saving.') }}</small>
          <button v-if="profileForm.profile_image" type="button" class="remove-image" @click="profileForm.profile_image = ''; $event.target.blur()">{{ $t('Remove profile picture') }}</button>
          <label>{{ $t('Full name') }}<input v-model.trim="profileForm.name" class="field" maxlength="100" required autocomplete="name"></label>
          <label>{{ $t('Email address') }}<input v-model.trim="profileForm.email" class="field" type="email" maxlength="150" required autocomplete="email"></label>
          <label>{{ $t('Phone number') }}<input v-model.trim="profileForm.phone" class="field" autocomplete="tel"></label>
          <label>{{ $t('Address') }}<textarea v-model.trim="profileForm.address" class="field" rows="3" autocomplete="street-address"></textarea></label>
          <label v-if="requiresCurrentPassword">{{ $t('Current password') }}<input v-model="profileForm.current_password" class="field" type="password" required autocomplete="current-password"></label>
          <label>{{ $t('New password') }} <small>({{ $t('leave blank to keep current password') }})</small><input v-model="profileForm.new_password" class="field" type="password" minlength="6" autocomplete="new-password"></label>
          <label v-if="profileForm.new_password">{{ $t('Confirm new password') }}<input v-model="profileForm.confirm_password" class="field" type="password" minlength="6" required autocomplete="new-password"></label>
          <p v-if="profileError" class="message error">{{ $t(profileError) }}</p>
          <button class="btn" :disabled="savingProfile">{{ savingProfile ? $t('Saving...') : $t('Save changes') }}</button>
        </form>
      </Modal>
    </div>

    <!-- Not logged in -->
    <div v-else class="auth-card">
      <span class="eyebrow">{{ $t('A place of your own') }}</span>
      <h1 class="serif">{{ $t(mode === 'login' ? 'Welcome back.' : 'Make yourself at home.') }}</h1>
      <p class="muted">{{ $t(mode === 'login' ? 'Sign in to find your orders and saved pieces.' : 'Create an account to keep your favourites close.') }}</p>
      <form @submit.prevent="submit">
        <label v-if="mode === 'register'">{{ $t('Your name') }}<input v-model.trim="form.name" class="field" required autocomplete="name"></label>
        <label>{{ $t('Email address') }}<input v-model.trim="form.email" type="email" class="field" required autocomplete="email"></label>
        <label>
          {{ $t('Password') }}
          <span class="password-field">
            <input v-model="form.password" :type="showPassword ? 'text' : 'password'" class="field" required :minlength="mode === 'register' ? 6 : 1" autocomplete="current-password">
            <button type="button" class="password-toggle" :aria-label="$t(showPassword ? 'Hide password' : 'Show password')" @click="showPassword = !showPassword">
              {{ $t(showPassword ? 'Hide' : 'Show') }}
            </button>
          </span>
        </label>
        <p v-if="error"   class="message error">{{ $t(error) }}</p>
        <p v-if="success" class="message">{{ $t(success) }}</p>
        <button class="btn" :disabled="auth.loading">
          {{ auth.loading ? $t('Please wait...') : $t(mode === 'login' ? 'Sign in' : 'Create account') }}
        </button>
      </form>
      <p class="switch">
        {{ $t(mode === 'login' ? 'New around here?' : 'Already have an account?') }}
        <button @click="mode = mode === 'login' ? 'register' : 'login'; error = ''; success = ''">
          {{ $t(mode === 'login' ? 'Create an account' : 'Sign in') }}
        </button>
      </p>
    </div>
  </div>
</template>
<style scoped>
.account-page{padding:64px 18px 90px;display:grid;place-items:center}.account-panel,.auth-card{width:min(680px,100%);background:#f7f5f0;padding:clamp(26px,5vw,48px)}.account-heading{display:flex;align-items:center;gap:18px;padding-bottom:30px;border-bottom:1px solid #deddd6}.avatar,.profile-image-preview{height:58px;width:58px;flex:none;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:#e8e5dc;color:#5e6650}.avatar img,.profile-image-preview img{height:100%;width:100%;object-fit:cover}.identity{min-width:0;flex:1}.identity h1{font-size:34px;font-weight:500;margin:6px 0}.identity p{font-size:12px;color:#777;margin:0;overflow-wrap:anywhere}.identity-actions{display:flex;flex-direction:column;align-items:flex-end;gap:10px}.role-badge{align-self:flex-end;border:1px solid #d5d3c9;padding:6px 10px;color:#5e6650;font-size:9px;letter-spacing:.08em;text-transform:uppercase}.edit-profile{display:flex;align-items:center;gap:6px;border:0;background:none;color:#5e6650;text-decoration:underline;font-size:10px;cursor:pointer}.section-heading{display:flex;justify-content:space-between;align-items:end;gap:16px;margin:29px 0 14px}.section-heading h2{font-size:25px;font-weight:500;margin:6px 0 0}.section-heading>p{max-width:220px;color:#777;font-size:10px;text-align:right;margin:0 0 3px}.account-links{border-top:1px solid #deddd6}.account-link{display:flex;align-items:center;gap:15px;padding:15px 4px;border-bottom:1px solid #deddd6;transition:background .15s}.account-link:hover{background:#efede6}.link-icon{height:36px;width:36px;flex:none;display:grid;place-items:center;background:#fff;color:#5e6650}.link-copy{display:flex;flex-direction:column;gap:4px;flex:1}.link-copy strong{font-size:12px;font-weight:500}.link-copy small{color:#777;font-size:10px}.link-arrow{color:#777}.account-footer{display:flex;align-items:center;justify-content:space-between;gap:14px;padding-top:24px}.account-footer p{margin:0;color:#777;font-size:10px;overflow-wrap:anywhere}.account-footer p strong{color:#34342e;font-weight:500}.sign-out{display:inline-flex;align-items:center;gap:8px;flex:none;font-size:9px}.profile-form label{display:block;margin:14px 0;font-size:10px;color:#777}.profile-form label small{font-weight:400}.profile-form .field{display:block;margin-top:6px;font-size:11px}.profile-form textarea{resize:vertical}.profile-image-preview{margin:0 auto 18px}.file-field{padding:10px!important;background:#fff}.form-hint{display:block;color:#777;font-size:9px;margin-top:-8px}.remove-image{margin:10px 0 0;border:0;background:none;color:#a34835;text-decoration:underline;font-size:10px;cursor:pointer}.profile-form .btn{width:100%;margin-top:10px}.profile-form .field:disabled{background:#f5f4f0;color:#888}.auth-card h1{font-size:37px;font-weight:500;margin:10px 0}.auth-card>p{font-size:11px}.auth-card form{margin-top:24px}.auth-card label{display:block;font-size:10px;color:#777;margin:16px 0}.auth-card input{margin-top:7px}.password-field{position:relative;display:block}.password-field input{padding-right:58px}.password-toggle{position:absolute;right:10px;top:50%;transform:translateY(-35%);border:0;background:none;color:#777;font-size:10px;text-decoration:underline;cursor:pointer}.auth-card .btn{width:100%;margin-top:8px}.switch{text-align:center;margin:20px 0 0!important}.switch button{border:0;background:none;text-decoration:underline;font-size:11px}.message{font-size:11px;color:#5e6650}.error{color:#a34835}
@media(max-width:520px){.account-page{padding:35px 14px 60px}.account-heading{gap:12px;flex-wrap:wrap}.avatar{height:48px;width:48px}.identity{min-width:calc(100% - 65px)}.identity h1{font-size:27px}.identity-actions{width:100%;flex-direction:row;justify-content:space-between;align-items:center}.role-badge{font-size:8px;padding:5px 7px}.section-heading{display:block}.section-heading>p{text-align:left;margin-top:8px}.account-footer{align-items:flex-start;flex-direction:column}.account-footer p{max-width:100%}}
</style>
