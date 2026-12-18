/* ============================================================
   에라이! 추억 보관실 — 2D 픽셀 팬게임 (외부 의존성 0)
   - 캔버스 320x180 논리 해상도, 16px 타일, 카메라 추적
   - 모든 도트(플레이어 에구, 멤버 5인, 가구, 아이콘)는 코드로 직접 픽셀 그림
   ============================================================ */
(() => {
'use strict';

/* ---------------- 기본 상수 ---------------- */
const VIEW_W = 320, VIEW_H = 180, TILE = 16;
const MAP_W = 36, MAP_H = 22;
const MAP_PX_W = MAP_W * TILE, MAP_PX_H = MAP_H * TILE;
const SPEED = 64;              // logical px / sec
const SAVE_KEY = 'erai_pixel_save_v1';
const MUTE_KEY = 'erai_pixel_mute_v1';
const $ = (id) => document.getElementById(id);

/* ---------------- 팔레트 ---------------- */
const PAL = {
  'K': '#1a1420', 'k': '#2c2438',
  'W': '#f7f2e6', 'E': '#d9d0bd',
  'S': '#f2c8a2', 's': '#d6a179',
  'H': '#231f2e', 'h': '#3a3448',
  'R': '#e0454d', 'r': '#9a2b33',
  'B': '#5EA9FC', 'C': '#a8d4ff', 'b': '#2f6fc2',
  'P': '#FCB5ED', 'p': '#c96bb0', 'L': '#ffd9f6',
  'Y': '#ffd447', 'y': '#e08a2e',
  'G': '#7ccf7a', 'g': '#3f7d4a',
  'N': '#a06a3a', 'n': '#5d3a22', 'M': '#7a4f2a',
  'V': '#8a6fe0', 'T': '#3fb6b2',
  'A': '#9aa1b5', 'a': '#555b6e',
  'D': '#1c2238', 'O': '#f28a2e', 'o': '#ffe9c4',
  'F': '#f4e6c8', 'f': '#cbb590',
  'X': '#d9434a', 'Z': '#2b2142', 'z': '#3a2d56',
  'Q': '#8e94a8', 'q': '#7c8398',
  'I': '#e9d38a', 'U': '#3778c2', '4': '#ff8fb1',
  // 공식 디자인 고증용 추가 색
  '0': '#2b3fa0', '1': '#3f58c4',
  '3': '#ffd9e8', '5': '#e3e7f3', '6': '#ecc090',
  '8': '#ffcfd6', '9': '#dfe4f2', '!': '#fafbff',
  // 위험이 실제 썸네일 고증 색 (라벤더 그레이 트윈테일 · 황금 미니 금관 · 보라 눈 · 네이비 상의)
  'e': '#A392AE', 'd': '#7D6D89', 'j': '#5C4E68', 'l': '#c9bfd4',
  'i': '#F7C948', 'm': '#D97706', 'v': '#A855F7', 'w': '#7E22CE',
  't': '#1E293B', 'u': '#283552'
};

/* ---------------- 캔버스 유틸 ---------------- */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function px(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }

function buildSprite(rows, pal = PAL) {
  const w = rows[0].length, h = rows.length;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  for (let j = 0; j < h; j++) {
    if (rows[j].length !== w) throw new Error('sprite row length ' + rows[j].length + ' != ' + w + ' : ' + rows[j]);
    for (let i = 0; i < w; i++) {
      const ch = rows[j][i];
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch];
      if (!col) throw new Error('unknown palette char: ' + ch + ' in row ' + rows[j]);
      g.fillStyle = col; g.fillRect(i, j, 1, 1);
    }
  }
  return c;
}

function mirrorCanvas(src) {
  const c = makeCanvas(src.width, src.height);
  const g = c.getContext('2d');
  g.translate(src.width, 0); g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}

/* ---------------- 공식 '에' 로고 픽셀 엠블럼 ---------------- */
// '에' = ㅇ + ㅓ(가로획이 ㅇ 쪽으로 향하는 짧은 획 + 세로획) + ㅣ.
// 획을 1px 흰색으로 두고 주황 외곽선(9방향 1px)이 둘러지므로, 공식 로고처럼 한 덩어리로 보이게
// ㅇ–ㅓ 가로획 끝 사이 2px, ㅓ 세로획–ㅣ 세로획 사이 3px(흰 획 기준)로 자간을 좁혔다.
const EMBLEM_ROWS = [
  "..###.......#...#",
  ".#...#......#...#",
  "#.....#.....#...#",
  "#.....#.....#...#",
  "#.....#.....#...#",
  "#.....#..####...#",
  "#.....#.....#...#",
  "#.....#.....#...#",
  "#.....#.....#...#",
  "#.....#.....#...#",
  ".#...#......#...#",
  "..###.......#...#"
];
function makeEmblem() {
  const w = EMBLEM_ROWS[0].length, h = EMBLEM_ROWS.length;
  const c = makeCanvas(w + 2, h + 2);
  const g = c.getContext('2d');
  // 오렌지 외곽선
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (EMBLEM_ROWS[j][i] !== '#') continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const col = (dx === 1 && dy === 1) ? '#d06a1c' : '#f28a2e';
      g.fillStyle = col; g.fillRect(i + 1 + dx, j + 1 + dy, 1, 1);
    }
  }
  // 흰 글자
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (EMBLEM_ROWS[j][i] === '#') { g.fillStyle = '#fff7e8'; g.fillRect(i + 1, j + 1, 1, 1); }
  }
  return c;
}
const EMBLEM = makeEmblem();

/* 에구(아기 새) 전용 짧은 주황 발 (16x4 중 위 2줄만 사용, 아래 2줄은 여백). p=발, q=발끝 그림자
   동그란 몸통 바로 아래에 붙은 2px 발 2개. 걷기는 발이 1px씩 톡톡 오므라드는 교차 + 몸통 1px 통통 튐 */
const PLAYER_LEGS = {
  down: [
    ["....pp....pp....", "....qq....qq....", "................", "................"],
    [".....pp..pp.....", ".....qq..qq.....", "................", "................"]
  ],
  up: [
    ["....pp....pp....", "....qq....qq....", "................", "................"],
    [".....pp..pp.....", ".....qq..qq.....", "................", "................"]
  ],
  side: [
    ["....pp...pp.....", "....qq...qq.....", "................", "................"],
    [".....pp.pp......", ".....qq.qq......", "................", "................"]
  ]
};

/* ============================================================
   캐릭터 도트 (16x16 몸통 + 4줄 다리 = 16x20)
   ============================================================ */
const CHAR_SRC = {
  // 에구(플레이어): 위 4줄 여백 + 12x10 동그란 만쥬/공 몸통 · 납작한 반창고(2px) · 점 눈 · 2x2 주황 부리 · 양옆 짧은 날개 · 아래 2px 주황 발
  player: {
    pants: 'O', shoe: 'y', legs: PLAYER_LEGS,
    down: [
      "................",
      "................",
      "................",
      "................",
      "....n666666n....",
      "....N6SSSS6N....",
      ".....kkkkkk.....",
      "....kWWWWWWk....",
      "...kWWWWWWWWk...",
      ".kkWWWWWWWWWWkk.",
      "kWWWWkWWWWkWWWWk",
      "kWWWWkWOOWkWWWWk",
      ".kkWWWWyyWWWWkk.",
      "...kW999999Wk...",
      "....kW9999Wk....",
      ".....kkkkkk....."
    ],
    up: [
      "................",
      "................",
      "................",
      "................",
      "....n666666n....",
      "....N6SSSS6N....",
      ".....kkkkkk.....",
      "....kWWWWWWk....",
      "...kWWWQQWWWk...",
      ".kkWWWQWWQWWWkk.",
      "kWWWWWWWWWWWWWWk",
      "kWWWWWWWWWWWWWWk",
      ".kkWWWWWWWWWWkk.",
      "...kW999999Wk...",
      "....kW9999Wk....",
      ".....kkkkkk....."
    ],
    right: [
      "................",
      "................",
      "................",
      "................",
      "....n666666n....",
      "....N6SSSS6N....",
      ".....kkkkkk.....",
      "....kWWWWWWk....",
      "...kWWWWWWWWk...",
      ".kkWWWWWWWWWWk..",
      "kWWWWWWWWWkWWOO.",
      "kWWWWWWWWWkWWyy.",
      ".kkWWWWWWWWWWk..",
      "...kW999999Wk...",
      "....kW9999Wk....",
      ".....kkkkkk....."
    ]
  },
  // 우고: 검정 숏컷 + 이마에 올린 흰 안대(글씨) + 주황 고글 + 적안 + 흑백 반반 재킷
  ugo: {
    pants: 'k', shoe: 'K',
    down: [
      "..........HH....",
      "...HHHHHHHHHHH..",
      ".HHWWWWWWWWWWWWH",
      ".HHWWkkWWkkWWWWH",
      ".HHWWWkWWkWkWWWH",
      ".HHOyOOyOOyOOHH.",
      ".HHSRRSSSSRRSHH.",
      ".HHSOOSSSSOOSHH.",
      ".HHSSSSkkSSSSHH.",
      "..HHSSSSSSSSHH..",
      "..WWWWWWHHHHHH..",
      ".WWWWWWWHHHHHHH.",
      ".SSWWWWWHHHHHSS.",
      ".SSWWWWWHHHHHSS.",
      ".SSWWWWWHHHHHSS.",
      "..WWWWWWHHHHHH.."
    ],
    up: [
      "..........HH....",
      "...HHHHHHHHHHH..",
      "..HHHHHHHHHHHHH.",
      ".HHWWWWWWWWWWWWH",
      ".HHWWWWWWWWWWWWH",
      ".HHHHHHHHHHHHHH.",
      ".HHHHHHHHHHHHHH.",
      ".HHHHHHHHHHHHHH.",
      ".HHHHHHHHHHHHHH.",
      "..HHHHHHHHHHHH..",
      "..HHHHHHWWWWWW..",
      ".HHHHHHHWWWWWWW.",
      ".SSHHHHHWWWWSS..",
      ".SSHHHHHWWWWSS..",
      ".SSHHHHHWWWWSS..",
      "..HHHHHHWWWWWW.."
    ],
    right: [
      ".........HH.....",
      "...HHHHHHHHHH...",
      "..HWWWWWWWWWWH..",
      ".HHWWkkWWkkWWWH.",
      ".HHWWWkWWkWkWWW.",
      ".HHHHOOyOOyOOS..",
      ".HHHHHSSSSSRRSS.",
      ".HHHHHSSSSSOOSS.",
      ".HHHHSSSSSSSkkS.",
      "..HHHSSSSSSSS...",
      "..HHHHHHWWWWWW..",
      ".HHHHHHHWWWWWWW.",
      ".SSHHHHHWWWWSS..",
      ".SSHHHHHWWWWSS..",
      ".SSHHHHHWWWWSS..",
      "..HHHHHHWWWWWW.."
    ]
  },
  // 하야테: 검정 삐죽 머리 + 머리 옆 노랑·검정 방사능 마크 + 빨간 눈 + 올블랙 티·바지·장갑
  hayate: {
    pants: 'k', shoe: 'K',
    down: [
      "......HH........",
      "....HHHHHHHYYY..",
      "..HHHHHHHHKKYKK.",
      ".HHHHHHHHHYYKYY.",
      ".HHHHHhSSSYYKYY.",
      ".HHSSSSSSSSYKY..",
      ".HHSRRSSSSRRSHH.",
      ".HHSRRSSSSRRSHH.",
      ".HHSSSSkkSSSSHH.",
      "..HHSSSSSSSSHH..",
      "..HHHHHHHHHHHH..",
      ".HHHHHHHHHHHHHH.",
      ".SSHHHHHHHHHHSS.",
      ".KKHHHHHHHHHHKK.",
      ".KKHHHHHHHHHHKK.",
      "..HHHHHHHHHHHH.."
    ],
    up: [
      "......HH........",
      "..YYYHHHHHHH....",
      ".KKYKKHHHHHHHH..",
      ".YYKYYHHHHHHHHH.",
      ".YYKYYHHHHHHHHH.",
      ".HYKYHHHHHHHHHH.",
      ".HHHHHHHHHHHHHH.",
      ".HHHHHHHHHHHHHH.",
      ".HHHHHHHHHHHHHH.",
      "..HHHHHHHHHHHH..",
      "..HHHHHHHHHHHH..",
      ".HHHHHHHHHHHHHH.",
      ".SSHHHHHHHHHHSS.",
      ".KKHHHHHHHHHHKK.",
      ".KKHHHHHHHHHHKK.",
      "..HHHHHHHHHHHH.."
    ],
    right: [
      ".....HH.........",
      "....HHYYYHH.....",
      "..HHHKKYKKHH....",
      ".HHHYYKYYHHH....",
      ".HHHYYKYYSSSS...",
      ".HHHHHYKYSSSSSS.",
      ".HHHHSSSSSSRRSS.",
      ".HHHHSSSSSSRRSS.",
      ".HHHHSSSSSSSkkS.",
      "..HHHSSSSSSSS...",
      "..HHHHHHHHHHHH..",
      ".HHHHHHHHHHHHHH.",
      ".SSHHHHHHHHHHSS.",
      ".KKHHHHHHHHHHKK.",
      ".KKHHHHHHHHHHKK.",
      "..HHHHHHHHHHHH.."
    ]
  },
  // 낭만숟가락: 연분홍 긴 웨이브 생머리 + 은색 숟가락 핀 + 검정 마스크 + 연분홍 가디건 + 검정 치마
  spoon: {
    pants: 'k', shoe: 'k',
    down: [
      "....33333333....",
      "..333333333333..",
      ".333333333335A3.",
      ".33333333333A53.",
      ".33333SSSS3A333.",
      ".33pSSSSSSSSp33.",
      ".33pSKKSSKKSp33.",
      ".33pSKKSSKKSp33.",
      ".33pkkkkkkkkp33.",
      ".333hhhhhhhh333.",
      ".33pPPPPPPPPp33.",
      ".33pPPPBBPPPp33.",
      ".33pPPPBBPPPp33.",
      ".3pPPPPPPPPPPp3.",
      ".3pPPPPPPPPPPp3.",
      "..pPPPPPPPPPPp.."
    ],
    up: [
      "....33333333....",
      "..333333333333..",
      ".33A53333333333.",
      ".335A3333333333.",
      ".33333333333333.",
      ".33333333333333.",
      ".33333333333333.",
      ".33333333333333.",
      ".33333333333333.",
      ".33333333333333.",
      ".33333333333333.",
      ".33333333333333.",
      ".33333333333333.",
      ".3p3333333333p3.",
      ".3pPPPPPPPPPPp3.",
      "..pPPPPPPPPPPp.."
    ],
    right: [
      "....33333333....",
      "..333333333333..",
      ".333333333335A3.",
      ".33333333333A53.",
      ".3333SSSSSSSA33.",
      ".333SSSSSSSSS33.",
      ".333SSSSSKKSS33.",
      ".333SSSSSKKSS33.",
      ".333kkkkkkkkk33.",
      ".333hhhhhhhhh33.",
      ".333pPPPPPPPP33.",
      ".333pPPPBBPPP33.",
      ".333pPPPBBPPP33.",
      ".333pPPPPPPPP33.",
      ".333pPPPPPPPP33.",
      "..3pPPPPPPPPPp.."
    ]
  },
  // 팔칠: 진한 파랑 짧은 머리 + 파란 눈 + 흰 반팔 티(파란 로고) + 파란 반바지
  palchil: {
    pants: '0', shoe: '1',
    down: [
      "........0.......",
      "....00000000....",
      "..001110000000..",
      ".00011100000000.",
      ".00000000000000.",
      ".00SS00SS00SS00.",
      ".0SSSSSSSSSSSS0.",
      ".0SSSDSSSSDSSS0.",
      ".0SSSDSSSSDSSS0.",
      "..kSSSSSSSSSSk..",
      "..WWWWWWWWWWWW..",
      "..WWWWWWWWWWWW..",
      "..SSWWWUUWWWSS..",
      "..SSWWWWWWWWSS..",
      "..SSWWWWWWWWSS..",
      "..00WWWWWWWW00.."
    ],
    up: [
      "........0.......",
      "....00000000....",
      "..001110000000..",
      ".00011100000000.",
      ".00000000000000.",
      ".00000000000000.",
      ".00000000000000.",
      ".00000000000000.",
      ".00000000000000.",
      "..k0000000000k..",
      "..WWWWWWWWWWWW..",
      "..WWWWWWWWWWWW..",
      "..SSWWWWWWWWSS..",
      "..SSWWWWWWWWSS..",
      "..SSWWWWWWWWSS..",
      "..00WWWWWWWW00.."
    ],
    right: [
      "........0.......",
      "....00000000....",
      "..001110000000..",
      ".00011100000000.",
      ".00000000000000.",
      ".000000SS00SS00.",
      ".0000SSSSSSSSS0.",
      ".0000SSSSSDSSS0.",
      ".0000SSSSSDSSS0.",
      "..k0SSSSSSSSSk..",
      "..WWWWWWWWWWWW..",
      "..WWWWWWWWWWWW..",
      "..SSWWWUUWWWSS..",
      "..SSWWWWWWWWSS..",
      "..SSWWWWWWWWSS..",
      "..00WWWWWWWW00.."
    ]
  },
  // 이하얀: 백발 삐죽 숏컷 + 빨강·주황 눈 + 홍조 + 빨간 태슬 귀걸이 + 흰 하이넥 점퍼(가슴 회색 장치) + 흰 바지
  hayan: {
    pants: '9', shoe: 'k',
    down: [
      ".....k..k.......",
      "...kk!!!!!!kk...",
      "..k!!!!!!!!!!k..",
      ".k!!!!!!!!!!!!k.",
      ".k!!99SSSS99!!k.",
      ".k!!99SSSS99!!k.",
      ".k!!9SORSSRO9!k.",
      ".k!!99SSSS99!!k.",
      ".k!!SS8SS8SS!kR.",
      "..k!!SSSSSS!!Rk.",
      "...kk!!!!!!kkk..",
      "..k!!!!!!!!!!k..",
      "..SS!!kAAk!!SS..",
      "..SS!!kaak!!SS..",
      "..aa!!kAAk!!aa..",
      "...k!!!!!!!!k..."
    ],
    up: [
      ".....k..k.......",
      "...kk!!!!!!kk...",
      "..k!!!!!!!!!!k..",
      ".k!!!!!!!!!!!!k.",
      ".k!99!!A!!!99!k.",
      ".k!!99!!A!99!!k.",
      ".k!!!!!!!!!!!!k.",
      ".k!!!!!!!!!!!!k.",
      ".k!!!!!!!!!!!!k.",
      "..k!!!!!!!!!!k..",
      "...kk!!!!!!kk...",
      "..k!!!!!!!!!!k..",
      "..SS!!!!!!!!SS..",
      "..SS!!!!!!!!SS..",
      "..aa!!!!!!!!aa..",
      "...k!!!!!!!!k..."
    ],
    right: [
      "....k!!..!!k....",
      "..kk!!!!!!!!kk..",
      ".k!!!!!!!!!!!!k.",
      ".k!!!!!!!!!!!!k.",
      ".k!!!!SSSSSSSSk.",
      ".k!!99SSSSSSSSk.",
      ".k!!9SSORSSSSSRk",
      ".k!!99SSSSSSSRk.",
      ".k!!!SS8SSSSSk..",
      "..k!!SSSSSSSk...",
      "...k!!!!!!!!k...",
      "..k!!!!!!!!!!k..",
      "..SS!!kAAk!!k...",
      "..SS!!kaak!!k...",
      "..aa!!kAAk!!k...",
      "...k!!!!!!!!k..."
    ]
  },
  // [최종보스] 위험이: 실제 유튜브 썸네일 고증 — 연보라빛 회갈색(라벤더 그레이) 긴 트윈테일 + 이마 가운데 갈라진 앞머리
  // + 머리 한쪽(캐릭터 기준 오른쪽 위)에 비스듬히 얹힌 작은 황금 왕관 + 선명한 보라색 눈 + 진한 네이비 긴팔 상의
  wihum: {
    pants: 't', shoe: 'k',
    down: [
      "i.i.i...........",
      "imimillllll.....",
      ".mmYmmllleeeed..",
      "leellleSSeeldded",
      "eedlleSSSSeeedej",
      "lejeSSSSSSSSSdej",
      "eejeSSSSSSSSSdej",
      "lejeSKKSSSSKKdej",
      "eejeSwvSSSSvwdej",
      "eejdSSSkkkSSSdej",
      "ddjdSSSSSSSSSdej",
      ".ejtuuuuttuuutj.",
      ".ejuttuttttutDj.",
      ".jjuttttttttDDd.",
      "...ttttuutttDD..",
      "...tDttttttDDD.."
    ],
    up: [
      "...........i.i.i",
      ".....llllllimimi",
      "...lllllleeemmYm",
      "leellleeeeeddded",
      "eedlleeeeeeeedej",
      "lejleedeeeeeddej",
      "eejleedeeeeeddej",
      "lejleedeeeeeddej",
      "eejleeeeeeeeddej",
      "eejdleeeeeeeddej",
      "ddjddeeeeeeeejej",
      ".ejtuuuuttuuutj.",
      ".ejuttuttttutDj.",
      ".jjuttttttttDDd.",
      "...ttttuutttDD..",
      "...tDttttttDDD.."
    ],
    right: [
      ".....i.i.i......",
      "....limimil.....",
      "..llllmmYmmeed..",
      "lellleeeeSeeld..",
      "eeleeeeeeSSSed..",
      "leleeeeeeSSSSS..",
      "eeleeeeeeSKKSS..",
      "ledeeeeeeSvvSS..",
      "eedeeeeeeSSSSS..",
      "eeddeeeeeeSkkS..",
      "ddjddeeeSSSSS...",
      ".ejttuuuutttt...",
      ".ejuttuuuutttD..",
      ".jjutttttttttD..",
      "...ttttuuutttD..",
      "...tDtuttttDD..."
    ]
  }
};
// 별칭: 문서·검증에서 wihumi 이름으로도 접근 가능
CHAR_SRC.wihumi = CHAR_SRC.wihum;

/* 걷기 다리 (16x4). p=바지, q=신발 */
const LEGS = {
  down: [
    [".....pp..pp.....", ".....pp..pp.....", ".....qq..qq.....", "....qqq..qqq...."],
    ["....pp....pp....", "....pp....pp....", "....qq....qq....", "....qq....qq...."]
  ],
  up: [
    [".....pp..pp.....", ".....pp..pp.....", ".....qq..qq.....", "....qqq..qqq...."],
    ["....pp....pp....", "....pp....pp....", "....qq....qq....", "....qq....qq...."]
  ],
  side: [
    ["......pp.pp.....", "......pp.pp.....", ".....qq..qq.....", "....qqq..qqq...."],
    [".....pp..pp.....", ".....pp..pp.....", ".....qq...qq....", "....qqq...qqq..."]
  ]
};

function buildCharFrames(def) {
  const out = {};
  const dirs = { down: 'down', up: 'up', right: 'side' };
  for (const [dirKey, legKey] of Object.entries(dirs)) {
    const frames = [0, 1].map((fi) => {
      const c = makeCanvas(16, 20);
      const g = c.getContext('2d');
      // 몸통 16줄
      const body = def[dirKey];
      for (let j = 0; j < 16; j++) {
        if (body[j].length !== 16) throw new Error('char row length: ' + body[j]);
        for (let i = 0; i < 16; i++) {
          const ch = body[j][i];
          if (ch === '.') continue;
          g.fillStyle = PAL[ch]; g.fillRect(i, j, 1, 1);
        }
      }
      // 다리 4줄
      const legs = (def.legs || LEGS)[legKey][fi];
      for (let j = 0; j < 4; j++) {
        const row = legs[j];
        if (row.length !== 16) throw new Error('leg row length: ' + row);
        for (let i = 0; i < 16; i++) {
          const ch = row[i];
          if (ch === '.') continue;
          g.fillStyle = ch === 'p' ? PAL[def.pants] : PAL[def.shoe];
          g.fillRect(i, 16 + j, 1, 1);
        }
      }
      return c;
    });
    out[dirKey] = frames;
  }
  out.left = out.right.map(mirrorCanvas);
  return out;
}

const CHAR = {};
for (const [id, def] of Object.entries(CHAR_SRC)) CHAR[id] = { frames: buildCharFrames(def) };

/* 대화창 도트 초상화 (16x16) */
const PORTRAIT_SRC = {
  player: [
    "....n666666n....",
    "...n66N66N66n...",
    "...nn666666nn...",
    "..kkkkkkkkkkkk..",
    ".kWWWWWWWWWWWWk.",
    "kWWWWWWWWWWWWWWk",
    "kWWDDDWWWWDDDWWk",
    "kWWDDDWWWWDDDWWk",
    "kW88WWWOOWWW88Wk",
    "kWWWWWWOOWWWWWWk",
    "kWWWWWWyyWWWWWWk",
    "kWWWWWWWWWWWWWWk",
    "kkWWWWWWWWWWWWkk",
    "kWkWWWWWWWWWWkWk",
    ".k55WWWWWWWW55k.",
    "..kkkkkkkkkkkk.."
  ],
  ugo: [
    "...........HHH..",
    "...HHHHHHHHHHH..",
    ".HHWWWWWWWWWWWHH",
    ".HHWaaaWWaWaWHHH",
    ".HHWWWaWWaaaWHH.",
    ".HHWWWWWWWWWWWHH",
    ".HHOyOOyOOyOOHH.",
    ".HHSRRRSSRRRSSH.",
    ".HHSRRRSSRRRSSH.",
    ".HHSSSSkkSSSSHH.",
    "..HHSSSSSSSSHH..",
    "..WWWWWWHHHHHH..",
    ".WWWWWWWHHHHHHH.",
    ".SSWWWWWHHHHHSS.",
    ".SSWWWWWHHHHHSS.",
    "..WWWWWWHHHHHH.."
  ],
  hayate: [
    ".....HH.........",
    "....HHHHHHHYYY..",
    "..HHHHHHHHKKYKK.",
    ".HHHHHHHHHYYKYY.",
    ".HHHHHHHHHYYKYY.",
    ".HHHHHHHHSSYKY..",
    ".HHSRRRSSRRRSHH.",
    ".HHSRRRSSRRRSHH.",
    ".HHSSSSkkSSSSHH.",
    "..HHSSSSSSSSHH..",
    "..HHHHHHHHHHHH..",
    "..HHHHHHHHHHHH..",
    ".HHHHHHHHHHHHHH.",
    ".SSHHHHHHHHHHSS.",
    ".KKHHHHHHHHHHKK.",
    ".KKHHHHHHHHHHKK."
  ],
  spoon: [
    "....33333333....",
    "..333333333333..",
    ".33333333333A53.",
    ".333333333335A3.",
    ".333SSSSSSSAA33.",
    ".333SSSSSSSA333.",
    ".33SKKSSSSKKS33.",
    ".33SKKSSSSKKS33.",
    ".333SSSSSSSS333.",
    ".333kkkkkkkk333.",
    ".333hhhhhhhh333.",
    ".333phhhhhhp333.",
    ".33P333BB3333P3.",
    ".3PP333BB333PP3.",
    ".3PPPPPPPPPPPP3.",
    "..pPPPPPPPPPPp.."
  ],
  palchil: [
    "........0.......",
    "....00000000....",
    "..001110000000..",
    ".00011100000000.",
    ".00000000000000.",
    ".00SS00SS00SS00.",
    ".0SSSSSSSSSSSS0.",
    ".0SSSDSSSSDSSS0.",
    ".0SSSDSSSSDSSS0.",
    "..kSSSSSSSSSSk..",
    "..WWWWWWWWWWWW..",
    "..WWWWWWWWWWWW..",
    "..SSWWWUUWWWSS..",
    "..SSWWWWWWWWSS..",
    "..SSWWWWWWWWSS..",
    "..00WWWWWWWW00.."
  ],
  hayan: [
    ".....k..kk......",
    "...kk!!!!!!kk...",
    "..k!!!!!!!!!!k..",
    ".k!!!!!!!!!!!!k.",
    ".k!!99SSSS99!!k.",
    ".k!!9SSSSSSS9!k.",
    ".k!!9SORSSOR9!k.",
    ".k!!9SORSSOR9!k.",
    ".k!!99SSSS99!!k.",
    ".k!!SS8SS8SS!kR.",
    "..k!!SSSSSS!!Rk.",
    "...kk!!!!!!kkk..",
    "..k!!!!!!!!!!k..",
    "..aa!!kAAk!!aa..",
    "..aa!!kaak!!aa..",
    "...k!!!!!!!!k..."
  ],
  // 위험이 대화 초상화: 라벤더 그레이 트윈테일 + 비스듬한 미니 금관 + 보라 눈(도도·시니컬) + 네이비 상의
  wihum: [
    "i.i.i...........",
    "imimillllllll...",
    ".mmYmmlllllllld.",
    "leeeelllleeeeddd",
    "leeeSSSSSSeeeddd",
    "leeeSSSSSSSSeddd",
    "jeeSSSwwvSSwwSed",
    "jeeSSSvvwSSvwSed",
    "jeeSSSSSSSSSSSdd",
    "jdSSSSSkkkSSSSdd",
    "jdSSSSSSSSSSSSdd",
    "jjdSSSSSSSSSSddj",
    "jttttSSSSSttttjj",
    "jtuuttttttttttdj",
    "jtuuuuuuuuuuuudj",
    "jtuuttttttttttud"
  ]
};
const PORTRAIT = {};
for (const [id, rows] of Object.entries(PORTRAIT_SRC)) PORTRAIT[id] = buildSprite(rows);
PORTRAIT.wihumi = PORTRAIT.wihum;


/* ============================================================
   아이콘 (16x16)
   ============================================================ */
