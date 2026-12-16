'use client';

import { MapPin, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { addAddress, deleteAddress } from './service';
import type { Address } from './types';

type Props = {
  addresses: Address[];
  busy: boolean;
  run: (fn: () => Promise<void>) => Promise<void>;
  check: (error: { message: string; } | null) => void;
  setAddresses: React.Dispatch<React.SetStateAction<Address[]>>;
  uid: string | undefined;
  setMessage: React.Dispatch<React.SetStateAction<string>>;
};

export function AddressBook({ addresses, busy, run, check, setAddresses, uid, setMessage }: Props) {
  const [showForm, setShowForm] = useState(false);
  const formVisible = showForm || addresses.length === 0;

  return (
    <div className="account-panel">
      <div className="account-panel-head">
        <div className="account-panel-title">
          <MapPin size={16} strokeWidth={1.7} />
          <div>
            <h2>
              Địa chỉ giao hàng
              {addresses.length > 0 && <span className="account-count">{addresses.length}</span>}
            </h2>
            <p>Lưu sẵn địa chỉ để đặt hàng nhanh hơn</p>
          </div>
        </div>

        {addresses.length > 0 && (
          <button
            type="button"
            className="account-pill-btn"
            onClick={() => setShowForm((open) => !open)}
          >
            {showForm ? <X size={13} strokeWidth={1.8} /> : <Plus size={13} strokeWidth={1.8} />}
            <span>{showForm ? 'Đóng' : 'Thêm mới'}</span>
          </button>
        )}
      </div>

      {addresses.length > 0 ? (
        <div className="address-list">
          {addresses.map((a, idx) => (
            <div className="address-item" key={a.id}>
              <div className="address-item-body">
                <div className="address-item-head">
                  <strong>{a.recipient}</strong>
                  <span className="address-phone">{a.phone}</span>
                  {idx === 0 && <span className="address-badge">Ưu tiên</span>}
                </div>
                <p className="address-line">{a.address}</p>
              </div>
              <button
                type="button"
                className="address-delete"
                disabled={busy}
                aria-label={`Xóa địa chỉ của ${a.recipient}`}
                onClick={() =>
                  void run(async () => {
                    check((await deleteAddress(a.id)).error);
                    setAddresses((old) => old.filter((x) => x.id !== a.id));
                  })
                }
              >
                <Trash2 size={14} strokeWidth={1.7} aria-hidden="true" />
                <span>Xóa</span>
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="address-empty-box">
          <MapPin size={18} strokeWidth={1.6} aria-hidden="true" />
          <p className="address-empty">Chưa có địa chỉ giao hàng nào được lưu.</p>
        </div>
      )}

      {formVisible && (
        <form
          className="account-form address-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            void run(async () => {
              const { data, error } = await addAddress(uid, f);
              check(error);
              if (data) setAddresses((old) => [...old, data]);
              form.reset();
              setShowForm(false);
              setMessage('Đã thêm địa chỉ.');
            });
          }}
        >
          <div className="address-form-row">
            <label>
              Người nhận
              <input name="recipient" required placeholder="Họ và tên người nhận" />
            </label>
            <label>
              Số điện thoại
              <input name="phone" type="tel" required placeholder="09xx xxx xxx" />
            </label>
          </div>
          <label>
            Địa chỉ
            <input name="address" required placeholder="Số nhà, đường, phường/xã, tỉnh/thành" />
          </label>
          <div className="account-form-foot">
            <button className="solid" disabled={busy}>
              Thêm địa chỉ
            </button>
            {addresses.length > 0 && (
              <button
                type="button"
                className="outline"
                disabled={busy}
                onClick={() => setShowForm(false)}
              >
                Hủy
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
