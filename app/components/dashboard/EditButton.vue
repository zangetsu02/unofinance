<script setup lang="ts">
const editing = defineModel<boolean>({ required: true })
</script>

<template>
  <button
    type="button"
    :aria-pressed="editing"
    class="ml-auto rounded-md border border-line px-2.5 py-1 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-acc aria-pressed:border-line-strong aria-pressed:bg-hover"
    @click="editing = !editing"
  >
    Widget
  </button>
</template>
