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
  '8': '#ffcfd6', '9': '#dfe4f2', '!': '#fafbff'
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
  }
};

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
  ]
};
const PORTRAIT = {};
for (const [id, rows] of Object.entries(PORTRAIT_SRC)) PORTRAIT[id] = buildSprite(rows);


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

  return F;
}
const FURN = buildFurniture();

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
      [{ who: 'spoon', text: '가끔은 떼쓰고 싶은 날도 있는 거야. 그때는 우고를 찾아가면 돼.' }]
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
    state.px = Math.round(player.x);
    state.py = Math.round(player.y);
    state.dir = player.dir;
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) { /* 저장 불가 환경 무시 */ }
}
function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
}
function hasItem(id) { return !!state.items[id]; }
function memberMetCount() { return MEMBER_ORDER.filter((id) => hasItem(MEMBERS[id].item)).length; }
function itemCount() { return Object.keys(ITEMS).filter((id) => hasItem(id)).length; }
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
 'dialogueBox', 'portraitWrap', 'portrait', 'dlgHead', 'dlgName', 'dlgBadge', 'dlgText', 'dlgChoices', 'dlgNext',
 'endingScreen', 'endingCanvas', 'btnEndingNotebook', 'btnEndingTitle',
 'touchControls', 'touchA', 'touchNotebook',
 'notebookModal', 'nbCount', 'nbGiftCount', 'nbMemCount', 'nbGifts', 'nbMemories', 'nbScroll', 'btnNbClose',
 'helpModal', 'btnHelpClose', 'btnGoTitle', 'toast'].forEach((id) => { dom[id] = $(id); });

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
  function tone(freq, dur, type = 'square', vol = 0.3, delay = 0, slideTo) {
    if (!enabled) return;
    const c = ensure(); if (!c) return;
    try {
      const t0 = c.currentTime + delay;
      const o = c.createOscillator();
      const gn = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.linearRampToValueAtTime(slideTo, t0 + dur);
      gn.gain.setValueAtTime(0.0001, t0);
      gn.gain.linearRampToValueAtTime(vol, t0 + 0.008);
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(gn); gn.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) {}
  }
  return {
    ensure,
    available() { return !!(window.AudioContext || window.webkitAudioContext); },
    get enabled() { return enabled; },
    setEnabled(v) {
      enabled = !!v;
      if (enabled) ensure();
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
    ending() { [392, 494, 587, 784, 988].forEach((f, i) => tone(f, 0.5, 'triangle', 0.18, i * 0.16)); }
  };
})();

/* ============================================================
   게임 상태 · 루프 변수
   ============================================================ */
let mode = 'title';               // title | play | ending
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
let ugoStatusIdx = 0, ugoStatusT = 0;
const UGO_STATUS = ['ㅇㅇ', '...', '열정'];

let titleBg = null, endingBg = null;
let titleCtx = null, endingCtx = null, playCtx = null;

buildMapCanvas();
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
    if (!dlgActive) openNotebook();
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

  dom.touchNotebook.addEventListener('click', (e) => { e.preventDefault(); e.currentTarget.blur(); if (!dlgActive) openNotebook(); });
  dom.touchNotebook.addEventListener('pointerdown', (e) => e.preventDefault());
}
function bindClick(el, fn) {
  el.addEventListener('click', (e) => { e.preventDefault(); try { e.currentTarget.blur(); } catch (err) {} fn(e); });
}

/* ============================================================
   이동 · 충돌 · 상호작용
   ============================================================ */
