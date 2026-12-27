import React from 'react';
import { Award, FilePlus2, UserRound } from 'lucide-react';
import '../styles-mobile-dock.css';

const ITEMS = [
  { key: 'certs', label: '证书列表', icon: Award, href: '#/account' },
  { key: 'apply', label: '申请', icon: FilePlus2, href: '#/apply' },
  { key: 'profile', label: '选手信息', icon: UserRound, href: '#/account?view=profile' }
];

export default function MobileDock({ route }) {
  const view = route?.params?.get('view') || '';
  const active = route?.page === 'apply'
    ? 'apply'
    : route?.page === 'account'
      ? (view === 'profile' ? 'profile' : 'certs')
      : '';

  return (
    <nav className="mobile-dock" aria-label="主导航">
      {ITEMS.map(item => {
        const Icon = item.icon;
        return (
          <a
            key={item.key}
            className={`mobile-dock-item${active === item.key ? ' is-active' : ''}`}
            href={item.href}
            aria-current={active === item.key ? 'page' : undefined}
          >
            <Icon size={19} strokeWidth={1.9} />
            <span>{item.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