const ICON_SRC = {
  i_mic: [
    ".....WWWWWW.....",
    "....WWAAAAAW....",
    "....WAAAAAAW....",
    "....WAAAAAAW....",
    "....WAAAAAAW....",
    ".....AAAAAA.....",
    "......aAAa......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    "......aAAa......",
    ".....AAAAAA.....",
    "....aaaaaaaa....",
    "................",
    "................",
    "................"
  ],
  i_star: [
    "YYYYYYYYYYYYYYYY",
    "Y..............Y",
    "Y......KK......Y",
    "Y.....KKKK.....Y",
    "Y.....KKKK.....Y",
    "Y....KKKKKK....Y",
    "Y.KKKKKKKKKKKK.Y",
    "Y..KKKKKKKKKK..Y",
    "Y...KKKKKKKK...Y",
    "Y...KKKKKKKK...Y",
    "Y..KKKKKKKKKK..Y",
    "Y..KKKK..KKKK..Y",
    "Y.KKKK....KKKK.Y",
    "Y.KK........KK.Y",
    "Y..............Y",
    "YYYYYYYYYYYYYYYY"
  ],
  i_photo: [
    "FFFFFFFFFFFFFFFF",
    "FCCCCCCCCCCCCCCF",
    "FCCCCCCYCCCCCCCF",
    "FCCCCCCCCCCCCCCF",
    "FCCCCCCCCCCCCCCF",
    "FCCCWWWWCCCCCCCF",
    "FCCWWWWWWCCCCCCF",
    "FCCWWAWWWWCCCCCF",
    "FCWWWAWWWWWCCCCF",
    "FCWWWAWWWWWCCCCF",
    "FWWWWWWWWWWWWWWF",
    "FWWWWWWWWWWWWWWF",
    "FAAAAAAAAAAAAAAF",
    "FAAAAAAAAAAAAAAF",
    "F..............F",
    "FFFFFFFFFFFFFFFF"
  ],
  i_pc: [
    "................",
    "..AAAAAAAAAAAA..",
    "..AQQQQQQQQQQA..",
    "..AQCCCCCCCCQA..",
    "..AQCWCCCCCCQA..",
    "..AQCWCCWCCCQA..",
    "..AQCCCCCCCCQA..",
    "..AQQQQQQQQQQA..",
    "..AAAAAAAAAAAA..",
    "....AAAAAAAA....",
    "...AAAAAAAAAA...",
    "..AaaaaaaaaaaA..",
    "................",
    "................",
    "................",
    "................"
  ],
  i_monitor: [
    "................",
    ".AAAAAAAAAAAAAA.",
    ".ADDDDDDDDDDDDA.",
    ".ADDYYDDDDYYDDA.",
    ".ADDDDYYYYDDDDA.",
    ".ADDDYYYYYYDDDA.",
    ".ADDDDYYYYDDDDA.",
    ".ADDYYYYYYYYDDA.",
    ".ADDYYYYYYYYDDA.",
    ".ADDDDDDDDDDDDA.",
    ".AAAAAAAAAAAAAA.",
    "......AAAA......",
    "......AAAA......",
    "....aaaaaaaa....",
    "................",
    "................"
  ],
  i_eyepatch: [
    "................",
    "....KKKKKKKK....",
    "...KWWWWWWWWK...",
    "..KWWWWWWWWWWK..",
    "..KWWWWKKWWWWK..",
    "..KWWWK..KWWWK..",
    "..KWWWK..KWWWK..",
    "..KWWWWKKWWWWK..",
    "..KWWWWWWWWWWK..",
    "...KWWWWWWWWK...",
    "....KKKKKKKK....",
    "..AAa........aAA",
    "..AA..........AA",
    "................",
    "................",
    "................"
  ],
  i_notebook: [
    "................",
    "..AAAAAAAAAAAA..",
    "..YYYYYYYYYYYY..",
    "..YYYYYYYYYYYY..",
    "..YyyyyyyyyyyY..",
    "..YYYYYYYYYYYY..",
    "..YyyyyyyyYYyY..",
    "..YYYYYYYYYYYY..",
    "..YyyyyyyyyyyY..",
    "..YYYYYYYYYYYY..",
    "..YyyyyyYYYYyY..",
    "..YYYYYYYYYYYY..",
    "..YyyyyyyyyyyY..",
    "..YYYYYYYYYYYY..",
    "..aaaaaaaaaaaa..",
    "................"
  ],
  i_snack: [
    "................",
    "................",
    "...PPPP.........",
    "..PPPPPP........",
    "..PWWWWP........",
    "..PWWWWP..NNNN..",
    "..PWWWWP.NNNNNN.",
    "..PWWWWP.NNNNNN.",
    "...PPPP...NNNN..",
    "...PPPP...FFFF..",
    "...PPPP...FFFF..",
    "...PPPP...ffff..",
    "....PP....ffff..",
    "................",
    "................",
    "................"
  ],
  i_branch: [
    "..............gg",
    ".............gGg",
    "............gGGg",
    "...........gGGg.",
    "..........gGGg..",
    ".........gGGg...",
    "....gg..gGGg....",
    "...gGGggGGg.....",
    "....gGGGGg......",
    ".....gGGg.......",
    "......nNn.......",
    "......nNn.......",
    ".....nNn........",
    "....nNn.........",
    "...nNn..........",
    "..nNn..........."
  ],
  i_nametag: [
    "................",
    "......AAAA......",
    ".....AAAAAA.....",
    "..WWWWWWWWWWWW..",
    "..WWWWWWWWWWWW..",
    "..WWKKKKKKWWWW..",
    "..WWWWWWWWWWWW..",
    "..WWKKKKWWKKWW..",
    "..WWWWWWWWWWWW..",
    "..WWKKKKKKWWWW..",
    "..WWWWWWWWWWWW..",
    "...WWWWWWWWWW...",
    "...WWWWWWWWWW...",
    "....WWWWWWWW....",
    "................",
    "................"
  ],
  i_boss: [
    "................",
    "...Y...YY...Y...",
    "..YYY.YRRY.YYY..",
    "..YYYYRRRRYYYY..",
    "..YYYRYYYYRYYY..",
    "..KKKKKKKKKKKK..",
    "..KKRRKKKKRRKK..",
    "..KKRRKKKKRRKK..",
    "..KKKKKKKKKKKK..",
    "...KKKKKKKKKK...",
    "..RRKKKYYKKKRR..",
    ".RRRRKKKKKKRRRR.",
    ".RRRRRKKKKRRRRR.",
    "..RRRRRRRRRRRR..",
    "...RRRRRRRRRR...",
    "................"
  ]
};
const ICONS = {};
for (const [k, rows] of Object.entries(ICON_SRC)) ICONS[k] = buildSprite(rows);
// 나레이션 아이콘: 공식 채널 아바타처럼 주황 바탕에 흰 '에' (16x16 전용 도트, ㅇ+ㅓ+ㅣ)
const NARR_ICON_ROWS = [
  "................",
  "................",
  "..........#..#..",
  "..####....#..#..",
  ".#....#...#..#..",
  ".#....#...#..#..",
  ".#....#...#..#..",
  ".#....#.###..#..",
  ".#....#.###..#..",
  ".#....#...#..#..",
  ".#....#...#..#..",
  ".#....#...#..#..",
  "..####....#..#..",
  "..........#..#..",
  "................",
  "................"
];
const NARR_ICON = makeCanvas(16, 16);
(() => {
  const g = NARR_ICON.getContext('2d');
  px(g, 0, 0, 16, 16, '#f28a2e');
  px(g, 0, 15, 16, 1, '#d06a1c');
  px(g, 15, 0, 1, 16, '#d06a1c');
  g.fillStyle = '#fff7e8';
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    if (NARR_ICON_ROWS[j][i] === '#') g.fillRect(i, j, 1, 1);
  }
})();

/* ============================================================
   가구 · 오브젝트 도트
   ============================================================ */
function buildFurniture() {
  const F = {};

  // 스피커 16x20
  F.speaker = buildSprite([
    "................",
    "..kkkkkkkkkkkk..",
    "..kDDDDDDDDDDk..",
    "..kDDDkkkkDDDk..",
    "..kDDkAAAAkDDk..",
    "..kDDkAaaAkDDk..",
    "..kDDkAaaAkDDk..",
    "..kDDkAAAAkDDk..",
    "..kDDDkkkkDDDk..",
    "..kDDDDDDDDDDk..",
    "..kkkkkkkkkkkk..",
    "..kDDDDDDDDDDk..",
    "..kDDDkkkkDDDk..",
    "..kDDkAAAAkDDk..",
    "..kDDkAaaAkDDk..",
    "..kDDkAAAAkDDk..",
    "..kDDDkkkkDDDk..",
    "..kDDDDDDDDDDk..",
    "..kkkkkkkkkkkk..",
    "................"
  ]);

  // 화분 16x17
  F.plant = buildSprite([
    "......gGg.......",
    ".....gGGGg......",
    "..g..gGGGg..g...",
    ".gGg.gGGGg.gGg..",
    ".gGGgGGGGGgGGg..",
    "..gGGGGGGGGGg...",
    "....gGGGGGg.....",
    "......gGg.......",
    ".......n........",
    "......nnn.......",
    "...nnnnnnnnnn...",
    "...nNNNNNNNNn...",
    "...nNNNNNNNNn...",
    "....nNNNNNNn....",
    "....nNNNNNNn....",
    ".....nNNNNn.....",
    "......nnnn......"
  ]);

  // 마이크 스탠드 16x28
  F.mic = buildSprite([
    "....WWWWWWWW....",
    "...WWAAAAAAWW...",
    "...WAAAAAAAAW...",
    "...WAAAAAAAAW...",
    "...WAAAAAAAAW...",
    "...WAAAAAAAAW...",
    "...aAAAAAAAAa...",
    "....aAAAAAAa....",
    ".....aAAAAa.....",
    "......aAAa......",
    ".......aa.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......AA.......",
    ".......aa.......",
    "......AAAA......",
    ".....AAAAAA.....",
    "....aaaaaaaa....",
    "....aaaaaaaa...."
  ]);

  // 소파 48x24
  F.sofa = (() => {
    const c = makeCanvas(48, 24), g = c.getContext('2d');
    px(g, 1, 4, 46, 15, '#1a1420');
    px(g, 3, 6, 42, 12, '#4d7f8b');
    px(g, 3, 6, 42, 3, '#6aa5b1');
    px(g, 4, 10, 19, 8, '#44727d');
    px(g, 25, 10, 19, 8, '#44727d');
    px(g, 8, 12, 11, 1, '#6aa5b1');
    px(g, 29, 12, 11, 1, '#6aa5b1');
    px(g, 1, 7, 5, 13, '#335862'); px(g, 42, 7, 5, 13, '#335862');
    px(g, 1, 7, 5, 2, '#5e94a1'); px(g, 42, 7, 5, 2, '#5e94a1');
    px(g, 4, 19, 4, 4, '#1a1420'); px(g, 40, 19, 4, 4, '#1a1420');
    px(g, 3, 18, 42, 1, '#2c4b53');
    return c;
  })();

  // 커피 테이블 + 아바라 + 초코송이 28x18
  F.coffee = (() => {
    const c = makeCanvas(28, 18), g = c.getContext('2d');
    // 다리
    px(g, 3, 10, 2, 7, '#5d3a22'); px(g, 23, 10, 2, 7, '#5d3a22');
    // 상판
    px(g, 1, 6, 26, 5, '#1a1420');
    px(g, 2, 7, 24, 2, '#a06a3a');
    px(g, 2, 9, 24, 1, '#6b4526');
    // 아바라 컵
    px(g, 6, 2, 5, 4, '#FCB5ED'); px(g, 7, 1, 3, 1, '#fff1f7'); px(g, 10, 3, 1, 2, '#c96bb0');
    px(g, 6, 4, 5, 1, '#c96bb0');
    // 초코송이
    px(g, 17, 1, 5, 2, '#5d3a22'); px(g, 16, 3, 7, 2, '#7a4f2a'); px(g, 18, 5, 3, 2, '#f4e6c8');
    return c;
  })();

  // 책장 26x34
  F.shelf = (() => {
    const c = makeCanvas(26, 34), g = c.getContext('2d');
    px(g, 1, 1, 24, 32, '#1a1420');
    px(g, 3, 3, 20, 28, '#6b4526');
    const cols = ['#e0454d', '#5EA9FC', '#ffd447', '#7ccf7a', '#FCB5ED', '#f4ead2', '#8a6fe0', '#3fb6b2'];
    const shelfY = [3, 11, 19, 27];
    shelfY.forEach((sy, si) => {
      px(g, 3, sy + 6, 20, 1, '#3d2512');
      let bx = 4;
      let n = 0;
      while (bx < 21) {
        const w = 2 + ((si * 7 + n * 3) % 2);
        const h = 4 + ((si + n * 5) % 3);
        if (bx + w <= 22) px(g, bx, sy + 6 - h, w, h, cols[(si * 3 + n) % cols.length]);
        bx += w + 1; n++;
      }
      px(g, 2, sy + 7, 22, 1, '#4a2d16');
    });
    return c;
  })();

  // 토론 테이블 (검은 별 3개) 76x30
  F.debate = (() => {
    const c = makeCanvas(76, 30), g = c.getContext('2d');
    // 다리
    px(g, 5, 20, 6, 9, '#3d2512'); px(g, 65, 20, 6, 9, '#3d2512');
    px(g, 5, 20, 6, 2, '#5d3a22'); px(g, 65, 20,6, 2, '#5d3a22');
    // 상판
    px(g, 1, 6, 74, 16, '#1a1420');
    px(g, 3, 8, 70, 11, '#7a4f2a');
    px(g, 3, 8, 70, 2, '#a06a3a');
    px(g, 3, 17, 70, 2, '#5d3a22');
    // 테이블 위 서류
    px(g, 7, 10, 11, 7, '#f4ead2'); px(g, 8, 12, 8, 1, '#cbb590'); px(g, 8, 14, 6, 1, '#cbb590');
    px(g, 59, 12, 9, 6, '#f4ead2'); px(g, 61, 14, 5, 1, '#cbb590');
    // 검은 별 토큰 3개 (7x7 별)
    const star = [
      "...K...",
      "..KKK..",
      "KKKKKKK",
      ".KKKKK.",
      "..KKK..",
      ".KK.KK.",
      ".K...K."
    ];
    const tokenX = [23, 34, 45];
    tokenX.forEach((tx, i) => {
      px(g, tx - 1, 9, 9, 9, '#0b0916');
      px(g, tx, 10, 7, 7, '#f4ead2');
      for (let j = 0; j < 7; j++) for (let k = 0; k < 7; k++) {
        if (star[j][k] === 'K') { px(g, tx + k, 10 + j, 1, 1, '#1a1420'); }
      }
      if (i === 2) px(g, tx + 2, 13, 3, 1, '#e0454d');
    });
    // 작은 마이크 두 개
    px(g, 14, 9, 2, 6, '#9aa1b5'); px(g, 13, 8, 4, 2, '#555b6e');
    px(g, 56, 9, 2, 6, '#9aa1b5'); px(g, 55, 8, 4, 2, '#555b6e');
    return c;
  })();

  // 신년계획 사진보드 46x38
  F.photo = (() => {
    const c = makeCanvas(46, 38), g = c.getContext('2d');
    // 받침대
    px(g, 8, 28, 2, 9, '#3d2512'); px(g, 36, 28, 2, 9, '#3d2512');
    px(g, 4, 35, 6, 2, '#3d2512'); px(g, 36, 35, 6, 2, '#3d2512');
    // 판
    px(g, 1, 1, 44, 29, '#1a1420');
    px(g, 3, 3, 40, 25, '#8a5a30');
    px(g, 5, 5, 36, 21, '#c79a66');
    // 사진 1: 설산
    px(g, 7, 7, 10, 9, '#f4ead2');
    px(g, 8, 8, 8, 7, '#a8d4ff');
    px(g, 11, 10, 3, 2, '#ffffff'); px(g, 9, 12, 6, 2, '#eef4ff'); px(g, 8, 14, 8, 1, '#ffffff');
    px(g, 11, 7, 2, 1, '#e0454d');
    // 사진 2: 스카이다이빙
    px(g, 19, 6, 10, 9, '#f4ead2');
    px(g, 20, 7, 8, 7, '#5EA9FC');
    px(g, 23, 9, 3, 1, '#ffffff'); px(g, 24, 10, 1, 3, '#1a1420'); px(g, 22, 12, 4, 1, '#ffffff');
    px(g, 23, 6, 2, 1, '#ffd447');
    // 사진 3: 제주 템플스테이
    px(g, 31, 8, 9, 9, '#f4ead2');
    px(g, 32, 9, 7, 7, '#3fb6b2');
    px(g, 34, 11, 3, 2, '#8a5a30'); px(g, 34, 13, 3, 2, '#f4e6c8'); px(g, 32, 14, 7, 1, '#e9d38a');
    px(g, 35, 8, 1, 1, '#e0454d');
    // 메모
    px(g, 7, 18, 7, 5, '#ffd447'); px(g, 8, 20, 5, 1, '#c79a66'); px(g, 8, 22, 3, 1, '#c79a66');
    px(g, 36, 19, 5, 5, '#FCB5ED'); px(g, 37, 21, 3, 1, '#c96bb0');
    return c;
  })();

  // 낡은 컴퓨터 책상 46x32
  F.computer = (() => {
    const c = makeCanvas(46, 32), g = c.getContext('2d');
    // 다리
    px(g, 4, 23, 4, 8, '#3d2512'); px(g, 38, 23, 4, 8, '#3d2512');
    // 책상 상판
    px(g, 1, 18, 44, 6, '#1a1420');
    px(g, 3, 19, 40, 4, '#8a5a30');
    px(g, 3, 19, 40, 1, '#a06a3a');
    // CRT 모니터
    px(g, 5, 1, 25, 18, '#1a1420');
    px(g, 7, 3, 21, 14, '#d9d0bd');
    px(g, 7, 3, 21, 2, '#f4ead2');
    px(g, 9, 5, 17, 10, '#2b4a7a');
    px(g, 10, 6, 15, 8, '#5EA9FC');
    px(g, 11, 8, 9, 1, '#f4ead2'); px(g, 11, 10, 6, 1, '#f4e6c8'); px(g, 11, 12, 11, 1, '#a8d4ff');
    px(g, 6, 19, 23, 2, '#1a1420');
    // 본체
    px(g, 32, 8, 11, 15, '#1a1420');
    px(g, 33, 9, 9, 13, '#9aa1b5');
    px(g, 34, 11, 3, 1, '#555b6e'); px(g, 34, 13, 7, 1, '#555b6e');
    px(g, 35, 18, 2, 2, '#7ccf7a'); px(g, 39, 18, 2, 2, '#ffd447');
    // 키보드
    px(g, 10, 21, 19, 3, '#1a1420');
    px(g, 11, 22, 17, 1, '#f4ead2');
    // 머그컵
    px(g, 31, 20, 4, 4, '#FCB5ED');
    return c;
  })();

  // 마지막 녹화 모니터 44x46
  F.monitor = (() => {
    const c = makeCanvas(44, 46), g = c.getContext('2d');
    // 받침대
    px(g, 13, 34, 4, 10, '#2c2438'); px(g, 27, 34, 4, 10, '#2c2438');
    px(g, 7, 42, 30, 4, '#1a1420');
    px(g, 9, 43, 26, 1, '#3a3448');
    // TV 몸통
    px(g, 1, 0, 42, 35, '#1a1420');
    px(g, 3, 2, 38, 31, '#2c3350');
    px(g, 3, 2, 38, 2, '#3d4668');
    // 화면
    px(g, 6, 6, 32, 22, '#0b1024');
    px(g, 8, 8, 28, 18, '#101a38');
    // 화면 속 별
    const star = [
      "...YYYY...",
      "..YYYYYY..",
      ".YYYYYYYY.",
      "YYYYYYYYYY",
      "YYYYYYYYYY",
      ".YYYYYYYY.",
      "..YYYYYY..",
      "...YYYY...",
      "..YY..YY..",
      ".YY....YY."
    ];
    for (let j = 0; j < star.length; j++) for (let k = 0; k < 10; k++) {
      if (star[j][k] === 'Y') px(g, 17 + k, 12 + j, 1, 1, j < 3 ? '#fff6c8' : '#ffd447');
    }
    px(g, 11, 11, 1, 1, '#fff6c8'); px(g, 32, 10, 1, 1, '#fff6c8'); px(g, 30, 22, 1, 1, '#ffd447');
    px(g, 12, 22, 1, 1, '#ffd447'); px(g, 33, 17, 1, 1, '#a8d4ff');
    // 스캔라인
    for (let yy = 8; yy < 26; yy += 4) px(g, 8, yy, 28, 1, 'rgba(8,12,30,0.28)');
    // LED
    px(g, 35, 30, 2, 2, '#e0454d');
    px(g, 4, 30, 3, 1, '#9aa1b5');
    return c;
  })();

  // 쫀심토론 미니 챌린지 단상 (거실) 22x28
  F.miniquiz = (() => {
    const c = makeCanvas(22, 28), g = c.getContext('2d');
    // 받침대·몸통
    px(g, 3, 14, 16, 12, '#1a1420');
    px(g, 4, 15, 14, 9, '#7a4f2a');
    px(g, 4, 15, 14, 2, '#a06a3a');
    px(g, 4, 22, 14, 2, '#3d2512');
    px(g, 15, 19, 2, 2, '#ffd447');
    // 기울어진 스탠드 보드 + 서류
    px(g, 2, 3, 18, 12, '#1a1420');
    px(g, 3, 4, 16, 9, '#f4ead2');
    px(g, 4, 5, 14, 7, '#fff7e8');
    // 금빛 별 토큰
    const star = [
      "...Y...",
      "..YYY..",
      "YYYYYYY",
      ".YYYYY.",
      "..YYY..",
      ".YY.YY.",
      ".Y...Y."
    ];
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if (star[j][i] === 'Y') px(g, 4 + i, 5 + j, 1, 1, '#ffd447');
    // 작은 마이크
    px(g, 13, 5, 3, 4, '#e0454d'); px(g, 14, 4, 1, 1, '#9a2b33'); px(g, 14, 9, 1, 4, '#9aa1b5');
    // 다리
    px(g, 5, 26, 3, 2, '#1a1420'); px(g, 14, 26, 3, 2, '#1a1420');
    return c;
  })();

  return F;
}
const FURN = buildFurniture();

/* ============================================================
   히든 궁궐(금단의 궁궐 — 위험의 어전) 전용 도트
   ============================================================ */
function buildPalaceFurniture() {
  const F = {};

  // 스튜디오 토론실 벽의 수상한 흑요석 균열 18x28
  F.crack = (() => {
    const c = makeCanvas(18, 28), g = c.getContext('2d');
    px(g, 3, 2, 12, 26, '#0b0714');
    px(g, 2, 6, 14, 18, '#140a20');
    px(g, 5, 0, 8, 28, '#1a0e28');
    px(g, 7, 3, 4, 22, '#5a0f1c');
    px(g, 8, 4, 2, 20, '#c9301f');
    px(g, 8, 7, 3, 3, '#ff7a1e');
    px(g, 7, 12, 4, 2, '#ffd447');
    px(g, 8, 16, 2, 5, '#ff9a2e');
    px(g, 6, 9, 2, 2, '#3a0a16'); px(g, 10, 14, 2, 3, '#3a0a16');
    px(g, 4, 4, 1, 5, '#2a1438'); px(g, 13, 10, 1, 6, '#2a1438');
    px(g, 5, 20, 1, 4, '#2a1438'); px(g, 12, 4, 1, 4, '#2a1438');
    px(g, 3, 12, 1, 1, '#8a6a2a'); px(g, 14, 12, 1, 1, '#8a6a2a');
    return c;
  })();

  // 궁궐 입구의 귀환 균열 22x26
  F.exitcrack = (() => {
    const c = makeCanvas(22, 26), g = c.getContext('2d');
    px(g, 4, 1, 14, 25, '#0b0714');
    px(g, 6, 0, 10, 26, '#1a0e28');
    px(g, 9, 3, 4, 20, '#4a5ac9');
    px(g, 10, 4, 2, 18, '#8a9aff');
    px(g, 10, 8, 2, 4, '#e6ecff');
    px(g, 9, 14, 4, 2, '#8a6fe0');
    px(g, 5, 5, 1, 5, '#2a1438'); px(g, 16, 12, 1, 6, '#2a1438');
    return c;
  })();

  // 옥좌 42x40
  F.throne = (() => {
    const c = makeCanvas(42, 40), g = c.getContext('2d');
    px(g, 5, 2, 32, 30, '#0b0714');
    px(g, 7, 4, 28, 26, '#1d1028');
    px(g, 7, 4, 28, 2, '#3a2248');
    px(g, 12, 0, 4, 4, '#d9a441'); px(g, 19, 0, 4, 4, '#ff6155'); px(g, 26, 0, 4, 4, '#d9a441');
    px(g, 14, 8, 14, 16, '#7a1426');
    px(g, 16, 10, 10, 12, '#96182e');
    px(g, 19, 11, 4, 10, '#ffd447');
    px(g, 17, 14, 8, 2, '#ffd447');
    px(g, 3, 20, 5, 16, '#120a1c'); px(g, 34, 20, 5, 16, '#120a1c');
    px(g, 3, 20, 5, 2, '#d9a441'); px(g, 34, 20, 5, 2, '#d9a441');
    px(g, 8, 25, 26, 8, '#0b0714');
    px(g, 10, 26, 22, 5, '#7a1426');
    px(g, 10, 26, 22, 1, '#c23048');
    px(g, 4, 33, 34, 5, '#1d1028');
    px(g, 4, 33, 34, 1, '#d9a441');
    px(g, 6, 38, 30, 2, '#0b0714');
    px(g, 20, 30, 2, 2, '#ff6155');
    return c;
  })();

  // 흑요석 기둥 18x44
  F.pillar = (() => {
    const c = makeCanvas(18, 44), g = c.getContext('2d');
    px(g, 3, 0, 12, 4, '#0b0714');
    px(g, 4, 1, 10, 2, '#d9a441');
    px(g, 4, 4, 10, 32, '#1a1026');
    px(g, 6, 4, 2, 32, '#2c1c40');
    px(g, 12, 4, 2, 32, '#0e0818');
    px(g, 5, 12, 8, 2, '#8a6a2a'); px(g, 5, 22, 8, 2, '#8a6a2a');
    px(g, 8, 16, 2, 4, '#ff6155'); px(g, 8, 26, 2, 3, '#c9301f');
    px(g, 2, 36, 14, 3, '#0b0714'); px(g, 2, 36, 14, 1, '#d9a441');
    px(g, 1, 39, 16, 5, '#120a1c'); px(g, 1, 43, 16, 1, '#08040e');
    px(g, 7, 6, 1, 4, '#3a2254'); px(g, 10, 28, 1, 6, '#3a2254');
    return c;
  })();

  // 화로 14x20 (불꽃은 렌더링 시 애니메이션)
  F.brazier = (() => {
    const c = makeCanvas(14, 20), g = c.getContext('2d');
    px(g, 6, 10, 2, 9, '#241a30');
    px(g, 3, 17, 8, 2, '#140c1c');
    px(g, 2, 5, 10, 5, '#0b0714');
    px(g, 3, 6, 8, 3, '#2c1c40');
    px(g, 4, 5, 6, 1, '#d9a441');
    px(g, 3, 4, 2, 1, '#d9a441'); px(g, 9, 4, 2, 1, '#d9a441');
    px(g, 5, 8, 4, 1, '#c9301f');
    return c;
  })();

  // 단서 석판 22x28
  F.tablet = (() => {
    const c = makeCanvas(22, 28), g = c.getContext('2d');
    px(g, 2, 2, 18, 26, '#0b0714');
    px(g, 3, 3, 16, 23, '#2a2238');
    px(g, 4, 4, 14, 1, '#41355a');
    px(g, 4, 25, 14, 2, '#1a1426');
    px(g, 6, 7, 10, 1, '#ff6155'); px(g, 10, 7, 2, 5, '#ff6155');
    px(g, 6, 13, 10, 1, '#c9301f'); px(g, 7, 15, 2, 4, '#c9301f'); px(g, 13, 15, 2, 4, '#c9301f');
    px(g, 6, 21, 10, 1, '#8a6a2a');
    px(g, 15, 5, 1, 4, '#0b0714'); px(g, 3, 20, 2, 1, '#0b0714');
    return c;
  })();

  // 아바라 영수증 단상 18x22
  F.receipt = (() => {
    const c = makeCanvas(18, 22), g = c.getContext('2d');
    px(g, 2, 15, 14, 7, '#0b0714');
    px(g, 3, 16, 12, 4, '#2a2238');
    px(g, 3, 16, 12, 1, '#d9a441');
    px(g, 5, 3, 8, 12, '#f4ead2');
    px(g, 6, 5, 6, 1, '#a08a6a'); px(g, 6, 7, 4, 1, '#a08a6a');
    px(g, 6, 9, 6, 1, '#a08a6a'); px(g, 6, 11, 3, 1, '#a08a6a');
    px(g, 5, 3, 8, 1, '#ffd447');
    px(g, 9, 13, 1, 3, '#c9301f');
    return c;
  })();

  // 아바라 제단 (봉인 스위치 2) 20x26
  F.altar = (() => {
    const c = makeCanvas(20, 26), g = c.getContext('2d');
    px(g, 2, 14, 16, 11, '#0b0714');
    px(g, 3, 15, 14, 9, '#2a2238');
    px(g, 3, 15, 14, 1, '#41355a');
    px(g, 4, 24, 12, 1, '#1a1426');
    px(g, 5, 20, 10, 1, '#8a2a4c');
    px(g, 9, 18, 2, 5, '#c9301f');
    // 아바라 컵 (연분홍 + 흰 뚜껑 + 빨대)
    px(g, 6, 6, 8, 8, '#FCB5ED');
    px(g, 7, 5, 6, 1, '#ffd9f6');
    px(g, 8, 3, 4, 2, '#fff1f7');
    px(g, 12, 2, 2, 5, '#c96bb0');
    px(g, 7, 9, 6, 1, '#c96bb0');
    px(g, 9, 11, 2, 2, '#fff1f7');
    return c;
  })();

  return F;
}
const PFURN = buildPalaceFurniture();

/* ============================================================
   맵 (36 x 22 타일)
   ============================================================ */
function hash2(a, b) {
  let h = (a * 73856093) ^ (b * 19349663);
  h = (h ^ (h >>> 13)) >>> 0;
  return h;
}

function buildMap() {
  const grid = Array.from({ length: MAP_H }, () => Array(MAP_W).fill('W'));
  for (let x = 0; x < MAP_W; x++) { grid[0][x] = '#'; grid[MAP_H - 1][x] = '#'; }
  for (let y = 0; y < MAP_H; y++) { grid[y][0] = '#'; grid[y][MAP_W - 1] = '#'; }
  // 창문
  [5, 6, 7, 27, 28, 29].forEach((x) => { grid[0][x] = 'w'; });
  // 중앙 로비 + 복도
  for (let y = 1; y <= 20; y++) for (let x = 16; x <= 19; x++) grid[y][x] = 'L';
  for (let x = 1; x <= 34; x++) grid[11][x] = 'L';
  // 로비 러너
  for (let y = 2; y <= 20; y++) for (let x = 17; x <= 18; x++) grid[y][x] = 'g';
  // 구역 러그
  const fill = (x0, y0, w, h, ch) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) grid[y][x] = ch; };
  fill(4, 3, 9, 6, 'B');    // 음악 스튜디오 러그
  fill(22, 3, 11, 6, 'R');  // 토론실 러그
  fill(3, 14, 11, 6, 'G');  // 거실 러그
  fill(20, 12, 15, 9, 'T'); // 편집실 타일
  fill(25, 15, 9, 5, 'D');  // 편집실 러그
  // 출입문 (아래쪽 벽)
  grid[21][17] = 'E'; grid[21][18] = 'E';
  return grid;
}
const GRID = buildMap();
const SOLID_TILES = new Set(['#', 'w', 'E']);

const RUG_COLORS = {
  B: { base: '#2c5a74', light: '#356a87', dot: '#4b8aa8', border: '#e8cf8e', trim: '#1f4154' },
  R: { base: '#75304a', light: '#863a56', dot: '#a04a69', border: '#e8cf8e', trim: '#532035' },
  G: { base: '#3c6b54', light: '#477a60', dot: '#5b9377', border: '#e8cf8e', trim: '#2b4d3c' },
  D: { base: '#28305c', light: '#313b6c', dot: '#46528e', border: '#e8cf8e', trim: '#1b2140' }
};

