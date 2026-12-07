'use client';

import { useState } from 'react';
import { Check, LockKeyhole, Plus, X } from 'lucide-react';
import { COLOR_PRESETS, colorName } from '../catalog/colors';

type Props = { initialColors: string[]; initialNames?: Record<string, string>; lockedColors: string[] };

export function ColorPicker({ initialColors, initialNames = {}, lockedColors }: Props) {
  const [colors, setColors] = useState(initialColors);
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries(initialColors.map(value => [value, colorName(value, { color_names: initialNames })])));
  const [customColor, setCustomColor] = useState('#7d5366');
  const [customName, setCustomName] = useState('');
  const [error, setError] = useState('');
  function toggle(value: string, name: string) {
    value = colors.find(color => color.toLowerCase() === value.toLowerCase()) || value;
    setError('');
    if (colors.includes(value)) {
      if (lockedColors.includes(value)) { setError('Màu này đã có biến thể trong kho. Bạn có thể sửa tên, nhưng cần giữ màu để bảo toàn tồn kho và đơn hàng.'); return; }
      setColors(colors.filter(color => color !== value));
    } else {
      if (colors.length >= 20) { setError('Mỗi sản phẩm có tối đa 20 màu.'); return; }
      setColors([...colors, value]); setNames({ ...names, [value]: name });
    }
  }
  return <div className="color-editor">
    <input type="hidden" name="colors" value={colors.join(',')} />
    <input type="hidden" name="color_names" value={JSON.stringify(Object.fromEntries(colors.map(value => [value, names[value] || colorName(value)])))} />
    <p className="admin-hint">Chọn màu có sẵn hoặc tạo màu riêng. Khách hàng sẽ thấy tên màu bạn đặt.</p>
    <div className="color-palette">
      {COLOR_PRESETS.map(color => <button type="button" key={color.value} aria-pressed={colors.some(value => value.toLowerCase() === color.value)} className={colors.some(value => value.toLowerCase() === color.value) ? 'selected' : ''} onClick={() => toggle(color.value, color.name)}>
        <span className="color-dot" style={{ background: color.value }}>{colors.some(value => value.toLowerCase() === color.value) && <Check size={12} color={['#ffffff', '#f5efdf', '#e5d9c6'].includes(color.value) ? '#061737' : '#fff'} />}</span>{color.name}
      </button>)}
    </div>
    <div className="custom-color-row">
      <label>Màu riêng<input aria-label="Chọn màu riêng" type="color" value={customColor} onChange={e => setCustomColor(e.target.value)} /></label>
      <label>Tên màu mới<input value={customName} maxLength={40} placeholder="Ví dụ: Hồng đất" onChange={e => setCustomName(e.target.value)} /></label>
      <button type="button" onClick={() => {
        if (!customName.trim()) { setError('Hãy đặt tên cho màu mới.'); return; }
        const existing = colors.find(value => value.toLowerCase() === customColor.toLowerCase());
        if (existing) { setNames({ ...names, [existing]: customName.trim() }); setError('Đã cập nhật tên màu được chọn.'); }
        else toggle(customColor, customName.trim());
        setCustomName('');
      }}><Plus size={15} /> Thêm màu</button>
    </div>
    {colors.length > 0 && <div className="selected-colors">{colors.map((value, index) => <div className="selected-color" key={value}>
      <span className="color-dot" style={{ background: value }} />
      <label><span className="sr-only">Tên màu {index + 1}</span><input aria-label={`Tên màu ${index + 1}`} value={names[value] || ''} required maxLength={40} placeholder="Tên màu" onChange={e => setNames({ ...names, [value]: e.target.value })} /></label>
      {lockedColors.includes(value) ? <span title="Màu đang có biến thể trong kho"><LockKeyhole size={15} /></span> : <button type="button" aria-label={`Bỏ màu ${names[value]}`} onClick={() => toggle(value, names[value])}><X size={15} /></button>}
    </div>)}</div>}
    {!colors.length && <p className="admin-hint">Chọn ít nhất một màu cho sản phẩm.</p>}
    {error && <p role="status" className="error">{error}</p>}
  </div>;
}
