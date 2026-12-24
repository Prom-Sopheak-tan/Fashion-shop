<script setup>
import { Moon, Sun } from 'lucide-vue-next'
import { language, theme, translate } from '../../localization'
</script>
<template>
  <div class="preference-controls">
    <label class="language-choice">
      <span class="sr-only">{{ translate('Language') }}</span>
      <select v-model="language" :aria-label="translate('Language')">
        <option value="en">EN</option>
        <option value="km">ខ្មែរ</option>
      </select>
    </label>
    <button
      class="theme-toggle"
      type="button"
      :aria-label="translate(theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')"
      :title="translate(theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')"
      @click="theme = theme === 'dark' ? 'light' : 'dark'"
    >
      <Sun v-if="theme === 'dark'" :size="16" />
      <Moon v-else :size="16" />
      <span>{{ translate(theme === 'dark' ? 'Dark' : 'Light') }}</span>
    </button>
  </div>
</template>
<style scoped>
.preference-controls{display:flex;align-items:center;gap:8px;white-space:nowrap}
.language-choice select,.theme-toggle{height:34px;border:0;background:transparent;color:#25251f;font-size:12px}
.language-choice select{padding:0 3px;cursor:pointer}
.theme-toggle{display:flex;align-items:center;gap:5px;padding:0 8px;cursor:pointer}
.language-choice select:focus-visible,.theme-toggle:focus-visible{outline:2px solid currentColor;outline-offset:3px}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
</style>