function tileWood(g, x, y, tx, ty) {
  for (let j = 0; j < 2; j++) {
    const pyy = y + j * 8;
    const h = hash2(tx * 2 + j, ty);
    px(g, x, pyy, 16, 8, h % 2 ? '#bb8752' : '#b27e4a');
    px(g, x, pyy, 16, 1, '#c4935d');
    px(g, x, pyy + 7, 16, 1, '#976739');
    px(g, x + 3 + (h % 9), pyy + 1, 1, 6, '#9d6c3e');
    if (h % 7 === 0) px(g, x + 2 + (h % 10), pyy + 3, 1, 1, '#8e6034');
  }
}
function tileWall(g, x, y, tx, ty) {
  px(g, x, y, 16, 16, '#241b35');
  for (let r = 0; r < 4; r++) {
    const by = y + r * 4;
    px(g, x, by, 16, 1, '#150f24');
    const off = (r % 2) ? 0 : 4;
    for (let bx = -8; bx < 16; bx += 8) {
      const bx0 = bx + off;
      const x0 = Math.max(x, x + bx0 + 1), x1 = Math.min(x + 16, x + bx0 + 8);
      if (x1 > x0) {
        const h = hash2(tx * 31 + bx0 + 16, ty * 17 + r);
        px(g, x0, by + 1, x1 - x0, 3, h % 3 === 0 ? '#30254a' : (h % 3 === 1 ? '#2b2142' : '#2e2446'));
      }
    }
  }
  px(g, x, y, 16, 1, '#120c20');
}
function tileWindow(g, x, y, tx, ty) {
  tileWall(g, x, y, tx, ty);
  px(g, x + 2, y + 2, 12, 12, '#d9c7a0');
  px(g, x + 3, y + 3, 10, 10, '#1d2a52');
  px(g, x + 3, y + 9, 10, 4, '#b8914f');
  px(g, x + 3, y + 3, 4, 10, '#243766');
  px(g, x + 7, y + 3, 1, 10, '#d9c7a0');
  px(g, x + 3, y + 7, 10, 1, '#d9c7a0');
  px(g, x + 2, y + 13, 12, 1, '#b59b70');
}
function tileLobby(g, x, y, tx, ty) {
  px(g, x, y, 16, 16, (tx + ty) % 2 ? '#d6c299' : '#cdb78c');
  px(g, x, y, 16, 1, '#e2d1aa'); px(g, x, y, 1, 16, '#e2d1aa');
  px(g, x + 15, y, 1, 16, '#b9a377'); px(g, x, y + 15, 16, 1, '#b9a377');
  const h = hash2(tx, ty);
  if (h % 11 === 0) px(g, x + 5 + (h % 5), y + 6, 2, 2, '#c3ad82');
}
function tileRunner(g, x, y, tx, ty) {
  px(g, x, y, 16, 16, '#2f6d68');
  px(g, x + 7, y + 4, 2, 8, '#3a827b');
  px(g, x + 4, y + 7, 8, 2, '#3a827b');
  px(g, x + 7, y + 7, 2, 2, '#e8cf8e');
  if (GRID[ty]?.[tx - 1] !== 'g') { px(g, x, y, 2, 16, '#e8cf8e'); px(g, x + 2, y, 1, 16, '#245752'); }
  if (GRID[ty]?.[tx + 1] !== 'g') { px(g, x + 14, y, 2, 16, '#e8cf8e'); px(g, x + 13, y, 1, 16, '#245752'); }
}
function tileChecker(g, x, y, tx, ty) {
  px(g, x, y, 16, 16, (tx + ty) % 2 ? '#767f99' : '#6d768f');
  px(g, x, y, 16, 1, '#858da6'); px(g, x, y, 1, 16, '#858da6');
  px(g, x + 15, y, 1, 16, '#5d657d'); px(g, x, y + 15, 16, 1, '#5d657d');
  const h = hash2(tx, ty);
  if (h % 9 === 0) px(g, x + 4 + (h % 6), y + 5, 2, 1, '#9098b0');
}
function tileRug(g, x, y, tx, ty, ch) {
  const c = RUG_COLORS[ch];
  px(g, x, y, 16, 16, c.base);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    if (((i + j) + (tx + ty)) % 2 === 0) px(g, x + i * 4, y + j * 4, 4, 4, c.light);
  }
  px(g, x + 7, y + 7, 2, 2, c.dot);
  if (GRID[ty - 1]?.[tx] !== ch) { px(g, x, y, 16, 2, c.border); px(g, x, y + 2, 16, 1, c.trim); }
  if (GRID[ty + 1]?.[tx] !== ch) { px(g, x, y + 14, 16, 2, c.border); px(g, x, y + 13, 16, 1, c.trim); }
  if (GRID[ty]?.[tx - 1] !== ch) { px(g, x, y, 2, 16, c.border); px(g, x + 2, y, 1, 16, c.trim); }
  if (GRID[ty]?.[tx + 1] !== ch) { px(g, x + 14, y, 2, 16, c.border); px(g, x + 13, y, 1, 16, c.trim); }
}
function tileDoor(g, x, y, tx, ty) {
  tileWall(g, x, y, tx, ty);
  px(g, x + 1, y + 1, 14, 15, '#e9dcc0');
  px(g, x + 2, y + 2, 12, 14, '#6b4526');
  px(g, x + 3, y + 3, 4, 5, '#5d3a22'); px(g, x + 9, y + 3, 4, 5, '#5d3a22');
  px(g, x + 3, y + 9, 4, 5, '#5d3a22'); px(g, x + 9, y + 9, 4, 5, '#5d3a22');
  px(g, x + 12, y + 8, 1, 2, '#ffd447');
}

let mapCanvas = null;
function buildMapCanvas() {
  mapCanvas = makeCanvas(MAP_PX_W, MAP_PX_H);
  const g = mapCanvas.getContext('2d');
  for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
    const ch = GRID[ty][tx];
    const x = tx * TILE, y = ty * TILE;
    if (ch === '#') tileWall(g, x, y, tx, ty);
    else if (ch === 'w') tileWindow(g, x, y, tx, ty);
    else if (ch === 'W') tileWood(g, x, y, tx, ty);
    else if (ch === 'L') tileLobby(g, x, y, tx, ty);
    else if (ch === 'g') tileRunner(g, x, y, tx, ty);
    else if (ch === 'T') tileChecker(g, x, y, tx, ty);
    else if (ch === 'E') tileDoor(g, x, y, tx, ty);
    else if (RUG_COLORS[ch]) tileRug(g, x, y, tx, ty, ch);
  }
}

/* ============================================================
   히든 맵: 금단의 궁궐 — 위험의 어전 (36 x 22 타일)
   #:흑요석 벽  F:흑요석 바닥  D:옥좌 단상  C:붉은 카펫  L:용암 해자
   ============================================================ */
function buildPalaceMap() {
  // 2구역 [금단의 궁궐 · 위험의 어전] — 웅장한 옥좌 홀
  // 위쪽 단상(D) + 단상 앞 용암 해자(가운데 카펫 다리로만 통과) + 넓은 어전 홀(F) + 좌우 용암 도랑(L)
  const rows = [];
  rows.push('#'.repeat(MAP_W));
  for (let y = 1; y <= 4; y++) rows.push('#'.repeat(12) + 'D'.repeat(12) + '#'.repeat(12));
  rows.push('#' + 'L'.repeat(15) + 'CCCC' + 'L'.repeat(15) + '#');
  for (let y = 6; y <= 20; y++) rows.push('#' + 'LL' + 'F'.repeat(13) + 'CCCC' + 'F'.repeat(13) + 'LL' + '#');
  rows.push('#'.repeat(MAP_W));
  return rows.map((r) => r.split(''));
}
const PALACE_GRID = buildPalaceMap();
const PALACE_SOLID_TILES = new Set(['#', 'L']);

function tilePalaceWall(g, x, y, tx, ty) {
  px(g, x, y, 16, 16, '#140a1c');
  for (let r = 0; r < 4; r++) {
    const by = y + r * 4;
    px(g, x, by, 16, 1, '#0a0512');
    const off = (r % 2) ? 0 : 4;
    for (let bx = -8; bx < 16; bx += 8) {
      const bx0 = bx + off;
      const x0 = Math.max(x, x + bx0 + 1), x1 = Math.min(x + 16, x + bx0 + 8);
      if (x1 > x0) {
        const h = hash2(tx * 31 + bx0 + 16, ty * 17 + r);
        px(g, x0, by + 1, x1 - x0, 3, h % 4 === 0 ? '#2a1638' : (h % 4 === 1 ? '#241230' : '#1e0f2a'));
      }
    }
  }
  const hh = hash2(tx, ty);
  if (hh % 7 === 0) { px(g, x + 5, y + 6, 1, 4, '#6d1f3c'); px(g, x + 4, y + 7, 3, 1, '#8a2a4c'); }
  if (hh % 19 === 0) { px(g, x + 7, y + 5, 2, 6, '#7a5a1e'); px(g, x + 5, y + 7, 6, 1, '#c79b3a'); }
  px(g, x, y, 16, 1, '#08040e');
  px(g, x + 15, y, 1, 16, '#08040e');
}
function tilePalaceFloor(g, x, y, tx, ty) {
  px(g, x, y, 16, 16, '#181022');
  px(g, x, y, 16, 1, '#231634'); px(g, x, y, 1, 16, '#231634');
  px(g, x + 15, y, 1, 16, '#0e0818'); px(g, x, y + 15, 16, 1, '#0e0818');
  const h = hash2(tx, ty);
  if ((tx + ty) % 2 === 0) {
    px(g, x + 4, y + 4, 8, 8, '#1e1430');
    px(g, x + 5, y + 5, 6, 6, '#1a1128');
  }
  if (h % 7 === 0) px(g, x + 7, y + 7, 2, 2, '#3a2254');
  if (h % 13 === 0) px(g, x + 3 + (h % 8), y + 3 + ((h >> 3) % 8), 1, 1, '#8a2a4c');
  px(g, x + 2, y + 2, 1, 1, '#2a1c40');
}
function tilePalaceCarpet(g, x, y, tx, ty, G = PALACE_GRID) {
  px(g, x, y, 16, 16, '#6d1226');
  px(g, x, y, 16, 1, 'rgba(0,0,0,0.18)');
  px(g, x + 7, y + 7, 2, 2, '#8f1d34');
  if ((tx + ty) % 2 === 0) px(g, x + 3, y + 3, 2, 2, '#5a0e20');
  const gold = '#d9a441', gold2 = '#8a5f1f';
  if (G[ty]?.[tx - 1] !== 'C') { px(g, x, y, 3, 16, gold); px(g, x + 3, y, 1, 16, gold2); }
  if (G[ty]?.[tx + 1] !== 'C') { px(g, x + 13, y, 3, 16, gold); px(g, x + 12, y, 1, 16, gold2); }
  if (G[ty - 1]?.[tx] !== 'C') { px(g, x, y, 16, 3, gold); px(g, x, y + 3, 16, 1, gold2); }
  if (G[ty + 1]?.[tx] !== 'C') { px(g, x, y + 13, 16, 3, gold); px(g, x, y + 12, 16, 1, gold2); }
  if ((ty % 2 === 0) && (tx === 17 || tx === 18)) {
    px(g, x + 5, y + 6, 6, 4, gold); px(g, x + 7, y + 5, 2, 6, gold);
    px(g, x + 6, y + 7, 4, 2, '#8a1a2f');
  }
}
function tilePalaceDais(g, x, y, tx, ty, G = PALACE_GRID) {
  px(g, x, y, 16, 16, '#241330');
  px(g, x, y, 16, 1, '#3a1f4c'); px(g, x, y + 15, 16, 1, '#120a1c');
  if (G[ty - 1]?.[tx] !== 'D') { px(g, x, y, 16, 2, '#d9a441'); px(g, x, y + 2, 16, 1, '#6d1f3c'); }
  if (G[ty + 1]?.[tx] !== 'D') { px(g, x, y + 14, 16, 2, '#d9a441'); px(g, x, y + 13, 16, 1, '#3a1f4c'); }
  if (G[ty]?.[tx - 1] !== 'D') { px(g, x, y, 2, 16, '#d9a441'); }
  if (G[ty]?.[tx + 1] !== 'D') { px(g, x + 14, y, 2, 16, '#d9a441'); }
  if ((tx + ty) % 2 === 0) px(g, x + 6, y + 6, 4, 4, '#2e1840');
}
function tilePalaceLava(g, x, y, tx, ty) {
  px(g, x, y, 16, 16, '#c9350c');
  const h = hash2(tx, ty);
  px(g, x, y, 16, 4, '#f26a12'); px(g, x, y + 11, 16, 5, '#ff8a1e');
  if (h % 3 === 0) px(g, x + 2 + (h % 7), y + 3, 6, 3, '#5a1408');
  if (h % 5 === 0) px(g, x + 8, y + 9, 5, 2, '#7a1c0a');
  px(g, x + 3, y + 6, 8, 2, '#ffd447');
  px(g, x + 1 + (h % 5), y + 12, 5, 1, '#fff0a8');
}

let palaceMapCanvas = null;
function buildPalaceMapCanvas() {
  palaceMapCanvas = makeCanvas(MAP_PX_W, MAP_PX_H);
  const g = palaceMapCanvas.getContext('2d');
  for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
    const ch = PALACE_GRID[ty][tx];
    const x = tx * TILE, y = ty * TILE;
    if (ch === '#') tilePalaceWall(g, x, y, tx, ty);
    else if (ch === 'F') tilePalaceFloor(g, x, y, tx, ty);
    else if (ch === 'D') tilePalaceDais(g, x, y, tx, ty);
    else if (ch === 'C') tilePalaceCarpet(g, x, y, tx, ty);
    else if (ch === 'L') tilePalaceLava(g, x, y, tx, ty);
  }
}

/* ============================================================
   1구역: 금단의 궁궐 · 용암 회랑 (36 x 22 타일)
   #:흑요석 벽  F:흑요석 바닥  C:붉은 카펫  B:용암 위 돌다리  L:용암  G:어전 대문
   ============================================================ */
function tilePalaceBridge(g, x, y, tx, ty) {
  px(g, x, y, 16, 16, '#2b1c3a');
  px(g, x, y, 16, 2, '#d9a441'); px(g, x, y + 2, 16, 1, '#6d1f3c');
  px(g, x, y + 14, 16, 2, '#d9a441'); px(g, x, y + 13, 16, 1, '#3a1f4c');
  px(g, x + 2, y + 3, 1, 12, '#1a1026'); px(g, x + 7, y + 3, 1, 12, '#1a1026'); px(g, x + 12, y + 3, 1, 12, '#1a1026');
  px(g, x + 4, y + 6, 4, 1, '#41285a'); px(g, x + 9, y + 9, 4, 1, '#41285a');
  if (hash2(tx, ty) % 3 === 0) px(g, x + 5, y + 10, 2, 1, '#8a2a4c');
}
function buildCorridorMapRows() {
  const rows = [];
  const line = (ch) => ch.repeat(MAP_W);
  rows.push(line('#'));
  rows.push('#################GG#################');
  rows.push('#################GG#################');
  rows.push('############FFFFCCCCFFFF############');
  for (let y = 4; y <= 19; y++) {
    const bridge = (y === 8 || y === 9 || y === 15 || y === 16) ? 'B' : 'L';
    rows.push('#' + 'FFFFFF' + bridge.repeat(5) + 'FFFF' + 'CCCC' + 'FFFF' + bridge.repeat(5) + 'FFFFFF' + '#');
  }
  rows.push('############FFFFCCCCFFFF############');
  rows.push(line('#'));
  return rows.map((r) => r.split(''));
}
const CORRIDOR_GRID = buildCorridorMapRows();
const CORRIDOR_SOLID_TILES = new Set(['#', 'L']);

let corridorMapCanvas = null;
function buildCorridorMapCanvas() {
  corridorMapCanvas = makeCanvas(MAP_PX_W, MAP_PX_H);
  const g = corridorMapCanvas.getContext('2d');
  for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
    const ch = CORRIDOR_GRID[ty][tx];
    const x = tx * TILE, y = ty * TILE;
    if (ch === '#' || ch === 'G') tilePalaceWall(g, x, y, tx, ty);
    else if (ch === 'F') tilePalaceFloor(g, x, y, tx, ty);
    else if (ch === 'C') tilePalaceCarpet(g, x, y, tx, ty, CORRIDOR_GRID);
    else if (ch === 'B') tilePalaceBridge(g, x, y, tx, ty);
    else if (ch === 'L') tilePalaceLava(g, x, y, tx, ty);
  }
}

/* ============================================================
   콘텐츠 데이터 (나무위키 고증 기반)
   ============================================================ */
const MEMBER_ORDER = ['ugo', 'hayate', 'spoon', 'palchil', 'hayan'];

const MEMBERS = {
  ugo: {
    id: 'ugo', name: '우고', accent: '#f4f1ea', item: 'm_ugo',
    tagline: '편집실 · 흑백 반반 옷과 안대',
    again: [
      [{ who: 'ugo', text: 'ㅇㅇ. 잘 걷고 있어요? …모여 프로젝트에서도 좋은 모습 보여줄게요.' }],
      [{ who: 'ugo', text: '가끔은 영상 다시 봐요. 그때의 우리가 거기 있으니까.' }]
    ],
    script: [
      { who: 'ugo', text: '어, 왔어요? 여긴 편집실이에요. 영상 편집은 제가 직접 하거든요.' },
      { who: 'ugo', text: '안대에 글씨 띄우는 건… 방송 초기에 리액션이 없어서 시작한 아이디어예요. 지금도 ‘ㅇㅇ’, ‘...’, 가끔 ‘열정’이 뜨죠.' },
      { choice: [
        { label: '진행자라서 리더인 줄 알았어요', then: [
          { who: 'ugo', text: '리더는 없어요. 계정도, 자금도 다 팔칠이가 맡았거든요. 저는 그냥 말이 많은 쪽이에요.' }
        ]},
        { label: '고기랑 제로콜라 좋아하시죠?', then: [
          { who: 'ugo', text: 'ㅇㅇ. 고기랑 제로콜라. 그 두 개면 충분해요. …야채는 빼고요.' }
        ]}
      ]},
      { who: 'ugo', text: '에라이가 없었다면 지금의 우고도 없었어요. …진짜로 그래요.' },
      { who: 'ugo', text: '이거 가져가요. 제 안대에 자주 뜨던 글씨, ‘열정’이에요.' },
      { give: 'm_ugo' }
    ]
  },

  hayate: {
    id: 'hayate', name: '하야테', accent: '#ffd447', item: 'm_hayate',
    tagline: '음악 스튜디오 · 래퍼',
    again: [
      [{ who: 'hayate', text: '이하얀은 저를 유일하게 ‘형’이라고 부르거든요. 그 녀석 어디 갔어요?' }],
      [{ who: 'hayate', text: '프레임 좀 씌워볼까요? …농담이에요. 오늘은 다들 착하게 지내요.' }]
    ],
    script: [
      { who: 'hayate', text: '오, 에구! 마이크 구경 왔어요? 여기 있는 곡들, 거의 다 우리가 직접 만든 거예요.' },
      { who: 'hayate', text: '만우절엔 ‘에버라이’로 아이돌 데뷔까지 했고요. 리더는 팔칠이었다가 낭만숟가락한테 넘어갔죠.' },
      { choice: [
        { label: '랩이 제일 자신 있으시죠?', then: [
          { who: 'hayate', text: '당연하죠. 음악은 계속해요. ‘김동구와 하야테’도 있고, 우고랑 오리지널 곡도 올라갈 예정이에요.' }
        ]},
        { label: '게임은 하위권이라던데요?', then: [
          { who: 'hayate', text: '…게임 얘기는 왜 꺼내요. 그건 낭만숟가락이랑 같이 있으면 서로 든든해요. 하위권이라서.' }
        ]}
      ]},
      { who: 'hayate', text: '팀 에라이는 여기서 끝이지만, 저희는 각자의 자리에서 각자의 방식으로 계속 빛을 낼 거예요.' },
      { who: 'hayate', text: '이거 받아요. 가사 노트. 다음 곡도 기대해요.' },
      { give: 'm_hayate' }
    ]
  },

  spoon: {
    id: 'spoon', name: '낭만숟가락', accent: '#FCB5ED', item: 'm_spoon',
    tagline: '토론실 · 쫀심토론 최다 우승',
    again: [
      [{ who: 'spoon', text: '나중에 내 방송에도 놀러 와~ 에구. 안 오면 서운해?' }],
      [{ who: 'spoon', text: '가끔은 떼쓰고 싶은 날도 있는 거야. 그때는 우고를 찾아가면 돼.' }],
      [{ who: 'spoon', text: '…그런데 여기 벽에 가끔 붉은 균열 같은 게 보이지? 절대 조사하지 마~ 그냥 아바라나 마셔.' }]
    ],
    script: [
      { who: 'spoon', text: '어어~ 에구 왔네? 여기 토론 테이블, 나랑 제일 친한 곳이지.' },
      { who: 'spoon', text: '쫀심토론 우승은 내가 제일 많아. 다들 내가 말을 잘해서 그런 거겠지~' },
      { choice: [
        { label: '아바라랑 초코송이 좋아하신다면서요', then: [
          { who: 'spoon', text: '오~ 아는구나? 아바라 한 잔에 초코송이 있으면 완벽하지. 이거 받아 둬.' }
        ]},
        { label: '우고랑 아빠·딸 케미라던데요', then: [
          { who: 'spoon', text: '그렇지~ 내가 떼쓰면 우고가 다 달래 줬거든. 근데 내가 프레임 씌워서 놀릴 때가 더 많았지.' }
        ]}
      ]},
      { who: 'spoon', text: '콘서트 한 번은 꼭 해보고 싶었는데… 아쉽다. 그래도 나중에 ‘아, 얘네 참 웃겼는데’ 하면서 우리 영상 다시 봐 줘.' },
      { who: 'spoon', text: '아바라는 내가 아껴 둔 거야. 초코송이랑 같이 가져가~' },
      { give: 'm_spoon' }
    ]
  },

  palchil: {
    id: 'palchil', name: '팔칠', accent: '#5EA9FC', item: 'm_palchil',
    tagline: '거실 · 에라이 최초 제안자',
    again: [
      [{ who: 'palchil', text: '가끔 플레이 영상 다시 봐요. …제가 잔소리를 좀 많이 했더라고요.' }],
      [{ who: 'palchil', text: '지각은 안 해요. …이 얘기 또 하나요? 다들 그렇게 놀리더라고요.' }]
    ],
    script: [
      { who: 'palchil', text: '어, 왔어요. 여기 사진들 보면… 시간이 좀 많이 지나긴 했네요.' },
      { who: 'palchil', text: '처음엔 제가 이하얀, 하야테와 밥 먹다가 팀을 제안했어요. 멤버를 다 모은 건 하야테였고요. 계정이나 자금은 제가 챙겼고요.' },
      { choice: [
        { label: '검은 별 3개는 충격이었어요', then: [
          { who: 'palchil', text: '…그거요. 퇴출까지 당하고 공포게임 ‘더 하우스’를 했어요. 아직도 생각하면 등골이 오싹한데, 어쨌든 다시 돌아왔잖아요.' }
        ]},
        { label: '설산 캠핑 기억나세요?', then: [
          { who: 'palchil', text: '원래 하야테가 가기로 했는데 감기 몸살이 났어요. 그래서 이하얀이가 대신 갔죠. …생각보다 괜찮았어요.' }
        ]}
      ]},
      { who: 'palchil', text: '끝은 또 다른 시작이라는 말도 있잖아요. 우고, 이하얀이랑 ‘모여 프로젝트’에서도 좋은 모습 보여줄게요.' },
      { who: 'palchil', text: '이거 받아요. 나뭇가지 ‘민지’예요. 파란색 다음으로 아끼는 거요.' },
      { give: 'm_palchil' }
    ]
  },

  hayan: {
    id: 'hayan', name: '이하얀', accent: '#f4e6c8', item: 'm_hayan',
    tagline: '중앙 로비 · 막내 감초',
    again: [
      [{ who: 'hayan', text: '형, 나 안 몰아세워 줄 거죠? …농담이에요! 에구는 착하니까.' }],
      [{ who: 'hayan', text: '에라이가 아니게 된 이하얀도 잘 부탁해요!' }]
    ],
    script: [
      { who: 'hayan', text: '아, 에구다! 나 여기 있어요!' },
      { who: 'hayan', text: '나 2019년에 스무 살 때 방송 시작했거든요. 무명으로 3년쯤 하다가 팔칠이 제안으로 고정 녹화를 시작했고, 그게 에라이까지 온 거예요.' },
      { choice: [
        { label: '하야테를 유일하게 ‘형’이라고?', then: [
          { who: 'hayan', text: '맞아요, 형. 팀 만들기 전부터 친했어요. 형이랑 백화점 데이트도 했고요. …형은 ‘사이코패스’, 우고는 ‘소시오패스’라던가, 뭐 그런 밈도 있죠.' }
        ]},
        { label: '0명부터 다시하겠네 1위했다면서요', then: [
          { who: 'hayan', text: '그거 시청자 12명으로 1등 한 거예요ㅋㅋㅋ 닉네임이 ‘제가잘할수있을까요’였어요. 근데 진짜 잘할 수 있었죠!' }
        ]}
      ]},
      { who: 'hayan', text: '에라이에서 보낸 시간은 진짜 소중한 기억이에요. 앞으로는 ‘에라이가 아니게 된 이하얀’으로 계속 활동할게요.' },
      { who: 'hayan', text: '이 명찰 받아요. ‘제가잘할수있을까요’… 저를 제일 잘 보여주는 이름이에요.' },
      { give: 'm_hayan' }
    ]
  }
};

const ITEMS = {
  m_ugo: {
    kind: '기념품', name: '‘열정’ 안대', icon: 'i_eyepatch',
    hint: '편집실의 우고에게 말을 걸어 보세요.',
    desc: '우고의 안대에 자주 뜨던 글씨. 고기와 제로콜라, 그리고 열정.'
  },
  m_hayate: {
    kind: '기념품', name: '랩 가사 노트', icon: 'i_notebook',
    hint: '음악 스튜디오의 하야테에게 말을 걸어 보세요.',
    desc: '하야테가 늘 곁에 두던 가사 노트. “다음 곡도 기대해요.”'
  },
  m_spoon: {
    kind: '기념품', name: '아바라 & 초코송이', icon: 'i_snack',
    hint: '토론실의 낭만숟가락에게 말을 걸어 보세요.',
    desc: '낭만숟가락이 아껴 둔 간식 세트. 매콤한 입담의 원동력.'
  },
  m_palchil: {
    kind: '기념품', name: '나뭇가지 ‘민지’', icon: 'i_branch',
    hint: '거실의 팔칠에게 말을 걸어 보세요.',
    desc: '팔칠의 초기 캐릭터가 들고 있던 나뭇가지. 파란색만큼 아끼는 물건.'
  },
  m_hayan: {
    kind: '기념품', name: '‘제가잘할수있을까요’ 명찰', icon: 'i_nametag',
    hint: '중앙 로비의 이하얀에게 말을 걸어 보세요.',
    desc: '‘0명부터 다시하겠네’에서 시청자 12명으로 1위 했던 그 닉네임.'
  },
  o_mic: {
    kind: '추억', name: '오리지널 곡 마이크', icon: 'i_mic',
    hint: '음악 스튜디오(왼쪽 위)의 마이크를 조사해 보세요.',
    desc: '‘Celebrate’부터 ‘무지성 댄스 증후군’, ‘TRENDY’, ‘ERAI CYPHER’까지. 다섯 명이 직접 만든 노래들.'
  },
  o_debate: {
    kind: '추억', name: '쫀심토론 테이블 & 검은 별', icon: 'i_star',
    hint: '토론실(오른쪽 위)의 긴 테이블을 조사해 보세요.',
    desc: '검은 별 3개는 팔칠뿐. ‘더 하우스’ 공포게임을 해내고 다시 돌아왔다.'
  },
  o_photo: {
    kind: '추억', name: '신년계획 사진보드', icon: 'i_photo',
    hint: '거실(왼쪽 아래)의 사진보드를 조사해 보세요.',
    desc: '스카이다이빙, 설산 1박 2일 캠핑, 제주 템플스테이…. 신년계획으로 떠난 진짜 여행들.'
  },
  o_pc: {
    kind: '추억', name: '첫 합방의 컴퓨터', icon: 'i_pc',
    hint: '편집실(오른쪽 아래)의 낡은 컴퓨터를 조사해 보세요.',
    desc: '2021.5.24 첫 합방, 2022.5.31 팀 채널 개설. ‘에라이’는 우고가 ‘에라이 해결단’에서 따온 이름.'
  },
  o_monitor: {
    kind: '추억', name: '마지막 녹화 모니터', icon: 'i_monitor',
    hint: '멤버 5명을 모두 만나면 편집실의 마지막 모니터가 열립니다.',
    desc: '2026.12.13. 「그동안 에라이를 사랑해주셔서 감사합니다」'
  }
};
const GIFT_IDS = ['m_ugo', 'm_hayate', 'm_spoon', 'm_palchil', 'm_hayan'];
const MEMORY_IDS = ['o_mic', 'o_debate', 'o_photo', 'o_pc', 'o_monitor'];
// 히든 기록(EX)은 일반 10종 카운트(10/10)에 포함하지 않고 별도 칸으로 표시한다.
const EX_ITEMS = {
  ex_wihum: {
    kind: '히든 기록', name: 'EX. 잊혀진 최종보스 · 위험이', icon: 'i_boss',
    hint: '토론실 벽의 수상한 흑요석 균열… 뜨거운 용암 냄새가 새어 나온다. (용암 회랑 → 위험의 어전)',
    desc: '금단의 궁궐 어전에서 마주한 전 멤버. 라벤더빛 트윈테일과 미니 금관, 매운맛 입담, 애니재판 3전 3승, 그리고 아바라의 진실. …낭만숟가락과는 ‘절대’ 다른 사람이라고 한다. 보상: 위험이의 미니 금관 코스튬'
  }
};
function getItemDef(id) { return ITEMS[id] || EX_ITEMS[id] || null; }

