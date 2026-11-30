import type { Alert, AlertTarget } from '../../core/alerts';
import type { AppData } from '../../core/types';
import { putDebt } from '../../db/actions';
import { toast } from '../components';
import { Icon } from '../icons';
import { haptic } from '../platform';

/** Marca uma parcela como paga, com "Desfazer". */
export async function payInstallment(data: AppData, debtId: string, index: number) {
  const debt = data.debts.find((d) => d.id === debtId);
  if (!debt) return;
  const set = (v: boolean) => putDebt({ ...debt, paid: debt.paid.map((p, j) => (j === index ? v : p)) });
  await set(true);
  void haptic('success');
  toast(`${debt.name}: parcela ${index + 1} paga.`, () => void set(false));
}

/** Ação direta que cada tipo de alvo oferece (o núcleo só diz o que o alerta aponta). */
function action(t: AlertTarget, data: AppData): { label: string; href?: string; run?: () => void } {
  switch (t.kind) {
    case 'debtInstallment':
      return { label: 'Marcar como paga', run: () => void payInstallment(data, t.debtId, t.index) };
    case 'month':
      return { label: 'Ver o mês', href: `#/mes/${t.month}` };
    case 'category':
      return { label: `Ver ${t.category}`, href: `#/gastos/${t.month}` };
    case 'expense':
      return { label: 'Ver lançamento', href: `#/gastos/${t.month}` };
  }
}

export function AlertList({ alerts, data }: { alerts: Alert[]; data: AppData }) {
  return (
    <ul className="alerts">
      {alerts.map((a) => {
        const act = a.target && action(a.target, data);
        return (
          <li key={a.key} className={`alert ${a.severity}`}>
            <Icon name={a.severity} size={20} />
            <div className="grow">
              <strong>{a.title}</strong>
              <span>{a.message}</span>
            </div>
            {act &&
              (act.href ? (
                <a className="alert-act" href={act.href}>{act.label}</a>
              ) : (
                <button className="alert-act" onClick={act.run}>{act.label}</button>
              ))}
          </li>
        );
      })}
    </ul>
  );
}
