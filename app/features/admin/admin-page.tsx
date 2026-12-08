'use client';

import './admin.css';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Boxes, CircleHelp, ExternalLink, LayoutDashboard, LogOut, Package, Plus, RefreshCw, Settings2, ShoppingBag, Users, History, Image } from 'lucide-react';
import { BrandLogo } from '../../components/brand-logo';
import { supabase } from '../../lib/auth';
import { adminLoginPath, isAdminHostname, storefrontUrl } from '../../lib/admin-routing';
import { localDateTime as localDate } from '../../lib/format';
import { CommunityAdmin } from '../community/community-admin';
import CMSAdmin from '../cms/cms-admin';
import CommerceAdmin from '../commerce/commerce-admin';
import { AdminDashboard } from './admin-dashboard';
import { CustomerTable } from './customer-table';
import { InventoryPanel } from './inventory-panel';
import { AdminOrders } from './order-panel';
import { ProductForm } from './product-form';
import { ProductTable } from './product-table';
import { StockHistory } from './stock-history';
import { useAdmin } from './use-admin';

const navigation = [
  { key: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, description: 'Theo dõi cửa hàng và những việc cần xử lý.' },
  { key: 'products', label: 'Sản phẩm', icon: ShoppingBag, description: 'Quản lý sản phẩm, hình ảnh và trạng thái bán hàng.' },
  { key: 'inventory', label: 'Tồn kho', icon: Boxes, description: 'Cập nhật số lượng theo kích cỡ và màu sắc.' },
  { key: 'orders', label: 'Đơn hàng', icon: Package, description: 'Tra cứu, xác nhận và theo dõi đơn hàng COD.' },
  { key: 'customers', label: 'Hồ sơ khách hàng', icon: Users, description: 'Tra cứu hồ sơ và lịch sử mua của khách hàng.' },
  { key: 'community', label: 'Cộng đồng & email', icon: Users, description: 'Danh sách email đồng ý nhận tin và trạng thái ưu đãi 5%.' },
  { key: 'history', label: 'Lịch sử kho', icon: History, description: 'Theo dõi các thay đổi số lượng gần đây.' },
  { key: 'cms', label: 'Nội dung & danh mục', icon: Image, description: 'Chỉnh sửa banner, bài viết và danh mục cửa hàng.' },
  { key: 'commerce', label: 'Vận chuyển & ưu đãi', icon: Settings2, description: 'Cấu hình vận chuyển và mã ưu đãi hiện tại.' },
];

