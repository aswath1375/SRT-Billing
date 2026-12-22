import { Vegetable } from './api';

export function searchVegetables(vegetables: Vegetable[], query: string): Vegetable[] {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return vegetables;
  return vegetables.filter((vegetable) =>
    vegetable.name_ta.toLocaleLowerCase().includes(term) ||
    vegetable.name_en.toLocaleLowerCase().includes(term));
}
