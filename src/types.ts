// ===== ドメイン型定義 =====
// TODO(本番): DB設計時はこの型をベースにテーブル定義・APIスキーマを作成する

export type ProjectStatus =
  | '下書き'
  | '募集中'
  | '応募締め切り'
  | '選定中'
  | '手配完了'
  | '施工中'
  | '完了'
  | '中止';

export type WorkCategory = 'シート貼り' | '安全点検' | '外壁補修' | '看板撤去' | '看板の清掃' | 'その他';

export type OfficeMeetingMethod = 'RASTAQ 東京オフィスに集合' | 'RASTAQ 福岡本社に集合';
export type MeetingMethod = '現場直行' | OfficeMeetingMethod;

export type Level = 1 | 2 | 3 | 4 | 5;

export interface Project {
  id: string;
  title: string;
  prefecture: string; // 作業エリア（都道府県）。エリア一致の判定に使用
  address: string; // 作業場所の住所。現場直行の案件では距離計算の終点
  workCategory: WorkCategory;
  workDetail: string; // 「その他」の場合や補足
  difficulty: Level;
  requiredCount: number;
  startAt: string; // ISO
  endAt: string;
  // 検査の完了期日（YYYY-MM-DD）。作業の出来を確認・検査する案件だけ入力する任意項目。
  // 未入力は空文字。この項目の追加前に保存したデータには無い（未定義）
  inspectionDueDate?: string;
  // 支払期日（YYYY-MM-DD）。月末締め・翌月末払いで自動入力し、手で変更もできる。
  // この項目の追加前に保存したデータには無い（未定義）。その場合は自動計算の値を表示する（lib.ts の paymentDueOf）
  paymentDueDate?: string;
  meetingMethod: MeetingMethod;
  meetingPlace: string;
  deadline: string;
  notes: string;
  attachments: string[]; // デモではファイル名のみ
  customRate: number | null; // 個別単価（円/人日）。null の場合は契約書単価
  status: ProjectStatus;
  // これまでに通知・登録した業者すべて（募集・再募集の通知先、直接依頼済み登録の業者）。案件を閲覧できる業者
  notifiedPartnerIds: string[];
  createdAt: string;
  recruitStartedAt: string | null;
  directRequestedAt?: string | null; // 直接依頼済み登録を最後にした日時。無ければ未登録
  reRecruitCount?: number; // 再募集した回数。無ければ0
  reRecruitedAt?: string | null; // 最後に再募集した日時
  // 再募集中に応募できる業者（再募集ダイアログで選んだ業者）。null・未設定なら通知済みの全業者が応募できる
  recruitTargetIds?: string[] | null;
  // 手動でステータスを戻したときに true。作業日時による自動のステータス更新（施工中・完了）を止める
  autoStatusPaused?: boolean;
  updatedAt: string;
}

export type RegistrationStatus = '審査中' | '承認済み' | '差し戻し' | '利用停止';
export type ContractStatus = '契約済み' | '未契約';

export interface Partner {
  id: string;
  companyName: string;
  contactName: string;
  phone: string;
  fax: string;
  email: string;
  zip: string;
  address: string; // 所在地。距離計算の起点
  industry: string;
  website: string;
  areas: string[]; // 対応エリア（都道府県 または「全国」）
  legacyAreas?: string[]; // 旧仕様（地方区分）から都道府県へ移行できなかったエリア（要再設定）
  workTypes: string[];
  qualifications: string[];
  skillLevel: Level; // ロープアクセス熟練度
  experienceYears: number;
  workerCount: number;
  pr: string;
  question: string;
  contractStatus: ContractStatus;
  registrationStatus: RegistrationStatus;
  baseRate: number | null; // 基本単価（仮）
  reviewNote: string; // 差し戻し理由など
  registeredAt: string;
  fromRegistrationForm?: boolean; // 新規登録フォームからの申請

}

export type ApplicationStatus = '応募済み' | '辞退' | '決定' | '見送り';

export interface Application {
  id: string;
  projectId: string;
  partnerId: string;
  status: ApplicationStatus;
  appliedAt: string;
  comment: string;
  availableCount: number; // 派遣可能人数
  resultNotifiedAt: string | null; // 決定/見送り通知の送信日時（デモ）
  partnerSeenResult: boolean;
  direct?: boolean; // 直接依頼済み登録による決定（応募を経ていない）
}

/** 協力業者側から見た案件ステータス */
export type PartnerViewStatus =
  | '未回答'
  | '応募済み'
  | '決定'
  | '見送り'
  | '辞退'
  | '施工中'
  | '完了'
  | '中止';

export type Sender = 'rastaq' | 'partner';

export interface ChatMessage {
  id: string;
  projectId: string;
  partnerId: string;
  sender: Sender;
  senderName: string;
  text: string;
  sentAt: string;
  readByRastaq: boolean;
  readByPartner: boolean;
}

export type HistoryType =
  | '案件登録'
  | '案件編集'
  | '募集開始'
  | '直接依頼済み登録'
  | '再募集'
  | '応募締め切り'
  | '応募'
  | '辞退'
  | '決定'
  | '見送り'
  | '結果通知'
  | '選定変更'
  | 'ステータス変更'
  | 'チャット送信'
  | '新規登録'
  | '審査'
  | '業者情報更新';

export interface HistoryEntry {
  id: string;
  at: string;
  type: HistoryType;
  actor: string;
  message: string;
  projectId?: string;
  partnerId?: string;
}

export interface AppState {
  projects: Project[];
  partners: Partner[];
  applications: Application[];
  messages: ChatMessage[];
  history: HistoryEntry[];
  currentPartnerId: string; // デモ用：スマホ画面でログイン中の協力業者
  adminUser: string;
  schemaVersion?: number; // 保存データの形式（旧データの移行判定用）
}
