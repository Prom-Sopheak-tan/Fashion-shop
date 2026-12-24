<script setup>
import { onMounted, reactive, ref } from 'vue'
import { Plus, Trash2 } from 'lucide-vue-next'
import {
  createPromotion,
  deletePromotion,
  getPromotions,
  resolvePromotionImageUrl,
  updatePromotion,
} from '../../services/promotionService'

const KEY = 'maison-promotions'
const promotions = ref([])
const editingCode = ref('')
const form = reactive({
  code: '',
  discount: '',
  type: 'Percentage',
  active: true,
  banner_badge: '',
  banner_title: '',
  title_highlight: '',
  banner_subtitle: '',
  banner_image_url: '',
  cta_primary_text: 'Shop Now',
  cta_primary_link: '/shop',
  cta_secondary_text: '',
  cta_secondary_link: '/support',
  display_mode: 'slider',
  starts_at: '',
  ends_at: '',
})
const loading = ref(true)
const saving = ref(false)
const error = ref('')

function resetForm() {
  editingCode.value = ''
  Object.assign(form, {
    code: '',
    discount: '',
    type: 'Percentage',
    active: true,
    banner_badge: '',
    banner_title: '',
    title_highlight: '',
    banner_subtitle: '',
    banner_image_url: '',
    cta_primary_text: 'Shop Now',
    cta_primary_link: '/shop',
    cta_secondary_text: '',
    cta_secondary_link: '/support',
    display_mode: 'slider',
    starts_at: '',
    ends_at: '',
  })
}

function editPromotion(item) {
  editingCode.value = item.code
  Object.assign(form, {
    code: item.code,
    discount: item.discount,
    type: item.type,
    active: item.active,
    banner_badge: item.banner_badge || '',
    banner_title: item.banner_title || '',
    title_highlight: item.title_highlight || '',
    banner_subtitle: item.banner_subtitle || '',
    banner_image_url: item.banner_image_url || '',
    cta_primary_text: item.cta_primary_text || 'Shop Now',
    cta_primary_link: item.cta_primary_link || '/shop',
    cta_secondary_text: item.cta_secondary_text || '',
    cta_secondary_link: item.cta_secondary_link || '/support',
    display_mode: item.display_mode || 'slider',
    starts_at: item.starts_at || '',
    ends_at: item.ends_at || '',
  })
  error.value = ''
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function generatePromotionCode() {
  const titleSlug = form.banner_title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '0')
  return `PROMO-${titleSlug || 'OFFER'}-${suffix}`
}

async function loadPromotions() {
  loading.value = true
  error.value = ''
  try {
    const stored = localStorage.getItem(KEY)
    const legacyPromotions = stored === null ? [] : JSON.parse(stored)
    if (!Array.isArray(legacyPromotions)) throw new Error('Saved promo data is invalid.')

    const currentPromotions = await getPromotions()
    const knownCodes = new Set(currentPromotions.map((item) => item.code))
    for (const item of legacyPromotions) {
      const code = typeof item?.code === 'string' ? item.code.trim().replace(/\s+/g, ' ').toUpperCase() : ''
      if (!code) throw new Error('Saved promo data contains an invalid code.')
      if (knownCodes.has(code)) continue
      try {
        await createPromotion({
          code,
          discount: Number(item.discount),
          type: item.type,
          active: item.active !== false,
        })
      } catch (migrationError) {
        if (migrationError.response?.status !== 409) throw migrationError
      }
      knownCodes.add(code)
    }

    if (stored !== null) localStorage.removeItem(KEY)
    promotions.value = await getPromotions()
  } catch (loadError) {
    error.value = loadError.response?.data?.error || loadError.message || 'Could not load promotions.'
  } finally {
    loading.value = false
  }
}

