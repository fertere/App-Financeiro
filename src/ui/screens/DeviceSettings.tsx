// Configurações deste aparelho: bloqueio, lembretes e backup automático (fora do backup de dados).
import { useEffect, useState } from 'react';
import { hashPin, newSalt, PIN_MAX, PIN_MIN, validPin } from '../../core/lock';
import { Card, toast, useData } from '../components';
import { biometryAvailable, lastAutoBackup, listLocalBackups, readLocalBackup, runAutoBackup, syncReminders } from '../native';
import { deliverFile, isNative } from '../platform';
import { setPrefs, usePrefs } from '../prefs';
import { Toggle } from './Profile';

export function SecurityCard() {
  const prefs = usePrefs();
  const [editing, setEditing] = useState(false);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [bioOk, setBioOk] = useState(false);
  useEffect(() => void biometryAvailable().then(setBioOk), []);

  async function save() {
    if (!validPin(pin)) return toast(`O PIN precisa ter de ${PIN_MIN} a ${PIN_MAX} números.`);
    if (pin !== pin2) return toast('Os PINs não conferem.');
    const salt = newSalt();
    setPrefs({ lock: { pinHash: await hashPin(pin, salt), salt, length: pin.length, biometric: bioOk } });
    setEditing(false);
    setPin('');
    setPin2('');
    toast('Bloqueio ativado.');
  }

  return (
    <Card title="Bloqueio">
      {prefs.lock && !editing ? (
        <>
          <div className="row"><span>PIN de {prefs.lock.length} dígitos</span><span className="tag">ativo</span></div>
          {bioOk && (
            <div className="row">
              <span>Desbloquear com biometria</span>
              <Toggle checked={prefs.lock.biometric} onChange={(v) => setPrefs({ lock: { ...prefs.lock!, biometric: v } })} />
            </div>
          )}
          <div className="inline">
            <button className="btn small" onClick={() => setEditing(true)}>Trocar PIN</button>
            <button className="btn small danger-text" onClick={() => confirm('Remover o bloqueio do app?') && setPrefs({ lock: null })}>Remover</button>
          </div>
        </>
      ) : editing || !prefs.lock ? (
        editing ? (
          <>
            <div className="grid2">
              <input className="input" type="password" inputMode="numeric" autoComplete="new-password" maxLength={PIN_MAX} placeholder="Novo PIN" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} aria-label="Novo PIN" />
              <input className="input" type="password" inputMode="numeric" autoComplete="new-password" maxLength={PIN_MAX} placeholder="Repita" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} aria-label="Repita o PIN" />
            </div>
            <div className="inline">
              <button className="btn small primary" onClick={save}>Salvar PIN</button>
              <button className="btn small" onClick={() => setEditing(false)}>Cancelar</button>
            </div>
          </>
        ) : (
          <>
            <p className="muted small">Pede um PIN {isNative ? '(ou a biometria) ' : ''}ao abrir o app e ao voltar depois de 1 minuto fora.</p>
            <p className="muted small">Protege contra quem pega o celular desbloqueado. Não cifra os dados guardados no aparelho; para isso, use backup com senha.</p>
            <button className="btn block" onClick={() => setEditing(true)}>Ativar bloqueio por PIN</button>
          </>
        )
      ) : null}
    </Card>
  );
}

export function RemindersCard() {
  const prefs = usePrefs();
  const data = useData();
  const r = prefs.reminders;
  const set = async (patch: Partial<typeof r>) => {
    setPrefs({ reminders: { ...r, ...patch } });
    const res = await syncReminders(data);
    if (res === 'denied') toast('Permita as notificações do Finanças nas configurações do Android.');
  };
  return (
    <Card title="Lembretes">
      {!isNative && <p className="muted small">Notificações agendadas funcionam no app Android (APK). Aqui no navegador, os avisos aparecem em Alertas no Início.</p>}
      <div className="row"><span>Fechar o mês <small className="muted">dia 1º</small></span><Toggle checked={r.closeMonth} onChange={(v) => void set({ closeMonth: v })} /></div>
      <div className="row"><span>Resumo do mês <small className="muted">dia 1º, com destaques</small></span><Toggle checked={r.summary} onChange={(v) => void set({ summary: v })} /></div>
      <div className="row"><span>Parcelas a vencer <small className="muted">na véspera</small></span><Toggle checked={r.installments} onChange={(v) => void set({ installments: v })} /></div>
      <div className="row">
        <span>Horário</span>
        <select className="input narrow" value={r.hour} onChange={(e) => void set({ hour: Number(e.target.value) })} aria-label="Horário dos lembretes">
          {[7, 8, 9, 10, 12, 18, 20, 21].map((h) => <option key={h} value={h}>{h}h</option>)}
        </select>
      </div>
    </Card>
  );
}

export function AutoBackupCard() {
  const prefs = usePrefs();
  const data = useData();
  const [info, setInfo] = useState(lastAutoBackup());
  const [files, setFiles] = useState<string[]>([]);
  useEffect(() => void listLocalBackups().then(setFiles).catch(() => undefined), [info]);

  async function now() {
    try {
      localStorage.removeItem('financas.autobackup.hash');
    } catch {
      /* ignora */
    }
    const i = await runAutoBackup(data).catch((e: Error) => (toast(e.message), null));
    if (i) {
      setInfo(i);
      toast('Backup feito.');
    }
  }
  async function download(name: string) {
    const json = await readLocalBackup(name);
    if (json) await deliverFile(name, json, 'application/json', 'Backup do Finanças');
  }

  return (
    <Card title="Backup automático">
      <div className="row">
        <span>
          Backup diário automático
          <small className="muted"> quando algo muda; guarda os 7 últimos</small>
        </span>
        <Toggle checked={prefs.autoBackup} onChange={(v) => setPrefs({ autoBackup: v })} />
      </div>
      {prefs.autoBackup && (
        <>
          <p className="muted small">
            {info ? `Último: ${new Date(info.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} em ${info.where}.` : 'Nenhum backup automático ainda.'}
            {isNative ? ' Os arquivos ficam em Documentos/Financas e sobrevivem se o app for desinstalado.' : ' No navegador as cópias ficam dentro dele: baixe uma de vez em quando para guardar fora.'}
          </p>
          <button className="btn small" onClick={now}>Fazer agora</button>
          {files.length > 0 && (
            <ul className="tx">
              {files.map((f) => (
                <li key={f}>
                  <div className="grow"><b>{f.replace('financas-auto-', '').replace('.json', '').split('-').reverse().join('/')}</b></div>
                  <button className="btn small" onClick={() => download(f)}>Baixar</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
