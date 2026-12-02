// Rede de segurança: um erro numa tela não pode prender os dados. Mostra o erro, oferece exportar o
// backup direto do banco (sem depender das telas) e recarregar.
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { makeBackup } from '../core/schema';
import { todayKey } from '../core/months';
import { loadAll } from '../db/db';
import { deliverFile } from './platform';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro na tela:', error, info.componentStack);
  }

  async exportBackup() {
    try {
      const data = await loadAll();
      if (!data) return alert('Não há dados salvos neste aparelho.');
      await deliverFile(`financas-backup-${todayKey()}.json`, JSON.stringify(makeBackup(data, __APP_VERSION__), null, 2), 'application/json', 'Backup do Finanças');
    } catch (e) {
      alert(`Não foi possível exportar: ${(e as Error).message}`);
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <main className="page welcome" role="alert">
        <h1 className="welcome-step">Algo deu errado</h1>
        <p className="muted">Seus dados continuam salvos no aparelho. Exporte um backup por garantia e recarregue o app.</p>
        <button className="btn primary block" onClick={() => void this.exportBackup()}>Exportar backup agora</button>
        <button className="btn block" onClick={() => {
          location.hash = '#/';
          location.reload();
        }}>Recarregar o app</button>
        <details className="muted small">
          <summary>Detalhes do erro (para relatar)</summary>
          <pre className="error-pre">{`${error.name}: ${error.message}\nVersão ${__APP_VERSION__}`}</pre>
        </details>
      </main>
    );
  }
}