async function save() {
  saving.value = true
  error.value = ''
  const payload = {
    ...form,
    code: editingCode.value ? form.code : generatePromotionCode(),
    discount: Number(form.discount),
    starts_at: form.starts_at || null,
    ends_at: form.ends_at || null,
  }
  try {
    if (editingCode.value) {
      const updatedPromotion = await updatePromotion(editingCode.value, payload)
      promotions.value = promotions.value.map((item) =>
        item.code === updatedPromotion.code ? updatedPromotion : item
      )
    } else {
      const createdPromotion = await createPromotion(payload)
      promotions.value = [createdPromotion, ...promotions.value]
    }
    resetForm()
  } catch (saveError) {
    error.value = saveError.response?.data?.error || saveError.message || 'Could not save promotions.'
  } finally {
    saving.value = false
  }
}

async function remove(code) {
  error.value = ''
  try {
    await deletePromotion(code)
    promotions.value = promotions.value.filter((item) => item.code !== code)
    if (editingCode.value === code) resetForm()
  } catch (deleteError) {
    error.value = deleteError.response?.data?.error || deleteError.message || 'Could not delete promotion.'
  }
}

onMounted(loadPromotions)
</script>

<template>
  <div>
    <div class="page-title">
      <div><h1 class="serif">{{ $t('Promotions') }}</h1></div>
    </div>
    <section class="promo-form">
      <span class="eyebrow">{{ $t(editingCode ? 'Edit promotion' : 'Create a promo code') }}</span>
      <p class="form-help">{{ $t('Active slider promotions need a title and image. Add multiple active slider promotions to create a carousel.') }}</p>
      <p class="code-help">{{ $t('Promo codes are generated automatically.') }}</p>
      <form @submit.prevent="save">
        <label>{{ $t('Discount') }}<input v-model.number="form.discount" class="field" type="number" min="0.01" :max="form.type === 'Percentage' ? 100 : undefined" step="0.01" required></label>
        <label>{{ $t('Type') }}<select v-model="form.type" class="field"><option value="Percentage">{{ $t('Percentage') }}</option><option value="Fixed amount">{{ $t('Fixed amount') }}</option></select></label>
        <label class="active-toggle"><input v-model="form.active" type="checkbox"> {{ $t('Active') }}</label>
        <label>{{ $t('Banner badge') }}<input v-model.trim="form.banner_badge" class="field" maxlength="100" placeholder="SPECIAL OFFER"></label>
        <label>{{ $t('Banner title') }}<input v-model.trim="form.banner_title" class="field" maxlength="200" :required="form.active"></label>
        <label>{{ $t('Highlighted title') }}<input v-model.trim="form.title_highlight" class="field" maxlength="200" placeholder="For Every Day"></label>
        <label>{{ $t('Banner subtitle') }}<textarea v-model.trim="form.banner_subtitle" class="field" rows="2" maxlength="500"></textarea></label>
        <label class="wide-field">{{ $t('Banner image URL or local path') }}<input v-model.trim="form.banner_image_url" class="field" type="text" placeholder="https://example.com/promotion.jpg" maxlength="2048" :required="form.active"></label>
        <img v-if="form.banner_image_url" class="banner-preview" :src="resolvePromotionImageUrl(form.banner_image_url)" :alt="form.banner_title || $t('Promotion image preview')">
        <label>{{ $t('Primary button text') }}<input v-model.trim="form.cta_primary_text" class="field" maxlength="80"></label>
        <label>{{ $t('Primary button link') }}<input v-model.trim="form.cta_primary_link" class="field" maxlength="255" placeholder="/shop"></label>
        <label>{{ $t('Secondary button text') }}<input v-model.trim="form.cta_secondary_text" class="field" maxlength="80"></label>
        <label>{{ $t('Secondary button link') }}<input v-model.trim="form.cta_secondary_link" class="field" maxlength="255" placeholder="/support"></label>
        <label>{{ $t('Display mode') }}<select v-model="form.display_mode" class="field"><option value="slider">{{ $t('Hero slider') }}</option><option value="below_hero">{{ $t('Below hero') }}</option><option value="hero">{{ $t('Hero banner') }}</option><option value="popup">{{ $t('Popup') }}</option><option value="top_bar">{{ $t('Top bar') }}</option></select></label>
        <label>{{ $t('Starts at (optional)') }}<input v-model="form.starts_at" class="field" type="datetime-local"></label>
        <label>{{ $t('Ends at (optional)') }}<input v-model="form.ends_at" class="field" type="datetime-local"></label>
        <div class="form-actions">
          <button class="btn" :disabled="saving"><Plus v-if="!editingCode" :size="14" /> {{ $t(saving ? 'Saving...' : editingCode ? 'Save changes' : 'Add promotion') }}</button>
          <button v-if="editingCode" type="button" class="cancel-button" :disabled="saving" @click="resetForm">{{ $t('Cancel') }}</button>
        </div>
      </form>
    </section>
    <p v-if="error" class="promo-error">{{ $t(error) }}</p>
    <h2 class="list-title serif">{{ $t('Your codes') }}</h2>
    <div v-if="loading" class="empty-admin">{{ $t('Loading...') }}</div>
    <div v-else-if="promotions.length" class="table-wrap">
      <table>
        <thead><tr><th>{{ $t('Code') }}</th><th>{{ $t('Discount') }}</th><th>{{ $t('Banner') }}</th><th>{{ $t('Display mode') }}</th><th>{{ $t('Status') }}</th><th></th></tr></thead>
        <tbody>
          <tr v-for="item in promotions" :key="item.code">
            <td><strong>{{ item.code }}</strong></td>
            <td>{{ item.discount }}{{ item.type === 'Percentage' ? '%' : '$' }} {{ $t('off') }}</td>
            <td>{{ item.banner_title || $t('Promo code only') }}</td>
            <td>{{ item.banner_image_url ? $t(item.display_mode === 'top_bar' ? 'Top bar' : item.display_mode === 'popup' ? 'Popup' : item.display_mode === 'below_hero' ? 'Below hero' : item.display_mode === 'slider' ? 'Hero slider' : 'Hero banner') : '—' }}</td>
            <td><span class="pill">{{ $t(item.active ? 'Active' : 'Paused') }}</span></td>
            <td class="actions">
              <button class="edit-button" @click="editPromotion(item)">{{ $t('Edit') }}</button>
              <button class="delete" :aria-label="$t('Delete promotion')" @click="remove(item.code)"><Trash2 :size="15" /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty-admin">{{ $t('No promo codes yet. Create a little something for your customers.') }}</div>
  </div>
