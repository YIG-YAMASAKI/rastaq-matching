import { useMemo, useState } from 'react';
import { AppStatusBadge, ConfirmDialog, DistanceLabel, LevelBadge, MatchChips } from '../components/ui';
import { appsOf, byDistance, distanceTarget, fmtAreas, matchPartner, notifiablePartners } from '../lib';
import { useStore } from '../store/AppStore';
import type { Project } from '../types';

/**
 * 直接依頼済み登録：電話等でRASTAQが直接依頼し、引き受けが決まっている協力業者をシステムに登録する。
 * 募集（応募→締め切り→選定）は行わず、登録した業者を「決定」、案件を「手配完了」にする。
 * 業者への依頼・合意はシステム外で済んでいる前提のため、業者側の承諾ステップは無い。
 * 条件一致（エリア・工種・熟練度）は参考表示のみ。一致していない業者もすべて選択できる。
 */
export function DirectRequestDialog({ project, open, onClose }: { project: Project; open: boolean; onClose: () => void }) {
  const { state, actions } = useStore();
  // 業者ID → 依頼済みの人数
  const [counts, setCounts] = useState<Record<string, number>>({});

  // 案件への応募状況。手配完了の案件から追加で登録する場合、決定済みの人数・業者を考慮する
  const appOf = useMemo(() => new Map(appsOf(state, project.id).map((a) => [a.partnerId, a])), [state, project.id]);
  const decidedHeadcount = [...appOf.values()].filter((a) => a.status === '決定').reduce((s, a) => s + a.availableCount, 0);
  const needed = Math.max(0, project.requiredCount - decidedHeadcount);

  // 候補＝承認済み・契約済みの業者すべて（条件の一致・不一致を問わない）。距離の近い順、距離不明は最後
  const candidates = useMemo(
    () =>
      notifiablePartners(state)
        .map((p) => ({ p, m: matchPartner(project, p) }))
        .sort((a, b) => byDistance(a.m, b.m)),
    [state, project],
  );
  // 決定済みの業者は候補に表示するが選択できない（グレーアウト）
  const isDecided = (id: string) => appOf.get(id)?.status === '決定';
  const selectable = candidates.filter((c) => !isDecided(c.p.id));
  const decidedCount = candidates.length - selectable.length;
  const selectedIds = Object.keys(counts);
  const total = selectedIds.reduce((s, id) => s + (counts[id] || 0), 0);
  const invalidCount = selectedIds.some((id) => !counts[id] || counts[id] < 1);
  const target = distanceTarget(project);

  const defaultCount = (workerCount: number) => Math.max(1, Math.min(needed || project.requiredCount, workerCount || 1));
  const toggle = (id: string, workerCount: number) =>
    !isDecided(id) &&
    setCounts((c) => {
      if (id in c) {
        const { [id]: _removed, ...rest } = c;
        return rest;
      }
      return { ...c, [id]: defaultCount(workerCount) };
    });

  return (
    <ConfirmDialog
      open={open}
      title="直接依頼済み登録：依頼済みの業者を登録"
      confirmLabel={project.status === '手配完了' ? `${selectedIds.length}社を依頼済みとして追加登録する` : `${selectedIds.length}社を依頼済みとして登録し、手配完了にする`}
      disabled={selectedIds.length === 0 || invalidCount}
      onCancel={onClose}
      onConfirm={() => {
        actions.directRequest(project.id, selectedIds.map((id) => ({ partnerId: id, count: counts[id] })));
        onClose();
      }}
    >
      <p className="dialog-lead">
        電話などで<strong>すでに直接依頼し、引き受けが決まっている協力業者</strong>を、「<strong>{project.title}</strong>」の手配先として登録します（必要人数 {project.requiredCount}名）。
        <br />
        募集は行いません。登録すると案件は「手配完了」になり、登録した業者には「決定」として表示されます。
        <strong>条件（エリア・工種・熟練度）が一致していない業者も選択できます。</strong>
        {decidedHeadcount > 0 && (
          <>
            <br />
            決定済み {decidedHeadcount}名（決定済みの業者はグレーで表示し、選択できません）。あと <strong>{needed}名</strong>です。
          </>
        )}
      </p>
      <div className="target-summary">
        <span>
          候補 <strong>{selectable.length}社</strong>
          {decidedCount > 0 && <>・決定済み {decidedCount}社（選択不可）</>}
        </span>
        <span>
          選択中 <strong>{selectedIds.length}社</strong>・合計 <strong className={total < needed ? 'text-danger' : ''}>{total}名</strong>／{decidedHeadcount > 0 ? `残り必要 ${needed}名` : `必要 ${project.requiredCount}名`}
        </span>
        <span>距離：協力業者の住所 → {target.label}（直線・近い順）</span>
      </div>
      <div className="target-tools">
        <button
          className="link-btn"
          onClick={() => setCounts(Object.fromEntries(selectable.map(({ p }) => [p.id, counts[p.id] ?? defaultCount(p.workerCount)])))}
        >
          すべて選択（{selectable.length}社）
        </button>
        <button className="link-btn" onClick={() => setCounts({})}>
          選択解除
        </button>
      </div>
      <ul className="target-list">
        {candidates.map(({ p, m }) => {
          const checked = p.id in counts;
          const decided = isDecided(p.id);
          return (
            <li key={p.id}>
              <label
                className={`${checked ? 'checked' : ''} ${m.area ? '' : 'outside'} ${decided ? 'disabled' : ''}`}
                title={decided ? '決定済みのため選択できません' : undefined}
              >
                <input type="checkbox" checked={checked} disabled={decided} onChange={() => toggle(p.id, p.workerCount)} />
                <div className="target-main">
                  <div className="target-name">
                    {p.companyName} <LevelBadge level={p.skillLevel} />
                    {appOf.get(p.id) && <AppStatusBadge status={appOf.get(p.id)!.status} />}
                  </div>
                  <div className="cell-sub">
                    対応エリア：{fmtAreas(p.areas)} ・ 作業可能人数 {p.workerCount}名
                  </div>
                  <MatchChips m={m} />
                </div>
                <div className="target-dist">
                  <DistanceLabel m={m} />
                  {checked && (
                    <div className="input-suffix direct-count">
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={counts[p.id] || ''}
                        onChange={(e) => setCounts((c) => ({ ...c, [p.id]: Number(e.target.value) }))}
                        aria-label={`${p.companyName}の依頼済み人数`}
                      />
                      <span>名</span>
                    </div>
                  )}
                </div>
              </label>
            </li>
          );
        })}
      </ul>
      {total > 0 && total < needed && <p className="text-danger small">合計人数が{decidedHeadcount > 0 ? '残りの' : ''}必要人数（{needed}名）に足りていません（このまま登録することもできます）。</p>}
      <p className="muted small">
        ※ 業者ごとに、依頼して引き受けが決まっている人数を入力してください。このシステムから業者へ依頼の連絡は送りません（依頼はシステム外で済んでいる前提です）。登録した業者のスマホ画面には「決定」として表示されます。
      </p>
    </ConfirmDialog>
  );
}
