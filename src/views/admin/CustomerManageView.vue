<script setup>
import { ref, onMounted } from 'vue'
import { getCustomers } from '../../services/adminService'
import { language } from '../../localization'

const customers = ref([])
onMounted(async () => { customers.value = await getCustomers() })
</script>
<template>
  <div>
    <div class="page-title"><div><h1 class="serif">{{ $t('Customers') }}</h1></div><span class="count">{{ customers.length }} {{ $t('customers') }}</span></div>
    <div v-if="customers.length" class="table-wrap">
      <table><thead><tr><th>{{ $t('Customer') }}</th><th>{{ $t('Phone') }}</th><th>{{ $t('Address') }}</th><th>{{ $t('Joined') }}</th><th>{{ $t('Status') }}</th></tr></thead>
        <tbody>
          <tr v-for="customer in customers" :key="customer.id">
            <td>{{ customer.name }}<small>{{ customer.email }}</small></td>
            <td>{{ customer.phone || '—' }}</td>
            <td>{{ customer.address || '—' }}</td>
            <td>{{ new Date(customer.created_at).toLocaleDateString(language === 'km' ? 'km-KH' : 'en-US') }}</td>
            <td><span class="pill">{{ $t('Active') }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty-admin"><h2 class="serif">{{ $t('Your community is growing.') }}</h2><p>{{ $t('Customer details will appear here after the first registration.') }}</p></div>
  </div>
</template>
<style scoped>
.page-title{display:flex;justify-content:space-between;align-items:end;margin-bottom:25px}.page-title h1{font-size:36px;font-weight:500;margin:7px 0}.count{font-size:10px;color:#777}td small{display:block;color:#888;font-size:9px;margin-top:4px}.empty-admin{text-align:center;background:white;padding:55px 15px;border:1px solid #ebeae5}.empty-admin h2{font-weight:500;font-size:24px}.empty-admin p{font-size:11px;color:#777}
</style>
