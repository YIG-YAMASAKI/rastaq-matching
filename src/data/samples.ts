import type { Project } from '../types';

/**
 * サンプルの新規案件（下書き）5件。すべて架空の案件。
 * 初期データに含め、以前のデモで保存したデータにも読み込み時に追加する（store/migrate.ts）。
 * 下書きなので「募集を開始する」「直接依頼済み登録」をそのまま試せる。
 */

/** 現在日時からの相対日時（ISO） */
const at = (dayOffset: number, hour: number, min = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
};
/** 現在日からの相対日付（YYYY-MM-DD） */
const ymd = (dayOffset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const draft = {
  status: '下書き' as const,
  notifiedPartnerIds: [] as string[],
  recruitStartedAt: null,
  attachments: [] as string[],
  customRate: null as number | null,
  inspectionDueDate: '',
};

export const sampleProjects = (): Project[] => [
  {
    ...draft,
    id: 'pj-s1',
    title: '池袋 商業ビル 屋上看板の撤去',
    prefecture: '東京都',
    address: '東京都豊島区東池袋1-1-1（池袋サンプルビル）',
    workCategory: '看板撤去',
    workDetail: 'テナント退去に伴う屋上袖看板（2基）の撤去・搬出',
    difficulty: 2,
    requiredCount: 2,
    startAt: at(18, 8, 30),
    endAt: at(18, 17, 0),
    meetingMethod: '現場直行',
    meetingPlace: 'ビル裏手 搬入口 8:15集合',
    deadline: at(11, 18, 0),
    notes: '撤去材の産廃処理はRASTAQ手配。歩道に誘導員を1名配置します。',
    attachments: ['看板位置図.pdf'],
    createdAt: at(0, 9, 10),
    updatedAt: at(0, 9, 10),
  },
  {
    ...draft,
    id: 'pj-s2',
    title: 'みなとみらい ホテル外壁 タイル補修',
    prefecture: '神奈川県',
    address: '神奈川県横浜市西区みなとみらい2-2-1（サンプルホテル）',
    workCategory: '外壁補修',
    workDetail: '浮きタイルの張替え・エポキシ樹脂注入（西面 8〜14階）',
    difficulty: 4,
    requiredCount: 3,
    startAt: at(24, 8, 0),
    endAt: at(26, 17, 0),
    inspectionDueDate: ymd(30),
    meetingMethod: 'RASTAQ 東京オフィスに集合',
    meetingPlace: '6:45集合（1F エントランス前）。社用車で現場へ移動します',
    deadline: at(14, 18, 0),
    notes: '3日間の作業です。補修後にRASTAQ・元請による仕上がり検査があります。',
    createdAt: at(0, 9, 25),
    updatedAt: at(0, 9, 25),
  },
  {
    ...draft,
    id: 'pj-s3',
    title: '千葉 物流倉庫 外壁・庇の安全点検',
    prefecture: '千葉県',
    address: '千葉県千葉市中央区新町1000（サンプル物流センター）',
    workCategory: '安全点検',
    workDetail: '外壁パネル・庇の目視点検と打診（全4面）',
    difficulty: 3,
    requiredCount: 2,
    startAt: at(15, 9, 0),
    endAt: at(15, 16, 0),
    meetingMethod: '現場直行',
    meetingPlace: '正門 守衛所前 8:45集合',
    deadline: at(8, 18, 0),
    notes: 'フォークリフトの通行があるため、構内では誘導に従ってください。',
    createdAt: at(0, 9, 40),
    updatedAt: at(0, 9, 40),
  },
  {
    ...draft,
    id: 'pj-s4',
    title: '梅田 駅前ビル 壁面看板の清掃',
    prefecture: '大阪府',
    address: '大阪府大阪市北区梅田3-1-1（梅田サンプルビル）',
    workCategory: '看板の清掃',
    workDetail: '壁面看板（縦12m）の洗浄・水切り',
    difficulty: 2,
    requiredCount: 2,
    startAt: at(21, 7, 0),
    endAt: at(21, 12, 0),
    meetingMethod: '現場直行',
    meetingPlace: '現場 1F 守衛室前 6:45集合',
    deadline: at(12, 18, 0),
    notes: '対応エリアに大阪府を含む協力業者がいないため、直接依頼済み登録を想定したサンプルです。遠方のため個別単価を設定しています。',
    customRate: 30000,
    createdAt: at(0, 10, 5),
    updatedAt: at(0, 10, 5),
  },
  {
    ...draft,
    id: 'pj-s5',
    title: '博多 オフィスビル 改修工事 メッシュシート貼り',
    prefecture: '福岡県',
    address: '福岡県福岡市博多区博多駅前2-1-1（博多サンプルビル）',
    workCategory: 'シート貼り',
    workDetail: '改修工事に伴う南面・西面への飛散防止メッシュシート設置',
    difficulty: 3,
    requiredCount: 4,
    startAt: at(28, 8, 0),
    endAt: at(29, 17, 0),
    inspectionDueDate: ymd(33),
    meetingMethod: 'RASTAQ 福岡本社に集合',
    meetingPlace: '7:00集合（本社前）。社用車で現場へ移動します',
    deadline: at(17, 18, 0),
    notes: '2日間の作業です。シート材は支給。設置後に元請の検査があります。',
    attachments: ['施工範囲図.pdf', '現場写真_南面.jpg'],
    createdAt: at(0, 10, 20),
    updatedAt: at(0, 10, 20),
  },
];
