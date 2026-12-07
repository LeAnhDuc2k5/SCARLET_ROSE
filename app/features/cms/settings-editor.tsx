'use client';

import MediaUpload from '../../components/media-upload';
import { updateSettings } from './admin-service';
import type { Settings } from './types';

type Props = {
  logo: string;
  setMessage: React.Dispatch<React.SetStateAction<string>>;
  run: (fn: () => PromiseLike<{ error: unknown; }>) => Promise<void>;
  settings: Settings;
  setLogo: React.Dispatch<React.SetStateAction<string>>;
  busy: boolean;
};

export function SettingsEditor({ logo, setMessage, run, settings, setLogo, busy }: Props) {
  return (<form
    className="admin-form"
    onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      if (logo && !logo.startsWith('https://')) {
        setMessage('Logo phải dùng HTTPS');
        return;
      }
      void run(() =>
        updateSettings(logo, f)
      );
    }}
  >
    <label>
      Tên thương hiệu
      <input name="brand" required defaultValue={settings.brand} />
    </label>
    <label>
      Logo URL
      <input value={logo} onChange={(e) => setLogo(e.target.value)} />
    </label>
    <MediaUpload onUpload={setLogo} />
    <label>
      Hotline
      <input name="hotline" defaultValue={settings.hotline} />
    </label>
    <label>
      Giới thiệu
      <textarea name="about" defaultValue={settings.about} />
    </label>
    <button disabled={busy}>Lưu cài đặt</button>
  </form>);
}
