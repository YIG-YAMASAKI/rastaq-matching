import { useMemo, useState } from 'react';
import { DateTimeInput } from '../components/DateInput';
import { AppStatusBadge, ConfirmDialog, DistanceLabel, LevelBadge, MatchChips } from '../components/ui';
import { appsOf, byDistance, distanceTarget, fmtAreas, matchPartner, notifiablePartners } from '../lib';
import { useStore } from '../store/AppStore';
import type { Project } from '../types';

/**
 * 募集開始・再募集：通知先の確認・選択。
 * エリア一致は判断材料として表示するだけで、通知先の自動選択・絞り込みには使わない。
 * 再募集（reRecruit）では新しい回答締め切りも入力する。通知先は初期状態で未選択（前回の通知先も選び直す）。
 */
export function RecruitDialog({ project, open, onClose, reRecruit }: { project: Project; open: boolean; onClose: () => void; reRecruit?: boolean }) {
  const { state, actions } = useStore();
  const [selected, setSelected] = useState<string[]>([]);
  const [deadline, setDeadline] = useState('');

  // 案件への応募状況（再募集のとき、業者ごとの前回の状況を表示する）
  const appOf = useMemo(() => new Map(appsOf(state, project.id).map((a) => [a.partnerId, a])), [state, project.id]);
  const decidedHeadcount = [...appOf.values()].filter((a) => a.status === '決定').reduce((s, a) => s + a.availableCount, 0);

  // 通知候補＝承認済み・契約済みの業者すべて（エリア外も含む）。距離の近い順、距離不明は最後
  const candidates = useMemo(
    () =>
      notifiablePartners(state)
        .map((p) => ({ p, m: matchPartner(project, p) }))
        .sort((a, b) => byDistance(a.m, b.m)),
    [state, project],
  );
  // 再募集では、決定済みの業者は候補に表示するが選択できない（グレーアウト）
  const isDecided = (id: string) => !!reRecruit && appOf.get(id)?.status === '決定';
  const selectable = candidates.filter((c) => !isDecided(c.p.id));
  const decidedCount = candidates.length - selectable.length;
  const areaMatched = selectable.filter((c) => c.m.area).map((c) => c.p.id);
  const toggle = (id: string) => {
    if (isDecided(id)) return;
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  const target = distanceTarget(project);

  // 再募集の回答締め切り：現在より後、作業開始より前
  const deadlineError = !reRecruit
    ? ''
    : !deadline
      ? '新しい回答締め切り日時を入力してください'
      : new Date(deadline).getTime() <= Date.now()
        ? '回答締め切りは現在より後にしてください'
        : project.startAt && deadline >= project.startAt
          ? '回答締め切りは作業開始より前にしてください'
          : '';

  return (
    <ConfirmDialog
      open={open}
      title={reRecruit ? '再募集：回答締め切りと通知先の設定' : '募集開始：通知先の選択'}
      confirmLabel={reRecruit ? `${selected.length}社に通知して再募集` : `${selected.length}社に通知して募集開始`}
      disabled={selected.length === 0 || !!deadlineError}
      onCancel={onClose}
      onConfirm={() => {
        if (reRecruit) actions.reRecruit(project.id, deadline, selected);
        else actions.startRecruit(project.id, selected);
        onClose();
      }}
    >
      {reRecruit ? (
        <>
          <p className="dialog-lead">
            「<strong>{project.title}</strong>」をもう一度「募集中」にして、新しい回答締め切りまで応募を受け付けます。
            <br />
            決定人数 <strong>{decidedHeadcount}名</strong>／必要人数 {project.requiredCount}名
            {decidedHeadcount < project.requiredCount && (
              <>
                （あと <strong className="text-danger">{project.requiredCount - decidedHeadcount}名</strong>）
              </>
            )}
            。決定済みの業者はそのまま決定です。
          </p>
          <div className="field">
            <label className="field-label">
              新しい回答締め切り日時<span className="req">必須</span>
            </label>
            <DateTimeInput value={deadline} onChange={setDeadline} />
            {deadline && deadlineError && <div className="field-error">{deadlineError}</div>}
          </div>
        </>
      ) : (
        <p className="dialog-lead">
          「<strong>{project.title}</strong>」（作業エリア：{project.prefecture}）を通知する協力業者を選択してください。
          <br />
          エリア一致・距離は判断材料です。<strong>エリア外の業者も、選択すれば通知できます。</strong>
        </p>
      )}
      <div className="target-summary">
        <span>
          通知候補 <strong>{selectable.length}社</strong>（うちエリア一致 {areaMatched.length}社）
          {decidedCount > 0 && <>・決定済み {decidedCount}社（選択不可）</>}
        </span>
        <span>
          選択中 <strong>{selected.length}社</strong>
        </span>
        <span>距離：協力業者の住所 → {target.label}（直線・近い順）</span>
      </div>
      <div className="target-tools">
        <button className="link-btn" onClick={() => setSelected(selectable.map((c) => c.p.id))}>
          表示中の候補をすべて選択（{selectable.length}社）
        </button>
        <button className="link-btn" onClick={() => setSelected(areaMatched)}>
          エリア一致の業者を選択（{areaMatched.length}社）
        </button>
        <button className="link-btn" onClick={() => setSelected(selectable.filter((c) => c.m.area && c.m.workType && c.m.level).map((c) => c.p.id))}>
          全条件一致の業者を選択
        </button>
        <button className="link-btn" onClick={() => setSelected([])}>
          選択解除
        </button>
      </div>
      <ul className="target-list">
        {candidates.map(({ p, m }) => {
          const app = appOf.get(p.id);
          const decided = isDecided(p.id);
          return (
            <li key={p.id}>
              <label
                className={`${selected.includes(p.id) ? 'checked' : ''} ${m.area ? '' : 'outside'} ${decided ? 'disabled' : ''}`}
                title={decided ? '決定済みのため選択できません' : undefined}
              >
                <input type="checkbox" checked={selected.includes(p.id)} disabled={decided} onChange={() => toggle(p.id)} />
                <div className="target-main">
                  <div className="target-name">
                    {p.companyName} <LevelBadge level={p.skillLevel} />
                    {reRecruit && (app ? <AppStatusBadge status={app.status} /> : project.notifiedPartnerIds.includes(p.id) && <span className="muted small">前回通知済み・未回答</span>)}
                  </div>
                  <div className="cell-sub">対応エリア：{fmtAreas(p.areas)}</div>
                  <MatchChips m={m} />
                </div>
                <div className="target-dist">
                  <DistanceLabel m={m} />
                </div>
              </label>
            </li>
          );
        })}
      </ul>
      {reRecruit && (
        <p className="muted small">
          ※ 再募集で応募できるのは、ここで選んだ業者だけです。前回「見送り」「辞退」「未回答」の業者は、選ばない限り応募できません。
        </p>
      )}
      <p className="muted small">※ 実際の通知（メール・プッシュ通知）は送信されません。デモでは協力業者スマホ画面に案件が表示されます。</p>
    </ConfirmDialog>
  );
}
