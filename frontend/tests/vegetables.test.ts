import { describe, expect, it } from 'vitest';
import { searchVegetables } from '../src/lib/vegetables';
import { Vegetable } from '../src/lib/api';

const vegetables: Vegetable[] = [
  { id: 1, name_ta: 'தக்காளி', name_en: 'Tomato' },
  { id: 2, name_ta: 'வெங்காயம்', name_en: 'Onion' },
];

describe('vegetable search', () => {
  it('matches either Tamil or English names case-insensitively', () => {
    expect(searchVegetables(vegetables, 'TOM').map((v) => v.id)).toEqual([1]);
    expect(searchVegetables(vegetables, 'வெங்கா').map((v) => v.id)).toEqual([2]);
  });

  it('returns all vegetables for an empty query', () => {
    expect(searchVegetables(vegetables, '  ')).toEqual(vegetables);
  });
});
