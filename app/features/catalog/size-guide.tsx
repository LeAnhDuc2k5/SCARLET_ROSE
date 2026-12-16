'use client';

import { X } from 'lucide-react';

type Props = {
  setSizeGuide: React.Dispatch<React.SetStateAction<boolean>>;
  sizes: string[];
};

export function SizeGuide({ setSizeGuide, sizes }: Props) {
  return (<>
    <div className="shade" onClick={() => setSizeGuide(false)} />
    <div className="modal guide-modal" role="dialog" aria-label="Hướng dẫn kích cỡ">
      <button
        type="button"
        className="icon close"
        onClick={() => setSizeGuide(false)}
        aria-label="Đóng hướng dẫn"
      >
        <X size={18} aria-hidden="true" />
      </button>
      <div className="modal-head-block">
        <span className="eyebrow">ATELIER FIT GUIDE</span>
        <h2>HƯỚNG DẪN KÍCH CỠ</h2>
        <p className="modal-subtitle">
          Số đo cơ thể tham khảo (cm), không phải bảng size chính thức của cửa hàng.
        </p>
      </div>
      <div className="guide-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Size</th>
              <th>Ngực (cm)</th>
              <th>Eo (cm)</th>
            </tr>
          </thead>
          <tbody>
            {sizes.map((v, i) => (
              <tr key={v}>
                <td><strong>{v}</strong></td>
                <td>{82 + i * 4}</td>
                <td>{66 + i * 4}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </>);
}
