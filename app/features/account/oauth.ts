export function googleCallbackError(url: URL) {
  const fragment = new URLSearchParams(url.hash.slice(1));
  const params = fragment.has('error') || fragment.has('error_code') ? fragment : url.searchParams;
  const error = params.get('error') || params.get('error_code');
  if (!error) return null;
  const message = error === 'access_denied'
    ? 'Bạn đã hủy đăng nhập bằng Google. Bạn có thể thử lại hoặc đăng nhập bằng email.'
    : 'Không thể hoàn tất đăng nhập bằng Google. Vui lòng thử lại hoặc dùng email.';
  const clean = new URL(url);
  for (const key of ['error', 'error_code', 'error_description', 'error_uri']) clean.searchParams.delete(key);
  if (params === fragment) clean.hash = '';
  return { message, path: clean.pathname + clean.search + clean.hash };
}
