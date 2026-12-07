import type { Product } from './types';

export const COLOR_PRESETS = [
  { value: '#221f20', name: 'Đen' }, { value: '#ffffff', name: 'Trắng' },
  { value: '#e5d9c6', name: 'Be' }, { value: '#f5efdf', name: 'Kem' },
  { value: '#9e283a', name: 'Đỏ đô' }, { value: '#c54343', name: 'Đỏ' },
  { value: '#e8b7c5', name: 'Hồng' }, { value: '#061737', name: 'Xanh navy' },
  { value: '#8db4d2', name: 'Xanh da trời' }, { value: '#4e6654', name: 'Xanh lá' },
  { value: '#8b6b53', name: 'Nâu' }, { value: '#9b9b9b', name: 'Xám' },
  { value: '#b4a0c9', name: 'Tím' }, { value: '#dec16e', name: 'Vàng' },
];

export function colorName(value: string, product?: Pick<Product, 'color_names'>) {
  const custom = product?.color_names?.[value];
  if (custom) return custom;
  const preset = COLOR_PRESETS.find(color => color.value.toLowerCase() === value.toLowerCase());
  return preset?.name || ({ '#332e2c': 'Nâu đen', '#ff0000': 'Đỏ', '#000000': 'Đen' }[value.toLowerCase()]) || 'Màu tùy chỉnh';
}
