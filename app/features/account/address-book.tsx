'use client';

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
  return (<div className="account-card">
    <div>
      <span className="eyebrow">SỔ ĐỊA CHỈ</span>
      <h2>Địa chỉ giao hàng</h2>
    </div>

    {addresses.map((a) => (
      <div className="address-item" key={a.id}>
        <div>
          <p>
            <strong>{a.recipient}</strong> · {a.phone}
          </p>
          <p style={{ color: 'var(--sr-muted)', fontSize: 13 }}>{a.address}</p>
        </div>
        <button
          className="remove-link"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              check((await deleteAddress(a.id)).error);
              setAddresses((old) => old.filter((x) => x.id !== a.id));
            })
          }
        >
          Xóa
        </button>
      </div>
    ))}

    <form
      className="checkout-form"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        void run(async () => {
          const { data, error } = await addAddress(uid, f);
          check(error);
          if (data) setAddresses((old) => [...old, data]);
          form.reset();
          setMessage('Đã thêm địa chỉ.');
        });
      }}
    >
      <label>
        Người nhận
        <input name="recipient" required />
      </label>
      <label>
        Số điện thoại
        <input name="phone" type="tel" required />
      </label>
      <label>
        Địa chỉ
        <input name="address" required />
      </label>
      <button className="solid" disabled={busy}>
        Thêm địa chỉ
      </button>
    </form>
  </div>);
}
