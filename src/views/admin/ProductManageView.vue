<script setup>
import { computed, ref, onMounted } from 'vue'
import { Plus, Search, Trash2 } from 'lucide-vue-next'
import Modal from '../../components/common/Modal.vue'
import { getProducts, createProduct, updateProduct, deleteProduct } from '../../services/productService'
import { imageUrl } from '../../data/products'
import { getCompareAtPrice, getDiscountPercent, getExactDiscountPercent } from '../../utils/productPricing'
import { translate } from '../../localization'

const products  = ref([])
const search    = ref('')
const modalOpen = ref(false)
const editing   = ref('')
const saving    = ref(false)
const error     = ref('')
const discountPercent = ref('')
const form      = ref(blank())

const filtered = computed(() =>
  products.value.filter((p) => p.name.toLowerCase().includes(search.value.toLowerCase()))
)

function blank() {
  return { name: '', category: 'Clothing', price: 0, compare_at_price: null, is_on_sale: false, color: '', stock: 0, image: imageUrl('photo-1598554747436-c9293d6a588f'), sizes: ['S', 'M', 'L'], description: '' }
}

function open(product) {
  editing.value  = product?.id || ''
  form.value     = product
    ? {
        ...product,
        compare_at_price: product.compare_at_price ?? product.compare_at ?? null,
        is_on_sale: Boolean(product.is_on_sale),
        image: imageUrl(product.image),
        sizes: [...product.sizes],
      }
    : blank()
  discountPercent.value = product && getExactDiscountPercent(product) !== null
    ? getExactDiscountPercent(product).toFixed(2)
    : ''
  error.value = ''
  modalOpen.value= true
}

function applyDiscountPercentage() {
  if (discountPercent.value === '') return
  const compareAt = Number(form.value.compare_at_price)
  const percentage = Number(discountPercent.value)
  if (!Number.isFinite(compareAt) || compareAt <= 0 ||
      !Number.isFinite(percentage) || percentage < 0 || percentage >= 100) return
  form.value.price = Number((compareAt * (1 - percentage / 100)).toFixed(2))
  form.value.is_on_sale = percentage > 0
}

async function save() {
  saving.value = true
  error.value = ''
  try {
    const payload = {
      ...form.value,
      id: editing.value || `p-${Date.now()}`,
      price: Number(form.value.price),
      compare_at_price: form.value.compare_at_price === '' || form.value.compare_at_price == null
        ? null
        : Number(form.value.compare_at_price),
      is_on_sale: Boolean(form.value.is_on_sale),
      stock: Number(form.value.stock),
    }
    if (editing.value) {
      const updated = await updateProduct(editing.value, payload)
      products.value = products.value.map((p) => p.id === editing.value ? updated : p)
    } else {
      const created = await createProduct(payload)
      products.value = [created, ...products.value]
    }
    modalOpen.value = false
  } catch (saveError) {
    error.value = saveError.response?.data?.error || saveError.message || 'Could not save product.'
  } finally {
    saving.value = false
  }
}

async function remove(product) {
  if (!window.confirm(`${translate('Remove product')} "${product.name}"?`)) return
  error.value = ''
  try {
    await deleteProduct(product.id)
    products.value = products.value.filter((p) => p.id !== product.id)
  } catch (deleteError) {
    error.value = deleteError.response?.data?.error || deleteError.message || 'Could not delete product.'
  }
}