const OBJECT_DATA = {
  mic: {
    id: 'mic', name: '무대 위 마이크', item: 'o_mic',
    again: '무대 위 마이크. ‘Celebrate’, ‘무지성 댄스 증후군’, ‘수능장에서 울려 SIREN’, ‘TRENDY’, ‘ERAI CYPHER’…. 노래가 그대로 남아 있어요.',
    script: [
      { who: 'narr', text: '무대 위 마이크. 옆에 오리지널 곡 음반이 가지런히 쌓여 있어요.' },
      { who: 'narr', text: '2023년 ‘Celebrate’를 시작으로 ‘무지성 댄스 증후군’, ‘수능장에서 울려 SIREN’, ‘TRENDY’, ‘ERAI CYPHER’…. 전부 다섯 명이 직접 부른 노래예요.' },
      { who: 'narr', text: '2025년 만우절엔 5인조 그룹 ‘에버라이’로 깜짝 데뷔도 했었죠.' },
      { who: 'hayate', text: '우리 노래, 아직도 들어 줄 거죠? 다음 곡도 기대해요.' },
      { give: 'o_mic' }
    ]
  },
  debate: {
    id: 'debate', name: '쫀심토론 테이블', item: 'o_debate',
    again: '쫀심토론 테이블. 검은 별 세 개는 팔칠의 몫이었고, ‘더 하우스’를 해내고 돌아왔어요.',
    script: [
      { who: 'narr', text: '쫀심토론과 에라이 해결단이 열리던 긴 토론 테이블. 한쪽에 검은 별 세 개가 놓여 있어요.' },
      { who: 'narr', text: '2023년 ‘검은 별’에서 세 개를 받은 건 단 한 명, 팔칠. 퇴출이 정해진 날은 7월 1일이었어요.' },
      { who: 'narr', text: '하지만 7월 5일, 공포게임 ‘더 하우스’를 해내고 에라이에 다시 돌아왔습니다.' },
      { who: 'spoon', text: '검은 별 2개에서 멈춰서 다행이지~ 나랑 하야테는 2개, 하얀이는 1개였잖아.' },
      { who: 'hayate', text: '우고는 0개였고요. …팔칠이는 조용히 해요.' },
      { who: 'palchil', text: '…그 얘기 그만해요.' },
      { give: 'o_debate' }
    ]
  },
  photo: {
    id: 'photo', name: '신년계획 사진보드', item: 'o_photo',
    again: '신년계획 사진보드. 스카이다이빙, 설산 캠핑, 제주 템플스테이, 일본여행…. 다섯 명이 진짜로 떠났던 곳들이에요.',
    script: [
      { who: 'narr', text: '신년계획 사진보드. 서로 다른 계절의 사진들이 핀으로 꽂혀 있어요.' },
      { who: 'narr', text: '하늘 위 스카이다이빙(2024.1.31, 하야테), 설산 1박 2일 캠핑(2024.3.13), 핸드폰 없이 떠난 제주 템플스테이….' },
      { who: 'narr', text: '그리고 2026년 1월, 팔칠의 일본여행 사진까지.' },
      { who: 'hayate', text: '원래 설산은 저였는데 감기 몸살이 났어요. 그래서 이하얀이가 대신 갔죠.' },
      { who: 'hayan', text: '형 덕분에 제가 다녀온 거예요! 눈밭, 진짜 추웠어요.' },
      { give: 'o_photo' }
    ]
  },
  computer: {
    id: 'computer', name: '낡은 컴퓨터', item: 'o_pc',
    again: '낡은 컴퓨터. 2021.5.24 첫 합방, 2022.5.31 팀 채널 개설, 그리고 7월 23일 첫 팀 영상.',
    script: [
      { who: 'narr', text: '낡은 컴퓨터 한 대. 화면에 오래된 영상 파일이 가득해요.' },
      { who: 'narr', text: '2021년 5월 24일, 우고 채널에 첫 합방 영상이 올라왔어요. 반응이 제일 좋았던 우고 채널에 합방을 몰아줬습니다.' },
      { who: 'narr', text: '2022년 5월 31일 팀 채널 개설. 그해 7월 23일부터 이 채널에 영상이 올라왔어요.' },
      { who: 'narr', text: '‘에라이’는 우고가 지은 이름. 막장 토론 ‘에라이 해결단’의 “에라이~ 모르겠다”에서 따왔습니다.' },
      { who: 'hayan', text: '후보가 ‘못 웃겨도 괜찮아’랑 ‘사이버 광대들’이었던 거 기억나요? 가오가 없어서 기각됐잖아요.' },
      { who: 'ugo', text: 'ㅇㅇ. 가오는 중요해요.' },
      { give: 'o_pc' }
    ]
  },
  monitor: {
    id: 'monitor', name: '마지막 녹화 모니터', item: 'o_monitor',
    again: '2026년 12월 13일. 마지막 영상이 멈춰 있어요.',
    script: []
  }
};

function endingScript() {
  return [
    { who: 'narr', text: '2026년 12월 13일. 마지막 영상이 올라왔어요.' },
    { who: 'narr', text: '「그동안 에라이를 사랑해주셔서 감사합니다」' },
    { who: 'hayan', text: '에라이에서 보낸 시간은 앞으로도 제 인생에서 무척 소중하고 특별한 기억으로 남을 것 같아요.' },
    { who: 'palchil', text: '끝은 또 다른 시작이라는 말도 있잖아요? 그동안 에라이를 사랑해 주셔서 정말 감사합니다.' },
    { who: 'spoon', text: '나중에 문득 저희가 생각나서 영상을 다시 찾아봤을 때, ‘아, 얘네 참 웃겼는데’ 하면서 웃어주셨으면 좋겠습니다.' },
    { who: 'hayate', text: '저희는 각자의 자리에서 각자의 방식으로 계속해서 빛을 내보려고 합니다. 따뜻한 마음으로 지켜봐 주시면 감사하겠습니다.' },
    { who: 'ugo', text: '지금까지 에라이를 사랑해 주셔서 감사합니다.' },
    { who: 'narr', text: '우고·팔칠·이하얀은 ‘모여 프로젝트’로, 하야테는 음악 활동과 ‘김동구와 하야테’로, 낭만숟가락은 개인 방송으로.' },
    { who: 'narr', text: '다섯 명의 다음 걸음을 응원합니다. 그동안 정말 고마웠어요, 에라이.' },
    { give: 'o_monitor' },
    { do: showEnding, end: true }
  ];
}

const INTRO_SCRIPT = [
  { who: 'narr', text: '에라이! 얘네 웃겨서 곧 뜨겠네. 2022년 7월 23일부터 2026년 12월 13일까지, 다섯 명이 함께한 추억 보관실이에요.' },
  { who: 'narr', text: '방향키(모바일은 십자패드)로 걸어 다니고, Space(모바일은 A)로 조사하거나 멤버에게 말을 걸어 보세요.' },
  { who: 'narr', text: '스튜디오 곳곳의 추억과 멤버 다섯 명의 기념품을 모아 보세요. ‘수첩’에서 모은 추억을 확인할 수 있어요.' }
];

/* ============================================================
   히든 이스터에그: 금단의 궁궐 — 위험의 어전
   ============================================================ */
const CRACK_SCRIPT = [
  { who: 'narr', text: '흑요석 벽에 난 붉은 균열. 뜨거운 용암 냄새와 매운맛 기운이 새어 나온다… 붉은 포탈 입자가 이글거리며 솟아오른다.' },
  { who: 'narr', text: '금기된 궁궐로 들어가시겠습니까?', choice: [
    { label: '들어간다 — 금단의 궁궐로', then: [
      { do: switchToCorridor },
      { who: 'narr', text: '눈을 감았다 뜨니, 발밑의 흑요석이 붉게 빛난다. 공기가 뜨겁다… 여기가 금단의 궁궐, 1구역 용암 회랑이다.' },
      { who: 'narr', text: '양옆으로 용암이 흐르는 다리를 건너 석판을 읽고, 봉인 스위치 2개(붉은 화로 · 아바라 제단)를 작동시켜 북쪽 어전 대문을 열자.' }
    ]},
    { label: '아직 안 된다 — 돌아간다', then: [
      { who: 'narr', text: '…아직 준비가 안 됐다면 돌아가자. 균열은 여기 그대로 남아 있다.' }
    ]}
  ]}
];

const PALACE_TABLETS = {
  tomb: {
    id: 'ptomb', name: '마크 세계의 무덤 석판',
    script: [
      { who: 'narr', text: '금단의 궁궐 회랑에 세워진 작은 석판. ‘여기, 마인크래프트 세계에서 용암에 빠져 잠든 위험이가 잠들어 있다. 아이스 바닐라 라떼 한 잔을 바치다.’' },
      { who: 'narr', text: '_ 트렌드 서바이벌에서 ‘아바라’의 뜻을 맞히지 못해 꼴찌를 한 위험이는 그날 용암 속으로 사라졌다. 멤버들은 마크 세계에 무덤을 만들고 장례식을 치러 주었다.' },
      { who: 'wihum', text: '…그 장례식, 나는 아직도 기억한다. 다들 눈물을 흘리더군. 특히 그 연분홍 머리가 제일 많이 울었지. …아하~? 내가 그리도 보고 싶었나.' }
    ],
    again: '마크 세계의 무덤 석판. ‘아이스 바닐라 라떼 한 잔을 바치다.’'
  },
  receipt: {
    id: 'preceipt', name: '아바라 영수증 단상',
    script: [
      { who: 'narr', text: '작은 단상 위에 바람에 흔들리는 영수증 한 장이 놓여 있다.' },
      { who: 'narr', text: '_ 영수증: ‘아이스 바닐라 라떼 ×1 … 주문 실패 — 이름을 몰라 그냥 아바라라고 불렀다.’' },
      { who: 'narr', text: '_ 영수증 뒷면에 누군가 적어 둔 글씨: 「아바라 한 잔 하겠습니다」. …처음에 그 연분홍 머리가 했던 리액션과 똑같다.' }
    ],
    again: '아바라 영수증 단상. ‘주문 실패 — 이름을 몰라 그냥 아바라라고 불렀다.’'
  }
};

/* ============================================================
   스튜디오 추가 상호작용: 쫀심토론 미니 챌린지 (추억 카운트 10/10과 별개)
   ============================================================ */
const MINI_QUIZ_QUESTIONS = [
  {
    q: '쫀심토론 미니 챌린지 1번! ‘에라이’라는 이름은 어디에서 따왔을까?',
    choices: [
      { ok: true, label: '에라이 해결단의 “에라이~ 모르겠다”', say: '정답! 우고가 지은 이름, 막장 토론 ‘에라이 해결단’에서 따왔지~ 아하~?' },
      { ok: false, label: '필리핀어로 ‘웃긴 사람들’', say: '땡! 그런 뜻은 없었어. 다시 골라 봐~' },
      { ok: false, label: '멤버 다섯 명의 이름 첫 글자', say: '땡! 이니셜이 아니라 ‘에라이~ 모르겠다’에서 나온 이름이야.' }
    ]
  },
  {
    q: '쫀심토론 미니 챌린지 2번! ‘검은 별 3개’를 받고도 공포게임 ‘더 하우스’를 해내고 돌아온 멤버는?',
    choices: [
      { ok: true, label: '팔칠', say: '정답! 검은 별 3개는 팔칠뿐. ‘더 하우스’를 해내고 다시 돌아왔지~' },
      { ok: false, label: '우고', say: '땡! 우고는 0개였지. 다시 골라 봐~' },
      { ok: false, label: '낭만숟가락', say: '땡! 숟가락은 2개에서 멈췄어. 다시 골라 봐~' }
    ]
  },
  {
    q: '쫀심토론 미니 챌린지 3번! 이하얀을 유일하게 ‘형’이라고 부르는 멤버는?',
    choices: [
      { ok: true, label: '하야테', say: '정답! 이하얀은 하야테만 ‘형’이라고 불러~ 아하~, 쫀심 완벽하다!' },
      { ok: false, label: '우고', say: '땡! 우고는 ‘소시오패스’지. 다시 골라 봐~' },
      { ok: false, label: '낭만숟가락', say: '땡! 숟가락은 ‘아빠·딸 케미’로 유명하지. 다시 골라 봐~' }
    ]
  }
];

function buildMiniQuizScript() {
  const intro = [
    { who: 'narr', text: '거실 한쪽, ‘쫀심토론 미니 챌린지’ 단상. 금빛 별 토큰과 작은 마이크가 놓여 있다. 세 문제에 도전해 보자!' }
  ];
  const outro = [
    { who: 'narr', text: '쫀심토론 미니 챌린지 완료! …또 도전하고 싶으면 언제든 단상 앞에 서 보자.' }
  ];
  const buildQ = (idx) => {
    const qd = MINI_QUIZ_QUESTIONS[idx];
    const beat = { who: 'narr', text: qd.q, choice: [] };
    qd.choices.forEach((ch) => {
      const then = [
        { do: () => { Sound.confirm(); showToast(ch.ok ? '⭕ 정답!' : '❌ 땡!'); } },
        { who: 'narr', text: ch.say }
      ];
      if (ch.ok) {
        if (idx + 1 < MINI_QUIZ_QUESTIONS.length) then.push({ do: () => { pushBeats([buildQ(idx + 1)]); } });
        else then.push({ do: () => { state.flags.miniQuizWon = true; writeSave(); Sound.bossDefeat(); showToast('🏆 쫀심토론 미니 챌린지 우승! 완벽한 쫀심이다!'); } }, ...outro);
      } else {
        then.push({ do: () => { pushBeats([buildQ(idx)]); } });
      }
      beat.choice.push({ label: ch.label, then });
    });
    return beat;
  };
  return intro.concat([buildQ(0)]);
}

function bossVictoryBeats() {
  return [
    { do: () => {
        setBossHp(0); bossRound = 4; bossPhase = 'victory';
        state.flags.bossDefeated = true;
        Sound.bossDefeat(); spawnFireworks(); flashGold();
        showToast('👑 최종보스 격파! 금단의 어전이 조용해졌다.');
      } },
    { who: 'wihum', text: '…큭. 큭큭큭… 좋다, 인정하지. 오늘은 내 완패다, 에구.' },
    { who: 'wihum', text: '…아하~? 겨우 꼬마 에구에게 지다니, 염병하네… 하지만 기억해라. 금기된 진실은 어둠 속에 계속 남아 있을 테니. 아바라 한 잔 마시고 잊어라…' },
    { give: 'ex_wihum' },
    { do: returnFromPalace },
    { who: 'narr', text: '흑요석 균열이 잠기고, 스튜디오의 토론실로 돌아왔다. …벽에는 아무 일 없었다는 듯 붉은 균열만 남아 있다.' },
    { who: 'narr', text: '그리고 손안에 ‘위험이의 미니 금관’이 쏙 들어왔다! 상단의 👑 버튼이나 수첩 EX 카드에서 에구에게 씌우고 벗길 수 있다.' }
  ];
}

function bossQuestionScript(round) {
  const q1 = { who: 'wihum', text: '어둠 속의 꼬마 에구여… 내 목숨을 앗아간 금기의 단어 ‘아바라’의 뜻을 아는가?', choice: [] };
  const q2 = { who: 'wihum', text: '애니재판에서 내가 단 한 번도 지지 않았던 승소율은?', choice: [] };
  const q3 = { who: 'wihum', text: '마지막으로 묻겠다… 나와 그 연분홍 머리(낭만숟가락)는 같은 사람인가?', choice: [] };

  q1.choice = [
    { label: '아이스 바닐라 라떼', then: [
      { do: () => bossCorrectHit(2, 66) },
      { who: 'wihum', text: '…정답. 아하~? 큭… 아바라는 아이스 바닐라 라떼. …그 한 잔이 내 목숨을 앗아갈 줄은 몰랐지. 마인크래프트의 용암도 그리 뜨겁더군.' },
      { who: 'wihum', text: '하지만 아직 끝이 아니다! 아하~, 방금 답이 제법이군. 그럼 내 반격도 받아 봐라 — 용암 탄막 세례다!' },
      { do: () => beginDodgeThen(2) }
    ] },
    { label: '아보카도 라떼', then: [
      { do: bossWrongFeedback },
      { who: 'wihum', text: '…아보카도? 염병하네. 어둠 속의 꼬마 에구여, 장난인가? 용암이 발밑에서 끓어오른다! 다시 묻겠다.' },
      q1
    ] },
    { label: '아이스 바닐라 밀크티', then: [
      { do: bossWrongFeedback },
      { who: 'wihum', text: '…틀렸군. 염병하네, 그것도 모르나. 발밑의 용암이 끓어오른다! 아바라는 아이스 바닐라 라떼다. 다시 묻겠다.' },
      q1
    ] }
  ];
  q2.choice = [
    { label: '100% · 3전 3승', then: [
      { do: () => bossCorrectHit(3, 33) },
      { who: 'wihum', text: '…그렇다. 3전 3승, 승소율 100%. 나는 애니재판의 아이디어를 냈고, 판사 우고를 제외하면 유일한 무패 검사였다. …기억해 두거라.' },
      { who: 'wihum', text: '아하~, 대단한 꼬마로군. 그럼 이것도 피해 보거라! 지금부터 어전 바닥은 내 무대다!' },
      { do: () => beginDodgeThen(3) }
    ] },
    { label: '66% · 3전 2승', then: [
      { do: bossWrongFeedback },
      { who: 'wihum', text: '…틀렸다! 염병하네, 나는 단 한 번도 지지 않았다. 용암이 발등을 태운다! 다시 답해라.' },
      q2
    ] },
    { label: '0% · 3전 3패', then: [
      { do: bossWrongFeedback },
      { who: 'wihum', text: '…감히! 애니재판의 무패 검사를 그렇게 아는가. 용암이 발밑에서 끓어오른다! 다시 답해라.' },
      q2
    ] }
  ];
  q3.choice = [
    { label: '절대 다른 분입니다 (공식 입장)', then: [
      { do: () => { Sound.bossHit(); triggerBossHitFx(); } },
      { who: 'wihum', text: '…하. 공식 입장이라. 그렇지, 그렇고 말고. 낭숟은 나와 동일인물이 아니다… 공식적으로는 그렇게 해 두라고. 큭큭큭.' },
      ...bossVictoryBeats()
    ] },
    { label: '혹시… 아부네 치에…?', then: [
      { do: () => { Sound.bossHit(); triggerBossHitFx(); } },
      { who: 'wihum', text: '…!? 그, 그 이름을 어디서…! 염병하네, 제법인데 에구. 그 이름은 아무 데서나 꺼내는 게 아니다. …큭큭큭, 아하~.' },
      ...bossVictoryBeats()
    ] },
    { label: '초파리처럼 자연 발생…', then: [
      { do: () => { Sound.bossHit(); triggerBossHitFx(); } },
      { who: 'wihum', text: '…하! 장례식장에서 시체에서 초파리처럼 자연 발생? 그 드립을 여기서 듣게 될 줄이야. …염병하네, 좋아. 배짱은 인정하지.' },
      ...bossVictoryBeats()
    ] }
  ];
  if (round === 1) {
    return [
      { who: 'wihum', text: '…어둠 속에서 잠들어 있던 내게 누가 금기의 문을 열었나 했더니, 꼬마 에구구나.' },
      { who: 'wihum', text: '여기는 금단의 궁궐, 위험의 어전. 아하~? 감히 나를 깨운 대가는… 네가 직접 치르게 될 것이다. 세 번의 물음, 답할 수 있겠나?' },
      q1
    ];
  }
  if (round === 2) return [q2];
  return [q3];
}

function buildBossScript() {
  return bossQuestionScript(1);
}

/* ============================================================
   엔티티 배치
   ============================================================ */
const ENTITIES = [];
function addDeco(id, x, y, spr, solid, extra = {}) {
  const e = { id, kind: 'deco', x, y, spr, ...extra };
  if (solid) e.solid = { x: x + solid.ox, y: y + solid.oy, w: solid.w, h: solid.h };
  ENTITIES.push(e); return e;
}
function addObject(id, obj) {
  const data = OBJECT_DATA[id];
  const e = {
    id: 'obj_' + id, objId: id, kind: 'object', name: data.name,
    x: obj.x, y: obj.y, spr: obj.spr, item: data.item,
    solid: { x: obj.x + obj.solid.ox, y: obj.y + obj.solid.oy, w: obj.solid.w, h: obj.solid.h },
    ia: { x: obj.ia.x, y: obj.ia.y, iw: obj.ia.iw, ih: obj.ia.ih }
  };
  ENTITIES.push(e); return e;
}
function addMember(id, x, y) {
  const m = MEMBERS[id];
  const e = {
    id: 'mem_' + id, memberId: id, kind: 'member', name: m.name,
    x, y, dir: 'down', item: m.item,
    solid: { x: x - 6, y: y - 14, w: 12, h: 14 },
    ia: { x, y: y - 6, iw: 15, ih: 16 }
  };
  ENTITIES.push(e); return e;
}

/* 장식 */
addDeco('speakerL', 72, 36, FURN.speaker, { ox: -8, oy: -20, w: 16, h: 20 });
addDeco('speakerR', 168, 36, FURN.speaker, { ox: -8, oy: -20, w: 16, h: 20 });
addDeco('plantA', 30, 170, FURN.plant, { ox: -5, oy: -13, w: 10, h: 13 });
addDeco('shelfB', 528, 100, FURN.shelf, { ox: -12, oy: -30, w: 24, h: 30 });
addDeco('sofaC', 184, 240, FURN.sofa, { ox: -23, oy: -20, w: 46, h: 20 });
addDeco('coffeeC', 136, 292, FURN.coffee, { ox: -13, oy: -12, w: 26, h: 12 });
addDeco('plantC', 30, 330, FURN.plant, { ox: -5, oy: -13, w: 10, h: 13 });
addDeco('plantD', 330, 328, FURN.plant, { ox: -5, oy: -13, w: 10, h: 13 });
addDeco('shelfD', 542, 276, FURN.shelf, { ox: -12, oy: -30, w: 24, h: 30 });

/* 추억 오브젝트 5 */
addObject('mic', { x: 120, y: 88, spr: FURN.mic, solid: { ox: -6, oy: -28, w: 12, h: 28 }, ia: { x: 120, y: 80, iw: 16, ih: 30 } });
addObject('debate', { x: 432, y: 102, spr: FURN.debate, solid: { ox: -36, oy: -30, w: 72, h: 30 }, ia: { x: 432, y: 92, iw: 44, ih: 32 } });
addObject('photo', { x: 104, y: 250, spr: FURN.photo, solid: { ox: -22, oy: -38, w: 44, h: 38 }, ia: { x: 104, y: 242, iw: 30, ih: 40 } });
addObject('computer', { x: 364, y: 270, spr: FURN.computer, solid: { ox: -22, oy: -30, w: 44, h: 30 }, ia: { x: 364, y: 262, iw: 30, ih: 30 } });
addObject('monitor', { x: 500, y: 310, spr: FURN.monitor, solid: { ox: -20, oy: -46, w: 40, h: 46 }, ia: { x: 500, y: 300, iw: 32, ih: 42 } });

/* 멤버 5인 */
addMember('ugo', 436, 302);
addMember('hayate', 188, 122);
addMember('spoon', 352, 130);
addMember('palchil', 64, 298);
addMember('hayan', 288, 226);

/* 히든 루트: 토론실(낭만숟가락 구역) 오른쪽 벽의 흑요석 균열 */
ENTITIES.push({
  id: 'crack', kind: 'crack', name: '수상한 흑요석 균열',
  x: 568, y: 112, spr: PFURN.crack, promptLabel: '수상한 균열 조사',
  ia: { x: 556, y: 100, iw: 16, ih: 24 }
});

/* 스튜디오 추가 상호작용: 거실의 쫀심토론 미니 챌린지 단상 (추억 카운트/엔딩 조건과 별개) */
ENTITIES.push({
  id: 'miniquiz', kind: 'miniquiz', name: '쫀심토론 미니 챌린지',
  x: 208, y: 316, spr: FURN.miniquiz, promptLabel: '쫀심토론 미니 챌린지 도전',
  solid: { x: 208 - 9, y: 316 - 10, w: 18, h: 10 },
  ia: { x: 208, y: 307, iw: 16, ih: 14 }
});

/* ---- 히든 궁궐 1구역: 금단의 궁궐 · 용암 회랑 ---- */
const CORRIDOR_ENTITIES = [];
function addCorridorDeco(id, x, y, spr, solid, extra = {}) {
  const e = { id, kind: 'deco', x, y, spr, ...extra };
  if (solid) e.solid = { x: x + solid.ox, y: y + solid.oy, w: solid.w, h: solid.h };
  CORRIDOR_ENTITIES.push(e); return e;
}
function addCorridorTablet(tabletKey, x, y) {
  const data = PALACE_TABLETS[tabletKey];
  const e = {
    id: 'p_' + data.id, kind: 'palaceObj', tabletKey, name: data.name,
    x, y, spr: tabletKey === 'tomb' ? PFURN.tablet : PFURN.receipt,
    promptLabel: data.name + ' 조사',
    solid: { x: x - 8, y: y - 10, w: 16, h: 10 },
    ia: { x, y: y - 8, iw: 20, ih: 18 }
  };
  CORRIDOR_ENTITIES.push(e); return e;
}
function corridorSwitchesOn() {
  return (state.flags.switch_brazier ? 1 : 0) + (state.flags.switch_altar ? 1 : 0);
}
function isGateOpen() { return !!(state.flags.switch_brazier && state.flags.switch_altar); }
function initCorridorEntities() {
  // 봉인 스위치 2개: 왼쪽 플랫폼의 붉은 화로 / 오른쪽 플랫폼의 아바라 제단
  CORRIDOR_ENTITIES.push({
    id: 'sw_brazier', kind: 'switch', switchId: 'brazier', name: '붉은 화로',
    x: 64, y: 232, spr: PFURN.brazier, promptLabel: '붉은 화로 작동',
    solid: { x: 64 - 5, y: 232 - 8, w: 10, h: 8 },
    ia: { x: 64, y: 224, iw: 16, ih: 18 }
  });
  CORRIDOR_ENTITIES.push({
    id: 'sw_altar', kind: 'switch', switchId: 'altar', name: '아바라 제단',
    x: 512, y: 232, spr: PFURN.altar, promptLabel: '아바라 제단 작동',
    solid: { x: 512 - 8, y: 232 - 10, w: 16, h: 10 },
    ia: { x: 512, y: 222, iw: 18, ih: 20 }
  });
  // 단서 석판 2곳 (마크 세계의 무덤 / 아바라 영수증)
  addCorridorTablet('tomb', 64, 112);
  addCorridorTablet('receipt', 512, 112);
  // 북쪽 어전 대문
  CORRIDOR_ENTITIES.push({
    id: 'p_gate', kind: 'gate', name: '어전 대문',
    x: 288, y: 58, promptLabel: '어전 대문',
    ia: { x: 288, y: 58, iw: 22, ih: 12 }
  });
  // 남쪽 입구의 귀환 포탈
  CORRIDOR_ENTITIES.push({
    id: 'p_portal', kind: 'exitcrack', name: '귀환의 흑요석 포탈',
    x: 288, y: 338, spr: PFURN.exitcrack, promptLabel: '스튜디오로 돌아가기',
    ia: { x: 288, y: 330, iw: 22, ih: 8 }
  });
  // 기둥·화로 장식
  for (const x of [216, 360]) {
    addCorridorDeco('cpillar' + x, x, 204, PFURN.pillar, { ox: -6, oy: -12, w: 12, h: 12 });
  }
  for (const [x, y] of [[232, 128], [344, 128], [232, 296], [344, 296]]) {
    addCorridorDeco('cbrazier' + x + '_' + y, x, y, PFURN.brazier, { ox: -5, oy: -8, w: 10, h: 8 }, { flame: true });
  }
}

/* ---- 히든 궁궐 2구역: 금단의 궁궐 · 위험의 어전 ---- */
const PALACE_ENTITIES = [];
function addPalaceDeco(id, x, y, spr, solid, extra = {}) {
  const e = { id, kind: 'deco', x, y, spr, ...extra };
  if (solid) e.solid = { x: x + solid.ox, y: y + solid.oy, w: solid.w, h: solid.h };
  PALACE_ENTITIES.push(e); return e;
}
function initPalaceEntities() {
  // 옥좌 (단상 앞 붉은 카펫 다리 위)
  addPalaceDeco('throne', 288, 92, PFURN.throne, { ox: -16, oy: -12, w: 32, h: 12 });
  // 흑요석 기둥 (어전 홀 네 모서리)
  for (const [x, y] of [[72, 140], [504, 140], [72, 312], [504, 312]]) {
    addPalaceDeco('pillar' + x + '_' + y, x, y, PFURN.pillar, { ox: -6, oy: -12, w: 12, h: 12 });
  }
  // 촛불 화로 (홀 네 모서리 안쪽)
  for (const [x, y] of [[116, 124], [460, 124], [116, 316], [460, 316]]) {
    addPalaceDeco('brazier' + x + '_' + y, x, y, PFURN.brazier, { ox: -5, oy: -8, w: 10, h: 8 }, { flame: true });
  }
  // 입구의 귀환 포탈 (아래쪽 벽)
  PALACE_ENTITIES.push({
    id: 'p_exit', kind: 'exitcrack', name: '귀환의 흑요석 포탈',
    x: 288, y: 338, spr: PFURN.exitcrack, promptLabel: '스튜디오로 돌아가기',
    ia: { x: 288, y: 330, iw: 22, ih: 8 }
  });
  // 최종보스 위험이 (옥좌 앞)
  PALACE_ENTITIES.push({
    id: 'boss_wihum', kind: 'boss', name: '위험이', dir: 'down',
    x: 288, y: 124, spr: CHAR.wihum.frames.down[0],
    promptLabel: '최종보스와 대결',
    solid: { x: 288 - 6, y: 124 - 14, w: 12, h: 14 },
    ia: { x: 288, y: 118, iw: 22, ih: 24 }
  });
}
initCorridorEntities();
initPalaceEntities();

/* ============================================================
   상태 · 저장
   ============================================================ */
function freshState() {
  return { px: 288, py: 184, dir: 'down', items: {}, talk: {}, flags: {}, endingSeen: false };
}
function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || typeof s !== 'object') return null;
    const out = freshState();
    out.px = Number.isFinite(s.px) ? s.px : 288;
    out.py = Number.isFinite(s.py) ? s.py : 184;
    out.dir = typeof s.dir === 'string' ? s.dir : 'down';
    out.items = (s.items && typeof s.items === 'object') ? s.items : {};
    out.talk = (s.talk && typeof s.talk === 'object') ? s.talk : {};
    out.flags = (s.flags && typeof s.flags === 'object') ? s.flags : {};
    out.endingSeen = !!s.endingSeen;
    return out;
  } catch (e) { return null; }
}
function writeSave() {
  try {
    if (world === 'studio') {
      state.px = Math.round(player.x);
      state.py = Math.round(player.y);
      state.dir = player.dir;
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) { /* 저장 불가 환경 무시 */ }
}
function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
}
function hasItem(id) { return !!state.items[id]; }
function memberMetCount() { return MEMBER_ORDER.filter((id) => hasItem(MEMBERS[id].item)).length; }
function itemCount() { return [...GIFT_IDS, ...MEMORY_IDS].filter((id) => hasItem(id)).length; }
function allMembersMet() { return memberMetCount() >= 5; }

let state = readSave() || freshState();
let saveExists = !!readSave();

/* ============================================================
   DOM · 사운드
   ============================================================ */
const dom = {};
['hudZone', 'chipMembers', 'chipItems', 'btnNotebook', 'btnSound', 'btnHelp',
 'titleScreen', 'titleCanvas', 'btnContinue', 'btnStart', 'btnTitleNotebook',
 'screenBox', 'screenWrap', 'game', 'tags', 'zoneBanner', 'idleBar', 'idleKeys', 'idleObjective',
 'bossHud', 'bossHpFill', 'bossHpNum', 'bossHearts', 'bossPhase', 'lavaFlash', 'dodgeHud', 'dodgeFill', 'dodgeTime', 'bossCutin', 'screenFade', 'btnCrown',
 'dialogueZone', 'dialogueBox', 'portraitWrap', 'portrait', 'dlgHead', 'dlgName', 'dlgBadge', 'dlgText', 'dlgChoices', 'dlgNext',
 'endingScreen', 'endingCanvas', 'btnEndingNotebook', 'btnEndingTitle',
 'touchControls', 'touchA', 'touchNotebook',
 'notebookModal', 'nbCount', 'nbExBadge', 'nbGiftCount', 'nbMemCount', 'nbGifts', 'nbMemories', 'nbEx', 'nbScroll', 'btnNbClose',
 'helpModal', 'btnHelpClose', 'btnGoTitle', 'toast'].forEach((id) => { dom[id] = $(id); });

