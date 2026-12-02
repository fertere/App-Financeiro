import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { monthOf, todayKey } from '../core/months';
import { loadAll, requestPersistence } from '../db/db';
import { runRecurring } from '../db/actions';
import { LockScreen, useLocked } from './Lock';
import { runAutoBackup, syncReminders, updateWidget } from './native';
import { getPrefs } from './prefs';
import { DataContext, Skeleton } from './components';
import { Icon, type IconName } from './icons';
import { haptic } from './platform';
import { openQuickAdd, QuickAddSheet, useQuickAddOpen } from './QuickAdd';
import { Calendar } from './screens/Calendar';
import { Closing } from './screens/Closing';
import { Import } from './screens/Import';
import { NetWorth } from './screens/NetWorth';
import { Plan } from './screens/Plan';
import { Summary } from './screens/Summary';
import { Settle } from './screens/Settle';
import { Debts } from './screens/Debts';
import { Expenses } from './screens/Expenses';
import { Fixed } from './screens/Fixed';
import { Home } from './screens/Home';
import { More } from './screens/More';
import { Profile } from './screens/Profile';
import { Settings } from './screens/Settings';
import { Welcome } from './screens/Welcome';
import { Year } from './screens/Year';
import { About } from './screens/About';
import { Goals } from './screens/Goals';
import { Indicators } from './screens/Indicators';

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

// O "+" (lançar) flutua acima da barra, à direita; Gastos (histórico) é aberto pelo Início, pelo Mês e por Mais.
const TABS: [string, string, IconName][] = [
  ['', 'Início', 'home'],
  ['mes', 'Mês', 'calendar'],
  ['ano', 'Ano', 'chart'],
  ['mais', 'Mais', 'grid'],
];

const MORE = ['mais', 'perfil', 'fixos', 'dividas', 'config', 'gastos', 'agenda', 'acerto', 'importar', 'patrimonio', 'sobre', 'metas', 'indicadores'];
// Profundidade de cada rota: define se a transição entra pela direita (avançar) ou pela esquerda (voltar).
const ORDER: Record<string, number> = { '': 0, gastos: 0.5, agenda: 0.5, acerto: 0.5, importar: 0.7, patrimonio: 4, plano: 1.5, resumo: 1.5, mes: 1, ano: 2, mais: 3, perfil: 4, fixos: 4, dividas: 4, config: 4, sobre: 4, metas: 4, indicadores: 4 };

/** Direção da última navegação, calculada na troca de rota (não a cada render). */
function useDirection(route: string): 'fwd' | 'back' {
  const prev = useRef(route);
  const dir = useRef<'fwd' | 'back'>('fwd');
  if (prev.current !== route) {
    dir.current = (ORDER[route] ?? 0) >= (ORDER[prev.current] ?? 0) ? 'fwd' : 'back';
    prev.current = route;
  }
  return dir.current;
}

export function App() {
  const data = useLiveQuery(loadAll, [], undefined);
  const [route, arg] = useHash();
  const dir = useDirection(route ?? '');
  const sheetOpen = useQuickAddOpen();
  useEffect(() => {
    requestPersistence();
  }, []);
  // Lança os gastos recorrentes devidos ao abrir o app e ao voltar para ele (pode ter virado o dia).
  const ready = !!data;
  useEffect(() => {
    if (!ready) return;
    const run = () => void runRecurring(todayKey()).catch(() => undefined);
    run();
    const onVis = () => document.visibilityState === 'visible' && run();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [ready]);
  // Depois que os dados param de mudar (2 s): reagenda lembretes, atualiza o widget e faz o backup automático.
  useEffect(() => {
    if (!data) return;
    const t = window.setTimeout(() => {
      void syncReminders(data).catch(() => undefined);
      void updateWidget(data);
      void runAutoBackup(data).catch(() => undefined);
    }, 2000);
    return () => window.clearTimeout(t);
  }, [data]);
  // Atalho "#/lancar" (PWA instalada: segurar o ícone) com o app já aberto.
  useEffect(() => {
    if (route === 'lancar') {
      history.replaceState(null, '', '#/');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      openQuickAdd();
    }
  }, [route]);
  const locked = useLocked();

  if (locked && getPrefs().lock) return <LockScreen />;

  if (data === undefined) return <Skeleton />;
  if (data === null) return <Welcome />;

  const monthArg = arg && /^\d{4}-\d{2}$/.test(arg) ? arg : monthOf(todayKey());
  let screen;
  switch (route) {
    case 'gastos': screen = <Expenses key={monthArg} month={monthArg} />; break;
    case 'agenda': screen = <Calendar key={monthArg} month={monthArg} />; break;
    case 'acerto': screen = <Settle />; break;
    case 'importar': screen = <Import />; break;
    case 'plano': screen = <Plan key={monthArg} month={monthArg} />; break;
    case 'resumo': screen = <Summary key={monthArg} month={monthArg} />; break;
    case 'patrimonio': screen = <NetWorth />; break;
    case 'mes': screen = <Closing month={monthArg} />; break;
    case 'ano': screen = <Year />; break;
    case 'mais': screen = <More />; break;
    case 'perfil': screen = <Profile />; break;
    case 'fixos': screen = <Fixed />; break;
    case 'dividas': screen = <Debts />; break;
    case 'config': screen = <Settings />; break;
    case 'sobre': screen = <About />; break;
    case 'metas': screen = <Goals />; break;
    case 'indicadores': screen = <Indicators />; break;
    default: screen = <Home />;
  }
  const current = MORE.includes(route ?? '') ? 'mais' : route === 'plano' || route === 'resumo' ? 'mes' : route ?? '';
  const activeIdx = TABS.findIndex(([r]) => r === current);

  return (
    <DataContext.Provider value={data}>
      <div className={`screen dir-${dir}`} key={route ?? ''}>
        {screen}
      </div>
      <button className={`fab ${sheetOpen ? 'open' : ''}`} aria-label="Lançar gasto" aria-expanded={sheetOpen} onClick={openQuickAdd}>
        <Icon name="plus" size={28} />
      </button>
      <nav className="tabs" style={{ '--active': Math.max(0, activeIdx) } as CSSProperties}>
        {TABS.map(([r, label, icon]) => (
          <a
            key={r}
            href={`#/${r}`}
            className={current === r ? 'on' : ''}
            aria-current={current === r ? 'page' : undefined}
            onClick={() => current !== r && void haptic()}
          >
            <span className="tab-ico"><Icon name={icon} /></span>
            <span className="tab-label">{label}</span>
          </a>
        ))}
      </nav>
      <QuickAddSheet />
    </DataContext.Provider>
  );
}
