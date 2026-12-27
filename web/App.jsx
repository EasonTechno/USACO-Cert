import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Badge } from '@astryxdesign/core/Badge';
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { Spinner } from '@astryxdesign/core/Spinner';
import { ToastViewport, useToast } from '@astryxdesign/core/Toast';
import {
  BadgeCheck,
  FilePlus2,
  Home,
  Lock,
  ScrollText,
  ShieldCheck,
  UserRound
} from 'lucide-react';
import HomePage from './pages/HomePage.jsx';
import MobileDock from './components/MobileDock.jsx';
import { preloadCertificateAssets } from './lib/assetPreload.js';
const ApplyPage = lazy(() => import('./pages/ApplyPage.jsx'));
const AccountPage = lazy(() => import('./pages/AccountPage.jsx'));
const VerifyPage = lazy(() => import('./pages/VerifyPage.jsx'));
const AwardPage = lazy(() => import('./pages/AwardPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const DisclaimerPage = lazy(() => import('./pages/DisclaimerPage.jsx'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage.jsx'));

const NAV_ITEMS = [
  { page: 'home', label: '首页', icon: Home },
  { page: 'apply', label: '申请证书', icon: FilePlus2 },
  { page: 'account', label: '我的申请', icon: UserRound },
  { page: 'verify', label: '成绩查询', icon: BadgeCheck },
  { page: 'disclaimer', label: '网站声明', icon: ScrollText },
  { page: 'privacy', label: '隐私政策', icon: Lock }
];

const CERTIFICATE_ROUTES = new Set(['verify', 'award']);

function parseRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, queryString = ''] = raw.split('?');
  return {
    page: path || 'home',
    params: new URLSearchParams(queryString)
  };
}

function Shell() {
  const toast = useToast();
  const [route, setRoute] = useState(parseRoute);

  useEffect(() => {
    const handleHashChange = () => setRoute(parseRoute());
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (CERTIFICATE_ROUTES.has(route.page)) preloadCertificateAssets();
    document.querySelector('[role="main"]')?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [route.page]);

  const navigate = (page, params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
    ).toString();
    window.location.hash = `#/${page}${query ? `?${query}` : ''}`;
  };

  const pages = {
    home: <HomePage navigate={navigate} />,
    apply: <ApplyPage navigate={navigate} toast={toast} />,
    account: <AccountPage navigate={navigate} route={route} />,
    verify: <VerifyPage route={route} navigate={navigate} toast={toast} />,
    award: <AwardPage route={route} navigate={navigate} toast={toast} />,
    disclaimer: <DisclaimerPage navigate={navigate} />,
    privacy: <PrivacyPage navigate={navigate} />,
    admin: <AdminPage route={route} navigate={navigate} toast={toast} />
  };

  return (
    <AppShell
      className="usaco-shell"
      variant="wash"
      height="fill"
      contentPadding={0}
      banner={(
        <div className="notice-bar">
          <ShieldCheck size={14} />
          <span>非官方证书系统 · 证书经审核后签发，仅作纪念与学习记录</span>
        </div>
      )}
      mobileNav={{ breakpoint: 'lg' }}
      sideNav={(
        <SideNav
          className="usaco-sidebar"
          header={(
            <SideNavHeading
              icon={<span className="sidebar-brand-mark"><img src="/assets/usaco-mark.png" alt="" /></span>}
              heading="USACO 证书中心"
              subheading="Certificate Center"
              headingHref="#/home"
            />
          )}
          footer={(
            <div className="sidebar-footer">
              <Badge label="UNOFFICIAL" variant="neutral" />
              <span>非官方网站。证书经审核后签发，仅作纪念与学习记录。</span>
            </div>
          )}
        >
          <SideNavSection title="证书服务">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              return (
                <SideNavItem
                  key={item.page}
                  label={item.label}
                  icon={<Icon size={18} />}
                  href={`#/${item.page}`}
                  isSelected={route.page === item.page || (route.page === 'award' && item.page === 'verify')}
                />
              );
            })}
          </SideNavSection>
          <SideNavSection title="管理">
            <SideNavItem
              label="管理后台"
              icon={<ShieldCheck size={18} />}
              href="#/admin"
              isSelected={route.page === 'admin'}
            />
          </SideNavSection>
        </SideNav>
      )}
    >
      <div className="shell-body">
        <div className="shell-content">
          <Suspense fallback={<div className="route-loading"><Spinner label="正在载入" size="lg" /></div>}>
            {pages[route.page] || pages.home}
          </Suspense>
        </div>

        <footer className="site-footer">
          <div>
            <strong>USACO Certificate Center</strong>
            <span>
              非官方网站。证书经审核后签发，仅作纪念与实体化记录，不作为升学、申请等依据。
              {' '}
              <a href="#/disclaimer">查看声明</a>
              {' · '}
              <a href="#/privacy">隐私政策</a>
            </span>
          </div>
          <div className="footer-meta">
            <span>Unofficial Certificate</span>
            <a className="beian" href="https://beian.miit.gov.cn" target="_blank" rel="noreferrer">
              津ICP备2026009138号
            </a>
            <span>© {new Date().getFullYear()} EasonZhao</span>
          </div>
        </footer>
      </div>
      <MobileDock route={route} />
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastViewport position="bottomEnd" maxVisible={3}>
      <Shell />
    </ToastViewport>
  );
}
