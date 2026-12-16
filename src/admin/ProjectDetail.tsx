import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AppStatusBadge,
  Badge,
  ConfirmDialog,
  DemoNote,
  EmptyState,
  GeoStatus,
  InfoRow,
  LevelBadge,
  LevelMeter,
  DistanceLabel,
  MatchChips,
  ProjectStatusBadge,
} from '../components/ui';
import { levelDef } from '../data/master';
import { applicantRate, appsOf, autoPaymentDue, paymentDueOf, byDistance, distanceTarget, fmtAreas, fmtDateTime, fmtDeadline, fmtFull, fmtRange, fmtYmd, matchPartner, remaining, timeOf, yen } from '../lib';
import { useStore } from '../store/AppStore';
import type { Application, Partner, ProjectStatus } from '../types';
import { PageHeader } from './AdminLayout';
import { DirectRequestDialog } from './DirectRequestDialog';
import { RecruitDialog } from './RecruitDialog';

type Tab = 'applicants' | 'info' | 'targets' | 'history';
type SortKey = 'distance' | 'appliedAt' | 'skill';

export function ProjectDetail() {
  const { id } = useParams();
  const { state, actions } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const project = state.projects.find((p) => p.id === id);

  const [tab, setTab] = useState<Tab>('applicants');
  const [sort, setSort] = useState<SortKey>('distance');
  const [selected, setSelected] = useState<string[]>([]);
  const [recruitOpen, setRecruitOpen] = useState(false);
  const [directOpen, setDirectOpen] = useState(false);
  const [reRecruitOpen, setReRecruitOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | 'close' | 'startSelect' | 'select' | 'cancel' | 'start' | 'complete' | 'revert'>(null);
  const [changeTarget, setChangeTarget] = useState<{ app: Application; to: '決定' | '見送り' } | null>(null);

  // 登録画面から「保存して募集開始」「保存して直接依頼済み登録」で遷移してきた場合
  useEffect(() => {
    const st = location.state as { openRecruit?: boolean; openDirect?: boolean } | null;
    if (st?.openRecruit || st?.openDirect) {
      if (st.openRecruit) setRecruitOpen(true);
      else setDirectOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate]);

  const rows = useMemo(() => {
    if (!project) return [];
    return appsOf(state, project.id)
      .map((a) => {
        const partner = state.partners.find((p) => p.id === a.partnerId)!;
        return { a, partner, m: matchPartner(project, partner) };
      })
      .filter((r) => r.partner);
  }, [state, project]);

  if (!project) {
    return (
      <div className="card">
        <EmptyState icon="❓" title="案件が見つかりません">
          <Link to="/admin/projects">案件一覧に戻る</Link>
        </EmptyState>
      </div>
    );
  }

  // 今回の募集で確認が必要な「応募済み」を上に、前回までに結果が出た「決定」「見送り」を下に並べる
  const STATUS_ORDER: Record<string, number> = { 応募済み: 0, 決定: 1, 見送り: 2 };
  const active = rows
    .filter((r) => r.a.status !== '辞退')
    .sort((x, y) => {
      const byStatus = (STATUS_ORDER[x.a.status] ?? 9) - (STATUS_ORDER[y.a.status] ?? 9);
      if (byStatus !== 0) return byStatus;
      if (sort === 'distance') return byDistance(x.m, y.m) || x.a.appliedAt.localeCompare(y.a.appliedAt);
      if (sort === 'skill') return y.partner.skillLevel - x.partner.skillLevel;
      return x.a.appliedAt.localeCompare(y.a.appliedAt);
    });
  const declined = rows.filter((r) => r.a.status === '辞退');
  const noResponse = project.notifiedPartnerIds.filter((pid) => !rows.some((r) => r.partner.id === pid));

  const selecting = project.status === '選定中';
  const resultFixed = project.status === '手配完了' || project.status === '施工中';
  // 選定の対象＝「応募済み」の業者だけ（再募集前に決定・見送りになった業者は対象外）
  const pending = active.filter((r) => r.a.status === '応募済み');
  const selectedHeadcount = pending.filter((r) => selected.includes(r.partner.id)).reduce((s, r) => s + r.a.availableCount, 0);
  const decidedHeadcount = active.filter((r) => r.a.status === '決定').reduce((s, r) => s + r.a.availableCount, 0);
  const shortage = decidedHeadcount < project.requiredCount;
  // 再募集：応募締め切り・選定中、または決定人数が必要人数に満たない手配完了。
  // ただし前回の募集の選定（応募済みの業者を決定・見送りにする）を済ませてからでないと再募集できない
  const reRecruitStage = project.status === '応募締め切り' || project.status === '選定中' || (project.status === '手配完了' && shortage);
  const canReRecruit = reRecruitStage && pending.length === 0;
  const lv = levelDef(project.difficulty);
  const target = distanceTarget(project);
  const r = remaining(project.deadline);
  const startTime = timeOf(project.startAt);
  const startPassed = startTime !== null && startTime <= Date.now();

  const toggle = (pid: string) => setSelected((s) => (s.includes(pid) ? s.filter((x) => x !== pid) : [...s, pid]));
  const unreadOf = (pid: string) =>
    state.messages.filter((m) => m.projectId === project.id && m.partnerId === pid && m.sender === 'partner' && !m.readByRastaq).length;
  const projectHistory = state.history.filter((h) => h.projectId === project.id);

  const statusAction = (to: ProjectStatus) => {
    actions.setProjectStatus(project.id, to);
    setConfirm(null);
  };

  // ===== ヘッダー操作（ステータスごと） =====
  const headerActions = (
    <>
      {!['完了', '中止'].includes(project.status) && (
        <Link to={`/admin/projects/${project.id}/edit`} className="btn btn-outline">
          編集
        </Link>
      )}
      {project.status === '下書き' && (
        <>
          <button className="btn btn-outline" onClick={() => setDirectOpen(true)}>
            直接依頼済み登録
          </button>
          <button className="btn btn-primary" onClick={() => setRecruitOpen(true)}>
            募集を開始する
          </button>
        </>
      )}
      {project.status === '募集中' && (
        <button className="btn btn-primary" onClick={() => setConfirm('close')}>
          応募を締め切って選定を開始
        </button>
      )}
      {project.status === '手配完了' && (
        <button className="btn btn-outline" onClick={() => setDirectOpen(true)}>
          直接依頼済み登録
        </button>
      )}
      {reRecruitStage && (
        <button
          className="btn btn-outline"
          disabled={!canReRecruit}
          title={canReRecruit ? undefined : `選定待ちの応募者が${pending.length}社います。先に選定結果を確定してから再募集してください`}
          onClick={() => setReRecruitOpen(true)}
        >
          再募集する
        </button>
      )}
      {project.status === '応募締め切り' && (
        <button className="btn btn-primary" onClick={() => setConfirm('startSelect')}>
          選定を開始する
        </button>
      )}
      {project.status === '手配完了' && (
        <button className="btn btn-primary" onClick={() => setConfirm('start')}>
          施工開始にする
        </button>
      )}
      {(project.status === '施工中' || project.status === '完了') && (
        <button className="btn btn-outline" onClick={() => setConfirm('revert')}>
          {project.status === '施工中' ? '手配完了に戻す' : '施工中に戻す'}
        </button>
      )}
      {project.status === '施工中' && (
        <button className="btn btn-primary" onClick={() => setConfirm('complete')}>
          完了にする
        </button>
      )}
      {!['完了', '中止'].includes(project.status) && (
        <button className="btn btn-danger-ghost" onClick={() => setConfirm('cancel')}>
          中止
        </button>
      )}
    </>
  );

  // ===== ステータスに応じた案内 =====
  const guide: Partial<Record<ProjectStatus, { tone: string; text: string }>> = {
    下書き: { tone: 'info', text: '下書きです。「募集を開始する」で通知対象業者を確認し、案件を通知します。' },
    募集中: {
      tone: r.passed ? 'warning' : 'info',
      text: r.passed
        ? '回答締め切りを過ぎています。「応募を締め切って選定を開始」を押して選定に進んでください。'
        : `応募受付中です${r.invalid ? '' : `（${r.text}）`}。締め切り後に、集まった応募者の中から選定します。先着順での自動決定は行いません。`,
    },
    応募締め切り: {
      tone: 'warning',
      text:
        pending.length > 0
          ? '応募を締め切りました。「選定を開始する」を押し、応募者を比較して決定する業者を選んでください。応募が足りない場合も、先に選定結果を確定してから「再募集する」で締め切りを設定し直してください。'
          : '応募を締め切りました。選定待ちの応募者がいないため、「再募集する」で締め切りを設定し直して募集できます。',
    },
    選定中: {
      tone: 'warning',
      text:
        pending.length > 0
          ? '選定中です。決定する業者にチェックを入れ、「選定結果を確定して通知」を押してください。チェックしなかった業者は「見送り」になります。応募が足りない場合は、選定結果を確定したあとに「再募集する」で締め切りを設定し直せます。'
          : '選定待ちの応募者はいません。必要人数に足りない場合は「再募集する」で締め切りを設定し直して募集できます。',
    },
    手配完了: shortage
      ? startPassed
        ? {
            tone: 'danger',
            text: `決定人数が必要人数に${project.requiredCount - decidedHeadcount}名足りないまま、作業開始日時を過ぎています。人数が足りないため、自動では「施工中」にしていません。実際に作業を始めている場合は「施工開始にする」を押してください。`,
          }
        : {
            tone: 'warning',
            text: `手配完了ですが、決定人数が必要人数に${project.requiredCount - decidedHeadcount}名足りていません。「再募集する」で締め切りを設定し直して募集するか、「直接依頼済み登録」で依頼済みの業者を登録してください。人数が足りないままでは、作業開始日時になっても自動で「施工中」になりません。`,
          }
      : {
          tone: 'success',
          text: project.autoStatusPaused
            ? '選定結果を通知済みです。必要に応じて個別に結果を変更できます（変更時も通知されます）。'
            : `選定結果を通知済みです。作業開始日時（${fmtFull(project.startAt)}）になると、自動で「施工中」になります。必要に応じて個別に結果を変更できます（変更時も通知されます）。`,
        },
    施工中: {
      tone: 'success',
      text: project.autoStatusPaused ? '施工中です。' : `施工中です。作業終了日時（${fmtFull(project.endAt)}）になると、自動で「完了」になります。`,
    },
    完了: { tone: 'success', text: 'この案件は完了しました。誤って完了になった場合は「施工中に戻す」で戻せます。' },
    中止: { tone: 'danger', text: 'この案件は中止されました。' },
  };
  const g = guide[project.status];

  return (
    <>
      <PageHeader
        back={
          <Link to="/admin/projects" className="link-sm">
            ← 案件一覧
          </Link>
        }
        title={
          <>
            {project.title} <ProjectStatusBadge status={project.status} />
          </>
        }
        sub={
          <>
            {project.workCategory} ・ {project.prefecture} ・ {fmtRange(project.startAt, project.endAt)} ・ 必要 {project.requiredCount}名
          </>
        }
        actions={headerActions}
      />

      {g && <div className={`notice notice-${g.tone}`}>{g.text}</div>}
      {project.autoStatusPaused && (project.status === '手配完了' || project.status === '施工中') && (
        <div className="notice notice-warning">
          ステータスを手動で戻したため、この案件の自動のステータス更新（作業開始日時で施工中、作業終了日時で完了）を止めています。{' '}
          <button className="btn btn-sm btn-outline" onClick={() => actions.resumeAutoStatus(project.id)}>
            自動更新を再開する
          </button>
        </div>
      )}

      <div className="kpis">
        <div className="kpi">
          <span>通知済み</span>
          <strong>{project.notifiedPartnerIds.length}社</strong>
        </div>
        <div className="kpi">
          <span>応募</span>
          <strong>{active.length}社</strong>
        </div>
        <div className="kpi">
          <span>辞退</span>
          <strong>{declined.length}社</strong>
        </div>
        <div className="kpi">
          <span>未回答</span>
          <strong>{noResponse.length}社</strong>
        </div>
        <div className="kpi">
          <span>決定人数 / 必要人数</span>
          <strong className={decidedHeadcount >= project.requiredCount ? 'text-success' : ''}>
            {decidedHeadcount} / {project.requiredCount}名
          </strong>
        </div>
        <div className="kpi">
          <span>回答締め切り</span>
          <strong>{fmtDeadline(project.deadline)}</strong>
        </div>
      </div>

      <div className="tabs">
        {(
          [
            ['applicants', `応募者・選定（${active.length}）`],
            ['info', '案件情報'],
            ['targets', `通知対象業者（${project.notifiedPartnerIds.length}）`],
            ['history', `履歴（${projectHistory.length}）`],
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'applicants' && (
        <div className="card">
          <div className="card-head">
            <h2>応募者一覧</h2>
            <div className="card-head-tools">
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                <option value="distance">{target.kind === 'office' ? 'オフィス' : '現場'}までの距離が近い順</option>
                <option value="skill">熟練度が高い順</option>
                <option value="appliedAt">応募日時が早い順</option>
              </select>
            </div>
          </div>
          <DemoNote>
            距離（{target.kind === 'office' ? `協力業者の住所 → ${target.label}` : '協力業者の住所 → 作業場所'}の直線距離）と条件一致は<strong>選定の参考情報</strong>です。座標はデモ用の代表座標のため、実際の距離とは異なる場合があります。システムによる自動決定・先着順の決定は行わず、RASTAQ担当者が手動で選定します。
          </DemoNote>

          {active.length === 0 ? (
            <EmptyState icon="🙋" title="まだ応募はありません">
              {project.status === '下書き' ? '募集を開始すると、協力業者からの応募がここに表示されます。' : '協力業者からの応募をお待ちください。'}
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table applicants">
                <thead>
                  <tr>
                    {selecting && <th className="col-check">決定</th>}
                    <th>会社名</th>
                    <th>対応エリア / 工種</th>
                    <th>熟練度・資格</th>
                    <th className="num">距離（直線・参考）</th>
                    <th className="num col-rate">単価（人日）</th>
                    <th>応募日時</th>
                    <th className="num">派遣可能</th>
                    <th>コメント</th>
                    <th>ステータス</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {active.map(({ a, partner, m }) => {
                    const checked = selected.includes(partner.id);
                    const unread = unreadOf(partner.id);
                    const rate = <RateCell rate={applicantRate(project, partner)} />;
                    const selectable = selecting && a.status === '応募済み'; // 決定・見送り済み（再募集前の結果）は選定し直さない
                    return (
                      <tr key={a.id} className={checked ? 'row-selected' : ''} onClick={selectable ? () => toggle(partner.id) : undefined}>
                        {selecting && (
                          <td className="col-check">
                            {selectable ? (
                              <input type="checkbox" checked={checked} onChange={() => toggle(partner.id)} onClick={(e) => e.stopPropagation()} />
                            ) : (
                              <span className="muted small">確定済</span>
                            )}
                          </td>
                        )}
                        <td className="m-name">
                          <Link to={`/admin/partners/${partner.id}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
                            {partner.companyName}
                          </Link>
                          <div className="cell-sub">{partner.contactName}</div>
                          <div className="rate-inline">単価 {rate}</div>
                          <MatchChips m={m} />
                        </td>
                        <td className="m-areas">
                          <div className="small">{fmtAreas(partner.areas)}</div>
                          <div className="tags">
                            {partner.workTypes.map((w) => (
                              <span key={w} className={`tag ${m.matchedWorkTypes.includes(w) ? 'tag-hit' : ''}`}>
                                {w}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="m-skill">
                          <div className="skill">
                            <LevelBadge level={partner.skillLevel} /> <LevelMeter level={partner.skillLevel} />
                            <span className="muted small">経験{partner.experienceYears}年</span>
                          </div>
                          <div className="cell-sub">{partner.qualifications.join('、')}</div>
                        </td>
                        <td className="num m-inline" data-label="距離">
                          <DistanceLabel m={m} />
                        </td>
                        <td className="num nowrap col-rate">{rate}</td>
                        <td className="nowrap m-inline" data-label="応募">{fmtDateTime(a.appliedAt)}</td>
                        <td className="num m-inline" data-label="派遣可能">{a.availableCount}名</td>
                        <td className="comment" data-label="コメント">{a.comment || <span className="muted">—</span>}</td>
                        <td className="m-status">
                          <AppStatusBadge status={a.status} />
                          {a.resultNotifiedAt && <div className="cell-sub notified">✉ 通知済 {fmtDateTime(a.resultNotifiedAt)}</div>}
                        </td>
                        <td className="nowrap m-actions" onClick={(e) => e.stopPropagation()}>
                          <Link to={`/admin/chats/${project.id}/${partner.id}`} className="btn btn-ghost btn-sm">
                            チャット{unread > 0 && <span className="dot-count">{unread}</span>}
                          </Link>
                          {resultFixed && a.status === '決定' && (
                            <button className="btn btn-ghost btn-sm text-danger" onClick={() => setChangeTarget({ app: a, to: '見送り' })}>
                              見送りに変更
                            </button>
                          )}
                          {resultFixed && a.status === '見送り' && (
                            <button className="btn btn-ghost btn-sm" onClick={() => setChangeTarget({ app: a, to: '決定' })}>
                              決定に変更
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {declined.length > 0 && (
            <div className="declined">
              <h3>辞退した業者（{declined.length}）</h3>
              <ul>
                {declined.map(({ a, partner }) => (
                  <li key={a.id}>
                    <span>{partner.companyName}</span>
                    <span className="muted">{a.comment}</span>
                    <span className="muted small">{fmtDateTime(a.appliedAt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {selecting && (
            <div className="select-bar">
              <div>
                <div className="select-count">
                  {decidedHeadcount > 0 && <>決定済み {decidedHeadcount}名 ＋ </>}
                  決定予定：<strong>{selected.length}社</strong>（派遣可能 計{selectedHeadcount}名） ／ 必要人数 {project.requiredCount}名
                </div>
                {selected.length === 0 && pending.length > 0 && <div className="text-warning small">全員を見送りにして確定します（その後、再募集できます）</div>}
                {selected.length > 0 && decidedHeadcount + selectedHeadcount < project.requiredCount && <div className="text-warning small">必要人数に足りていません</div>}
                {decidedHeadcount + selectedHeadcount > project.requiredCount && <div className="text-warning small">必要人数を超えています（調整はチャットで確認してください）</div>}
              </div>
              <button className="btn btn-success btn-lg" disabled={pending.length === 0} onClick={() => setConfirm('select')}>
                選定結果を確定して通知
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'info' && (
        <div className="card">
          <dl className="info-grid">
            <InfoRow label="案件名">{project.title}</InfoRow>
            <InfoRow label="作業エリア">{project.prefecture || <span className="text-warning">未設定</span>}</InfoRow>
            <InfoRow label="作業場所住所">
              {project.address}
              <GeoStatus address={project.address} />
            </InfoRow>
            <InfoRow label="作業内容">
              {project.workCategory}
              {project.workDetail && <div className="muted">{project.workDetail}</div>}
            </InfoRow>
            <InfoRow label="難易度">
              <LevelBadge level={project.difficulty} withName />
              {lv.provisional && <Badge tone="amber">仮の説明</Badge>}
              <div className="muted small">{lv.description}</div>
            </InfoRow>
            <InfoRow label="必要人数">{project.requiredCount}名</InfoRow>
            <InfoRow label="作業日時">
              {fmtFull(project.startAt)} 〜 {fmtFull(project.endAt)}
            </InfoRow>
            <InfoRow label="検査の完了期日">{project.inspectionDueDate ? fmtYmd(project.inspectionDueDate) : <span className="muted">なし</span>}</InfoRow>
            <InfoRow label="支払期日">
              {fmtYmd(paymentDueOf(project))}
              {paymentDueOf(project) === autoPaymentDue(project) && <span className="muted small">（月末締め・翌月末払い）</span>}
            </InfoRow>
            <InfoRow label="集合方法">
              {project.meetingMethod}
              {target.kind === 'office' && <div className="muted">{target.address}</div>}
            </InfoRow>
            <InfoRow label="集合場所・時刻">{project.meetingPlace}</InfoRow>
            <InfoRow label="距離の計算">協力業者の住所 → {target.label}（直線距離・参考）</InfoRow>
            <InfoRow label="交通費">実費支給</InfoRow>
            <InfoRow label="回答締め切り">{fmtDeadline(project.deadline, fmtFull)}</InfoRow>
            <InfoRow label="単価">
              {project.customRate !== null ? (
                <>
                  個別単価 {yen(project.customRate)}／人日 <Badge tone="amber">仮設定</Badge>
                </>
              ) : (
                '各協力業者の契約書単価を適用'
              )}
            </InfoRow>
            <InfoRow label="特記事項">{project.notes && <span className="pre">{project.notes}</span>}</InfoRow>
            <InfoRow label="添付資料">
              {project.attachments.length > 0 && (
                <div className="attach-grid">
                  {project.attachments.map((f) => (
                    <div key={f} className="attach">
                      <div className="attach-thumb">{/\.(jpe?g|png|gif|heic)$/i.test(f) ? '🖼' : '📄'}</div>
                      <div className="attach-name">{f}</div>
                    </div>
                  ))}
                </div>
              )}
            </InfoRow>
            <InfoRow label="登録日時">{fmtFull(project.createdAt)}</InfoRow>
            {(project.recruitStartedAt || !project.directRequestedAt) && (
              <InfoRow label="募集開始日時">{project.recruitStartedAt && fmtFull(project.recruitStartedAt)}</InfoRow>
            )}
            {!!project.reRecruitCount && project.reRecruitedAt && (
              <InfoRow label="再募集">
                {project.reRecruitCount}回（最終 {fmtFull(project.reRecruitedAt)}）
              </InfoRow>
            )}
            {project.directRequestedAt && (
              <InfoRow label="直接依頼済み登録日時">
                {fmtFull(project.directRequestedAt)} <Badge tone="blue">直接依頼済み</Badge>
              </InfoRow>
            )}
          </dl>
        </div>
      )}

      {tab === 'targets' && (
        <div className="card">
          {project.notifiedPartnerIds.length === 0 ? (
            <EmptyState icon="📣" title="まだ通知していません">
              {project.status === '下書き' && (
                <div className="btn-row">
                  <button className="btn btn-outline" onClick={() => setDirectOpen(true)}>
                    直接依頼済みの業者を登録
                  </button>
                  <button className="btn btn-primary" onClick={() => setRecruitOpen(true)}>
                    通知対象を確認して募集開始
                  </button>
                </div>
              )}
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>会社名</th>
                    <th>条件一致（参考）</th>
                    <th className="num">距離（直線・参考）</th>
                    <th>回答状況</th>
                    {project.recruitTargetIds && <th>今回の再募集</th>}
                  </tr>
                </thead>
                <tbody>
                  {project.notifiedPartnerIds
                    .map((pid) => state.partners.find((p) => p.id === pid))
                    .filter((p): p is Partner => !!p)
                    .map((p) => ({ p, m: matchPartner(project, p) }))
                    .sort((x, y) => byDistance(x.m, y.m))
                    .map(({ p, m }) => {
                      const a = rows.find((x) => x.partner.id === p.id)?.a;
                      return (
                        <tr key={p.id}>
                          <td>
                            <Link to={`/admin/partners/${p.id}`} className="cell-link">
                              {p.companyName}
                            </Link>
                          </td>
                          <td>
                            <MatchChips m={m} />
                          </td>
                          <td className="num">
                            <DistanceLabel m={m} />
                          </td>
                          <td>{a ? <AppStatusBadge status={a.status} /> : <AppStatusBadge status="未回答" />}</td>
                          {project.recruitTargetIds && (
                            <td>{project.recruitTargetIds.includes(p.id) ? <Badge tone="navy">通知先・応募可</Badge> : <span className="muted small">対象外</span>}</td>
                          )}
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="card">
          {projectHistory.length === 0 ? (
            <EmptyState title="履歴はありません" />
          ) : (
            <ul className="timeline">
              {projectHistory.map((h) => (
                <li key={h.id}>
                  <span className="tl-at">{fmtDateTime(h.at)}</span>
                  <span className="tl-type">{h.type}</span>
                  <span>{h.message}</span>
                  <span className="muted small">{h.actor}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ===== ダイアログ ===== */}
      {recruitOpen && <RecruitDialog project={project} open onClose={() => setRecruitOpen(false)} />}
      {directOpen && <DirectRequestDialog project={project} open onClose={() => setDirectOpen(false)} />}
      {reRecruitOpen && (
        <RecruitDialog
          project={project}
          open
          reRecruit
          onClose={() => {
            setReRecruitOpen(false);
            setSelected([]);
          }}
        />
      )}

      <ConfirmDialog
        open={confirm === 'close'}
        title="応募の締め切りと選定の開始"
        confirmLabel="締め切って選定を開始"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          actions.closeRecruit(project.id);
          setConfirm(null);
        }}
      >
        応募の受付を締め切り、ステータスを「選定中」にします。締め切り後は協力業者からの応募ができなくなります。
        <br />
        現在の応募：<strong>{pending.length}社</strong>
      </ConfirmDialog>

      <ConfirmDialog open={confirm === 'startSelect'} title="選定の開始" confirmLabel="選定を開始する" onCancel={() => setConfirm(null)} onConfirm={() => statusAction('選定中')}>
        ステータスを「選定中」にし、応募者{pending.length}社の中から決定する業者を選びます。
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm === 'select'}
        title="選定結果の確定・通知"
        tone="success"
        confirmLabel="確定して通知する"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          actions.confirmSelection(project.id, selected);
          setSelected([]);
          setConfirm(null);
        }}
      >
        <p className="dialog-lead">以下の内容で選定結果を確定し、各協力業者へ通知します。</p>
        <div className="result-preview">
          <div>
            <h4 className="text-success">決定（{selected.length}社）</h4>
            <ul>
              {pending
                .filter((x) => selected.includes(x.partner.id))
                .map((x) => (
                  <li key={x.a.id}>
                    {x.partner.companyName}（{x.a.availableCount}名）
                  </li>
                ))}
              {selected.length === 0 && <li className="muted">なし</li>}
            </ul>
          </div>
          <div>
            <h4 className="muted">見送り（{pending.filter((x) => !selected.includes(x.partner.id)).length}社）</h4>
            <ul>
              {pending
                .filter((x) => !selected.includes(x.partner.id))
                .map((x) => (
                  <li key={x.a.id}>{x.partner.companyName}</li>
                ))}
              {pending.every((x) => selected.includes(x.partner.id)) && <li className="muted">なし</li>}
            </ul>
          </div>
        </div>
        <p className="muted small">確定後、案件ステータスは「手配完了」になります。※ デモのため実際の通知は送信されません。</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={!!changeTarget}
        title="選定結果の変更"
        tone={changeTarget?.to === '見送り' ? 'danger' : 'primary'}
        confirmLabel={`「${changeTarget?.to}」に変更して通知`}
        onCancel={() => setChangeTarget(null)}
        onConfirm={() => {
          if (changeTarget) actions.changeResult(changeTarget.app.id, changeTarget.to);
          setChangeTarget(null);
        }}
      >
        {changeTarget && (
          <>
            <p>
              <strong>{state.partners.find((p) => p.id === changeTarget.app.partnerId)?.companyName}</strong> の選定結果を
              <br />「{changeTarget.app.status}」→「<strong>{changeTarget.to}</strong>」に変更します。
            </p>
            <div className="notice notice-warning">通知済みの結果を変更します。協力業者には変更後の結果が通知されます。誤操作でないかご確認ください。</div>
          </>
        )}
      </ConfirmDialog>

      <ConfirmDialog open={confirm === 'start'} title="施工開始" confirmLabel="施工中にする" onCancel={() => setConfirm(null)} onConfirm={() => statusAction('施工中')}>
        案件ステータスを「施工中」に変更します。
      </ConfirmDialog>
      <ConfirmDialog open={confirm === 'complete'} title="案件の完了" confirmLabel="完了にする" onCancel={() => setConfirm(null)} onConfirm={() => statusAction('完了')}>
        案件ステータスを「完了」に変更します。
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'revert'}
        title="ステータスを戻す"
        confirmLabel={project.status === '施工中' ? '手配完了に戻す' : '施工中に戻す'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          actions.revertStatus(project.id);
          setConfirm(null);
        }}
      >
        案件ステータスを「{project.status === '施工中' ? '手配完了' : '施工中'}」に戻します。
        <br />
        戻したあとは、この案件の自動のステータス更新を止めます（日時を見直したら「自動更新を再開する」で再開できます）。
      </ConfirmDialog>
      <ConfirmDialog open={confirm === 'cancel'} title="案件の中止" tone="danger" confirmLabel="中止する" onCancel={() => setConfirm(null)} onConfirm={() => statusAction('中止')}>
        この案件を中止します。協力業者の画面でも「中止」と表示されます。この操作は取り消せません。
      </ConfirmDialog>
    </>
  );
}

/** 応募者一覧の単価表示（個別単価の案件は全応募者に個別単価、未設定は「未設定」） */
function RateCell({ rate }: { rate: ReturnType<typeof applicantRate> }) {
  if (rate.amount === null) return <span className="muted">未設定</span>;
  return (
    <span className="rate">
      <strong>{yen(rate.amount)}</strong>
      <span className={`rate-src ${rate.source}`}>{rate.source === 'custom' ? '個別単価' : '契約書単価'}</span>
    </span>
  );
}
