import type { AtlasView } from './store';

export const VIEWS: Array<{ id: AtlasView; label: string; hint: string; icon: string }> = [
  { id: 'galaxy', label: 'Galaxy', hint: 'Every file as a star, wired by imports', icon: '✶' },
  { id: 'tree', label: 'Tree', hint: 'The folder hierarchy as a 3D tree', icon: '▤' },
  { id: 'flow', label: 'Flow', hint: 'How data moves through the layers', icon: '▥' },
];

export const MOBILE_MAP_VIEWS = VIEWS.filter((v) => v.id !== 'tree');