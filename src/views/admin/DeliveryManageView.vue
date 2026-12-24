<script setup>
import { onMounted, reactive, ref } from 'vue'
import {
  createDeliveryRule,
  deleteDeliveryRule,
  getAdminDeliverySettings,
  savePaymentMethods,
  updateDeliveryRule,
} from '../../services/deliveryService'

const paymentMethods = ref([])
const rules = ref([])
const loading = ref(true)
const loadError = ref('')
const error = ref('')
const success = ref('')
const savingMethods = ref(false)
const savingRuleId = ref(null)
const creatingRule = ref(false)
const newRule = reactive({
  min_qty: 1,
  max_qty: null,
  standard_fee: 0,
  express_fee: 0,
  is_active: true,
})

onMounted(loadSettings)

async function loadSettings() {
  loading.value = true
  loadError.value = ''
  try {
    const settings = await getAdminDeliverySettings()
    paymentMethods.value = settings.paymentMethods
    rules.value = settings.rules
  } catch (requestError) {
    loadError.value = requestError.response?.data?.error || 'Could not load delivery settings.'
  } finally {
    loading.value = false
  }
}

function getRulePayload(rule) {
  return {
    min_qty: Number(rule.min_qty),
    max_qty: rule.max_qty === '' || rule.max_qty == null ? null : Number(rule.max_qty),
    standard_fee: Number(rule.standard_fee),
    express_fee: Number(rule.express_fee),
    is_active: Boolean(rule.is_active),
  }
}

async function persistPaymentMethods() {
  error.value = ''
  success.value = ''
  savingMethods.value = true
  try {
    paymentMethods.value = await savePaymentMethods(paymentMethods.value)
    success.value = 'Payment methods saved.'
  } catch (requestError) {
    error.value = requestError.response?.data?.error || 'Could not save payment methods.'
  } finally {
    savingMethods.value = false
  }
}

async function saveRule(rule) {
  error.value = ''
  success.value = ''
  savingRuleId.value = rule.id
  try {
    const savedRule = await updateDeliveryRule(rule.id, getRulePayload(rule))
    const index = rules.value.findIndex((entry) => entry.id === savedRule.id)
    if (index !== -1) rules.value[index] = savedRule
    success.value = 'Delivery rule saved.'
  } catch (requestError) {
    error.value = requestError.response?.data?.error || 'Could not save delivery rule.'
  } finally {
    savingRuleId.value = null
  }
}

async function addRule() {
  error.value = ''
  success.value = ''
  creatingRule.value = true
  try {
    const savedRule = await createDeliveryRule(getRulePayload(newRule))
    rules.value.push(savedRule)
    rules.value.sort((first, second) => first.min_qty - second.min_qty)
    Object.assign(newRule, {
      min_qty: 1,
      max_qty: null,
      standard_fee: 0,
      express_fee: 0,
      is_active: true,
    })
    success.value = 'Delivery rule added.'
  } catch (requestError) {
    error.value = requestError.response?.data?.error || 'Could not add delivery rule.'
  } finally {
    creatingRule.value = false
  }
}

async function removeRule(id, confirmationMessage) {
  if (!window.confirm(confirmationMessage)) return
  error.value = ''
  success.value = ''
  try {
    await deleteDeliveryRule(id)
    rules.value = rules.value.filter((rule) => rule.id !== id)
    success.value = 'Delivery rule deleted.'
  } catch (requestError) {
    error.value = requestError.response?.data?.error || 'Could not delete delivery rule.'
  }
}
</script>