/* ============================================================
   BGM 데이터 — Web Audio API 직접 합성 (외부 음원·악보 미사용)
   - 원하시는 멜로디나 음원으로 바꿀 수 있도록 점수 데이터(BGM_BALLAD_SCORE,
     BGM_BOSS_SCORE)와 재생 엔진(Sound.startBgm)을 분리해 두었습니다.
   - BGM_BALLAD_SCORE: 타이틀·스튜디오·엔딩에서 흐르는 따뜻하고 아련한
     오르골/일렉트릭 피아노 발라드 (오리지널 편곡).
   - BGM_BOSS_SCORE: 히든 궁궐(위험이 보스방)의 어둡고 웅장한 8비트 보스 BGM.
   ============================================================ */
function noteFreq(name) {
  const m = /^([A-G])(#|b)?(-?\d+)$/.exec(name);
  if (!m) return 0;
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
  const acc = m[2] === '#' ? 1 : (m[2] === 'b' ? -1 : 0);
  const midi = 12 * (Number(m[3]) + 1) + base + acc;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 8분음표 1칸 = 1스텝, 8스텝 = 1마디, 총 8마디(64스텝) 발라드 점수
const BGM_BALLAD_SCORE = {
  lead: [
    // 1마디 C
    'E5', null, 'G5', null, 'C6', null, 'B5', 'G5',
    // 2마디 G
    'D5', null, 'G5', null, 'B5', null, 'A5', 'G5',
    // 3마디 Am
    'A5', null, 'E5', 'C5', 'E5', null, 'A5', 'G5',
    // 4마디 F
    'F5', null, 'A5', null, 'C6', null, 'A5', 'F5',
    // 5마디 C
    'G5', null, 'E5', 'G5', 'C6', null, 'D6', 'C6',
    // 6마디 Em
    'B5', null, 'G5', 'D5', 'G5', null, 'B5', 'D6',
    // 7마디 F
    'C6', null, 'A5', 'F5', 'A5', null, 'G5', 'F5',
    // 8마디 G
    'G5', null, 'D5', 'G5', 'B5', null, 'D6', null
  ],
  chords: [
    ['C4', 'E4', 'G4', 'C5'],
    ['B3', 'D4', 'G4', 'B4'],
    ['A3', 'C4', 'E4', 'A4'],
    ['A3', 'C4', 'F4', 'A4'],
    ['C4', 'E4', 'G4', 'C5'],
    ['G3', 'B3', 'E4', 'G4'],
    ['A3', 'C4', 'F4', 'A4'],
    ['B3', 'D4', 'G4', 'B4']
  ],
  bass: ['C3', 'G2', 'A2', 'F2', 'C3', 'E2', 'F2', 'G2'],
  arpPattern: [0, 1, 2, 1, 3, 2, 1, 2]
};

function makeBalladTrack(o) {
  const score = BGM_BALLAD_SCORE;
  const steps = [];
  for (let i = 0; i < 64; i++) {
    const bar = Math.floor(i / 8), st = i % 8;
    const chord = score.chords[bar].map(noteFreq);
    const ev = [];
    const lead = score.lead[i];
    if (lead) ev.push({ f: noteFreq(lead), d: o.stepDur * 1.9, k: 'bell', v: o.leadVol });
    ev.push({ f: chord[score.arpPattern[st]], d: o.stepDur * 1.35, k: 'ep', v: o.arpVol });
    if (st === 0) {
      for (const f of chord) ev.push({ f, d: o.stepDur * 7.8, k: 'pad', v: o.padVol });
      ev.push({ f: noteFreq(score.bass[bar]), d: o.stepDur * 3.6, k: 'bass', v: o.bassVol });
    }
    if (st === 4) ev.push({ f: noteFreq(score.bass[bar]), d: o.stepDur * 2.6, k: 'bass', v: o.bassVol * 0.8 });
    if (o.rich) {
      if (lead) ev.push({ f: noteFreq(lead) * 2, d: o.stepDur * 1.1, k: 'bell', v: o.leadVol * 0.28 });
      if (st === 0) for (const f of chord) ev.push({ f: f * 2, d: o.stepDur * 7.5, k: 'pad', v: o.padVol * 0.45 });
      if (st === 2 || st === 6) ev.push({ f: chord[3] * 2, d: o.stepDur * 0.8, k: 'bell', v: o.arpVol * 0.6 });
    }
    steps.push(ev);
  }
  return { stepDur: o.stepDur, steps };
}

// 8비트 보스 BGM 점수 (D 단조, 64스텝)
const BGM_BOSS_SCORE = {
  bass: [
    'D2', 'D2', 'D2', 'D2', 'D2', 'D2', 'D2', 'D2',
    'D2', 'D2', 'D2', 'D2', 'F2', 'F2', 'E2', 'D2',
    'Bb1', 'Bb1', 'Bb1', 'Bb1', 'Bb1', 'Bb1', 'Bb1', 'Bb1',
    'A1', 'A1', 'A1', 'A1', 'A1', 'A1', 'C2', 'A1',
    'D2', 'D2', 'D2', 'D2', 'D2', 'D2', 'D2', 'D2',
    'D2', 'D2', 'D2', 'D2', 'F2', 'F2', 'G2', 'A2',
    'G2', 'G2', 'G2', 'G2', 'G2', 'G2', 'G2', 'G2',
    'A2', 'A2', 'A2', 'A2', 'A2', 'A2', 'C2', 'A1'
  ],
  lead: [
    'D4', 'F4', 'A4', 'D5', 'A4', 'F4', 'D4', 'F4',
    'D4', 'F4', 'A4', 'D5', 'F5', 'E5', 'D5', 'A4',
    'Bb3', 'D4', 'F4', 'Bb4', 'F4', 'D4', 'Bb3', 'D4',
    'A3', 'C#4', 'E4', 'A4', 'E4', 'C#4', 'A3', 'E4',
    'D4', 'F4', 'A4', 'D5', 'A4', 'F4', 'D4', 'F4',
    'D4', 'F4', 'A4', 'D5', 'F5', 'A5', 'G5', 'F5',
    'G4', 'Bb4', 'D5', 'G5', 'D5', 'Bb4', 'G4', 'Bb4',
    'A4', 'C#5', 'E5', 'A5', 'G5', 'E5', 'C#5', 'A4'
  ],
  chords: [
    ['D3', 'F3', 'A3'], ['D3', 'F3', 'A3'], ['Bb2', 'D3', 'F3'], ['A2', 'C#3', 'E3'],
    ['D3', 'F3', 'A3'], ['D3', 'F3', 'A3'], ['G2', 'Bb2', 'D3'], ['A2', 'C#3', 'E3']
  ]
};

function makeBossTrack() {
  const stepDur = 0.15;
  const sc = BGM_BOSS_SCORE;
  const steps = [];
  for (let i = 0; i < 64; i++) {
    const bar = Math.floor(i / 8), st = i % 8;
    const ev = [];
    ev.push({ f: noteFreq(sc.bass[i]), d: stepDur * 0.9, k: 'pulse', v: 0.05 });
    ev.push({ f: noteFreq(sc.lead[i]), d: stepDur * 0.8, k: 'pulse', v: 0.045 });
    if (st === 0) {
      for (const n of sc.chords[bar]) ev.push({ f: noteFreq(n) * 2, d: stepDur * 7.5, k: 'pad', v: 0.022 });
      ev.push({ f: 72, d: stepDur * 1.4, k: 'bass', v: 0.11 });
    }
    if (st === 4) ev.push({ f: 72, d: stepDur * 1.0, k: 'bass', v: 0.08 });
    if (st % 2 === 1) ev.push({ f: 1800, d: stepDur * 0.18, k: 'pulse', v: 0.008 });
    steps.push(ev);
  }
  return { stepDur, steps };
}

const BGM_TRACKS = {
  main: makeBalladTrack({ stepDur: 0.36, leadVol: 0.085, arpVol: 0.045, padVol: 0.026, bassVol: 0.055, rich: false }),
  ending: makeBalladTrack({ stepDur: 0.40, leadVol: 0.095, arpVol: 0.055, padVol: 0.042, bassVol: 0.07, rich: true }),
  boss: makeBossTrack()
};

const Sound = (() => {
  let ctx = null, master = null, enabled = true;
  try { enabled = localStorage.getItem(MUTE_KEY) !== '1'; } catch (e) {}
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.2;
        master.connect(ctx.destination);
      } catch (e) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }
  function toneAt(freq, when, dur, type = 'square', vol = 0.3, slideTo, attack = 0.008) {
    if (!enabled) return;
    const c = ensure(); if (!c) return;
    try {
      const o = c.createOscillator();
      const gn = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, when);
      if (slideTo) o.frequency.linearRampToValueAtTime(slideTo, when + dur);
      gn.gain.setValueAtTime(0.0001, when);
      gn.gain.linearRampToValueAtTime(Math.max(0.0003, vol), when + Math.min(attack, dur * 0.5));
      gn.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(gn); gn.connect(master);
      o.start(when); o.stop(when + dur + 0.03);
    } catch (e) {}
  }
  function tone(freq, dur, type = 'square', vol = 0.3, delay = 0, slideTo) {
    const c = ensure(); if (!c) return;
    toneAt(freq, c.currentTime + delay, dur, type, vol, slideTo);
  }
  let bgmNotes = 0;
  function playNote(ev, when) {
    const f = ev.f; if (!f) return;
    bgmNotes++;
    if (ev.k === 'bell') {
      toneAt(f, when, ev.d, 'triangle', ev.v);
      toneAt(f * 2, when, ev.d * 0.55, 'sine', ev.v * 0.45);
      toneAt(f * 3.01, when, ev.d * 0.3, 'sine', ev.v * 0.16);
    } else if (ev.k === 'ep') {
      toneAt(f, when, ev.d, 'triangle', ev.v, undefined, 0.012);
      toneAt(f, when, ev.d, 'sine', ev.v * 0.7, undefined, 0.012);
    } else if (ev.k === 'pad') {
      toneAt(f, when, ev.d, 'sine', ev.v, undefined, Math.min(0.45, ev.d * 0.25));
    } else if (ev.k === 'bass') {
      toneAt(f, when, ev.d, 'triangle', ev.v, undefined, 0.01);
      toneAt(f, when, ev.d, 'sine', ev.v * 0.8, undefined, 0.01);
    } else if (ev.k === 'pulse') {
      toneAt(f, when, ev.d, 'square', ev.v);
    } else {
      toneAt(f, when, ev.d, ev.k || 'triangle', ev.v);
    }
  }
  // ---- BGM 시퀀서 ----
  let bgmTrack = null, bgmTimer = null, bgmStep = 0, bgmNext = 0;
  function bgmPause() {
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    bgmNext = 0;
  }
  function bgmPump() {
    if (!enabled || !bgmTrack) return;
    const c = ensure(); if (!c || c.state !== 'running') return;
    const tr = BGM_TRACKS[bgmTrack]; if (!tr) return;
    if (!bgmNext || bgmNext < c.currentTime - 0.5) bgmNext = c.currentTime + 0.05;
    let guard = 0;
    while (bgmNext < c.currentTime + 0.35 && guard++ < 32) {
      const evs = tr.steps[bgmStep % tr.steps.length];
      if (evs) for (const ev of evs) playNote(ev, bgmNext);
      bgmNext += tr.stepDur;
      bgmStep++;
    }
  }
  function startBgm(name) {
    if (!BGM_TRACKS[name]) return;
    if (bgmTrack === name && bgmTimer) return;
    bgmPause();
    bgmTrack = name; bgmStep = 0; bgmNext = 0;
    if (enabled) bgmTimer = setInterval(bgmPump, 60);
    bgmPump();
  }
  function stopBgm() { bgmPause(); bgmTrack = null; bgmStep = 0; }
  return {
    ensure,
    available() { return !!(window.AudioContext || window.webkitAudioContext); },
    get enabled() { return enabled; },
    setEnabled(v) {
      enabled = !!v;
      if (enabled) {
        ensure();
        if (bgmTrack && !bgmTimer) { bgmNext = 0; bgmTimer = setInterval(bgmPump, 60); }
      } else {
        bgmPause();
      }
      try { localStorage.setItem(MUTE_KEY, enabled ? '0' : '1'); } catch (e) {}
      if (enabled) this.open();
    },
    step(i) { tone(i ? 180 : 210, 0.045, 'square', 0.1); },
    talk() { tone(480 + Math.random() * 120, 0.028, 'square', 0.06); },
    open() { tone(440, 0.05, 'triangle', 0.2); tone(660, 0.07, 'triangle', 0.2, 0.05); },
    close() { tone(330, 0.05, 'triangle', 0.16); },
    confirm() { tone(660, 0.06, 'square', 0.2); tone(880, 0.08, 'square', 0.2, 0.06); },
    deny() { tone(150, 0.12, 'sawtooth', 0.12); },
    stepOk() { tone(520, 0.04, 'triangle', 0.14); },
    item() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.11, 'square', 0.22, i * 0.08)); },
    ending() { [392, 494, 587, 784, 988].forEach((f, i) => tone(f, 0.5, 'triangle', 0.18, i * 0.16)); },
    bossEnter() { [196, 147, 110, 82].forEach((f, i) => tone(f, 0.28, 'sawtooth', 0.14, i * 0.11)); },
    bossHit() { tone(330, 0.06, 'square', 0.18); tone(165, 0.16, 'sawtooth', 0.18, 0.05, 82); },
    bossWrong() { tone(110, 0.25, 'sawtooth', 0.22, 0, 60); tone(70, 0.3, 'square', 0.18, 0.05); },
    bossDefeat() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.16, 'square', 0.18, i * 0.09)); this.firework(0.12); this.firework(0.42); this.firework(0.72); },
    // ---- 탄막 회피 액션 / 봉인 스위치 / 금관 코스튬 효과음 ----
    danger() { tone(880, 0.04, 'square', 0.07); tone(660, 0.05, 'square', 0.06, 0.06); },
    shoot() { tone(560, 0.05, 'square', 0.09, 0, 300); },
    splash() { tone(170, 0.2, 'sawtooth', 0.14, 0, 60); tone(90, 0.22, 'square', 0.1, 0.03); },
    playerHit() { tone(260, 0.07, 'square', 0.2); tone(130, 0.24, 'sawtooth', 0.22, 0.05, 55); },
    dodgeStart() { [440, 392, 330].forEach((f, i) => tone(f, 0.09, 'sawtooth', 0.15, i * 0.06)); },
    dodgeClear() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.09, 'triangle', 0.18, i * 0.06)); },
    slash() { tone(720, 0.04, 'square', 0.16, 0, 240); tone(980, 0.05, 'triangle', 0.12, 0.03); },
    switchOn() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.2, i * 0.07)); },
    gateOpen() { [131, 196, 262, 392, 523].forEach((f, i) => tone(f, 0.24, 'sawtooth', 0.13, i * 0.1)); this.firework(0.5); },
    crown() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.08, 'triangle', 0.15, i * 0.05)); },
    heal() { [660, 784, 990].forEach((f, i) => tone(f, 0.09, 'triangle', 0.15, i * 0.055)); },
    firework(delay = 0) { const c = ensure(); if (!c) return; const t0 = c.currentTime + delay; for (let i = 0; i < 4; i++) toneAt(520 + Math.random() * 680, t0 + i * 0.035, 0.14, 'triangle', 0.11); toneAt(110, t0, 0.2, 'sawtooth', 0.08, 50); },
    startBgm, stopBgm,
    bgmInfo() { return { track: bgmTrack, enabled, active: !!bgmTimer, step: bgmStep, notes: bgmNotes, ctxState: ctx ? ctx.state : null }; }
  };
})();

/* ============================================================
   게임 상태 · 루프 변수
   ============================================================ */
let mode = 'title';               // title | play | ending
let world = 'studio';             // studio | corridor | palace
let modalOpen = null;             // null | 'notebook' | 'help'
let dlgActive = false;
let frames = [];                  // [{arr, i}]
let dlg = null;                   // 현재 대사 표시 상태
let choiceActive = false;
let dlgTalkCounter = 0;
let lastPromptKey = '';

const player = { x: 288, y: 184, dir: 'down', moving: false, frame: 0, walkT: 0, stepCount: 0 };
let camX = 0, camY = 0;
let timeAcc = 0;
let titleT = 0, endingT = 0;
let currentTarget = null;
let currentZone = null;
let bossHp = 100, bossRound = 0, bossFails = 0;
let shakeTimer = 0, flashTimer = 0;
let ugoStatusIdx = 0, ugoStatusT = 0;
const UGO_STATUS = ['ㅇㅇ', '...', '열정'];

/* ---- 하이브리드 보스전: 하트 HP + 실시간 탄막 회피 + 연출 파티클 ---- */
const MAX_HEARTS = 5;
let playerHearts = MAX_HEARTS;
let bossPhase = 'idle';           // idle | quiz | dodge | victory
let bossHitT = 0;                 // 보스 피격 점멸·넉백 타이머
let goldFlashT = 0;               // 보스 격파 금빛 플래시
let bossCutinTimer = 0;
const dodge = {
  active: false, t: 0, dur: 4.5, invuln: 0,
  bullets: [], warnings: [], splashes: [], sparks: [],
  waveT: 0, wave: 0, nextRound: 0, hits: 0, muzzleT: 0,
  arena: { x0: 58, y0: 102, x1: 518, y1: 330 }
};
const FX = { dust: [], fireworks: [], sparks: [] };

let titleBg = null, endingBg = null;
let titleCtx = null, endingCtx = null, playCtx = null;

buildMapCanvas();
buildPalaceMapCanvas();
buildCorridorMapCanvas();
playCtx = dom.game.getContext('2d');
titleCtx = dom.titleCanvas.getContext('2d');
endingCtx = dom.endingCanvas.getContext('2d');

/* ---------------- 배경 프리렌더 ---------------- */
function buildTitleBg() {
  const c = makeCanvas(VIEW_W, VIEW_H), g = c.getContext('2d');
  for (let ty = 0; ty < 9; ty++) for (let tx = 0; tx < 20; tx++) tileWall(g, tx * 16, ty * 16, tx + 40, ty + 5);
  // 스포트라이트 (담백한 픽셀 밴드)
  for (let y = 0; y < 132; y += 4) {
    const hw = 16 + y * 0.9;
    g.fillStyle = (Math.floor(y / 4) % 2 === 0) ? 'rgba(255,226,168,0.075)' : 'rgba(255,226,168,0.045)';
    g.fillRect(Math.round(160 - hw), y, Math.round(hw * 2), 4);
  }
  for (let ty = 0; ty < 3; ty++) for (let tx = 0; tx < 20; tx++) tileWood(g, tx * 16, 132 + ty * 16, tx + 9, ty + 30);
  px(g, 0, 132, VIEW_W, 2, '#0e0b1c');
  px(g, 0, 160, VIEW_W, 1, 'rgba(0,0,0,0.18)');
  return c;
}
function buildEndingBg() {
  const c = makeCanvas(VIEW_W, VIEW_H), g = c.getContext('2d');
  for (let ty = 0; ty < 8; ty++) for (let tx = 0; tx < 20; tx++) tileWall(g, tx * 16, ty * 16, tx + 70, ty + 9);
  for (let y = 0; y < 128; y += 4) {
    const hw = 14 + y * 0.95;
    g.fillStyle = (Math.floor(y / 4) % 2 === 0) ? 'rgba(255,226,168,0.07)' : 'rgba(255,226,168,0.04)';
    g.fillRect(Math.round(160 - hw), y, Math.round(hw * 2), 4);
  }
  for (let ty = 0; ty < 3; ty++) for (let tx = 0; tx < 20; tx++) tileWood(g, tx * 16, 128 + ty * 16, tx + 25, ty + 40);
  g.fillStyle = 'rgba(12,9,28,0.42)'; g.fillRect(0, 128, VIEW_W, 52);
  px(g, 0, 128, VIEW_W, 2, '#0e0b1c');
  // 무대 러그
  px(g, 44, 136, 232, 18, '#2c1f4c');
  px(g, 44, 136, 232, 2, '#e8cf8e');
  px(g, 44, 152, 232, 2, '#e8cf8e');
  for (let x = 52; x < 272; x += 16) px(g, x, 145, 8, 1, '#3a2a62');
  // 발밑 조명 점
  for (let x = 56; x < 268; x += 24) px(g, x, 156, 3, 3, '#ffd447');
  return c;
}

/* ---------------- DOM 태그 생성 ---------------- */
const tagEls = {};
function initTags() {
  for (const id of MEMBER_ORDER) {
    const el = document.createElement('div');
    el.className = 'tag member-tag';
    el.innerHTML = `<span class="nm">${MEMBERS[id].name}</span><i class="dot"></i>`;
    dom.tags.appendChild(el);
    tagEls[id] = el;
  }
  const patch = document.createElement('div');
  patch.className = 'tag ugo-patch';
  patch.textContent = UGO_STATUS[0];
  dom.tags.appendChild(patch);
  tagEls.ugoPatch = patch;

  const prompt = document.createElement('div');
  prompt.className = 'tag prompt';
  prompt.hidden = true;
  dom.tags.appendChild(prompt);
  tagEls.prompt = prompt;

  const guide = document.createElement('div');
  guide.className = 'tag guide';
  guide.textContent = '★ 마지막 모니터';
  guide.hidden = true;
  dom.tags.appendChild(guide);
  tagEls.guide = guide;

  const bossTag = document.createElement('div');
  bossTag.className = 'tag member-tag boss-tag';
  bossTag.textContent = '🔥 위험이';
  bossTag.hidden = true;
  dom.tags.appendChild(bossTag);
  tagEls.boss = bossTag;
}
function placeTag(el, sx, sy) {
  el.style.left = (Math.max(0, Math.min(VIEW_W, sx)) / VIEW_W * 100).toFixed(2) + '%';
  el.style.top = (Math.max(0, Math.min(VIEW_H, sy)) / VIEW_H * 100).toFixed(2) + '%';
}

/* ============================================================
   입력
   ============================================================ */
const heldDirs = new Set();     // 현재 눌린 방향들
const recentDirs = [];          // 최근 눌린 순서
const DIR_VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function dirPress(d) {
  if (!heldDirs.has(d)) { heldDirs.add(d); recentDirs.push(d); }
}
function dirRelease(d) {
  heldDirs.delete(d);
  const i = recentDirs.indexOf(d);
  if (i >= 0) recentDirs.splice(i, 1);
}
function desiredDir() {
  for (let i = recentDirs.length - 1; i >= 0; i--) if (heldDirs.has(recentDirs[i])) return recentDirs[i];
  return null;
}
function clearHeldDirs() {
  heldDirs.clear(); recentDirs.length = 0;
  document.querySelectorAll('.dbtn.active').forEach((b) => b.classList.remove('active'));
}

const KEY_DIR = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right'
};
function isTouchUI() {
  return (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints > 0) || window.innerWidth <= 820;
}

function unlockAudio() { Sound.ensure(); }

window.addEventListener('keydown', (e) => {
  const code = e.code;
  unlockAudio();
  if (modalOpen) {
    if (code === 'Escape') { e.preventDefault(); closeModal(); return; }
    if (code === 'Tab') { e.preventDefault(); if (modalOpen === 'notebook') closeModal(); return; }
    return;
  }
  if (mode === 'title') {
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      if (saveExists && !dom.btnContinue.hidden) continueGame(); else startNew();
    }
    return;
  }
  if (mode === 'ending') {
    return;
  }
  // mode === 'play'
  if (KEY_DIR[code]) {
    e.preventDefault();
    if (!dlgActive) dirPress(KEY_DIR[code]);
    return;
  }
  if (code === 'Space' || code === 'Enter' || code === 'KeyZ' || code === 'NumpadEnter') {
    e.preventDefault();
    primaryAction();
    return;
  }
  if (code === 'Tab' || code === 'KeyI') {
    e.preventDefault();
    if (!dlgActive && !dodge.active) openNotebook();
    return;
  }
  if (code === 'Escape') {
    e.preventDefault();
    if (dlgActive) { /* 대사 중에는 무시 */ } else openHelp();
    return;
  }
  if (choiceActive && /^(Digit|Numpad)[1-3]$/.test(code)) {
    e.preventDefault();
    const n = Number(code.slice(-1)) - 1;
    selectChoice(n);
  }
});
window.addEventListener('keyup', (e) => {
  if (KEY_DIR[e.code]) dirRelease(KEY_DIR[e.code]);
});
window.addEventListener('blur', clearHeldDirs);

