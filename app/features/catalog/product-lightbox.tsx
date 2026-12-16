'use client';

import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { type Product } from './types';

type Props = {
  setZoom: React.Dispatch<React.SetStateAction<boolean>>;
  product: Product;
  activeImage: number;
  setActiveImage: React.Dispatch<React.SetStateAction<number>>;
};

export function ProductLightbox({ setZoom, product, activeImage, setActiveImage }: Props) {
  return (<>
    <div className="shade" onClick={() => setZoom(false)} />
    <div className="image-lightbox" role="dialog" aria-modal="true" aria-label="Ảnh sản phẩm">
      <button
        type="button"
        className="icon close"
        aria-label="Đóng ảnh"
        onClick={() => setZoom(false)}
      >
        <X size={20} />
      </button>
      <img src={product.images[activeImage] || product.images[0]} alt={product.name} />
      {product.images.length > 1 && (
        <span className="lightbox-counter" aria-live="polite">
          {activeImage + 1} / {product.images.length}
        </span>
      )}
      <button
        type="button"
        className="prev"
        aria-label="Ảnh trước"
        onClick={() =>
          setActiveImage((activeImage + product.images.length - 1) % product.images.length)
        }
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        className="next"
        aria-label="Ảnh sau"
        onClick={() => setActiveImage((activeImage + 1) % product.images.length)}
      >
        <ChevronRight size={20} />
      </button>
    </div>
  </>);
}
