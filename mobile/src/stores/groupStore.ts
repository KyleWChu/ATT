/**
 * Group Store (Zustand)
 *
 * Global state management for groups.
 *
 * TODO: Implement in Task #45
 */

import { create } from 'zustand';
import { Group } from '../types';

interface GroupState {
  groups: Group[];
  currentGroup: Group | null;
  setGroups: (groups: Group[]) => void;
  setCurrentGroup: (group: Group | null) => void;
  addGroup: (group: Group) => void;
}

export const useGroupStore = create<GroupState>((set) => ({
  groups: [],
  currentGroup: null,
  setGroups: (groups) => set({ groups }),
  setCurrentGroup: (group) => set({ currentGroup: group }),
  addGroup: (group) => set((state) => ({ groups: [...state.groups, group] })),
}));
