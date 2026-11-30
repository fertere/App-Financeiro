import { useLiveQuery } from 'dexie-react-hooks';
import { Fragment, useEffect, useState } from 'react';
import { monthOf, todayKey } from '../core/months';
import { loadAll, requestPersistence } from '../db/db';
import { DataContext, Skeleton } from './components';
import { Icon, type IconName } from './icons';
import { openQuickAdd, QuickAddSheet } from './QuickAdd';
import { Closing } from './screens/Closing';
import { Debts } from './screens/Debts';
import { Expenses } from './screens/Expenses';
import { Fixed } from './screens/Fixed';
import { Home } from './screens/Home';
import { More } from './screens/More';
import { Profile } from './screens/Profile';
import { Settings } from './screens/Settings';
import { Welcome } from './screens/Welcome';
import { Year } from './screens/Year';

/** Roteador mínimo por hash: funciona offline e em qualquer subcaminho, sem dependência. */
function useHash(): string[] {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => {
      setHash(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

// O "+" central fica entre as abas; Gastos (histórico) é aberto pelo Início, pelo Mês e por Mais.
const TABS: [string, string, IconName][] = [
  ['', 'Início', 'home'],
  ['mes', 'Mês', 'calendar'],
  ['ano', 'Ano', 'chart'],
  ['mais', 'Mais', 'grid'],
];

const MORE = ['mais', 'perfil', 'fixos', 'dividas', 'config', 'gastos'];

export function App() {
  const data = useLiveQuery(loadAll, [], undefined);
  const [route, arg] = useHash();
  useEffect(() => {
    requestPersistence();
  }, []);

  if (data === undefined) return <Skeleton />;
  if (data === null) return <Welcome />;

  const monthArg = arg && /^\d{4}-\d{2}$/.test(arg) ? arg : monthOf(todayKey());
  let screen;
  switch (route) {
    case 'gastos': screen = <Expenses key={monthArg} month={monthArg} />; break;
    case 'mes': screen = <Closing month={monthArg} />; break;
    case 'ano': screen = <Year />; break;
    case 'mais': screen = <More />; break;
    case 'perfil': screen = <Profile />; break;
    case 'fixos': screen = <Fixed />; break;
    case 'dividas': screen = <Debts />; break;
    case 'config': screen = <Settings />; break;
    default: screen = <Home />;
  }
  const current = MORE.includes(route ?? '') ? 'mais' : route ?? '';

  return (
    <DataContext.Provider value={data}>
      <div className="screen" key={route ?? ''}>
        {screen}
      </div>
      <nav className="tabs">
        {TABS.map(([r, label, icon], i) => (
          <Fragment key={r}>
            {i === 2 && (
              <button className="fab" aria-label="Lançar gasto" onClick={openQuickAdd}>
                <Icon name="plus" size={28} />
              </button>
            )}
            <a href={`#/${r}`} className={current === r ? 'on' : ''} aria-current={current === r ? 'page' : undefined}>
              <Icon name={icon} />
              {label}
            </a>
          </Fragment>
        ))}
      </nav>
      <QuickAddSheet />
    </DataContext.Provider>
  );
}