/* 터치 조작 */
function bindTouchControls() {
  document.querySelectorAll('.dbtn[data-dir]').forEach((btn) => {
    const d = btn.dataset.dir;
    const down = (e) => {
      e.preventDefault(); unlockAudio();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      btn.classList.add('active');
      if (!dlgActive) dirPress(d);
    };
    const up = (e) => {
      e.preventDefault();
      btn.classList.remove('active');
      dirRelease(d);
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  const aBtn = dom.touchA;
  const aDown = (e) => {
    e.preventDefault(); unlockAudio();
    aBtn.classList.add('active');
    primaryAction();
  };
  const aUp = (e) => { e.preventDefault(); aBtn.classList.remove('active'); };
  aBtn.addEventListener('pointerdown', aDown);
  aBtn.addEventListener('pointerup', aUp);
  aBtn.addEventListener('pointercancel', aUp);
  aBtn.addEventListener('pointerleave', aUp);
  aBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  dom.touchNotebook.addEventListener('click', (e) => { e.preventDefault(); e.currentTarget.blur(); if (!dlgActive && !dodge.active) openNotebook(); });
  dom.touchNotebook.addEventListener('pointerdown', (e) => e.preventDefault());
}
function bindClick(el, fn) {
  el.addEventListener('click', (e) => { e.preventDefault(); try { e.currentTarget.blur(); } catch (err) {} fn(e); });
}

/* ============================================================
   이동 · 충돌 · 상호작용
   ============================================================ */
function activeGrid() {
  if (world === 'corridor') return CORRIDOR_GRID;
  if (world === 'palace') return PALACE_GRID;
  return GRID;
}
function activeEntities() {
  if (world === 'corridor') return CORRIDOR_ENTITIES;
  if (world === 'palace') return PALACE_ENTITIES;
  return ENTITIES;
}
function isSolidTile(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
  const grid = activeGrid();
  if (world === 'corridor') {
    const ch = grid[ty][tx];
    if (ch === 'G') return !isGateOpen();
    return CORRIDOR_SOLID_TILES.has(ch);
  }
  if (world === 'palace') return PALACE_SOLID_TILES.has(grid[ty][tx]);
  return SOLID_TILES.has(grid[ty][tx]);
}
function canStand(x, y) {
  const l = x - 5, r = x + 5, t = y - 8, b = y;
  for (let ty = Math.floor(t / TILE); ty <= Math.floor((b - 0.01) / TILE); ty++) {
    for (let tx = Math.floor(l / TILE); tx <= Math.floor((r - 0.01) / TILE); tx++) {
      if (isSolidTile(tx, ty)) return false;
    }
  }
  for (const e of activeEntities()) {
    if (!e.solid) continue;
    const s = e.solid;
    if (l < s.x + s.w && r > s.x && t < s.y + s.h && b > s.y) return false;
  }
  return true;
}
function tryMove(dx, dy) {
  if (dx !== 0) {
    const nx = player.x + dx;
    if (canStand(nx, player.y)) player.x = nx;
  }
  if (dy !== 0) {
    const ny = player.y + dy;
    if (canStand(player.x, ny)) player.y = ny;
  }
}

function pointInRect(px_, py_, r) {
  return Math.abs(px_ - r.x) <= r.iw && Math.abs(py_ - r.y) <= r.ih;
}
function computeTarget() {
  const [dx, dy] = DIR_VEC[player.dir] || DIR_VEC.down;
  const cx = player.x, cy = player.y - 4;
  const pts = [
    [cx, cy],
    [cx + dx * 7, cy + dy * 7],
    [cx + dx * 14, cy + dy * 14]
  ];
  let best = null, bestD = Infinity;
  const INTERACTIVE = { member: 1, object: 1, crack: 1, boss: 1, palaceObj: 1, exitcrack: 1, switch: 1, gate: 1, miniquiz: 1 };
  for (const e of activeEntities()) {
    if (!INTERACTIVE[e.kind] || !e.ia) continue;
    const r = e.ia;
    let hit = false;
    for (const [qx, qy] of pts) { if (pointInRect(qx, qy, r)) { hit = true; break; } }
    if (!hit) continue;
    const d = Math.hypot(cx - r.x, cy - r.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function updatePlayer(dt) {
  const d = desiredDir();
  if (d) {
    if (player.dir !== d) { player.dir = d; }
    const [dx, dy] = DIR_VEC[d];
    const step = SPEED * dt;
    const beforeX = player.x, beforeY = player.y;
    tryMove(dx * step, dy * step);
    const moved = (player.x !== beforeX) || (player.y !== beforeY);
    player.moving = moved;
    if (moved) {
      player.walkT += dt;
      if (player.walkT >= 0.14) {
        player.walkT = 0;
        player.frame ^= 1;
        player.stepCount++;
        spawnDust(player.x, player.y, 2);
        if (player.stepCount % 2 === 0) Sound.step(player.stepCount % 4 === 0 ? 1 : 0);
      }
    } else {
      player.frame = 0; player.walkT = 0;
    }
  } else {
    player.moving = false; player.frame = 0; player.walkT = 0;
  }
}

/* ============================================================
   대사 시스템
   ============================================================ */
function speakerInfo(who, itemId) {
  if (who === 'narr') return { name: '나레이션', color: '#f4ead2' };
  if (who === 'item') {
    const it = getItemDef(itemId);
    const label = it.kind === '기념품' ? '기념품 획득' : (it.kind === '히든 기록' ? '히든 기록 해금' : '추억 기록');
    return { name: label, color: '#ffd447' };
  }
  if (who === 'wihum') return { name: '위험이', color: '#c9a6ef' };
  if (MEMBERS[who]) return { name: MEMBERS[who].name, color: MEMBERS[who].accent };
  return { name: who, color: '#f4ead2' };
}

function drawPortrait(who, itemId) {
  const cv = dom.portrait, g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  if (who === 'item') {
    const icon = ICONS[getItemDef(itemId).icon];
    cv.width = 16; cv.height = 16;
    g.drawImage(icon, 0, 0);
    return;
  }
  if (who === 'narr') {
    cv.width = 16; cv.height = 16;
    g.drawImage(NARR_ICON, 0, 0);
    return;
  }
  const key = who === '에구' ? 'player' : who;
  const por = PORTRAIT[key];
  cv.width = 16; cv.height = 16;
  if (por) { g.drawImage(por, 0, 0); return; }
  const frames_ = CHAR[key] ? CHAR[key].frames : CHAR.player.frames;
  cv.width = 14; cv.height = 12;
  g.drawImage(frames_.down[0], 1, 0, 14, 12, 0, 0, 14, 12);
}

function setDialogueVisible(on) {
  dlgActive = on;
  dom.idleBar.hidden = on;
  dom.dialogueBox.hidden = !on;
  if (dom.portraitWrap) dom.portraitWrap.classList.remove('talk', 'breathe');
  if (!on) {
    dom.dlgText.textContent = '';
    dom.dlgChoices.innerHTML = '';
    dom.dlgChoices.hidden = true;
    dom.dlgNext.hidden = true;
    choiceActive = false;
    dlg = null;
    dom.dialogueZone.classList.remove('boss-mode');
    dom.dlgBadge.classList.remove('boss-badge');
  }
}

function displayLine(beat) {
  setDialogueVisible(true);
  const info = speakerInfo(beat.who, beat.itemId);
  dom.dlgName.textContent = info.name;
  dom.dlgName.style.color = beat.who === 'ugo' ? '#fff1f7' : (info.color === '#f4e6c8' ? '#ffe9c4' : info.color);
  // 배지
  dom.dlgBadge.classList.remove('boss-badge');
  dom.dialogueZone.classList.toggle('boss-mode', beat.who === 'wihum');
  if (beat.who === 'item') {
    dom.dlgBadge.hidden = false;
    dom.dlgBadge.textContent = getItemDef(beat.itemId).name;
  } else if (beat.who === 'ugo') {
    dom.dlgBadge.hidden = false;
    dom.dlgBadge.textContent = '안대: ' + UGO_STATUS[ugoStatusIdx];
  } else if (beat.who === 'wihum') {
    dom.dlgBadge.hidden = false;
    dom.dlgBadge.textContent = '👑 [최종보스] 금단의 어전 주인';
    dom.dlgBadge.classList.add('boss-badge');
  } else {
    dom.dlgBadge.hidden = true;
    dom.dlgBadge.textContent = '';
  }
  drawPortrait(beat.who, beat.itemId);
  // 대화 초상화 모션: 타이핑 중 끄덕임(talk) → 완료 후 호흡(breathe)
  if (dom.portraitWrap) {
    dom.portraitWrap.classList.remove('breathe');
    void dom.portraitWrap.offsetWidth;
    dom.portraitWrap.classList.add('talk');
  }
  const full = beat.text;
  dlg = { who: beat.who, itemId: beat.itemId || null, full, shown: 0, typing: true };
  dom.dlgText.textContent = '';
  dom.dlgText.classList.remove('placeholder');
  dom.dlgChoices.hidden = true;
  dom.dlgChoices.innerHTML = '';
  dom.dlgNext.hidden = true;
  choiceActive = false;
  dlgTalkCounter = 0;
}

function finishTyping() {
  if (!dlg) return;
  dlg.shown = dlg.full.length;
  dlg.typing = false;
  dom.dlgText.textContent = dlg.full;
  dom.dlgNext.hidden = choiceActive;
  if (dom.portraitWrap) { dom.portraitWrap.classList.remove('talk'); dom.portraitWrap.classList.add('breathe'); }
}

function pullBeat() {
  while (frames.length) {
    const f = frames[frames.length - 1];
    if (f.i < f.arr.length) return f.arr[f.i++];
    frames.pop();
  }
  return null;
}
function pushBeats(beats) {
  if (beats && beats.length) frames.push({ arr: beats, i: 0 });
}

function runScript(beats) {
  frames = [];
  pushBeats(beats);
  stepBeat();
}

function stepBeat() {
  let beat = pullBeat();
  while (beat && beat.do && !beat.who && !beat.give && !beat.choice) {
    try { beat.do(); } catch (e) {}
    if (beat.end) {
      frames = [];
      setDialogueVisible(false);
      return;
    }
    beat = pullBeat();
  }
  if (!beat) { closeDialogue(); return; }

  if (beat.give) {
    const id = beat.give;
    const it = getItemDef(id);
    const isNew = !state.items[id];
    state.items[id] = true;
    if (isNew) {
      Sound.item();
      const label = it.kind === '기념품' ? '기념품 획득' : (it.kind === '히든 기록' ? '히든 기록 해금' : '추억 기록');
      showToast(label + ' · ' + it.name);
    }
    updateHud();
    writeSave(); saveExists = true;
    displayLine({ who: 'item', itemId: id, text: it.desc });
    return;
  }
  if (beat.choice) {
    if (beat.text && beat.who) { displayLine(beat); finishTyping(); }
    showChoice(beat);
    return;
  }
  displayLine(beat);
}

function showChoice(beat) {
  const options = beat.options || beat.choice || [];
  choiceActive = true;
  if (!dlg) {
    setDialogueVisible(true);
    dlg = { who: 'narr', itemId: null, full: '', shown: 0, typing: false };
    dom.dlgName.textContent = '나레이션';
    dom.dlgBadge.hidden = true;
    drawPortrait('narr');
  }
  dlg.choices = options;
  dlg.typing = false;
  dom.dlgNext.hidden = true;
  dom.dlgChoices.innerHTML = '';
  options.forEach((op, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice-btn';
    b.dataset.idx = String(i);
    b.innerHTML = `<b>${i + 1}.</b>${op.label}`;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      selectChoice(i);
    });
    dom.dlgChoices.appendChild(b);
  });
  dom.dlgChoices.hidden = false;
  dom.dlgChoices.scrollTop = 0;
}

function selectChoice(i) {
  if (!choiceActive || !dlg || !dlg.choices) return;
  if (i < 0 || i >= dlg.choices.length) return;
  const op = dlg.choices[i];
  choiceActive = false;
  dom.dlgChoices.hidden = true;
  dom.dlgChoices.innerHTML = '';
  Sound.confirm();
  pushBeats(op.then);
  stepBeat();
}

function advanceDialogue() {
  if (!dlgActive || choiceActive) return;
  if (dlg && dlg.typing) { finishTyping(); return; }
  stepBeat();
}

function closeDialogue() {
  setDialogueVisible(false);
  frames = [];
  player.frame = 0;
  syncAndSave();
  updateHud();
  updateIdle();
}

function primaryAction() {
  if (modalOpen || mode !== 'play') return;
  if (dlgActive) { advanceDialogue(); return; }
  if (!currentTarget) return;
  interactWith(currentTarget);
}

function interactWith(ent) {
  if (ent.kind === 'member') {
    const id = ent.memberId, m = MEMBERS[id];
    // 히든: 금단의 궁궐에서 돌아온 뒤 낭만숟가락의 당황한 첫 반응
    if (id === 'spoon' && state.flags.bossDefeated && !state.flags.spoonSawBoss) {
      state.flags.spoonSawBoss = true;
      let base;
      if (!hasItem(m.item)) {
        base = m.script;
      } else {
        const n = state.talk[id] || 0;
        state.talk[id] = n + 1;
        base = m.again[n % m.again.length];
      }
      const react = [
        { who: 'spoon', text: '…어, 에구? 왜 그렇게 보는 거야…?' },
        { who: 'spoon', text: '방금 거기 갔다 온 거 아니지?! 아무것도 못 본 거야!! 자, 아바라 한 잔 마시고 기억 지워!' }
      ];
      runScript(typeof base === 'string' ? react.concat([{ who: 'spoon', text: base }]) : react.concat(base));
      faceMember(ent);
      return;
    }
    if (!hasItem(m.item)) {
      runScript(m.script);
    } else {
      const n = state.talk[id] || 0;
      state.talk[id] = n + 1;
      runScript(m.again[n % m.again.length]);
    }
    // 대화 방향으로 멤버도 플레이어를 바라봄
    faceMember(ent);
    return;
  }
  if (ent.kind === 'crack') {
    runScript(CRACK_SCRIPT);
    return;
  }
  if (ent.kind === 'boss') {
    if (hasItem('ex_wihum')) {
      runScript([{ who: 'wihum', text: '…또 왔는가, 꼬마 에구. 금기의 자리는 이미 비었다. 어서 돌아가라. …아하~? 아바라 한 잔은 덤으로 두지.' }]);
    } else {
      startBossBattle();
    }
    ent.dir = 'down';
    return;
  }
  if (ent.kind === 'switch') {
    interactSwitch(ent);
    return;
  }
  if (ent.kind === 'gate') {
    interactGate();
    return;
  }
  if (ent.kind === 'miniquiz') {
    runScript(buildMiniQuizScript());
    return;
  }
  if (ent.kind === 'palaceObj') {
    const data = PALACE_TABLETS[ent.tabletKey];
    if (state.flags['read_' + ent.tabletKey]) {
      runScript([{ who: 'narr', text: data.again }]);
    } else {
      state.flags['read_' + ent.tabletKey] = true;
      runScript(data.script);
    }
    return;
  }
  if (ent.kind === 'exitcrack') {
    runScript([{ who: 'narr', text: '뒤쪽의 흑요석 균열 포탈이 희미하게 빛난다. 스튜디오로 돌아가시겠습니까?', choice: [
      { label: '돌아간다 — 스튜디오로', then: [
        { do: returnFromPalace },
        { who: 'narr', text: '흑요석 균열을 지나 스튜디오로 돌아왔다.' }
      ] },
      { label: '아직 궁궐에 남는다', then: [
        { who: 'narr', text: hasItem('ex_wihum') ? '…옥좌는 이미 비었다. 그래도 붉은 촛불은 타오르고 있다.' : '…아직 옥좌의 주인이 기다리고 있다.' }
      ] }
    ] }]);
    return;
  }
  if (ent.kind === 'object') {
    const oid = ent.objId;
    if (oid === 'monitor') {
      if (!hasItem('o_monitor')) {
        if (!allMembersMet()) {
          const n = memberMetCount();
          runScript([
            { who: 'narr', text: '마지막 녹화 모니터. 2026년 12월 13일의 마지막 영상이 멈춰 있어요.' },
            { who: 'narr', text: '아직 멤버들의 이야기를 다 듣지 못했어요. 멤버 다섯 명에게 말을 걸고 나면 다시 와 주세요.' },
            { who: 'narr', text: `(지금까지 만난 멤버: ${n}/5)` }
          ]);
          Sound.deny();
        } else {
          runScript(endingScript());
        }
      } else {
        runScript(endingScript());
      }
      return;
    }
    const data = OBJECT_DATA[oid];
    if (!hasItem(data.item)) {
      runScript(data.script);
    } else {
      runScript([{ who: 'narr', text: data.again }]);
    }
  }
}

function faceMember(ent) {
  const dx = player.x - ent.x, dy = (player.y - 4) - (ent.y - 8);
  if (Math.abs(dx) > Math.abs(dy)) ent.dir = dx > 0 ? 'right' : 'left';
  else ent.dir = dy > 0 ? 'down' : 'up';
}

/* ---------------- 궁궐 회랑: 봉인 스위치 2개 & 어전 대문 ---------------- */
function interactSwitch(ent) {
  const flag = ent.switchId === 'brazier' ? 'switch_brazier' : 'switch_altar';
  if (state.flags[flag]) {
    runScript([{ who: 'narr', text: ent.switchId === 'brazier'
      ? '붉은 화로의 봉인이 풀려 불꽃이 일렁이고 있다.'
      : '아바라 제단의 봉인이 풀려 컵 위로 은은한 빛이 흐르고 있다.' }]);
    return;
  }
  state.flags[flag] = true;
  Sound.switchOn();
  spawnBurst(ent.x, ent.y - 12, '#ffd447', 10);
  const opened = isGateOpen();
  if (opened) { state.flags.gateOpen = true; state.flags.bothSwitches = true; }
  writeSave(); saveExists = true;
  const lines = [];
  if (ent.switchId === 'brazier') {
    lines.push({ who: 'narr', text: '붉은 화로에 불이 활활 타오른다! 봉인 스위치가 하나 풀렸다. (1/2)' });
    lines.push({ who: 'narr', text: opened ? '…콰르릉! 북쪽의 거대한 어전 대문이 열렸다! 이제 붉은 카펫을 따라 위로 올라가자.' : '…다른 한쪽, 오른쪽 플랫폼의 아바라 제단에도 봉인이 남아 있다.' });
  } else {
    lines.push({ who: 'narr', text: '아바라 제단 위로 연분홍빛이 번쩍인다! 봉인 스위치가 하나 풀렸다. (1/2)' });
    lines.push({ who: 'narr', text: opened ? '…콰르릉! 북쪽의 거대한 어전 대문이 열렸다! 이제 붉은 카펫을 따라 위로 올라가자.' : '…왼쪽 플랫폼의 붉은 화로에도 봉인이 남아 있다.' });
  }
  updateHud();
  runScript(lines);
  if (opened) {
    Sound.gateOpen();
    showToast('🔓 봉인 스위치 2개 작동! 북쪽 어전 대문이 열렸다!');
  }
}

function interactGate() {
  if (!isGateOpen()) {
    const n = corridorSwitchesOn();
    Sound.deny();
    runScript([
      { who: 'narr', text: '거대한 어전 대문은 굳게 닫혀 있다. 봉인 스위치 2곳(붉은 화로 · 아바라 제단)이 모두 빛나야 열린다.' },
      { who: 'narr', text: `(현재 작동한 봉인 스위치: ${n}/2)` }
    ]);
    return;
  }
  runScript([{ who: 'narr', text: '어전 대문이 활짝 열려 있다. 붉은 빛이 어전 안쪽에서 새어 나온다. 들어가시겠습니까?', choice: [
    { label: '들어간다 — 위험의 어전으로', then: [
      { do: switchToPalace },
      { who: 'narr', text: '눈을 감았다 뜨니, 웅장한 옥좌 홀. 붉은 카펫 끝의 옥좌 앞에… 라벤더빛 트윈테일의 주인이 서 있다.' }
    ] },
    { label: '아직 회랑에 남는다', then: [
      { who: 'narr', text: '…대문은 계속 열려 있다. 준비가 되면 다시 들어가자.' }
    ] }
  ] }]);
}

/* ---------------- 진행 저장 ---------------- */
function syncAndSave() {
  writeSave();
  saveExists = true;
}

/* ============================================================
   HUD · 목표 · 수첩
   ============================================================ */
function updateHud() {
  const mc = memberMetCount(), ic = itemCount();
  dom.chipMembers.innerHTML = `<span class="chip-label">멤버 </span><b>${mc}</b>/5`;
  dom.chipItems.innerHTML = `<span class="chip-label">추억 </span><b>${ic}</b>/10` + (hasItem('ex_wihum') ? ' <span class="chip-ex">EX</span>' : '');
  if (currentZone) dom.hudZone.textContent = ZONES[currentZone].short;
  updateCrownUI();
  updateHeartsHud();
  updateIdle();
  // 수첩 열려 있으면 갱신
  if (modalOpen === 'notebook') renderNotebook();
}
/* ---------------- 금관 코스튬 (보스 격파 보상) ---------------- */
function crownOn() { return !!state.flags.crownOn && hasItem('ex_wihum'); }
function updateCrownUI() {
  if (!dom.btnCrown) return;
  const unlocked = hasItem('ex_wihum');
  dom.btnCrown.hidden = !unlocked;
  const on = !!state.flags.crownOn;
  dom.btnCrown.classList.toggle('on', on);
  dom.btnCrown.title = on ? '위험이의 미니 금관 벗기' : '위험이의 미니 금관 쓰기';
  dom.btnCrown.setAttribute('aria-pressed', on ? 'true' : 'false');
}
function toggleCrown() {
  if (!hasItem('ex_wihum')) return false;
  state.flags.crownOn = !state.flags.crownOn;
  updateCrownUI();
  writeSave(); saveExists = true;
  Sound.crown();
  showToast(state.flags.crownOn ? '👑 위험이의 미니 금관 ON!' : '👑 위험이의 미니 금관 벗기');
  if (modalOpen === 'notebook') renderNotebook();
  return state.flags.crownOn;
}
function updateHeartsHud() {
  if (dom.bossHearts) {
    let html = '';
    for (let i = 0; i < MAX_HEARTS; i++) html += `<span class="heart ${i < playerHearts ? 'on' : 'off'}">${i < playerHearts ? '❤' : '♡'}</span>`;
    dom.bossHearts.innerHTML = html;
  }
  if (dom.bossPhase) {
    dom.bossPhase.textContent = bossPhase === 'dodge' ? '⚠ 탄막 회피' : (bossPhase === 'victory' ? '👑 격파' : (bossPhase === 'quiz' ? '❓ 심문' : ''));
  }
}
function updateIdle() {
  const touch = isTouchUI();
  dom.idleKeys.textContent = touch
    ? '십자패드 이동 · A 조사/대화 · 수첩 버튼'
    : '방향키/WASD 이동 · Space 조사 · Tab 수첩';
  const mc = memberMetCount();
  let txt;
  if (dodge.active) {
    txt = '⚠ 용암 탄막 회피! 방향키·WASD·십자패드로 에구를 움직여 4.5초를 버텨라!';
  } else if (world === 'corridor') {
    if (hasItem('ex_wihum') || state.flags.bossDefeated) {
      txt = '금단의 궁궐을 빠져나가 스튜디오로 돌아가자. (아래쪽 귀환 포탈)';
    } else if (isGateOpen()) {
      txt = '어전 대문이 열렸다! 북쪽 대문으로 들어가 위험이의 어전에 도전하자.';
    } else {
      txt = `용암 회랑 — 석판을 읽고 봉인 스위치 2개를 작동시켜 어전 대문을 열자. (${corridorSwitchesOn()}/2)`;
    }
  } else if (world === 'palace') {
    txt = hasItem('ex_wihum')
      ? '금단의 궁궐을 빠져나가 스튜디오로 돌아가자. (아래쪽 귀환 포탈)'
      : '금단의 궁궐 — 위험의 어전. 붉은 카펫을 따라 옥좌 앞의 주인에게 말을 걸어 보자.';
  } else if (mc >= 5 && !state.endingSeen) {
    txt = '모든 멤버를 만났어요! 편집실(오른쪽 아래)의 ‘마지막 모니터’로 가 보세요.';
  } else if (mc >= 5) {
    txt = '수첩에서 모은 추억을 다시 볼 수 있어요. 함께해 줘서 고마워요, 에구!';
  } else {
    txt = `스튜디오를 걸어 다니며 멤버 5명과 추억을 찾아보세요. (만난 멤버 ${mc}/5)`;
  }
  dom.idleObjective.textContent = txt;
}

function buildNotebookItem(id) {
  const it = ITEMS[id];
  const unlocked = hasItem(id);
  const card = document.createElement('div');
  card.className = 'nb-card' + (unlocked ? '' : ' locked');
  card.dataset.item = id;
  const iconBox = document.createElement('div');
  iconBox.className = 'nb-icon';
  if (unlocked) {
    const cv = makeCanvas(16, 16);
    cv.getContext('2d').drawImage(ICONS[it.icon], 0, 0);
    iconBox.appendChild(cv);
  } else {
    iconBox.textContent = '?';
  }
  const info = document.createElement('div');
  info.className = 'nb-info';
  const kind = document.createElement('div');
  kind.className = 'nb-kind';
  kind.textContent = (it.kind === '기념품' ? '멤버 기념품' : '에피소드 추억') + (unlocked ? '' : ' · 미발견');
  const name = document.createElement('div');
  name.className = 'nb-name';
  name.textContent = unlocked ? it.name : '???';
  const text = document.createElement('div');
  text.className = 'nb-text';
  text.textContent = unlocked ? it.desc : it.hint;
  info.appendChild(kind); info.appendChild(name); info.appendChild(text);
  card.appendChild(iconBox); card.appendChild(info);
  return card;
}
function buildExNotebookCard() {
  const it = EX_ITEMS.ex_wihum;
  const unlocked = hasItem('ex_wihum');
  const card = document.createElement('div');
  card.className = 'ex-card' + (unlocked ? ' unlocked' : ' locked');
  card.dataset.item = 'ex_wihum';
  const iconBox = document.createElement('div');
  iconBox.className = 'ex-icon';
  if (unlocked) {
    const cv = makeCanvas(16, 16);
    cv.getContext('2d').drawImage(ICONS[it.icon], 0, 0);
    iconBox.appendChild(cv);
  } else {
    iconBox.textContent = '?';
  }
  const info = document.createElement('div');
  info.className = 'ex-info';
  const kind = document.createElement('div');
  kind.className = 'ex-kind';
  kind.textContent = '히든 기록 · ' + (unlocked ? '해금됨' : '미발견');
  const name = document.createElement('div');
  name.className = 'ex-name';
  name.textContent = unlocked ? it.name : 'EX. ???';
  const text = document.createElement('div');
  text.className = 'ex-text';
  text.textContent = unlocked ? it.desc : it.hint;
  info.appendChild(kind); info.appendChild(name); info.appendChild(text);
  if (unlocked) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnExCrown';
    btn.className = 'ex-crown-btn' + (crownOn() ? ' on' : '');
    btn.textContent = crownOn() ? '👑 위험이의 미니 금관 벗기' : '👑 위험이의 미니 금관 쓰기';
    btn.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); toggleCrown(); });
    info.appendChild(btn);
  }
  card.appendChild(iconBox); card.appendChild(info);
  return card;
}
function renderNotebook() {
  const total = itemCount();
  dom.nbCount.textContent = `${total} / 10`;
  if (dom.nbExBadge) dom.nbExBadge.hidden = !hasItem('ex_wihum');
  dom.nbGiftCount.textContent = `${GIFT_IDS.filter(hasItem).length}/5`;
  dom.nbMemCount.textContent = `${MEMORY_IDS.filter(hasItem).length}/5`;
  dom.nbGifts.innerHTML = '';
  GIFT_IDS.forEach((id) => dom.nbGifts.appendChild(buildNotebookItem(id)));
  dom.nbMemories.innerHTML = '';
  MEMORY_IDS.forEach((id) => dom.nbMemories.appendChild(buildNotebookItem(id)));
  if (dom.nbEx) {
    dom.nbEx.innerHTML = '';
    dom.nbEx.appendChild(buildExNotebookCard());
  }
}

/* ============================================================
   모달 · 토스트
   ============================================================ */
let toastTimer = 0;
let startArmTimer = 0;
function showToast(text) {
  dom.toast.textContent = text;
  dom.toast.hidden = false;
  dom.toast.classList.remove('fade');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.classList.add('fade');
    setTimeout(() => { dom.toast.hidden = true; }, 260);
  }, 1900);
}
function openNotebook() {
  if (modalOpen || dodge.active) return;
  clearHeldDirs();
  modalOpen = 'notebook';
  renderNotebook();
  dom.notebookModal.hidden = false;
  dom.nbScroll.scrollTop = 0;
  Sound.open();
}
function openHelp() {
  if (modalOpen || dodge.active) return;
  clearHeldDirs();
  modalOpen = 'help';
  dom.btnGoTitle.hidden = mode !== 'play';
  dom.helpModal.hidden = false;
  Sound.open();
}
function closeModal() {
  if (!modalOpen) return;
  modalOpen = null;
  dom.notebookModal.hidden = true;
  dom.helpModal.hidden = true;
  Sound.close();
  if (mode === 'play' && !dlgActive) updateIdle();
}

/* ============================================================
   보스 HUD · 연출 · 맵 전환
   ============================================================ */
function showBossHud(on) {
  if (!dom.bossHud) return;
  dom.bossHud.hidden = !on;
}
function setBossHp(v) {
  bossHp = Math.max(0, Math.min(100, Math.round(v)));
  dom.bossHpFill.style.width = bossHp + '%';
  dom.bossHpNum.textContent = String(bossHp);
  dom.bossHud.classList.toggle('low', bossHp > 0 && bossHp <= 33);
  dom.bossHud.classList.toggle('defeated', bossHp <= 0);
}
function bossWrongFeedback() {
  bossFails++;
  Sound.bossWrong();
  dom.screenWrap.classList.remove('shake');
  void dom.screenWrap.offsetWidth;
  dom.screenWrap.classList.add('shake');
  clearTimeout(shakeTimer);
  shakeTimer = setTimeout(() => dom.screenWrap.classList.remove('shake'), 560);
  dom.lavaFlash.hidden = false;
  dom.lavaFlash.classList.remove('hit');
  void dom.lavaFlash.offsetWidth;
  dom.lavaFlash.classList.add('hit');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { dom.lavaFlash.hidden = true; dom.lavaFlash.classList.remove('hit'); }, 720);
  showToast('🔥 용암 데미지! …하지만 아직 쓰러지지 않았다.');
}