<template>
  <div>
    <div class="page-title">
      <div>
        <h1 class="serif">{{ $t('Payment & Delivery') }}</h1>
      </div>
    </div>

    <p v-if="loading" class="state">{{ $t('Loading delivery settings...') }}</p>
    <p v-else-if="loadError" class="error" role="alert">{{ $t(loadError) }}</p>
    <template v-else>
      <p v-if="error" class="error" role="alert">{{ $t(error) }}</p>
      <p v-if="success" class="success" role="status">{{ $t(success) }}</p>

      <section class="delivery-panel">
        <span class="eyebrow">{{ $t('Payment methods') }}</span>
        <p>{{ $t('Choose the payment methods available at checkout.') }}</p>
        <div class="payment-options">
          <label v-for="method in paymentMethods" :key="method.id">
            <input
              v-model="method.enabled"
              type="checkbox"
              :disabled="savingMethods || (method.enabled && paymentMethods.filter((item) => item.enabled).length === 1)"
              @change="persistPaymentMethods"
            >
            <span>{{ $t(method.name) }}</span>
          </label>
        </div>
      </section>

      <section class="delivery-panel">
        <span class="eyebrow">{{ $t('Delivery pricing rules') }}</span>
        <p>{{ $t('Set non-overlapping quantity ranges and fees. Leave maximum quantity empty for an open-ended range.') }}</p>

        <form class="rule-form" @submit.prevent="addRule">
          <label>
            {{ $t('Minimum quantity') }}
            <input v-model.number="newRule.min_qty" class="field" type="number" min="1" max="2147483647" step="1" required>
          </label>
          <label>
            {{ $t('Maximum quantity') }}
            <input v-model.number="newRule.max_qty" class="field" type="number" :min="newRule.min_qty" max="2147483647" step="1" :placeholder="$t('No maximum')">
          </label>
          <label>
            {{ $t('Standard fee') }}
            <input v-model.number="newRule.standard_fee" class="field" type="number" min="0" step="0.01" required>
          </label>
          <label>
            {{ $t('Express fee') }}
            <input v-model.number="newRule.express_fee" class="field" type="number" min="0" step="0.01" required>
          </label>
          <label class="active-field">
            <input v-model="newRule.is_active" type="checkbox">
            {{ $t('Active') }}
          </label>
          <button class="btn" type="submit" :disabled="creatingRule">
            {{ creatingRule ? $t('Saving...') : `+ ${$t('Add rule')}` }}
          </button>
        </form>

        <div v-if="!rules.length" class="state">{{ $t('No delivery rules configured.') }}</div>
        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{{ $t('Minimum quantity') }}</th>
                <th>{{ $t('Maximum quantity') }}</th>
                <th>{{ $t('Standard fee') }}</th>
                <th>{{ $t('Express fee') }}</th>
                <th>{{ $t('Active') }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="rule in rules" :key="rule.id">
                <td><input v-model.number="rule.min_qty" class="field rule-input" type="number" min="1" max="2147483647" step="1"></td>
                <td><input v-model.number="rule.max_qty" class="field rule-input" type="number" :min="rule.min_qty" max="2147483647" step="1" :placeholder="$t('No maximum')"></td>
                <td><input v-model.number="rule.standard_fee" class="field rule-input" type="number" min="0" step="0.01"></td>
                <td><input v-model.number="rule.express_fee" class="field rule-input" type="number" min="0" step="0.01"></td>
                <td><input v-model="rule.is_active" type="checkbox"></td>
                <td class="actions">
                  <button class="save-button" :disabled="savingRuleId === rule.id" @click="saveRule(rule)">
                    {{ savingRuleId === rule.id ? $t('Saving...') : $t('Save') }}
                  </button>
                  <button class="delete-button" @click="removeRule(rule.id, $t('Delete this delivery rule?'))">{{ $t('Delete') }}</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.page-title{margin-bottom:25px}.page-title h1{font-size:36px;font-weight:500;margin:7px 0}
.delivery-panel{background:white;border:1px solid #ebeae5;padding:20px;margin-bottom:20px}
.delivery-panel>p{font-size:11px;color:#777}.payment-options{display:flex;flex-wrap:wrap;gap:12px}
.payment-options label{display:flex;align-items:center;gap:8px;border:1px solid #e5e4de;padding:12px;font-size:11px}
.payment-options input,.active-field input,.table-wrap input[type=checkbox]{accent-color:#5e6650}
.rule-form{display:grid;grid-template-columns:repeat(4,minmax(110px,1fr)) auto auto;gap:12px;align-items:end;margin:18px 0 24px}
.rule-form label{display:flex;flex-direction:column;gap:6px;font-size:10px;color:#777}
.rule-form .field,.rule-input{font-size:11px;min-width:80px}.rule-form .btn{font-size:10px;white-space:nowrap}
.rule-form .active-field{flex-direction:row;align-items:center;white-space:nowrap}
.table-wrap{overflow-x:auto}.table-wrap table{width:100%;border-collapse:collapse}
.table-wrap th,.table-wrap td{padding:10px 8px;border-bottom:1px solid #ebeae5;text-align:left;font-size:10px}
.table-wrap th{color:#777;font-weight:500}.rule-input{width:100%;max-width:125px}
.actions{white-space:nowrap}.save-button,.delete-button{border:0;background:none;text-decoration:underline;font-size:10px;cursor:pointer;margin-right:8px}
.save-button{color:#53634a}.delete-button{color:#a34835}.save-button:disabled{opacity:.5;cursor:wait}
.error{color:#a34835;font-size:11px}.success{color:#4f6848;font-size:11px}.state{color:#777;font-size:11px;padding:12px 0}
@media(max-width:850px){.rule-form{grid-template-columns:1fr 1fr}.rule-form .btn{grid-column:span 2}}
</style>