function isSolidTile(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
  return SOLID_TILES.has(GRID[ty][tx]);
}
function canStand(x, y) {
  const l = x - 5, r = x + 5, t = y - 8, b = y;
  for (let ty = Math.floor(t / TILE); ty <= Math.floor((b - 0.01) / TILE); ty++) {
    for (let tx = Math.floor(l / TILE); tx <= Math.floor((r - 0.01) / TILE); tx++) {
      if (isSolidTile(tx, ty)) return false;
    }
  }
  for (const e of ENTITIES) {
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
  for (const e of ENTITIES) {
    if (e.kind !== 'member' && e.kind !== 'object') continue;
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
    const it = ITEMS[itemId];
    return { name: it.kind === '기념품' ? '기념품 획득' : '추억 기록', color: '#ffd447' };
  }
  if (MEMBERS[who]) return { name: MEMBERS[who].name, color: MEMBERS[who].accent };
  return { name: who, color: '#f4ead2' };
}

function drawPortrait(who, itemId) {
  const cv = dom.portrait, g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  if (who === 'item') {
    const icon = ICONS[ITEMS[itemId].icon];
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
  if (!on) {
    dom.dlgText.textContent = '';
    dom.dlgChoices.innerHTML = '';
    dom.dlgChoices.hidden = true;
    dom.dlgNext.hidden = true;
    choiceActive = false;
    dlg = null;
  }
}

function displayLine(beat) {
  setDialogueVisible(true);
  const info = speakerInfo(beat.who, beat.itemId);
  dom.dlgName.textContent = info.name;
  dom.dlgName.style.color = beat.who === 'ugo' ? '#fff1f7' : (info.color === '#f4e6c8' ? '#ffe9c4' : info.color);
  // 배지
  if (beat.who === 'item') {
    dom.dlgBadge.hidden = false;
    dom.dlgBadge.textContent = ITEMS[beat.itemId].name;
  } else if (beat.who === 'ugo') {
    dom.dlgBadge.hidden = false;
    dom.dlgBadge.textContent = '안대: ' + UGO_STATUS[ugoStatusIdx];
  } else {
    dom.dlgBadge.hidden = true;
    dom.dlgBadge.textContent = '';
  }
  drawPortrait(beat.who, beat.itemId);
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
    const it = ITEMS[id];
    const isNew = !state.items[id];
    state.items[id] = true;
    if (isNew) {
      Sound.item();
      showToast((it.kind === '기념품' ? '기념품 획득' : '추억 기록') + ' · ' + it.name);
    }
    updateHud();
    writeSave(); saveExists = true;
    displayLine({ who: 'item', itemId: id, text: it.desc });
    return;
  }
  if (beat.choice) {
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
  dom.chipItems.innerHTML = `<span class="chip-label">추억 </span><b>${ic}</b>/10`;
  if (currentZone) dom.hudZone.textContent = ZONES[currentZone].short;
  updateIdle();
  // 수첩 열려 있으면 갱신
  if (modalOpen === 'notebook') renderNotebook();
}
function updateIdle() {
  const touch = isTouchUI();
  dom.idleKeys.textContent = touch
    ? '십자패드 이동 · A 조사/대화 · 수첩 버튼'
    : '방향키/WASD 이동 · Space 조사 · Tab 수첩';
  const mc = memberMetCount();
  let txt;
  if (mc >= 5 && !state.endingSeen) {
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
function renderNotebook() {
  const total = itemCount();
  dom.nbCount.textContent = `${total} / 10`;
  dom.nbGiftCount.textContent = `${GIFT_IDS.filter(hasItem).length}/5`;
  dom.nbMemCount.textContent = `${MEMORY_IDS.filter(hasItem).length}/5`;
  dom.nbGifts.innerHTML = '';
  GIFT_IDS.forEach((id) => dom.nbGifts.appendChild(buildNotebookItem(id)));
  dom.nbMemories.innerHTML = '';
  MEMORY_IDS.forEach((id) => dom.nbMemories.appendChild(buildNotebookItem(id)));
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
  if (modalOpen) return;
  clearHeldDirs();
  modalOpen = 'notebook';
  renderNotebook();
  dom.notebookModal.hidden = false;
  dom.nbScroll.scrollTop = 0;
  Sound.open();
}
function openHelp() {
  if (modalOpen) return;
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
   타이틀 · 플레이 · 엔딩 전환
   ============================================================ */
function snapCamera() {
  camX = Math.max(0, Math.min(MAP_PX_W - VIEW_W, player.x - VIEW_W / 2));
  camY = Math.max(0, Math.min(MAP_PX_H - VIEW_H, player.y - VIEW_H / 2));
}
function enterPlay() {
  mode = 'play';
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
  modalOpen = null;
  document.body.classList.remove('playing');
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
  Sound.ending();
  updateHud();
}

const ZONES = {
  studio: { short: '음악 스튜디오', banner: '♪ 음악 스튜디오 — 오리지널 곡의 기억' },
  debate: { short: '토론실', banner: '★ 토론실 — 쫀심토론과 검은 별' },
  living: { short: '거실', banner: '📷 거실 — 신년계획 사진보드' },
  editing: { short: '편집실', banner: '▶ 편집실 — 시작과 마지막 모니터' },
  lobby: { short: '중앙 로비', banner: '중앙 로비 — 다섯 명의 이야기' }
};
function detectZone() {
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
  const showTags = mode === 'play' && !dlgActive;
  if (!showTags) {
    for (const id of MEMBER_ORDER) tagEls[id].hidden = true;
    tagEls.ugoPatch.hidden = true;
    tagEls.prompt.hidden = true;
    tagEls.guide.hidden = true;
    return;
  }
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

  // 상호작용 프롬프트
  if (target && showTags && !modalOpen) {
    const touch = isTouchUI();
    let label;
    if (target.kind === 'member') label = hasItem(target.item) ? '대화' : '말 걸기';
    else label = '조사';
    const key = (touch ? 'A' : 'Space') + ' · ' + label + ' · ' + target.id;
    if (key !== lastPromptKey) { tagEls.prompt.textContent = (touch ? 'A' : 'Space') + ' · ' + label; lastPromptKey = key; }
    const sx = Math.max(26, Math.min(VIEW_W - 26, target.x - camX));
    const topY = target.kind === 'member' ? target.y - 20 : target.y - target.spr.height;
    const sy = Math.max(16, Math.min(VIEW_H - 2, topY - 15 - camY));
    tagEls.prompt.hidden = false;
    placeTag(tagEls.prompt, sx, sy);
  } else {
    tagEls.prompt.hidden = true;
    lastPromptKey = '';
  }

  // 마지막 모니터 안내 (모니터 앞에 서서 프롬프트가 뜨면 안내는 숨김)
  const unlocked = allMembersMet() && !state.endingSeen && !(target && target.id === 'obj_monitor');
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

function renderPlay() {
  const g = playCtx;
  g.imageSmoothingEnabled = false;
  const cxi = Math.round(camX), cyi = Math.round(camY);
  g.fillStyle = '#120f20'; g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.drawImage(mapCanvas, cxi, cyi, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);

  // 깊이 정렬
  const list = [];
  for (const e of ENTITIES) if (e.kind === 'member' || e.spr) list.push(e);
  list.push({ isPlayer: true, y: player.y });
  list.sort((a, b) => a.y - b.y);

  for (const d of list) {
    if (d.isPlayer) {
      // 에구는 16x20 캔버스의 아래 2줄이 여백이라(y=17이 발끝) 다른 멤버와 같은 지면선에 닿게 2px 올려 그리고,
      // 걷기 프레임 1에서는 몸통이 1px 통통 튀어 오른다.
      const hop = (player.moving && player.frame === 1) ? 1 : 0;
      const sx = Math.round(player.x - 8 - cxi), sy = Math.round(player.y - 18 - cyi);
      const fr = CHAR.player.frames[player.dir][player.frame];
      drawShadow(g, sx + 8, sy + 17);
      g.drawImage(fr, sx, sy - hop);
      continue;
    }
    if (d.kind === 'member') {
      const ch = CHAR[d.memberId];
      const fr = ch.frames[d.dir] ? ch.frames[d.dir][0] : ch.frames.down[0];
      const fx = Math.round(d.x - 8 - cxi), fy = Math.round(d.y - 20 - cyi);
      if (fx > VIEW_W || fx + 16 < 0 || fy > VIEW_H || fy + 20 < 0) continue;
      drawShadow(g, fx + 8, fy + 19);
      g.drawImage(fr, fx, fy);
      continue;
    }
    const sx = Math.round(d.x - d.spr.width / 2 - cxi);
    const sy = Math.round(d.y - d.spr.height - cyi);
    if (sx > VIEW_W || sx + d.spr.width < 0 || sy > VIEW_H || sy + d.spr.height < 0) continue;
    g.drawImage(d.spr, sx, sy);
  }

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

  // 공기 중 미세 먼지 (담백하게)
  for (const p of DUST) {
    const dx = (p.x + Math.sin(timeAcc * 0.5 + p.ph) * 8 + 320) % 320;
    const dy = (p.y - timeAcc * p.sp * 2 + 180 * 4) % 180;
    g.fillStyle = 'rgba(255,232,180,0.30)';
    g.fillRect(Math.round(dx), Math.round(dy), 1, 1);
  }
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

  if (modalOpen) { currentTarget = null; updateTags(null); return; }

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
  for (const e of ENTITIES) {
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
  bindClick(dom.btnNotebook, () => { if (mode === 'play' && dlgActive) return; openNotebook(); });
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
    entities() { return ENTITIES.map((e) => ({ id: e.id, kind: e.kind, x: e.x, y: e.y, ia: e.ia })); },
    teleport(x, y, dir) { player.x = x; player.y = y; if (dir) player.dir = dir; snapCamera(); },
    isSolidTile(tx, ty) { return isSolidTile(tx, ty); },
    clickTitleContinue() { return !dom.btnContinue.hidden; }
  };

  // 디버그: 스프라이트 시트 (?sheet=1)
  if (/[?&]sheet/.test(location.search)) { renderDebugSheet(); return; }

  refreshTitleButtons();
  dom.titleScreen.hidden = false;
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
  for (const id of ['player', 'ugo', 'hayate', 'spoon', 'palchil', 'hayan']) {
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
  for (const id of ['player', 'ugo', 'hayate', 'spoon', 'palchil', 'hayan']) {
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
