import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { monthOf, todayKey } from '../core/months';
import { loadAll, requestPersistence } from '../db/db';
import { DataContext } from './components';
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

const TABS = [
  ['', 'Início', '⌂'],
  ['gastos', 'Gastos', '+'],
  ['mes', 'Mês', '▦'],
  ['ano', 'Ano', '▤'],
  ['mais', 'Mais', '≡'],
] as const;

const MORE = ['mais', 'perfil', 'fixos', 'dividas', 'config'];

export function App() {
  const data = useLiveQuery(loadAll, [], undefined);
  const [route, arg] = useHash();
  useEffect(() => {
    requestPersistence();
  }, []);

  if (data === undefined) return <div className="loading">Carregando…</div>;
  if (data === null) return <Welcome />;

  let screen;
  switch (route) {
    case 'gastos': screen = <Expenses />; break;
    case 'mes': screen = <Closing month={arg && /^\d{4}-\d{2}$/.test(arg) ? arg : monthOf(todayKey())} />; break;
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
      {screen}
      <nav className="tabs">
        {TABS.map(([r, label, icon]) => (
          <a key={r} href={`#/${r}`} className={current === r ? 'on' : ''}>
            <span aria-hidden>{icon}</span>
            {label}
          </a>
        ))}
      </nav>
    </DataContext.Provider>
  );
}