</template>

<style scoped>
.page-title{margin-bottom:25px}.page-title h1{font-size:36px;font-weight:500;margin:7px 0}.promo-form{background:white;border:1px solid #ebeae5;padding:20px}.form-help{font-size:11px;color:#777;margin:8px 0 8px}.code-help{font-size:10px;color:#9c5538;margin:0 0 16px}.promo-form form{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:end;gap:12px}.promo-form label{font-size:10px;color:#777}.promo-form .field{display:block;width:100%;margin-top:6px;font-size:11px}.promo-form textarea{resize:vertical}.active-toggle{display:flex;align-items:center;gap:8px;min-height:36px}.form-actions{display:flex;align-items:center;gap:12px}.promo-form .btn{font-size:9px}.cancel-button,.edit-button{border:0;background:none;color:#555;font-size:10px;cursor:pointer}.wide-field{grid-column:span 2}.banner-preview{grid-column:span 2;width:100%;max-height:220px;object-fit:cover;background:#f7f5f0}.list-title{font-size:24px;font-weight:500;margin:30px 0 14px}.delete{border:0;background:none;color:#a34835;cursor:pointer}.actions{white-space:nowrap}.empty-admin{background:white;padding:24px;color:#777;font-size:11px}.promo-error{color:#a34835;font-size:11px;margin:12px 0}
@media(max-width:900px){.promo-form form{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:520px){.promo-form form{grid-template-columns:1fr}.wide-field,.banner-preview{grid-column:auto}.form-actions{grid-column:1}}
</style>