export default function Admin() {
  const { access, products, variants, profiles, tab, editing, message, busy, selected, setSelected, orders,
    orderSelected, setOrderSelected, history, categories, editorKey, setEditorDirty, navigate, openEditor, run, save } = useAdmin();

  const [origin, setOrigin] = useState<string>();
  const router = useRouter();
  useEffect(() => { setOrigin(window.location.origin); }, []);
  useEffect(() => {
    if (access === 'login' && isAdminHostname(window.location.hostname)) router.replace('/login');
  }, [access, router]);
  const storeUrl = storefrontUrl(origin);
  const loginPath = adminLoginPath(origin ? new URL(origin).hostname : '');

  if (access !== 'allowed') return <main className="admin-gate"><BrandLogo /><h1>SCARLET ROSE · ADMIN</h1><p>{access === 'loading' ? 'Đang xác minh quyền truy cập…' : access === 'login' ? 'Vui lòng đăng nhập.' : access === 'denied' ? 'Tài khoản không có quyền quản trị.' : 'Không thể xác minh quyền hoặc tải dữ liệu.'}</p>{message && <p className="error">{message}</p>}<div className="narrow-actions"><Link className="solid" href={loginPath}>Đăng nhập quản trị</Link><Link className="outline" href={storeUrl}>Trang chủ</Link></div></main>;

  const titles: Record<string, string> = { dashboard: 'Tổng quan', community: 'Cộng đồng & email', products: 'Quản lý sản phẩm', inventory: 'Quản lý tồn kho', customers: 'Hồ sơ khách hàng', orders: 'Quản lý đơn hàng', history: 'Lịch sử tồn kho', cms: 'Quản lý nội dung', commerce: 'Vận chuyển & ưu đãi', edit: editing?.id ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm' };
  return <main className="admin-shell admin-workspace">
    <aside className="admin-sidebar"><div className="admin-sidebar-head"><BrandLogo variant="light" /><small>KHÔNG GIAN QUẢN TRỊ</small></div><span className="admin-nav-label">CỬA HÀNG CỦA BẠN</span>
      <nav aria-label="Điều hướng quản trị">{navigation.map(({ key, label, icon: Icon }) => <button key={key} disabled={busy} className={tab === key || (key === 'products' && tab === 'edit') ? 'active' : ''} aria-current={tab === key ? 'page' : undefined} onClick={() => navigate(key)}><Icon size={18} strokeWidth={1.7} />{label}{key === 'orders' && orders.some(order => order.status === 'pending') && <span className="nav-count" aria-hidden="true">{orders.filter(order => order.status === 'pending').length}</span>}</button>)}</nav>
      <div className="admin-sidebar-note"><CircleHelp size={19} /><p>Chăm chút từng sản phẩm.<small>Ảnh đẹp, màu rõ, thông tin đầy đủ.</small></p></div>
      <div className="admin-sidebar-foot"><Link className="admin-sidebar-link" href={storeUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> Xem cửa hàng</Link><button disabled={busy} onClick={() => { if (tab !== 'edit' || window.confirm('Đăng xuất? Các thay đổi chưa lưu sẽ mất.')) void supabase.auth.signOut({ scope: 'local' }); }}><LogOut size={16} /> Đăng xuất</button></div>
    </aside>
    <section className="admin-content"><header className="admin-topbar"><div><span className="admin-breadcrumb">SCARLET ROSE <span>/</span> QUẢN TRỊ</span><h1>{titles[tab]}</h1><p>{tab === 'edit' ? 'Hoàn thiện thông tin, hình ảnh và màu sắc trước khi mở bán.' : navigation.find(item => item.key === tab)?.description}</p></div><div className="admin-toolbar"><button disabled={busy || tab === 'edit'} onClick={() => void run(async () => {})}><RefreshCw size={15} className={busy ? 'spin' : ''} /> Làm mới</button>{tab === 'dashboard' && <button className="admin-primary" onClick={() => openEditor(null)}><Plus size={16} /> Thêm sản phẩm</button>}</div></header>
      {message && <p role="status" className="admin-message">{message}</p>}
      {tab === 'cms' && <CMSAdmin />}{tab === 'commerce' && <CommerceAdmin />}
      {tab === 'dashboard' && <AdminDashboard products={products} variants={variants} profiles={profiles} orders={orders} />}
      {tab === 'products' && <ProductTable products={products} variants={variants} categories={categories} busy={busy} run={run} openEditor={openEditor} openInventory={id => { setSelected(id); navigate('inventory'); }} />}
      {tab === 'edit' && <ProductForm key={editorKey} editing={editing} variants={variants} save={save} localDate={localDate} categories={categories} busy={busy} onCancel={() => navigate('products')} onDirtyChange={setEditorDirty} />}
      {tab === 'inventory' && <InventoryPanel selected={selected} setSelected={setSelected} products={products} current={variants.filter(variant => variant.product_id === selected)} run={run} busy={busy} />}
      {tab === 'orders' && <AdminOrders orders={orders} setOrderSelected={setOrderSelected} busy={busy} run={run} orderSelected={orderSelected} />}
      {tab === 'history' && <StockHistory history={history} variants={variants} products={products} />}
      {tab === 'community' && <CommunityAdmin />}
      {tab === 'customers' && <CustomerTable profiles={profiles} orders={orders} />}
    </section>
  </main>;
}