/* ---------------- 연출 파티클 · 트랜지션 · 컷인 ---------------- */
function playTransition() {
  if (!dom.screenFade) return;
  dom.screenFade.classList.remove('trans');
  void dom.screenFade.offsetWidth;
  dom.screenFade.classList.add('trans');
}
function flashGold() { goldFlashT = 0.95; }
function showBossCutin() {
  if (!dom.bossCutin) return;
  dom.bossCutin.classList.remove('show');
  void dom.bossCutin.offsetWidth;
  dom.bossCutin.classList.add('show');
  clearTimeout(bossCutinTimer);
  bossCutinTimer = setTimeout(() => dom.bossCutin.classList.remove('show'), 2300);
}
function spawnBurst(x, y, col, n = 12, opts = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 20 + Math.random() * 62;
    FX.sparks.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 22,
      life: 0.42 + Math.random() * 0.3, max: 0.72, grav: 95,
      col: (opts.red && i % 2 === 0) ? '#ff5a3c' : col, size: i % 3 === 0 ? 2 : 1
    });
  }
}
function spawnDust(x, y, n = 2) {
  for (let i = 0; i < n; i++) {
    FX.dust.push({
      x: x + (Math.random() * 8 - 4), y: y - 1 - Math.random() * 2,
      vx: Math.random() * 16 - 8, vy: -5 - Math.random() * 11,
      life: 0.28 + Math.random() * 0.15, max: 0.43, size: Math.random() < 0.35 ? 2 : 1
    });
  }
}
function spawnFireworks() {
  // 카메라에 보이도록 플레이어 주변(화면 중앙)과 보스 위치에 황금 폭죽 버스트
  const b = PALACE_ENTITIES.find((e) => e.kind === 'boss');
  const centers = [
    { x: player.x, y: player.y - 34 },
    { x: player.x - 44, y: player.y - 58 },
    { x: player.x + 44, y: player.y - 52 },
    { x: player.x + 8, y: player.y - 84 }
  ];
  if (b && Math.abs(b.x - player.x) < 170 && Math.abs(b.y - player.y) < 120) centers.push({ x: b.x, y: b.y - 26 });
  const cols = ['#ffd447', '#fff3b0', '#ff9a2e', '#ff6155', '#ffb347', '#fff7e8'];
  centers.forEach((c, k) => {
    const delay = k * 0.18;
    for (let i = 0; i < 30; i++) {
      const a = (Math.PI * 2 * i) / 30 + Math.random() * 0.25;
      const sp = 34 + Math.random() * 72;
      FX.fireworks.push({
        x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 1.05 + Math.random() * 0.55, max: 1.6, delay,
        col: cols[(i + k) % cols.length], size: i % 3 === 0 ? 2 : 1
      });
    }
  });
  setTimeout(() => { if (mode === 'play') Sound.firework(0.05); }, 300);
  setTimeout(() => { if (mode === 'play') Sound.firework(0.05); }, 640);
  setTimeout(() => { if (mode === 'play') Sound.firework(0.05); }, 980);
}
function triggerBossHitFx() {
  bossHitT = 0.5;
  const b = PALACE_ENTITIES.find((e) => e.kind === 'boss');
  if (b) spawnBurst(b.x, b.y - 12, '#ffd447', 16, { red: true });
  dom.screenWrap.classList.remove('shake');
  void dom.screenWrap.offsetWidth;
  dom.screenWrap.classList.add('shake');
  clearTimeout(shakeTimer);
  shakeTimer = setTimeout(() => dom.screenWrap.classList.remove('shake'), 340);
}
function updateFx(dt) {
  if (bossHitT > 0) bossHitT = Math.max(0, bossHitT - dt);
  if (goldFlashT > 0) goldFlashT = Math.max(0, goldFlashT - dt);
  for (let i = FX.dust.length - 1; i >= 0; i--) {
    const p = FX.dust[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 18 * dt; p.life -= dt;
    if (p.life <= 0) FX.dust.splice(i, 1);
  }
  for (let i = FX.sparks.length - 1; i >= 0; i--) {
    const p = FX.sparks[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.grav || 90) * dt; p.life -= dt;
    if (p.life <= 0) FX.sparks.splice(i, 1);
  }
  for (let i = FX.fireworks.length - 1; i >= 0; i--) {
    const p = FX.fireworks[i];
    if (p.delay > 0) { p.delay -= dt; continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 34 * dt;
    p.vx *= Math.max(0, 1 - dt * 1.1); p.vy *= Math.max(0, 1 - dt * 1.1);
    p.life -= dt;
    if (p.life <= 0) FX.fireworks.splice(i, 1);
  }
}

/* ---------------- 보스전 상태 머신: 퀴즈 반격 ↔ 실시간 탄막 회피 ---------------- */
function resetDodge() {
  dodge.active = false; dodge.t = 0; dodge.invuln = 0;
  dodge.bullets.length = 0; dodge.warnings.length = 0; dodge.splashes.length = 0; dodge.sparks.length = 0;
  dodge.waveT = 0; dodge.wave = 0; dodge.muzzleT = 0;
  if (dom.dodgeHud) dom.dodgeHud.hidden = true;
  if (dom.dodgeFill) dom.dodgeFill.style.width = '100%';
}
function startBossBattle() {
  resetDodge();
  bossFails = 0;
  bossRound = 1;
  bossPhase = 'quiz';
  playerHearts = MAX_HEARTS;
  bossHitT = 0;
  setBossHp(100);
  updateHeartsHud();
  Sound.bossEnter();
  showBossCutin();
  runScript(buildBossScript());
}
function bossCorrectHit(nextRound, nextHp) {
  bossRound = nextRound;
  setBossHp(nextHp);
  Sound.bossHit();
  Sound.slash();
  triggerBossHitFx();
  // 반격 정답 보상: 하트 1칸 회복 (최대 5칸)
  if (playerHearts < MAX_HEARTS) { playerHearts++; Sound.heal(); showToast('💗 반격 성공! 하트 1칸 회복'); }
  updateHeartsHud();
}
function askBossQuestion(round) {
  bossPhase = 'quiz';
  updateHeartsHud();
  runScript(bossQuestionScript(round));
}
function beginDodgeThen(nextRound) {
  dodge.nextRound = nextRound;
  startDodgePhase();
}
function startDodgePhase() {
  dodge.active = true; dodge.t = 0; dodge.dur = 4.5; dodge.invuln = 0.35;
  dodge.bullets.length = 0; dodge.warnings.length = 0; dodge.splashes.length = 0; dodge.sparks.length = 0;
  dodge.waveT = 0.25; dodge.wave = 0; dodge.muzzleT = 0; dodge.hits = 0;
  bossPhase = 'dodge';
  if (dom.dodgeHud) dom.dodgeHud.hidden = false;
  if (dom.dodgeFill) dom.dodgeFill.style.width = '100%';
  if (dom.dodgeTime) dom.dodgeTime.textContent = dodge.dur.toFixed(1) + '초';
  const A = dodge.arena;
  player.x = Math.max(A.x0 + 10, Math.min(A.x1 - 10, player.x));
  player.y = Math.max(A.y0 + 26, Math.min(A.y1, player.y));
  snapCamera();
  Sound.dodgeStart();
  updateHeartsHud();
  lastPromptKey = '';
  updateIdle();
}
function updateDodge(dt) {
  if (!dodge.active) return;
  dodge.t += dt;
  if (dodge.invuln > 0) dodge.invuln = Math.max(0, dodge.invuln - dt);
  if (dodge.muzzleT > 0) dodge.muzzleT = Math.max(0, dodge.muzzleT - dt);

  const boss = PALACE_ENTITIES.find((e) => e.kind === 'boss');
  const bx = boss ? boss.x : 288, by = boss ? boss.y - 12 : 112;
  const A = dodge.arena;

  // 웨이브: 0.6초마다 짝수=조준 아바라 컵 탄막, 홀수=바닥 경고 타일 → 용암 분출
  dodge.waveT -= dt;
  if (dodge.waveT <= 0 && dodge.t < dodge.dur - 0.65) {
    dodge.waveT = 0.6;
    if (dodge.wave % 2 === 0) {
      const ang = Math.atan2((player.y - 8) - by, player.x - bx);
      for (let i = 0; i < 3; i++) {
        const off = (i - 1) * 0.22;
        const a = ang + off;
        dodge.bullets.push({ x: bx, y: by, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, kind: 'cup', r: 3, age: 0 });
      }
      dodge.muzzleT = 0.18;
      Sound.shoot();
    } else {
      const cand = [];
      const ptx = Math.floor(player.x / TILE), pty = Math.floor((player.y - 4) / TILE);
      cand.push([ptx, pty]);
      for (let i = 0; i < 3; i++) {
        const tx = 4 + Math.floor(Math.random() * 28), ty = 7 + Math.floor(Math.random() * 13);
        const gx = tx * TILE + 8, gy = ty * TILE + 8;
        // 플레이어 발밑·진행 경로 바로 위에는 추가 경고를 겹치지 않게 (이미 한 개는 조준됨)
        if (Math.hypot(gx - player.x, gy - (player.y - 4)) < 60) continue;
        cand.push([tx, ty]);
      }
      const seen = new Set();
      for (const [tx, ty] of cand) {
        const key = tx + ',' + ty;
        if (seen.has(key)) continue; seen.add(key);
        const gx = tx * TILE + 8, gy = ty * TILE + 8;
        if (gx < A.x0 || gx > A.x1 || gy < A.y0 || gy > A.y1 + 4) continue;
        dodge.warnings.push({ x: gx, y: gy, t: 0, dur: 0.6 });
      }
      Sound.danger();
    }
    dodge.wave++;
  }

  // 예고 → 용암 분출
  for (let i = dodge.warnings.length - 1; i >= 0; i--) {
    const w = dodge.warnings[i];
    w.t += dt;
    if (w.t >= w.dur) {
      dodge.splashes.push({ x: w.x, y: w.y, t: 0, dur: 0.4, r: 10 });
      for (let k = 0; k < 6; k++) {
        const a = Math.random() * Math.PI * 2, sp = 14 + Math.random() * 34;
        dodge.sparks.push({ x: w.x, y: w.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 26, life: 0.35 + Math.random() * 0.2, col: k % 2 ? '#ffd447' : '#ff7a1e' });
      }
      dodge.warnings.splice(i, 1);
      Sound.splash();
    }
  }
  // 탄막 이동 · 충돌
  const pcx = player.x, pcy = player.y - 8;
  for (let i = dodge.bullets.length - 1; i >= 0; i--) {
    const b = dodge.bullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.age += dt;
    if (b.x < A.x0 - 24 || b.x > A.x1 + 24 || b.y < A.y0 - 24 || b.y > A.y1 + 24 || b.age > 5) { dodge.bullets.splice(i, 1); continue; }
    if (dodge.invuln <= 0 && Math.hypot(b.x - pcx, b.y - pcy) < b.r + 4) {
      dodge.bullets.splice(i, 1);
      dodgeHit(b.vx, b.vy);
      if (!dodge.active) return;
    }
  }
  for (let i = dodge.splashes.length - 1; i >= 0; i--) {
    const s = dodge.splashes[i];
    s.t += dt;
    if (s.t >= s.dur) { dodge.splashes.splice(i, 1); continue; }
    if (s.t > 0.05 && dodge.invuln <= 0 && Math.hypot(s.x - pcx, s.y - pcy) < s.r + 4) {
      const dx = pcx - s.x, dy = pcy - s.y, d = Math.hypot(dx, dy) || 1;
      dodgeHit((dx / d) * 80, (dy / d) * 80);
      if (!dodge.active) return;
    }
  }
  for (let i = dodge.sparks.length - 1; i >= 0; i--) {
    const p = dodge.sparks[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 110 * dt; p.life -= dt;
    if (p.life <= 0) dodge.sparks.splice(i, 1);
  }
  const remain = Math.max(0, dodge.dur - dodge.t);
  if (dom.dodgeFill) dom.dodgeFill.style.width = Math.min(100, (remain / dodge.dur) * 100).toFixed(1) + '%';
  if (dom.dodgeTime) dom.dodgeTime.textContent = remain.toFixed(1) + '초';

  if (dodge.t >= dodge.dur) {
    const next = dodge.nextRound;
    resetDodge();
    dodge.nextRound = 0;
    Sound.dodgeClear();
    // 탄막 회피 생존 보상: 하트 1칸 회복 (최대 5칸)
    if (playerHearts < MAX_HEARTS) playerHearts++;
    updateHeartsHud();
    if (next) askBossQuestion(next);
  }
}
function dodgeHit(kx = 0, ky = 0) {
  if (dodge.invuln > 0 || !dodge.active) return;
  playerHearts = Math.max(0, playerHearts - 1);
  dodge.hits++;
  dodge.invuln = 1.0;
  Sound.playerHit();
  updateHeartsHud();
  dom.screenWrap.classList.remove('shake');
  void dom.screenWrap.offsetWidth;
  dom.screenWrap.classList.add('shake');
  clearTimeout(shakeTimer);
  shakeTimer = setTimeout(() => dom.screenWrap.classList.remove('shake'), 420);
  dom.lavaFlash.hidden = false;
  dom.lavaFlash.classList.remove('hit');
  void dom.lavaFlash.offsetWidth;
  dom.lavaFlash.classList.add('hit');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { dom.lavaFlash.hidden = true; dom.lavaFlash.classList.remove('hit'); }, 520);
  spawnBurst(player.x, player.y - 8, '#ff8a1e', 12, { red: true });
  const d = Math.hypot(kx, ky) || 1;
  tryMove((kx / d) * 8, (ky / d) * 8);
  if (playerHearts <= 0) dodgeDefeat();
}
function dodgeDefeat() {
  resetDodge();
  bossPhase = 'idle';
  bossRound = 0;
  bossFails++;
  playerHearts = MAX_HEARTS;
  setBossHp(100);
  updateHeartsHud();
  player.x = 288; player.y = 300; player.dir = 'up';
  snapCamera(); clearHeldDirs();
  Sound.bossWrong(); Sound.deny();
  showToast('💀 하트 소진… 어전 입구에서 다시 일어섰다!');
  runScript([{ who: 'narr', text: '…하트가 모두 타 버렸다. 정신을 차려 보니 어전 입구. 옥좌 앞의 위험이가 다시 기다리고 있다. (재도전 가능)' }]);
  updateIdle();
}

function switchToCorridor() {
  world = 'corridor';
  document.body.classList.add('palace-mode');
  resetDodge(); bossPhase = 'idle';
  player.x = 288; player.y = 316; player.dir = 'up';
  snapCamera(); clearHeldDirs();
  currentZone = 'corridor';
  dom.hudZone.textContent = ZONES.corridor.short;
  dom.hudZone.classList.add('palace-zone');
  showZoneBanner('corridor');
  showBossHud(true);
  setBossHp(hasItem('ex_wihum') ? 0 : 100);
  playerHearts = MAX_HEARTS; updateHeartsHud();
  lastPromptKey = '';
  playTransition();
  Sound.bossEnter();
  Sound.startBgm('boss');
  updateIdle();
}
function switchToPalace() {
  world = 'palace';
  document.body.classList.add('palace-mode');
  resetDodge(); bossPhase = 'idle';
  player.x = 288; player.y = 300; player.dir = 'up';
  snapCamera(); clearHeldDirs();
  currentZone = 'palace';
  dom.hudZone.textContent = ZONES.palace.short;
  dom.hudZone.classList.add('palace-zone');
  showZoneBanner('palace');
  showBossHud(true);
  setBossHp(hasItem('ex_wihum') ? 0 : 100);
  playerHearts = MAX_HEARTS; updateHeartsHud();
  lastPromptKey = '';
  playTransition();
  Sound.bossEnter();
  Sound.startBgm('boss');
  updateIdle();
}
function returnFromPalace() {
  resetDodge(); bossPhase = 'idle';
  world = 'studio';
  document.body.classList.remove('palace-mode');
  dom.hudZone.classList.remove('palace-zone');
  showBossHud(false);
  dom.dialogueZone.classList.remove('boss-mode');
  Sound.startBgm('main');
  player.x = 540; player.y = 108; player.dir = 'left';
  snapCamera(); clearHeldDirs();
  currentZone = detectZone();
  dom.hudZone.textContent = ZONES[currentZone].short;
  lastPromptKey = '';
  playTransition();
  updateIdle();
}

/* ============================================================
   타이틀 · 플레이 · 엔딩 전환
   ============================================================ */
function snapCamera() {
  camX = Math.max(0, Math.min(MAP_PX_W - VIEW_W, player.x - VIEW_W / 2));
  camY = Math.max(0, Math.min(MAP_PX_H - VIEW_H, player.y - VIEW_H / 2));
}
function enterPlay() {
  mode = 'play';
  world = 'studio';
  resetDodge(); bossPhase = 'idle'; bossHitT = 0; goldFlashT = 0;
  playerHearts = MAX_HEARTS;
  document.body.classList.remove('palace-mode');
  dom.hudZone.classList.remove('palace-zone');
  if (dom.bossHud) dom.bossHud.hidden = true;
  if (dom.bossCutin) dom.bossCutin.classList.remove('show');
  dom.dialogueZone.classList.remove('boss-mode');
  dom.dlgBadge.classList.remove('boss-badge');
  Sound.startBgm('main');
  modalOpen = null;
  document.body.classList.add('playing');
  dom.titleScreen.hidden = true;
  dom.endingScreen.hidden = true;
  dom.screenBox.hidden = false;
  dom.helpModal.hidden = true;
  dom.notebookModal.hidden = true;
  player.x = state.px; player.y = state.py; player.dir = state.dir || 'down';
  player.frame = 0; player.walkT = 0; player.moving = false;
  frames = []; setDialogueVisible(false);
  snapCamera();
  clearHeldDirs();
  currentZone = detectZone();
  updateHud();
  lastPromptKey = '';
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (!state.flags.introDone) {
    state.flags.introDone = true;
    runScript(INTRO_SCRIPT);
  } else {
    showZoneBanner(currentZone);
  }
}
function startNew() {
  state = freshState();
  clearSave(); saveExists = false;
  Sound.confirm();
  enterPlay();
}
function continueGame() {
  const loaded = readSave();
  if (loaded) state = loaded;
  saveExists = true;
  Sound.confirm();
  enterPlay();
}
function goTitle() {
  if (mode === 'play') writeSave();
  mode = 'title';
  world = 'studio';
  resetDodge(); bossPhase = 'idle';
  if (dom.bossCutin) dom.bossCutin.classList.remove('show');
  document.body.classList.remove('palace-mode');
  dom.hudZone.classList.remove('palace-zone');
  if (dom.bossHud) dom.bossHud.hidden = true;
  dom.dialogueZone.classList.remove('boss-mode');
  Sound.startBgm('main');
  modalOpen = null;
  document.body.classList.remove('playing');
  clearHeldDirs();
  dom.screenBox.hidden = true;
  dom.endingScreen.hidden = true;
  dom.titleScreen.hidden = false;
  dom.notebookModal.hidden = true;
  dom.helpModal.hidden = true;
  frames = []; setDialogueVisible(false);
  for (const id of MEMBER_ORDER) tagEls[id].hidden = true;
  tagEls.ugoPatch.hidden = true;
  tagEls.prompt.hidden = true;
  tagEls.guide.hidden = true;
  if (tagEls.boss) tagEls.boss.hidden = true;
  refreshTitleButtons();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
function refreshTitleButtons() {
  dom.btnContinue.hidden = !saveExists;
  clearTimeout(startArmTimer);
  delete dom.btnStart.dataset.armed;
  dom.btnStart.textContent = '처음부터 걷기';
}
function showEnding() {
  mode = 'ending';
  world = 'studio';
  modalOpen = null;
  resetDodge(); bossPhase = 'idle';
  if (dom.bossCutin) dom.bossCutin.classList.remove('show');
  document.body.classList.remove('playing', 'palace-mode');
  dom.hudZone.classList.remove('palace-zone');
  if (dom.bossHud) dom.bossHud.hidden = true;
  dom.dialogueZone.classList.remove('boss-mode');
  clearHeldDirs();
  dom.screenBox.hidden = true;
  dom.titleScreen.hidden = true;
  dom.endingScreen.hidden = false;
  state.endingSeen = true;
  syncAndSave();
  endingT = 0;
  for (const id of MEMBER_ORDER) tagEls[id].hidden = true;
  tagEls.ugoPatch.hidden = true;
  tagEls.prompt.hidden = true;
  tagEls.guide.hidden = true;
  if (tagEls.boss) tagEls.boss.hidden = true;
  Sound.stopBgm();
  Sound.ending();
  setTimeout(() => { if (mode === 'ending') Sound.startBgm('ending'); }, 1300);
  updateHud();
}

const ZONES = {
  studio: { short: '음악 스튜디오', banner: '♪ 음악 스튜디오 — 오리지널 곡의 기억' },
  debate: { short: '토론실', banner: '★ 토론실 — 쫀심토론과 검은 별' },
  living: { short: '거실', banner: '📷 거실 — 신년계획 사진보드' },
  editing: { short: '편집실', banner: '▶ 편집실 — 시작과 마지막 모니터' },
  lobby: { short: '중앙 로비', banner: '중앙 로비 — 다섯 명의 이야기' },
  corridor: { short: '금단의 궁궐 · 용암 회랑', banner: '🔥 금단의 궁궐 · 용암 회랑 — 봉인을 풀고 어전으로' },
  palace: { short: '금단의 궁궐 · 위험의 어전', banner: '👑 금단의 궁궐 · 위험의 어전' }
};
function detectZone() {
  if (world === 'corridor') return 'corridor';
  if (world === 'palace') return 'palace';
  const tx = Math.floor(player.x / TILE);
  const ty = Math.floor((player.y - 4) / TILE);
  if (ty <= 10) return tx <= 15 ? 'studio' : (tx >= 20 ? 'debate' : 'lobby');
  if (ty >= 12) return tx <= 15 ? 'living' : (tx >= 20 ? 'editing' : 'lobby');
  return 'lobby';
}
let bannerTimer = 0;
function showZoneBanner(key) {
  const z = ZONES[key];
  if (!z) return;
  dom.zoneBanner.textContent = z.banner;
  dom.zoneBanner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => dom.zoneBanner.classList.remove('show'), 2000);
}

/* ============================================================
   렌더링 (플레이)
   ============================================================ */
const DUST = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 97 + 31) % 320, y: (i * 53 + 17) % 180, ph: i * 1.7, sp: 1.5 + (i % 4) * 0.4
}));

function updateTags(target) {
  const showTags = mode === 'play' && !dlgActive && !dodge.active;
  if (!showTags) {
    for (const id of MEMBER_ORDER) tagEls[id].hidden = true;
    tagEls.ugoPatch.hidden = true;
    tagEls.prompt.hidden = true;
    tagEls.guide.hidden = true;
    if (tagEls.boss) tagEls.boss.hidden = true;
    return;
  }
  if (world === 'studio') {
    if (tagEls.boss) tagEls.boss.hidden = true;
    for (const id of MEMBER_ORDER) {
      const ent = ENTITIES.find((e) => e.id === 'mem_' + id);
      const el = tagEls[id];
      const sx = ent.x - camX, sy = ent.y - 21 - camY;
      if (sx < 10 || sx > VIEW_W - 10 || sy < 10 || sy > VIEW_H - 4) { el.hidden = true; continue; }
      el.hidden = false;
      el.classList.toggle('done', hasItem(MEMBERS[id].item));
      placeTag(el, sx, sy);
    }
    const ugoEnt = ENTITIES.find((e) => e.id === 'mem_ugo');
    const ux = ugoEnt.x - camX, uy = ugoEnt.y - 35 - camY;
    if (ux < 12 || ux > VIEW_W - 12 || uy < 10 || uy > VIEW_H - 4) tagEls.ugoPatch.hidden = true;
    else {
      tagEls.ugoPatch.hidden = false;
      tagEls.ugoPatch.textContent = UGO_STATUS[ugoStatusIdx];
      placeTag(tagEls.ugoPatch, ux, uy);
    }
  } else {
    for (const id of MEMBER_ORDER) tagEls[id].hidden = true;
    tagEls.ugoPatch.hidden = true;
    const bossEnt = world === 'palace' ? PALACE_ENTITIES.find((e) => e.kind === 'boss') : null;
    if (bossEnt && tagEls.boss) {
      const sx = bossEnt.x - camX, sy = bossEnt.y - 24 - camY;
      if (sx < 14 || sx > VIEW_W - 14 || sy < 10 || sy > VIEW_H - 4) tagEls.boss.hidden = true;
      else {
        tagEls.boss.hidden = false;
        tagEls.boss.textContent = hasItem('ex_wihum') ? '👑 빈 옥좌' : '🔥 위험이';
        tagEls.boss.classList.toggle('done', hasItem('ex_wihum'));
        placeTag(tagEls.boss, sx, sy);
      }
    }
  }

  // 상호작용 프롬프트
  if (target && showTags && !modalOpen) {
    const touch = isTouchUI();
    let label;
    if (target.promptLabel) label = target.promptLabel;
    else if (target.kind === 'member') label = hasItem(target.item) ? '대화' : '말 걸기';
    else label = '조사';
    const key = (touch ? 'A' : 'Space') + ' · ' + label + ' · ' + target.id;
    if (key !== lastPromptKey) { tagEls.prompt.textContent = (touch ? 'A' : 'Space') + ' · ' + label; lastPromptKey = key; }
    tagEls.prompt.hidden = false;
    // 프롬프트가 화면 밖으로 밀리지 않도록 실제 태그 너비를 반영해 가로 위치를 보정
    const wrapW = (dom.screenWrap && dom.screenWrap.clientWidth) || VIEW_W;
    const half = ((tagEls.prompt.offsetWidth || 60) / 2) / wrapW * VIEW_W + 2;
    const sx = Math.max(Math.min(half, VIEW_W / 2), Math.min(VIEW_W - Math.min(half, VIEW_W / 2), target.x - camX));
    const topY = target.spr ? target.y - target.spr.height : target.y - 20;
    const sy = Math.max(16, Math.min(VIEW_H - 2, topY - 15 - camY));
    placeTag(tagEls.prompt, sx, sy);
  } else {
    tagEls.prompt.hidden = true;
    lastPromptKey = '';
  }

  // 마지막 모니터 안내 (모니터 앞에 서서 프롬프트가 뜨면 안내는 숨김)
  const unlocked = world === 'studio' && allMembersMet() && !state.endingSeen && !(target && target.id === 'obj_monitor');
  if (unlocked && showTags && !modalOpen) {
    const mon = ENTITIES.find((e) => e.id === 'obj_monitor');
    let sx = mon.x - camX, sy = mon.y - mon.spr.height - 6 - camY;
    const offR = sx > VIEW_W - 8, offL = sx < 8, offD = sy > VIEW_H - 18, offU = sy < 14;
    let txt = '★ 마지막 모니터';
    if (offR) { sx = VIEW_W - 44; txt = '★ 마지막 모니터 →'; }
    if (offL) { sx = 44; txt = '← ★ 마지막 모니터'; }
    if (offD) { sy = VIEW_H - 4; txt += ' ↓'; }
    if (offU) { sy = 16; }
    tagEls.guide.textContent = txt;
    tagEls.guide.hidden = false;
    placeTag(tagEls.guide, sx, sy);
  } else {
    tagEls.guide.hidden = true;
  }
}

function drawShadow(g, sx, sy) {
  g.fillStyle = 'rgba(0,0,0,0.26)';
  g.fillRect(sx - 5, sy - 2, 10, 3);
  g.fillRect(sx - 3, sy - 3, 6, 1);
}

const EMBERS = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 83 + 19) % 320, y: (i * 47 + 11) % 180, ph: i * 1.9, sp: 6 + (i % 5) * 2.5,
  col: i % 3 === 0 ? '#ffd447' : (i % 3 === 1 ? '#ff8a1e' : '#ff4b2b')
}));

function drawDarkGroundFx(g, cxi, cyi, grid, ents) {
  // 용암 해자 반짝임 + 거품
  const tx0 = Math.floor(cxi / TILE), ty0 = Math.floor(cyi / TILE);
  for (let ty = ty0; ty <= ty0 + Math.ceil(VIEW_H / TILE) + 1; ty++) {
    for (let tx = tx0; tx <= tx0 + Math.ceil(VIEW_W / TILE) + 1; tx++) {
      if (grid[ty]?.[tx] !== 'L') continue;
      const h = hash2(tx, ty);
      const sx = tx * TILE - cxi, sy = ty * TILE - cyi;
      const ph = Math.sin(timeAcc * 4 + (h % 17));
      if (ph > 0.3) { g.fillStyle = '#fff3b0'; g.fillRect(sx + 3 + (h % 9), sy + 4 + ((h >> 3) % 8), 2, 1); }
      if (ph < -0.5) { g.fillStyle = '#ffb347'; g.fillRect(sx + 2 + ((h >> 5) % 10), sy + 9 + ((h >> 2) % 4), 3, 1); }
      // 용암 거품: 천천히 부풀었다 터지는 픽셀 기포
      const bt = (timeAcc * 1.1 + (h % 13) * 0.37) % 3;
      if (bt < 0.7) {
        const bk = bt / 0.7;
        const bx_ = sx + 3 + ((h >> 4) % 9), by_ = sy + 5 + ((h >> 7) % 7);
        g.fillStyle = 'rgba(255,244,180,0.85)';
        g.fillRect(bx_, by_ + 2 - Math.round(bk * 2), bk > 0.5 ? 3 : 2, bk > 0.5 ? 3 : 2);
        g.fillStyle = 'rgba(255,140,40,0.9)';
        g.fillRect(bx_ - 1, by_ + 3, 5, 1);
      } else if (bt < 1.0) {
        const bx_ = sx + 3 + ((h >> 4) % 9), by_ = sy + 4 + ((h >> 7) % 7);
        g.fillStyle = '#ffd447'; g.fillRect(bx_ - 2, by_, 1, 1); g.fillRect(bx_ + 3, by_ - 1, 1, 1); g.fillRect(bx_, by_ - 2, 1, 1);
      }
    }
  }
  // 화로 불빛 일렁임
  for (const e of ents) {
    if (!e.flame) continue;
    const sx = e.x - cxi, sy = e.y - 12 - cyi;
    if (sx < -44 || sx > VIEW_W + 44 || sy < -44 || sy > VIEW_H + 44) continue;
    const flick = 0.8 + 0.2 * Math.sin(timeAcc * 11 + e.x * 0.7) * Math.sin(timeAcc * 5.3 + e.y * 0.4);
    const grd = g.createRadialGradient(sx, sy, 2, sx, sy, 44);
    grd.addColorStop(0, `rgba(255,150,50,${(0.28 * flick).toFixed(3)})`);
    grd.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = grd; g.fillRect(sx - 44, sy - 44, 88, 88);
  }
}
function drawDarkAirFx(g, cxi, cyi, ents) {
  // 화로 불꽃 픽셀
  for (const e of ents) {
    if (!e.flame) continue;
    const sx = Math.round(e.x - cxi), base = Math.round(e.y - 16 - cyi);
    if (sx < -12 || sx > VIEW_W + 12 || base < -16 || base > VIEW_H + 24) continue;
    const f1 = Math.round(Math.sin(timeAcc * 9 + e.x) * 1.4);
    const f2 = Math.round(Math.sin(timeAcc * 13 + e.y) * 1.2);
    px(g, sx - 2, base - 5 + f1, 4, 6, '#ff7a1e');
    px(g, sx - 1, base - 9 + f1, 2, 5, '#ffd447');
    px(g, sx, base - 11 + f2, 1, 3, '#fff3b0');
    px(g, sx - 2, base - 1, 4, 2, '#fff3b0');
  }
  // 공중 불씨
  for (const p of EMBERS) {
    const dx = (p.x + Math.sin(timeAcc * 0.7 + p.ph) * 10 + 320) % 320;
    const dy = ((p.y - timeAcc * p.sp) % 180 + 180) % 180;
    g.globalAlpha = 0.45 + 0.35 * Math.sin(timeAcc * 3 + p.ph);
    g.fillStyle = p.col;
    g.fillRect(Math.round(dx), Math.round(dy), 1, 1);
    if (p.sp > 14) g.fillRect(Math.round(dx) + 1, Math.round(dy) + 1, 1, 1);
  }
  g.globalAlpha = 1;
  // 어두운 붉은/보라 비네트
  const grd = g.createRadialGradient(160, 92, 48, 160, 92, 210);
  grd.addColorStop(0, 'rgba(28,0,24,0)');
  grd.addColorStop(0.7, 'rgba(24,0,22,0.26)');
  grd.addColorStop(1, 'rgba(10,0,14,0.62)');
  g.fillStyle = grd; g.fillRect(0, 0, VIEW_W, VIEW_H);
  // 옥좌 쪽 붉은 빛줄기
  g.fillStyle = 'rgba(255,60,80,0.05)';
  g.fillRect(110, 0, 100, 96);
}

/* ---------------- 포탈 · 대문 · 탄막 · 버블 · 금관 연출 ---------------- */
function drawPortalFx(g, wx, wy, cxi, cyi, colA, colB, h = 28, n = 12) {
  const bx = Math.round(wx - cxi), by = Math.round(wy - cyi);
  if (bx < -44 || bx > VIEW_W + 44 || by < -50 || by > VIEW_H + 50) return;
  const pulse = 0.13 + 0.08 * Math.sin(timeAcc * 4);
  const grd = g.createRadialGradient(bx, by - h / 2, 2, bx, by - h / 2, 28);
  grd.addColorStop(0, `rgba(255,80,40,${pulse.toFixed(3)})`);
  grd.addColorStop(1, 'rgba(255,40,0,0)');
  g.fillStyle = grd; g.fillRect(bx - 28, by - h / 2 - 28, 56, 56);
  for (let i = 0; i < n; i++) {
    const ph = ((timeAcc * 0.75 + i / n) % 1);
    const px_ = bx + Math.round(Math.sin(timeAcc * 2.4 + i * 1.9) * 7);
    const py_ = by - Math.round(ph * (h + 14)) - 2;
    g.globalAlpha = (1 - ph) * 0.9;
    g.fillStyle = i % 2 ? colA : colB;
    g.fillRect(px_, py_, (i % 3 === 1) ? 2 : 1, 1);
  }
  g.globalAlpha = 1;
}
function drawGate(g, cxi, cyi) {
  const x0 = Math.round(272 - cxi), y0 = Math.round(14 - cyi);
  if (x0 > VIEW_W || x0 + 32 < 0 || y0 > VIEW_H || y0 + 38 < 0) return;
  const open = isGateOpen();
  px(g, x0, y0, 32, 38, '#0b0714');
  px(g, x0 + 2, y0 + 2, 28, 36, '#241330');
  if (!open) {
    px(g, x0 + 3, y0 + 4, 12, 32, '#3a1424');
    px(g, x0 + 17, y0 + 4, 12, 32, '#3a1424');
    px(g, x0 + 3, y0 + 4, 12, 2, '#d9a441'); px(g, x0 + 17, y0 + 4, 12, 2, '#d9a441');
    px(g, x0 + 8, y0 + 8, 2, 24, '#6d1f3c'); px(g, x0 + 22, y0 + 8, 2, 24, '#6d1f3c');
    px(g, x0 + 5, y0 + 17, 8, 2, '#c9301f'); px(g, x0 + 19, y0 + 17, 8, 2, '#c9301f');
    px(g, x0 + 13, y0 + 19, 2, 3, '#ffd447'); px(g, x0 + 17, y0 + 19, 2, 3, '#ffd447');
    const pulse = Math.sin(timeAcc * 5) > 0 ? '#ff6155' : '#8a2a3c';
    px(g, x0 + 15, y0 + 10, 2, 4, pulse);
    px(g, x0 + 14, y0 + 27, 4, 4, '#d9a441'); px(g, x0 + 15, y0 + 26, 2, 1, '#d9a441');
  } else {
    px(g, x0 + 3, y0 + 4, 26, 34, '#12060f');
    const glow = 0.5 + 0.25 * Math.sin(timeAcc * 4);
    g.fillStyle = `rgba(255,80,50,${glow.toFixed(3)})`;
    g.fillRect(x0 + 7, y0 + 10, 18, 28);
    g.fillStyle = 'rgba(255,190,120,0.75)';
    g.fillRect(x0 + 12, y0 + 20, 8, 18);
    px(g, x0, y0 + 4, 4, 34, '#3a1424'); px(g, x0 + 28, y0 + 4, 4, 34, '#3a1424');
    px(g, x0, y0 + 4, 4, 2, '#d9a441'); px(g, x0 + 28, y0 + 4, 4, 2, '#d9a441');
    px(g, x0 + 4, y0, 24, 4, '#d9a441'); px(g, x0 + 12, y0 + 1, 8, 2, '#ff6155');
    for (let i = 0; i < 6; i++) {
      const ph = (timeAcc * 0.8 + i / 6) % 1;
      g.fillStyle = i % 2 ? '#ff8a1e' : '#ffd447';
      g.globalAlpha = (1 - ph) * 0.8;
      g.fillRect(x0 + 10 + ((i * 5) % 12), y0 + 36 - Math.round(ph * 20), 1, 1);
    }
    g.globalAlpha = 1;
  }
}
function drawDodgeFloorFx(g, cxi, cyi) {
  for (const w of dodge.warnings) {
    const sx = Math.round(w.x - cxi), sy = Math.round(w.y - cyi);
    const k = Math.min(1, w.t / w.dur);
    const blink = Math.floor(w.t * 14) % 2 === 0;
    g.fillStyle = blink ? 'rgba(255,60,40,0.55)' : 'rgba(255,120,40,0.32)';
    g.fillRect(sx - 8, sy - 8, 16, 16);
    g.strokeStyle = '#ff6155'; g.lineWidth = 1;
    g.strokeRect(sx - 7.5, sy - 7.5, 15, 15);
    const rr = Math.max(1, Math.round(7 * (1 - k)));
    g.fillStyle = '#ffd447';
    g.fillRect(sx - rr, sy - 1, rr * 2, 2);
    g.fillRect(sx - 1, sy - rr, 2, rr * 2);
    g.fillStyle = '#fff3b0'; g.fillRect(sx - 1, sy - 1, 2, 2);
  }
  for (const s of dodge.splashes) {
    const sx = Math.round(s.x - cxi), sy = Math.round(s.y - cyi);
    const k = s.t / s.dur;
    const r = Math.round(s.r * (0.5 + k * 0.7));
    g.fillStyle = 'rgba(255,90,30,0.45)';
    g.fillRect(sx - r - 2, sy - r - 2, (r + 2) * 2, (r + 2) * 2);
    g.fillStyle = '#ff7a1e'; g.fillRect(sx - r, sy - r, r * 2, r * 2);
    g.fillStyle = '#ffd447'; g.fillRect(sx - r + 3, sy - r + 3, (r - 3) * 2, (r - 3) * 2);
    g.fillStyle = '#fff7e8'; g.fillRect(sx - 3, sy - 3, 6, 6);
  }
}
function drawDodgeAirFx(g, cxi, cyi) {
  for (const b of dodge.bullets) {
    const sx = Math.round(b.x - cxi), sy = Math.round(b.y - cyi);
    g.fillStyle = 'rgba(252,181,237,0.4)';
    g.fillRect(sx - Math.round(b.vx * 0.05) - 1, sy - Math.round(b.vy * 0.05) - 1, 3, 3);
    px(g, sx - 3, sy - 3, 7, 7, '#1a1420');
    px(g, sx - 2, sy - 1, 5, 5, '#FCB5ED');
    px(g, sx - 1, sy - 2, 3, 1, '#fff1f7');
    px(g, sx + 1, sy - 4, 1, 2, '#c96bb0');
    px(g, sx - 1, sy + 1, 2, 1, '#c96bb0');
  }
  for (const p of dodge.sparks) {
    g.globalAlpha = Math.max(0, Math.min(1, p.life * 3));
    g.fillStyle = p.col || '#ffd447';
    g.fillRect(Math.round(p.x - cxi), Math.round(p.y - cyi), 2, 2);
  }
  g.globalAlpha = 1;
  // 보스 발사 섬광
  if (dodge.muzzleT > 0) {
    const boss = PALACE_ENTITIES.find((e) => e.kind === 'boss');
    if (boss) {
      const mx = Math.round(boss.x - cxi), my = Math.round(boss.y - 14 - cyi);
      g.fillStyle = '#fff3b0'; g.fillRect(mx - 3, my - 3, 7, 7);
      g.fillStyle = '#ff6155'; g.fillRect(mx - 1, my - 1, 3, 3);
    }
  }
}
function drawBubbleIcon(g, sx, sy, kind) {
  const pop = Math.abs(Math.sin(timeAcc * 5)) * 3;
  const x0 = Math.round(sx - 5), y0 = Math.round(sy - 12 - pop);
  g.fillStyle = '#1a1420';
  g.fillRect(x0 - 1, y0 - 1, 12, 12);
  g.fillRect(x0 + 3, y0 + 11, 4, 1);
  g.fillRect(x0 + 4, y0 + 12, 2, 1);
  g.fillStyle = kind === 'talk' ? '#fff7e8' : '#ffd447';
  g.fillRect(x0, y0, 10, 10);
  g.fillStyle = '#1a1420';
  g.fillRect(x0 + 3, y0 + 10, 4, 1);
  if (kind === 'talk') {
    g.fillStyle = '#3a3448';
    g.fillRect(x0 + 1, y0 + 4, 2, 2); g.fillRect(x0 + 4, y0 + 4, 2, 2); g.fillRect(x0 + 7, y0 + 4, 2, 2);
  } else {
    g.fillStyle = '#d9434a';
    g.fillRect(x0 + 4, y0 + 2, 2, 4); g.fillRect(x0 + 4, y0 + 7, 2, 2);
  }
}
function drawInteractBubbles(g, cxi, cyi, ents) {
  const INTERACTIVE = { member: 1, object: 1, crack: 1, boss: 1, palaceObj: 1, exitcrack: 1, switch: 1, gate: 1, miniquiz: 1 };
  for (const e of ents) {
    if (!INTERACTIVE[e.kind]) continue;
    if (e === currentTarget) continue;          // 현재 대상은 DOM 프롬프트가 표시됨
    if (e.kind === 'boss' && hasItem('ex_wihum')) continue;
    if (e.kind === 'switch') {
      const flag = e.switchId === 'brazier' ? 'switch_brazier' : 'switch_altar';
      if (state.flags[flag]) continue;
    }
    const near = Math.hypot(player.x - e.x, (player.y - 4) - (e.y - 8)) < 58;
    if (!near) continue;
    let topY;
    if (e.kind === 'gate') topY = e.y - 30;
    else if (e.spr) topY = e.y - e.spr.height;
    else topY = e.y - 22;
    const sx = e.x - cxi, sy = topY - cyi - 2;
    if (sx < -10 || sx > VIEW_W + 10 || sy < -16 || sy > VIEW_H + 16) continue;
    drawBubbleIcon(g, sx, sy, (e.kind === 'member' || e.kind === 'boss') ? 'talk' : 'excl');
  }
}
function drawMiniCrown(g, cx, topY, big = false) {
  // 에구 머리 위 '위험이의 미니 금관' (7x4 픽셀)
  const x = Math.round(cx - 3), y = Math.round(topY - 4);
  px(g, x - 1, y + 1, 9, 4, '#1a1420');
  px(g, x + 1, y, 1, 2, '#F7C948'); px(g, x + 3, y - 1 + 0, 1, 2, '#F7C948'); px(g, x + 5, y, 1, 2, '#F7C948');
  px(g, x + 1, y + 1, 5, 2, '#F7C948');
  px(g, x + 1, y + 2, 5, 1, '#D97706');
  px(g, x + 2, y + 3, 3, 1, '#D97706');
  px(g, x + 3, y + 1, 1, 1, '#A855F7');
  if (big) { px(g, x, y, 1, 1, '#F7C948'); px(g, x + 6, y, 1, 1, '#F7C948'); }
}
function drawFxParticles(g, cxi, cyi) {
  // 발밑 픽셀 먼지
  for (const p of FX.dust) {
    g.globalAlpha = Math.max(0, Math.min(1, p.life / p.max)) * 0.85;
    g.fillStyle = '#e9dcc0';
    g.fillRect(Math.round(p.x - cxi), Math.round(p.y - cyi), p.size, p.size);
  }
  // 타격 파편 · 불똥
  for (const p of FX.sparks) {
    g.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
    g.fillStyle = p.col;
    g.fillRect(Math.round(p.x - cxi), Math.round(p.y - cyi), p.size, p.size);
  }
  // 보스 격파 황금 폭죽
  for (const p of FX.fireworks) {
    if (p.delay > 0) continue;
    const a = Math.max(0, Math.min(1, p.life / 0.7));
    g.globalAlpha = a;
    g.fillStyle = p.col;
    const fx_ = Math.round(p.x - cxi), fy_ = Math.round(p.y - cyi);
    g.fillRect(fx_, fy_, p.size, p.size);
    if (p.size === 2) { g.fillRect(fx_ + 1, fy_ - 1, 1, 1); g.fillRect(fx_ - 1, fy_ + 1, 1, 1); }
  }
  g.globalAlpha = 1;
}

