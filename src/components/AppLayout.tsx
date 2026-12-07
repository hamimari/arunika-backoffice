import { Badge, Layout, Menu, Button, Space, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import {
  DashboardOutlined,
  LineChartOutlined,
  BulbOutlined,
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
  CameraOutlined,
  NumberOutlined,
  TeamOutlined,
  CompassOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore, useHasFeatureRole } from '../store/authStore';
import { ppApi } from '../api/pp';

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
    key: 'bh',
    icon: <CameraOutlined />,
    label: 'Berburu Huruf',
    children: [
      { key: '/bh/words', icon: <FontSizeOutlined />, label: 'Bank kata' },
      { key: '/bh/quality', icon: <DashboardOutlined />, label: 'Mutu pengenalan' },
    ],
  },
  {
    key: 'report',
    icon: <LineChartOutlined />,
    label: 'Laporan Orang Tua',
    children: [
      { key: '/report/tips', icon: <BulbOutlined />, label: 'Saran mingguan' },
      { key: '/report/health', icon: <DashboardOutlined />, label: 'Kesehatan laporan' },
    ],
  },
  {
    key: 'momen',
    icon: <CameraOutlined />,
    label: 'Momen Tumbuh',
    children: [
      { key: '/momen/content', icon: <AppstoreOutlined />, label: 'Konten dan pengingat' },
      { key: '/momen/usage', icon: <DashboardOutlined />, label: 'Pemakaian dan dukungan' },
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
  { key: '/settings/roles', icon: <TeamOutlined />, label: 'Pengaturan & peran' },
];

/** Open holds waiting for a moderator. */
function HoldsBadge() {
  const { data } = useQuery({
    queryKey: ['pp-holds-count'],
    queryFn: () => ppApi.listHolds({ status: 'open', page: 1, page_size: 1 }),
    refetchInterval: 60_000,
  });
  return <Badge count={data?.total ?? 0} size="small" title="Petunjuk menunggu tinjauan" />;
}

/** The "Peta Petualangan" group, holding only what this admin may open. */
function ppMenu(content: boolean, moderator: boolean) {
  if (!content && !moderator) return [];
  return [
    {
      key: 'pp',
      icon: <CompassOutlined />,
      label: 'Peta Petualangan',
      children: [
        ...(content
          ? [
              { key: '/pp/komponen', icon: <AppstoreOutlined />, label: 'Komponen peta' },
              { key: '/pp/konten', icon: <BulbOutlined />, label: 'Teka-teki dan template' },
            ]
          : []),
        {
          key: '/pp/berbagi',
          icon: <TeamOutlined />,
          label: moderator ? (
            <Space>
              Berbagi dan laporan
              <HoldsBadge />
            </Space>
          ) : (
            'Berbagi dan laporan'
          ),
        },
      ],
    },
  ];
}

/** The menu entry to highlight: an editor page (/huruf/:id,
 *  /angka/levels/:id) highlights its module. */
function selectedMenuKey(pathname: string): string {
  if (pathname.startsWith('/huruf')) return '/huruf';
  if (pathname.startsWith('/angka')) return '/angka';
  return pathname;
}

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useAuthStore((s) => s.logout);
  const ppContent = useHasFeatureRole('pp_content');
  const ppModerator = useHasFeatureRole('pp_moderator');
  // After Momen Tumbuh, before the account and commerce entries.
  const at = menuItems.findIndex((item) => item.key === '/users');
  const items = [...menuItems.slice(0, at), ...ppMenu(ppContent, ppModerator), ...menuItems.slice(at)];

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
          defaultOpenKeys={['content', 'belajar', 'bh', 'report', 'momen', 'pp']}
          items={items}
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