onMounted(async () => { products.value = await getProducts() })
</script>
<template>
  <div class="manage">
    <div class="page-title"><div><h1 class="serif">{{ $t('Products') }}</h1></div><button class="btn" @click="open()"><Plus :size="15" /> {{ $t('Add product') }}</button></div>
    <div class="toolbar"><label><Search :size="15" /><input v-model="search" :placeholder="$t('Search products')"></label><span>{{ filtered.length }} {{ $t('products') }}</span></div>
    <div class="table-wrap">
      <table><thead><tr><th>{{ $t('Product') }}</th><th>{{ $t('Category') }}</th><th>{{ $t('Price') }}</th><th>{{ $t('Stock') }}</th><th>{{ $t('Status') }}</th><th>{{ $t('Actions') }}</th></tr></thead>
        <tbody>
          <tr v-for="product in filtered" :key="product.id">
            <td><button class="product-name" @click="open(product)">{{ product.name }}</button></td>
            <td>{{ $t(product.category) }}</td>
            <td class="price-cell">
              <span>${{ Number(product.price).toFixed(2) }}</span>
              <del v-if="getCompareAtPrice(product) !== null">${{ getCompareAtPrice(product).toFixed(2) }}</del>
              <small v-if="getCompareAtPrice(product) !== null">{{ getDiscountPercent(product) }}% OFF</small>
            </td>
            <td>{{ product.stock }}</td>
            <td><span class="pill" :class="{ low: product.stock < 5 }">{{ $t(product.stock ? 'Active' : 'Out of stock') }}</span></td>
            <td><button class="action" @click="open(product)">{{ $t('Edit') }}</button><button class="action delete" :aria-label="$t('Delete product')" @click="remove(product)"><Trash2 :size="13" /></button></td>
          </tr>
        </tbody>
      </table>
    </div>
    <Modal v-model="modalOpen" :title="$t(editing ? 'Edit product' : 'Add a product')">
      <form class="product-form" @submit.prevent="save">
        <label>{{ $t('Product name') }}<input v-model.trim="form.name" class="field" required></label>
        <div class="two">
          <label>{{ $t('Category') }}<select v-model="form.category" class="field"><option value="Clothing">{{ $t('Clothing') }}</option><option value="Accessories">{{ $t('Accessories') }}</option><option value="Home">{{ $t('Home') }}</option></select></label>
          <label>{{ $t('Color') }}<input v-model.trim="form.color" class="field" required></label>
        </div>
        <div class="two">
          <label>{{ $t('Price (USD)') }}<input v-model.number="form.price" class="field" type="number" min="0" step=".01" required></label>
          <label>{{ $t('Stock') }}<input v-model.number="form.stock" class="field" type="number" min="0" required></label>
        </div>
        <div class="two">
          <label>{{ $t('Original / Compare-at Price (USD)') }}<input v-model.number="form.compare_at_price" class="field" type="number" min="0.01" step=".01"></label>
          <label>{{ $t('Discount % (optional)') }}<input v-model.number="discountPercent" class="field" type="number" min="0" max="99.99" step=".01" @input="applyDiscountPercentage"></label>
        </div>
        <label class="sale-toggle"><input v-model="form.is_on_sale" type="checkbox"> {{ $t('Enable sale price') }}</label>
        <p v-if="error" class="form-error">{{ $t(error) }}</p>
        <label>{{ $t('Image URL') }}<input v-model.trim="form.image" class="field" type="url" placeholder="https://example.com/image.jpg" required></label>
        <img v-if="form.image" class="image-preview" :src="form.image" :alt="$t('Product image preview')">
        <label>{{ $t('Description') }}<textarea v-model.trim="form.description" class="field" rows="3"></textarea></label>
        <button class="btn" :disabled="saving">{{ saving ? $t('Saving...') : $t('Save product') }}</button>
      </form>
    </Modal>
  </div>
</template>
<style scoped>
.page-title{display:flex;justify-content:space-between;align-items:end;margin-bottom:23px}.page-title h1{font-size:36px;font-weight:500;margin:7px 0}.page-title .btn{font-size:9px}.toolbar{display:flex;justify-content:space-between;align-items:center;margin-bottom:15px}.toolbar label{display:flex;align-items:center;gap:9px;background:white;border:1px solid #e8e7e1;padding:10px;width:min(330px,70%)}.toolbar input{border:0;outline:0;font-size:11px;width:100%}.toolbar>span{font-size:10px;color:#777}.product-name{background:none;border:0;padding:0;text-align:left;font-size:12px}.action{border:0;background:none;text-decoration:underline;font-size:10px;margin-right:10px}.delete{color:#a34835;display:inline-flex}.pill.low{background:#f5eae5;color:#a34835}.price-cell{white-space:nowrap}.price-cell del{margin-left:7px;color:#999}.price-cell small{display:block;color:#a34835;font-size:9px}.product-form label{display:block;font-size:10px;color:#777;margin:13px 0}.product-form .field{margin-top:6px;font-size:11px}.sale-toggle{display:flex!important;align-items:center;gap:8px}.form-error{color:#a34835;font-size:11px}.image-preview{display:block;width:100%;max-height:180px;object-fit:contain;background:#f7f5f0;margin:8px 0 14px}.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.product-form .btn{width:100%;margin-top:10px}
</style>
