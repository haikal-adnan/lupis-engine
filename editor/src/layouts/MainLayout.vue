<script setup>
import { ref, computed, watch } from 'vue'; 
import { useRoute, useRouter } from 'vue-router';
import { 
  Search, BookOpen, LayoutDashboard, Sun, Moon, Menu, X, Github 
} from 'lucide-vue-next';
import { useTheme } from '@composables/composables.js';
import { GITHUB_URL, ENGINE_VERSION } from '@utils/constanta.js';

const route = useRoute();
const router = useRouter();
const { isDark, toggleTheme } = useTheme();

const isMobileMenuOpen = ref(false);
const isMobileSearchOpen = ref(false);
const searchQuery = ref('');

const isDocsPage = computed(() => route.name === 'Docs');

const searchPlaceholder = computed(() => {
  switch (route.name) {
    case 'Docs': return 'Search documentation...';
    case 'Dashboard': return 'Search your projects...';
    default: return 'Search...';
  }
});

const toggleMobileMenu = () => {
  isMobileMenuOpen.value = !isMobileMenuOpen.value;
  if (isMobileMenuOpen.value) isMobileSearchOpen.value = false;
};

const toggleMobileSearch = () => {
  isMobileSearchOpen.value = !isMobileSearchOpen.value;
  if (isMobileSearchOpen.value) isMobileMenuOpen.value = false;
};

watch(() => route.fullPath, () => {
  isMobileMenuOpen.value = false;
  isMobileSearchOpen.value = false;
  searchQuery.value = ''; 
});
</script>

<template>
  <div class="min-h-screen bg-background text-foreground font-sans flex flex-col selection:bg-cyan-500/30">
    <header class="h-14 md:h-16 border-b border-border sticky top-0 bg-background z-50 px-3 sm:px-4 lg:px-6">
      <div class="max-w-[1400px] mx-auto w-full h-full flex items-center justify-between gap-2 sm:gap-4">
        
        <div @click="router.push('/dashboard')" class="flex items-center gap-2 sm:gap-2.5 cursor-pointer min-w-fit shrink-0 group">
          <img :src="'/assets/logo.svg'" alt="Lupis Engine Logo" class="w-7 h-7 sm:w-8 sm:h-8 object-contain" />
          <span class="font-bold tracking-tight text-base sm:text-lg">Lupis Engine</span>
          <span v-if="isDocsPage" class="hidden lg:inline-flex text-[10px] text-cyan-500 px-1.5 py-0.5 rounded font-bold border border-cyan-500 ml-1">v{{ ENGINE_VERSION }}</span>
        </div>

        <div class="flex-1 max-w-xl hidden md:block">
          <div class="relative group flex items-center w-full transition-all duration-200 border rounded-lg bg-muted/40 focus-within:bg-background focus-within:border-cyan-500 focus-within:ring-1 focus-within:ring-cyan-500 border-border h-9">
            <div class="flex items-center justify-center pl-3 pr-2 text-muted-foreground">
              <Search class="w-4 h-4" />
            </div>
            
            <input 
              v-model="searchQuery"
              type="text" 
              :placeholder="searchPlaceholder" 
              class="w-full h-full bg-transparent border-none outline-none text-sm text-foreground placeholder:text-muted-foreground focus:ring-0 px-1"
            />
          </div>
        </div>

        <nav class="flex items-center gap-3 sm:gap-5 ml-auto">
          <router-link to="/dashboard" class="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors hidden md:flex" active-class="text-foreground">
            <LayoutDashboard class="w-4 h-4" /> Dashboard
          </router-link>

          <router-link to="/docs" class="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors hidden md:flex" active-class="text-foreground">
            <BookOpen class="w-4 h-4" /> Documentation
          </router-link>

          <a 
            :href="GITHUB_URL" 
            target="_blank" 
            rel="noopener noreferrer" 
            data-testid="topbar-github-link"
            class="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors hidden md:flex"
            title="GitHub Repository"
          >
            <Github class="w-4 h-4" /> GitHub
          </a>

          <button 
            type="button"
            @click="toggleTheme" 
            class="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors focus:outline-none flex items-center justify-center cursor-pointer"
            :title="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
            :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
          >
            <Sun v-if="isDark" class="w-4 h-4 text-amber-500 hover:text-amber-400 transition-colors" />
            <Moon v-else class="w-4 h-4 text-slate-700 hover:text-slate-900 dark:text-slate-300 transition-colors" />
          </button>

          <button
            type="button"
            data-testid="mobile-search-toggle"
            aria-label="Search"
            class="md:hidden p-2 rounded-lg text-muted-foreground hover:text-foreground transition-colors focus:outline-none cursor-pointer"
            :class="{ 'bg-muted text-foreground': isMobileSearchOpen || searchQuery }"
            @click="toggleMobileSearch"
          >
            <Search class="w-4 h-4" />
          </button>

          <button @click="toggleMobileMenu" class="md:hidden p-2 text-muted-foreground hover:text-foreground transition-colors focus:outline-none cursor-pointer" aria-label="Menu">
            <Menu v-if="!isMobileMenuOpen" class="w-5 h-5" />
            <X v-else class="w-5 h-5" />
          </button>
        </nav>
      </div>

      <div
        v-if="isMobileSearchOpen"
        class="md:hidden absolute top-14 left-0 w-full bg-background border-b border-border px-3 py-2 z-40"
        data-testid="mobile-search-bar"
      >
        <div class="relative flex items-center w-full border rounded-lg bg-muted/40 focus-within:bg-background focus-within:border-ring border-border h-9">
          <Search class="w-4 h-4 text-muted-foreground ml-2.5 shrink-0" />
          <input
            v-model="searchQuery"
            type="text"
            :placeholder="searchPlaceholder"
            class="w-full h-full bg-transparent border-none outline-none text-sm text-foreground placeholder:text-muted-foreground px-2"
          />
          <button
            v-if="searchQuery"
            type="button"
            aria-label="Clear search"
            class="p-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
            @click="searchQuery = ''"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <transition 
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="transform -translate-y-4 opacity-0"
        enter-to-class="transform translate-y-0 opacity-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="transform translate-y-0 opacity-100"
        leave-to-class="transform -translate-y-4 opacity-0"
      >
        <div v-if="isMobileMenuOpen" class="absolute top-14 left-0 w-full bg-background border-b border-border shadow-lg p-4 flex flex-col gap-3 md:hidden z-40">
          <router-link to="/dashboard" class="flex items-center gap-2 text-base font-medium text-foreground py-2 border-b border-border">
            <LayoutDashboard class="w-5 h-5 text-muted-foreground" /> Dashboard
          </router-link>
          
          <router-link to="/docs" class="flex items-center gap-2 text-base font-medium text-foreground py-2 border-b border-border">
            <BookOpen class="w-5 h-5 text-muted-foreground" /> Documentation
          </router-link>

          <a 
            :href="GITHUB_URL" 
            target="_blank" 
            rel="noopener noreferrer" 
            data-testid="mobile-github-link"
            class="flex items-center gap-2 text-base font-medium text-foreground py-2"
          >
            <Github class="w-5 h-5 text-muted-foreground" /> GitHub
          </a>
        </div>
      </transition>
    </header>

    <main class="flex-1">
      <router-view :search-query="searchQuery" />
    </main>
  </div>
</template>
