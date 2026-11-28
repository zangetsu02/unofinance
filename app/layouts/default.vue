<template>
  <div class="grid h-screen grid-cols-[232px_1fr] bg-bg text-[13px] leading-[1.45] text-text">
    <AppSidebar />
    <main class="overflow-auto">
      <slot />
    </main>
  </div>
</template>