function renderPlay() {
  const g = playCtx;
  g.imageSmoothingEnabled = false;
  const cxi = Math.round(camX), cyi = Math.round(camY);
  const inDark = world === 'corridor' || world === 'palace';
  const grid = activeGrid();
  const ents = activeEntities();
  g.fillStyle = inDark ? '#0a030c' : '#120f20'; g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.drawImage(world === 'corridor' ? corridorMapCanvas : (world === 'palace' ? palaceMapCanvas : mapCanvas), cxi, cyi, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
  if (inDark) drawDarkGroundFx(g, cxi, cyi, grid, ents);
  if (world === 'corridor') drawGate(g, cxi, cyi);
  if (dodge.active) drawDodgeFloorFx(g, cxi, cyi);

  // 깊이 정렬
  const list = [];
  for (const e of ents) if (e.kind === 'member' || e.kind === 'boss' || e.spr) list.push(e);
  list.push({ isPlayer: true, y: player.y });
  list.sort((a, b) => a.y - b.y);

  for (const d of list) {
    if (d.isPlayer) {
      // 피격 무적 중 점멸(깜빡임)
      if (dodge.active && dodge.invuln > 0 && Math.floor(dodge.invuln * 14) % 2 === 0) continue;
      // 걷기 프레임 1에서는 1px 통통 튀고, 정지 상태에서도 1px 호흡(idle bobbing)
      const hop = (player.moving && player.frame === 1) ? 1 : 0;
      const idleBob = (!player.moving && Math.sin(timeAcc * 3.1) > 0.55) ? 1 : 0;
      const sx = Math.round(player.x - 8 - cxi), sy = Math.round(player.y - 18 - cyi);
      const fr = CHAR.player.frames[player.dir][player.frame];
      drawShadow(g, sx + 8, sy + 17);
      g.drawImage(fr, sx, sy - hop - idleBob);
      if (crownOn()) drawMiniCrown(g, sx + 8, sy - hop - idleBob + 5);
      continue;
    }
    if (d.kind === 'member') {
      const ch = CHAR[d.memberId];
      const fr = ch.frames[d.dir] ? ch.frames[d.dir][0] : ch.frames.down[0];
      const fx = Math.round(d.x - 8 - cxi), fy = Math.round(d.y - 20 - cyi);
      if (fx > VIEW_W || fx + 16 < 0 || fy > VIEW_H || fy + 20 < 0) continue;
      const bob = Math.sin(timeAcc * 2.6 + d.x * 0.07) > 0.5 ? 1 : 0;
      drawShadow(g, fx + 8, fy + 19);
      g.drawImage(fr, fx, fy - bob);
      continue;
    }
    if (d.kind === 'boss') {
      const ch = CHAR.wihum;
      const dead = hasItem('ex_wihum');
      const attacking = dodge.active;
      const fr = ch.frames[d.dir] ? ch.frames[d.dir][attacking ? 1 : 0] : ch.frames.down[0];
      let kx = 0, ky = 0, flash = false;
      if (bossHitT > 0) {
        const k = bossHitT / 0.5;
        kx = Math.round(Math.sin(timeAcc * 70) * 2 * k);
        ky = Math.round(-3 * Math.sin(k * Math.PI));
        flash = Math.floor(bossHitT * 24) % 2 === 0;
      }
      const bob = attacking ? Math.round(Math.sin(timeAcc * 7) * 1) - 1 : (Math.sin(timeAcc * 2.2) > 0.55 ? 1 : 0);
      const fx = Math.round(d.x - 8 - cxi) + kx, fy = Math.round(d.y - 20 - cyi) + ky - bob;
      if (fx > VIEW_W || fx + 16 < 0 || fy > VIEW_H || fy + 20 < 0) continue;
      drawShadow(g, Math.round(d.x - 8 - cxi) + 8, Math.round(d.y - 20 - cyi) + 19);
      if (dead) {
        g.globalAlpha = 0.45;
        g.drawImage(fr, fx, fy);
        g.globalAlpha = 1;
      } else {
        const auraA = attacking ? 0.3 + 0.16 * Math.sin(timeAcc * 9) : 0.15 + 0.09 * Math.sin(timeAcc * 4);
        g.fillStyle = `rgba(255,60,70,${auraA.toFixed(3)})`;
        g.fillRect(fx - 3, fy - 2, 22, 24);
        g.fillStyle = `rgba(168,85,247,${(auraA * 0.7).toFixed(3)})`;
        g.fillRect(fx - 1, fy - 4, 18, 3);
        g.drawImage(fr, fx, fy);
        if (flash) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(fx, fy, 16, 20); }
      }
      continue;
    }
    const sx = Math.round(d.x - d.spr.width / 2 - cxi);
    const sy = Math.round(d.y - d.spr.height - cyi);
    if (sx > VIEW_W || sx + d.spr.width < 0 || sy > VIEW_H || sy + d.spr.height < 0) continue;
    // 봉인 스위치: 꺼져 있으면 붉게 깜빡이는 봉인 광채, 켜지면 불길/빛기둥
    if (d.kind === 'switch') {
      const on = d.switchId === 'brazier' ? !!state.flags.switch_brazier : !!state.flags.switch_altar;
      if (!on) {
        const pul = 0.16 + 0.1 * Math.sin(timeAcc * 4 + d.x);
        g.fillStyle = `rgba(255,70,60,${pul.toFixed(3)})`;
        g.fillRect(sx - 3, sy - 3, d.spr.width + 6, d.spr.height + 6);
      } else {
        const pul = 0.26 + 0.12 * Math.sin(timeAcc * 8);
        g.fillStyle = `rgba(255,190,80,${pul.toFixed(3)})`;
        g.fillRect(sx - 3, sy - 5, d.spr.width + 6, d.spr.height + 8);
      }
    }
    g.drawImage(d.spr, sx, sy);
    if (d.kind === 'switch') {
      const on = d.switchId === 'brazier' ? !!state.flags.switch_brazier : !!state.flags.switch_altar;
      if (on) {
        const cx_ = Math.round(d.x - cxi), base = Math.round(d.y - 6 - cyi);
        const f1 = Math.round(Math.sin(timeAcc * 9 + d.x) * 1.4);
        px(g, cx_ - 2, base - 6 + f1, 4, 7, '#ff7a1e');
        px(g, cx_ - 1, base - 10 + f1, 2, 5, '#ffd447');
        px(g, cx_, base - 12, 1, 3, '#fff3b0');
        if (d.switchId === 'altar') {
          g.fillStyle = `rgba(252,181,237,${(0.3 + 0.15 * Math.sin(timeAcc * 5)).toFixed(3)})`;
          g.fillRect(cx_ - 12, base - 34, 24, 30);
        }
      }
    }
  }

  if (world === 'studio') {
    // 미수집 오브젝트 반짝임
    for (const e of ENTITIES) {
      if (e.kind !== 'object') continue;
      if (hasItem(e.item) && e.objId !== 'monitor') continue;
      const sx = Math.round(e.x - cxi);
      const top = Math.round(e.y - e.spr.height - cyi) - 2;
      if (sx < -8 || sx > VIEW_W + 8 || top < -8 || top > VIEW_H + 8) continue;
      if (!hasItem(e.item) || (e.objId === 'monitor' && allMembersMet() && !state.endingSeen)) {
        const oy = Math.round(Math.sin(timeAcc * 3 + e.x * 0.1) * 2);
        const big = e.objId === 'monitor' && allMembersMet();
        g.fillStyle = '#ffd447';
        g.fillRect(sx - 1, top + oy - 1, 3, 3);
        g.fillStyle = '#fff6c8';
        g.fillRect(sx, top + oy - 2, 1, 5);
        g.fillRect(sx - 2, top + oy, 5, 1);
        if (big) { g.fillStyle = '#ffd447'; g.fillRect(sx - 4, top + oy, 1, 1); g.fillRect(sx + 4, top + oy, 1, 1); }
      }
    }
    // 흑요석 균열에서 솟아오르는 붉은 포탈 입자
    drawPortalFx(g, 568, 108, cxi, cyi, '#ff7a1e', '#ff3b2e', 30, 12);
  } else if (world === 'corridor') {
    // 입구 귀환 포탈 입자
    drawPortalFx(g, 288, 336, cxi, cyi, '#8a9aff', '#c9a6ef', 24, 10);
  } else if (world === 'palace') {
    drawPortalFx(g, 288, 336, cxi, cyi, '#8a9aff', '#c9a6ef', 24, 10);
  }

  if (inDark) drawDarkAirFx(g, cxi, cyi, ents);
  else {
    // 공기 중 미세 먼지 (담백하게)
    for (const p of DUST) {
      const dx = (p.x + Math.sin(timeAcc * 0.5 + p.ph) * 8 + 320) % 320;
      const dy = (p.y - timeAcc * p.sp * 2 + 180 * 4) % 180;
      g.fillStyle = 'rgba(255,232,180,0.30)';
      g.fillRect(Math.round(dx), Math.round(dy), 1, 1);
    }
  }

  drawFxParticles(g, cxi, cyi);
  if (dodge.active) drawDodgeAirFx(g, cxi, cyi);

  // 금빛 격파 플래시
  if (goldFlashT > 0) {
    g.fillStyle = `rgba(255,215,80,${(goldFlashT * 0.45).toFixed(3)})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // 조사 가능한 NPC/오브젝트 머리 위 톡 튀는 ! / 말풍선 아이콘
  if (mode === 'play' && !dlgActive && !modalOpen && !dodge.active) drawInteractBubbles(g, cxi, cyi, ents);
}

/* ---------------- 타이틀 렌더 ---------------- */
const TITLE_MEMBERS = ['ugo', 'hayate', 'spoon', 'palchil', 'hayan'];
function renderTitle(dt) {
  titleT += dt;
  const g = titleCtx;
  g.imageSmoothingEnabled = false;
  g.drawImage(titleBg, 0, 0);
  // 엠블럼
  const es = 5;
  g.drawImage(EMBLEM, Math.round(160 - (EMBLEM.width * es) / 2), 18, EMBLEM.width * es, EMBLEM.height * es);
  // 멤버들
  TITLE_MEMBERS.forEach((id, i) => {
    const x = 80 + i * 40;
    const bob = Math.round(Math.sin(titleT * 2.4 + i * 0.9) * 1);
    const fy = 168 + bob;
    g.fillStyle = 'rgba(0,0,0,0.24)'; g.fillRect(x - 5, 168 - 1, 10, 2);
    g.drawImage(CHAR[id].frames.down[i % 2 === 0 || (Math.floor(titleT * 1.2) + i) % 4 === 0 ? 0 : 1], x - 8, fy - 20);
  });
  // 에구
  const px_ = 42, py_ = 176 + Math.round(Math.sin(titleT * 2.4 + 0.5) * 1);
  const pframe = Math.floor(titleT * 2) % 4 === 0 ? 1 : 0;
  g.fillStyle = 'rgba(0,0,0,0.24)'; g.fillRect(px_ - 5, 175, 10, 2);
  g.drawImage(CHAR.player.frames.right[pframe], px_ - 8, py_ - 18 - pframe);
  // 먼지
  for (const p of DUST) {
    const dx = (p.x + Math.sin(titleT * 0.5 + p.ph) * 8 + 320) % 320;
    const dy = (p.y - titleT * p.sp * 2 + 180 * 4) % 180;
    g.fillStyle = 'rgba(255,232,180,0.32)';
    g.fillRect(Math.round(dx), Math.round(dy), 1, 1);
  }
}

/* ---------------- 엔딩 렌더 ---------------- */
const END_FALL = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 61 + 13) % 320, y: (i * 37 + 9) % 180, sp: 5 + (i % 5) * 2.2, ph: i * 1.3,
  col: ['#ffd447', '#FCB5ED', '#5EA9FC', '#7ccf7a', '#f4ead2'][i % 5]
}));
function renderEnding(dt) {
  endingT += dt;
  const g = endingCtx;
  g.imageSmoothingEnabled = false;
  g.drawImage(endingBg, 0, 0);
  // 작은 엠블럼
  const es = 3;
  g.drawImage(EMBLEM, Math.round(160 - (EMBLEM.width * es) / 2), 10, EMBLEM.width * es, EMBLEM.height * es);
  // 무대 위 멤버 5인
  TITLE_MEMBERS.forEach((id, i) => {
    const x = 84 + i * 38;
    const fy = 148 + Math.round(Math.sin(endingT * 1.6 + i * 0.8) * 1);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x - 6, 147, 12, 2);
    g.drawImage(CHAR[id].frames.down[0], x - 8, fy - 20);
  });
  // 에구 (무대를 바라보는 뒷모습)
  const ex = 160, ey = 177 + Math.round(Math.sin(endingT * 1.6) * 1);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(ex - 5, 176, 10, 2);
  g.drawImage(CHAR.player.frames.up[0], ex - 8, ey - 18);
  // 천천히 내리는 픽셀 가루
  for (const p of END_FALL) {
    const fy = (p.y + endingT * p.sp) % 184;
    const fx = p.x + Math.sin(endingT * 0.6 + p.ph) * 6;
    g.globalAlpha = 0.55;
    g.fillStyle = p.col;
    g.fillRect(Math.round(fx), Math.round(fy) - 4, 2, 2);
    g.globalAlpha = 1;
  }
  // 무대 스포트라이트 아래 은은한 빛무리
  g.fillStyle = 'rgba(255,226,168,0.05)';
  g.fillRect(64, 126, 192, 4);
}

/* ============================================================
   메인 루프
   ============================================================ */
let lastTs = 0;
function updatePlay(dt) {
  timeAcc += dt;
  ugoStatusT += dt;
  if (ugoStatusT > 2.8) { ugoStatusT = 0; ugoStatusIdx = (ugoStatusIdx + 1) % UGO_STATUS.length; }
  updateFx(dt);

  if (modalOpen) { currentTarget = null; updateTags(null); return; }

  if (dodge.active) {
    updateDodge(dt);
    if (dodge.active) {
      // 실시간 탄막 회피: 플레이어 직접 이동(방향키·WASD·십자패드) + 아레나 클램프
      updatePlayer(dt);
      const A = dodge.arena;
      player.x = Math.max(A.x0, Math.min(A.x1, player.x));
      player.y = Math.max(A.y0 + 24, Math.min(A.y1, player.y));
      const tx = Math.max(0, Math.min(MAP_PX_W - VIEW_W, player.x - VIEW_W / 2));
      const ty = Math.max(0, Math.min(MAP_PX_H - VIEW_H, player.y - VIEW_H / 2));
      camX += (tx - camX) * Math.min(1, dt * 8);
      camY += (ty - camY) * Math.min(1, dt * 8);
      currentTarget = null;
      updateTags(null);
      return;
    }
    // 회피 종료 → 생존 시 다음 질문 대사, 하트 소진 시 입구 재도전 나레이션이 열림 (아래 대사 처리로 이어짐)
  }

  if (dlgActive) {
    // 타이핑
    if (dlg && dlg.typing) {
      dlg.shown += dt * 36;
      const n = Math.min(dlg.full.length, Math.floor(dlg.shown));
      if (n !== dlg._lastN) {
        dlg._lastN = n;
        dom.dlgText.textContent = dlg.full.slice(0, n);
        dlgTalkCounter += n - (dlg._lastNPrev || 0);
        dlg._lastNPrev = n;
        if (dlgTalkCounter >= 4) { dlgTalkCounter = 0; Sound.talk(); }
      }
      if (dlg.shown >= dlg.full.length) finishTyping();
    }
    currentTarget = null;
    updateTags(null);
    // 카메라도 서서히 따라옴
    const tx = Math.max(0, Math.min(MAP_PX_W - VIEW_W, player.x - VIEW_W / 2));
    const ty = Math.max(0, Math.min(MAP_PX_H - VIEW_H, player.y - VIEW_H / 2));
    camX += (tx - camX) * Math.min(1, dt * 8);
    camY += (ty - camY) * Math.min(1, dt * 8);
    return;
  }

  updatePlayer(dt);
  // 멤버 시선
  for (const e of activeEntities()) {
    if (e.kind !== 'member') continue;
    const dx = player.x - e.x, dy = (player.y - 4) - (e.y - 8);
    if (Math.hypot(dx, dy) < 64) {
      if (Math.abs(dx) > Math.abs(dy)) e.dir = dx > 0 ? 'right' : 'left';
      else e.dir = dy > 0 ? 'down' : 'up';
    } else {
      e.dir = 'down';
    }
  }
  // 카메라
  const tx = Math.max(0, Math.min(MAP_PX_W - VIEW_W, player.x - VIEW_W / 2));
  const ty = Math.max(0, Math.min(MAP_PX_H - VIEW_H, player.y - VIEW_H / 2));
  camX += (tx - camX) * Math.min(1, dt * 8);
  camY += (ty - camY) * Math.min(1, dt * 8);

  // 구역 전환
  const z = detectZone();
  if (z !== currentZone) {
    currentZone = z;
    dom.hudZone.textContent = ZONES[z].short;
    showZoneBanner(z);
  }
  // 상호작용 대상
  currentTarget = computeTarget();
  updateTags(currentTarget);
}

function frameLoop(ts) {
  requestAnimationFrame(frameLoop);
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  if (mode === 'title') {
    renderTitle(dt);
  } else if (mode === 'play') {
    updatePlay(dt);
    renderPlay();
  } else if (mode === 'ending') {
    renderEnding(dt);
  }
}

/* ============================================================
   초기화
   ============================================================ */
function init() {
  titleBg = buildTitleBg();
  endingBg = buildEndingBg();
  initTags();
  bindTouchControls();

  bindClick(dom.btnStart, () => {
    if (saveExists && dom.btnStart.dataset.armed !== '1') {
      dom.btnStart.dataset.armed = '1';
      dom.btnStart.textContent = '한 번 더 누르면 처음부터!';
      Sound.open();
      clearTimeout(startArmTimer);
      startArmTimer = setTimeout(() => { delete dom.btnStart.dataset.armed; dom.btnStart.textContent = '처음부터 걷기'; }, 2800);
      return;
    }
    clearTimeout(startArmTimer);
    delete dom.btnStart.dataset.armed;
    dom.btnStart.textContent = '처음부터 걷기';
    startNew();
  });
  bindClick(dom.btnContinue, () => continueGame());
  bindClick(dom.btnTitleNotebook, () => openNotebook());
  bindClick(dom.btnNotebook, () => { if (mode === 'play' && (dlgActive || dodge.active)) return; openNotebook(); });
  if (dom.btnCrown) bindClick(dom.btnCrown, () => { if (mode === 'play' && !dodge.active) toggleCrown(); });
  bindClick(dom.btnSound, () => { Sound.setEnabled(!Sound.enabled); refreshSoundBtn(); });
  bindClick(dom.btnHelp, () => openHelp());
  bindClick(dom.btnNbClose, () => closeModal());
  bindClick(dom.btnHelpClose, () => closeModal());
  bindClick(dom.btnGoTitle, () => { closeModal(); goTitle(); });
  bindClick(dom.btnEndingNotebook, () => openNotebook());
  bindClick(dom.btnEndingTitle, () => goTitle());

  dom.notebookModal.addEventListener('pointerdown', (e) => { if (e.target === dom.notebookModal) closeModal(); });
  dom.helpModal.addEventListener('pointerdown', (e) => { if (e.target === dom.helpModal) closeModal(); });
  dom.dialogueBox.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('.choice-btn')) return;
    primaryAction();
  });
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('resize', () => { updateIdle(); lastPromptKey = ''; });

  if (!Sound.available()) dom.btnSound.hidden = true;
  refreshSoundBtn();
  refreshTitleButtons();
  updateHud();

  // 디버그/검증용 API
  window.__erai = {
    get mode() { return mode; },
    get modal() { return modalOpen; },
    get world() { return world; },
    get boss() {
      return {
        hp: bossHp, round: bossRound, fails: bossFails, defeated: !!state.flags.bossDefeated,
        hudVisible: dom.bossHud ? !dom.bossHud.hidden : false,
        hearts: playerHearts, maxHearts: MAX_HEARTS, phase: bossPhase,
        dodgeActive: dodge.active, invuln: dodge.invuln, dodgeT: dodge.t, dodgeDur: dodge.dur,
        bullets: dodge.bullets.length, warnings: dodge.warnings.length, splashes: dodge.splashes.length,
        hits: dodge.hits, hitFx: bossHitT, cutin: dom.bossCutin ? dom.bossCutin.classList.contains('show') : false
      };
    },
    get crown() {
      return {
        unlocked: hasItem('ex_wihum'), on: crownOn(), btnHidden: dom.btnCrown ? dom.btnCrown.hidden : true,
        btnOn: dom.btnCrown ? dom.btnCrown.classList.contains('on') : false,
        exBtn: !!document.getElementById('btnExCrown')
      };
    },
    get puzzle() {
      return {
        switches: { brazier: !!state.flags.switch_brazier, altar: !!state.flags.switch_altar },
        count: corridorSwitchesOn(), gateOpen: isGateOpen(), both: !!state.flags.bothSwitches,
        miniQuizWon: !!state.flags.miniQuizWon
      };
    },
    get fx() {
      return {
        dust: FX.dust.length, sparks: FX.sparks.length, fireworks: FX.fireworks.length,
        goldFlash: goldFlashT, dodgeHudVisible: dom.dodgeHud ? !dom.dodgeHud.hidden : false,
        transition: dom.screenFade ? dom.screenFade.classList.contains('trans') : false,
        portraitClass: dom.portraitWrap ? dom.portraitWrap.className : '',
        heartsHtml: dom.bossHearts ? dom.bossHearts.textContent : ''
      };
    },
    get bgm() { return Sound.bgmInfo(); },
    get player() { return { x: player.x, y: player.y, dir: player.dir, moving: player.moving, frame: player.frame, camX: Math.round(camX), camY: Math.round(camY) }; },
    get dialogue() {
      if (!dlgActive) return null;
      return {
        who: dlg ? dlg.who : null, item: dlg ? dlg.itemId : null,
        full: dlg ? dlg.full : '', shown: dlg ? Math.min(dlg.full.length, Math.floor(dlg.shown)) : 0,
        typing: dlg ? !!dlg.typing : false, choiceActive,
        choices: (choiceActive && dlg && dlg.choices) ? dlg.choices.map((o) => o.label) : null
      };
    },
    get target() { return currentTarget ? { id: currentTarget.id, kind: currentTarget.kind, name: currentTarget.name } : null; },
    get state() { return JSON.parse(JSON.stringify(state)); },
    get hud() { return { members: memberMetCount(), items: itemCount(), zone: currentZone, objective: dom.idleObjective.textContent }; },
    entities() { return activeEntities().map((e) => ({ id: e.id, kind: e.kind, x: e.x, y: e.y, ia: e.ia })); },
    teleport(x, y, dir) { player.x = x; player.y = y; if (dir) player.dir = dir; snapCamera(); },
    setHearts(n) { playerHearts = Math.max(0, Math.min(MAX_HEARTS, Math.round(n))); updateHeartsHud(); },
    toggleCrown() { return toggleCrown(); },
    isSolidTile(tx, ty) { return isSolidTile(tx, ty); },
    clickTitleContinue() { return !dom.btnContinue.hidden; }
  };

  // 디버그: 스프라이트 시트 (?sheet=1)
  if (/[?&]sheet/.test(location.search)) { renderDebugSheet(); return; }

  refreshTitleButtons();
  dom.titleScreen.hidden = false;
  Sound.startBgm('main');
  requestAnimationFrame(frameLoop);
}

function refreshSoundBtn() {
  dom.btnSound.textContent = Sound.enabled ? '♪' : '✕';
  dom.btnSound.setAttribute('aria-label', Sound.enabled ? '효과음 끄기' : '효과음 켜기');
  dom.btnSound.title = Sound.enabled ? '효과음 끄기' : '효과음 켜기';
}

/* 스프라이트 확인용 시트 */
function renderDebugSheet() {
  dom.titleScreen.hidden = true; dom.screenBox.hidden = true; dom.endingScreen.hidden = true;
  document.body.classList.remove('playing');
  const c = makeCanvas(760, 1040);
  const g = c.getContext('2d');
  g.fillStyle = '#1b1733'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = false;
  const scale = 3;
  let y = 8;
  for (const id of ['player', 'ugo', 'hayate', 'spoon', 'palchil', 'hayan', 'wihum']) {
    let x = 8;
    for (const dir of ['down', 'up', 'right', 'left']) {
      for (const f of [0, 1]) {
        g.drawImage(CHAR[id].frames[dir][f], x, y, 16 * scale, 20 * scale);
        x += 16 * scale + 4;
      }
    }
    y += 20 * scale + 6;
  }
  // 대화 초상화
  let px0 = 8;
  for (const id of ['player', 'ugo', 'hayate', 'spoon', 'palchil', 'hayan', 'wihum']) {
    g.drawImage(PORTRAIT[id], px0, y, 16 * scale, 16 * scale);
    px0 += 16 * scale + 6;
  }
  y += 16 * scale + 8;
  let x = 8;
  for (const k of Object.keys(ICONS)) {
    g.drawImage(ICONS[k], x, y, 48, 48); x += 54;
  }
  y += 56; x = 8;
  for (const k of ['mic', 'debate', 'photo', 'computer', 'monitor', 'sofa', 'coffee', 'plant', 'speaker', 'shelf']) {
    const s = FURN[k];
    const sc = s.width > 60 ? 3 : 2;
    g.drawImage(s, x, y, s.width * sc, s.height * sc);
    x += s.width * sc + 8;
    if (x > 740) { x = 8; y += 60; }
  }
  document.body.innerHTML = '';
  document.body.style.overflow = 'auto';
  c.style.display = 'block';
  g.drawImage(c, 0, 0);
  document.body.appendChild(c);
}

init();

})();
