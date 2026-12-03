import { Layout, Menu, Button, Typography } from 'antd';
import {
  DashboardOutlined,
  BookOutlined,
  UserOutlined,
  CreditCardOutlined,
  NotificationOutlined,
  LogoutOutlined,
  PictureOutlined,
  AppstoreOutlined,
  GiftOutlined,
  ShoppingOutlined,
  FileTextOutlined,
  ControlOutlined,
  PercentageOutlined,
  FontSizeOutlined,
  NumberOutlined,
  TeamOutlined,
  ExperimentOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore, useIsAdmin } from '../store/authStore';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: 'Dashboard' },
  {
    key: 'content',
    icon: <AppstoreOutlined />,
    label: 'Content',
    children: [
      { key: '/content/categories', icon: <AppstoreOutlined />, label: 'Menu Belajar' },
      { key: '/content/ar-card-categories', icon: <AppstoreOutlined />, label: 'AR Card Categories' },
      { key: '/content/dongeng-categories', icon: <AppstoreOutlined />, label: 'Dongeng Categories' },
      { key: '/content/banners', icon: <PictureOutlined />, label: 'Banners' },
    ],
  },
  {
    key: 'belajar',
    icon: <BookOutlined />,
    label: 'Konten Belajar',
    children: [
      { key: '/content/fairy-tales', icon: <BookOutlined />, label: 'Fairy Tales' },
      { key: '/content/ar-cards', icon: <PictureOutlined />, label: 'AR Cards' },
      { key: '/angka', icon: <NumberOutlined />, label: 'Angka' },
      { key: '/huruf', icon: <FontSizeOutlined />, label: 'Huruf' },
    ],
  },
  {
    key: 'nature',
    icon: <ExperimentOutlined />,
    label: 'Tanya Alam',
    children: [
      { key: '/nature/species', icon: <ExperimentOutlined />, label: 'Pustaka spesies' },
      { key: '/nature/queue', icon: <FileTextOutlined />, label: 'Antrean tulis' },
      { key: '/nature/templates', icon: <AppstoreOutlined />, label: 'Templat grup' },
      { key: '/nature/badges', icon: <GiftOutlined />, label: 'Lencana' },
      { key: '/nature/quality', icon: <PercentageOutlined />, label: 'Mutu dan biaya' },
      { key: '/nature/settings', icon: <ControlOutlined />, label: 'Pengaturan' },
    ],
  },
  { key: '/users', icon: <UserOutlined />, label: 'Users' },
  { key: '/payments', icon: <CreditCardOutlined />, label: 'Payments' },
  { key: '/campaigns', icon: <NotificationOutlined />, label: 'Campaigns' },
  { key: '/packages', icon: <GiftOutlined />, label: 'Premium Packages' },
  { key: '/products', icon: <ShoppingOutlined />, label: 'Products' },
  { key: '/orders', icon: <FileTextOutlined />, label: 'Orders' },
  { key: '/store-products', icon: <ShoppingOutlined />, label: 'Produk toko' },
  { key: '/feature-flags', icon: <ControlOutlined />, label: 'App Features' },
  { key: '/strike-prices', icon: <PercentageOutlined />, label: 'Harga Coret' },
];

/** Admin-only entries, added after the shared menu. */
const adminMenuItems = [
  { key: '/nature/evaluations', icon: <ExperimentOutlined />, label: 'Evaluasi Tanya Alam' },
  { key: '/settings/users', icon: <TeamOutlined />, label: 'Pengguna' },
];

/** The menu entry to highlight: an editor page (/huruf/:id,
 *  /angka/levels/:id) highlights its module. */
function selectedMenuKey(pathname: string): string {
  if (pathname.startsWith('/huruf')) return '/huruf';
  if (pathname.startsWith('/angka')) return '/angka';
  if (pathname.startsWith('/nature/species')) return '/nature/species';
  return pathname;
}

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useAuthStore((s) => s.logout);
  const isAdmin = useIsAdmin();

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        width={220}
        style={{ background: '#001529' }}
        breakpoint="lg"
        collapsedWidth="0"
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: 700 }}>
            Arunika Admin
          </Text>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedMenuKey(location.pathname)]}
          defaultOpenKeys={['content', 'belajar', 'nature']}
          items={isAdmin ? [...menuItems, ...adminMenuItems] : menuItems}
          onClick={handleMenuClick}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          <Button
            icon={<LogoutOutlined />}
            type="text"
            onClick={handleLogout}
          >
            Logout
          </Button>
        </Header>
        <Content style={{ margin: '24px', background: '#fff', padding: 24, borderRadius: 8 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
