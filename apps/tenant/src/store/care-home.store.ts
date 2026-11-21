import { OPTIONS_QUERY } from '@growthplug-care/shared-services';
import { create } from 'zustand';
import { CARE_HOME_STORAGE_KEY } from '../constants/storage';
import type { CareHomeContextState } from '../interfaces/auth.interface';
import { services } from '../lib/api';

function stored(): string {
  try {
    return window.localStorage.getItem(CARE_HOME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export const useCareHomeStore = create<CareHomeContextState>((set, get) => ({
  careHomeId: '',
  homes: [],
  loaded: false,

  setCareHomeId(id) {
    try {
      window.localStorage.setItem(CARE_HOME_STORAGE_KEY, id);
    } catch {
      /* the choice just won't persist */
    }
    set({ careHomeId: id });
  },

  async loadHomes() {
    try {
      const { data } = await services.careHomes.list(OPTIONS_QUERY);
      const remembered = stored();
      // A remembered home the user can no longer see falls back to "all".
      const careHomeId = data.some((home) => home.id === remembered) ? remembered : data.length === 1 ? data[0].id : '';
      set({ homes: data, careHomeId, loaded: true });
    } catch {
      set({ homes: [], loaded: true, careHomeId: get().careHomeId });
    }
  },
}));
