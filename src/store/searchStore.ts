import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SearchState {
  searchQuery: string;
  isGlobalSearch: boolean;
  setSearchQuery: (q: string) => void;
  setGlobalSearch: (isGlobal: boolean) => void;
  resetSearch: () => void;
}

export const useSearchStore = create<SearchState>()(
  persist(
    (set) => ({
      searchQuery: '',
      isGlobalSearch: false,
      setSearchQuery: (q) => {
        console.log("SearchStore: Setting query to", q);
        set({ searchQuery: q })
      },
      setGlobalSearch: (isGlobal) => {
        console.log("SearchStore: Setting global search to", isGlobal);
        set({ isGlobalSearch: isGlobal })
      },
      resetSearch: () => {
        console.log("SearchStore: Resetting search");
        set({ searchQuery: '', isGlobalSearch: false })
      },
    }),
    {
      name: 'venn-search-store',
      version: 1,
      // Only store in localStorage, not in URL
      partialize: (state) => ({
        // Don't persist the searchQuery, only the isGlobalSearch preference
        isGlobalSearch: state.isGlobalSearch,
      }),
      onRehydrateStorage: () => {
        return (state) => {
          if (!state) {
            console.log('Search store failed to rehydrate');
            return;
          }
          
          console.log('Search store rehydrated:', state);
          
          // On page load, sync with URL params if they exist
          if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const q = params.get('q');
            const global = params.get('global') === 'true';
            
            if (q !== null) {
              state.setSearchQuery(q);
            }
            
            if (params.has('global')) {
              state.setGlobalSearch(global);
            }
          }
        };
      }
    }
  )
); 