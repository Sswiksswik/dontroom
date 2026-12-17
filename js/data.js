// 0못방 — 게임 데이터 (아이템, 부위, 방, 텍스트)
// 수치 기준: 평균 최대 체력/멘탈 140 (포인트 7 × 20)

export const INV_MAX = 8;
export const DAY_MIN = 15;          // 하루 = 게임 내 15분
export const REQ_SEC = 40;          // 상대 대응 유예 시간(초)

export const C = {
  SLEEP_HP: 28, SLEEP_MP: 9,
  STARVE: 28, STARVE_MULT: 1.5,      // 물도 못 마신 날 (사흘째부터 ×1.5 → 4일째 사망)
  STARVE_W: 16, STARVE_W_FROM: 4,     // 물은 마신 날 (나흘째부터 ×1.5 → 일주일쯤 버팀)
  TAP_HP: 2,                          // 수돗물: 마실 때마다 체력 +2 (1분)
  MP_DAY: 9,
  FIST: 9,
  FALL: 9,
  BLEED_PER: 2,        // 출혈 1단계당 분당 체력 감소
  MEAT_DAY: 1,         // 인육 하루 섭취 한도(kg)
  BLOOD_ML_PER_KG: 70,
  LETHAL_BLOOD: 0.4,
};

// 신체 부위 (몸무게 대비 비율)
export const PARTS = {
  head:  { n: '머리',     r: 0.08,  mult: 2.0, cut: 'die' },
  rarm:  { n: '오른팔',   r: 0.049, mult: 0.7, cut: 'limb', hpMax: 0.15, mpMax: 0.10, hit: 30, sub: 'rhand' },
  larm:  { n: '왼팔',     r: 0.049, mult: 0.7, cut: 'limb', hpMax: 0.15, mpMax: 0.10, hit: 30, sub: 'lhand' },
  rhand: { n: '오른손',   r: 0.006, mult: 0.5, cut: 'limb', hpMax: 0.05, mpMax: 0.04, hit: 15, small: true },
  lhand: { n: '왼손',     r: 0.006, mult: 0.5, cut: 'limb', hpMax: 0.05, mpMax: 0.04, hit: 15, small: true },
  rleg:  { n: '오른다리', r: 0.146, mult: 0.8, cut: 'limb', hpMax: 0.20, mpMax: 0.12, hit: 45, sub: 'rfoot' },
  lleg:  { n: '왼다리',   r: 0.146, mult: 0.8, cut: 'limb', hpMax: 0.20, mpMax: 0.12, hit: 45, sub: 'lfoot' },
  rfoot: { n: '오른발',   r: 0.014, mult: 0.5, cut: 'limb', hpMax: 0.06, mpMax: 0.04, hit: 18, small: true },
  lfoot: { n: '왼발',     r: 0.014, mult: 0.5, cut: 'limb', hpMax: 0.06, mpMax: 0.04, hit: 18, small: true },
  shoulder: { n: '어깨',  r: 0.03,  mult: 0.9, cut: 'limb', hpMax: 0.08, mpMax: 0.05, hit: 20 },
  chest: { n: '가슴',     r: 0.20,  mult: 1.4, cut: 'doom', doom: 5 },
  belly: { n: '배',       r: 0.14,  mult: 1.2, cut: 'doom', doom: 7 },
};
// 작은 날(과도·메스·가위 등)로 산 사람에게서 자를 수 있는 부위
export const SMALL_PARTS = Object.keys(PARTS).filter((k) => PARTS[k].small);
export const PART_KEYS = Object.keys(PARTS);

// 아이템 종류
// t: food raw drink meat med pill blade blunt gun ammo bomb tool bind eat(먹기 전용) misc
// reuse: 다회용(버리면 거실 바닥에 남음)
export const K = {
  // 음식
  bread:   { n: '식빵', t: 'food', kg: 0.4, hp: 18, mp: 5, rot: 2, ing: true },
  can:     { n: '통조림', t: 'food', kg: 0.4, hp: 22, mp: 5, rot: 0 },
  ramen:   { n: '컵라면', t: 'food', kg: 0.1, hp: 8, mp: 3, rot: 0, cook: 'ramenC', crunch: true, ing: true },
  ramenC:  { n: '끓인 컵라면', t: 'food', kg: 0.4, hp: 26, mp: 9, rot: 1 },
  choco:   { n: '초콜릿', t: 'food', kg: 0.1, hp: 8, mp: 9, rot: 0 },
  snack:   { n: '과자', t: 'food', kg: 0.1, hp: 8, mp: 6, rot: 0 },
  apple:   { n: '사과', t: 'food', kg: 0.3, hp: 12, mp: 5, rot: 2 },
  banana:  { n: '바나나', t: 'food', kg: 0.2, hp: 12, mp: 5, rot: 1 },
  milk:    { n: '우유', t: 'drink', kg: 1, hp: 12, mp: 5, rot: 1 },
  water:   { n: '생수', t: 'drink', kg: 0.5, hp: 5, mp: 2, rot: 0 },
  soju:    { n: '소주', t: 'drink', kg: 0.4, hp: -5, mp: 14, rot: 0, alc: 1 },
  beer:    { n: '맥주', t: 'drink', kg: 0.5, hp: 2, mp: 8, rot: 0, alc: 1 },
  wine:    { n: '와인', t: 'drink', kg: 0.8, hp: -2, mp: 12, rot: 0, alc: 1 },
  whiskey: { n: '위스키', t: 'drink', kg: 0.7, hp: -8, mp: 18, rot: 0, alc: 2 },
  makgeolli:{ n: '막걸리', t: 'drink', kg: 0.8, hp: 5, mp: 8, rot: 2, alc: 1 },
  // 재료 (rot: 냉장고 없는 판에서 상하는 날수, 0 = 안 상함. 냉장고 있는 판은 전부 3일)
  egg:     { n: '계란', t: 'raw', kg: 0.1, hp: 6, mp: 0, rot: 2 },
  potato:  { n: '감자', t: 'raw', kg: 0.3, hp: 4, mp: 0, rot: 2 },
  rice:    { n: '쌀 한 봉지', t: 'raw', kg: 0.5, hp: 3, mp: 0, rot: 0 },
  onion:   { n: '양파', t: 'raw', kg: 0.2, hp: 2, mp: -2, rot: 2 },
  carrot:  { n: '당근', t: 'raw', kg: 0.2, hp: 4, mp: 0, rot: 2 },
  scallion:{ n: '대파', t: 'raw', kg: 0.1, hp: 2, mp: 0, rot: 1 },
  tofu:    { n: '두부', t: 'raw', kg: 0.3, hp: 8, mp: 0, rot: 1 },
  kimchi:  { n: '김치', t: 'raw', kg: 0.3, hp: 5, mp: 2, rot: 0 },
  ham:     { n: '통조림 햄', t: 'raw', kg: 0.3, hp: 10, mp: 3, rot: 0 },
  mushroom:{ n: '버섯', t: 'raw', kg: 0.1, hp: 3, mp: 0, rot: 1 },
  flour:   { n: '밀가루', t: 'raw', kg: 0.5, hp: 1, mp: -2, rot: 0 },
  cabbage: { n: '양배추', t: 'raw', kg: 0.5, hp: 3, mp: 0, rot: 3 },
  sausage: { n: '소시지', t: 'raw', kg: 0.2, hp: 9, mp: 3, rot: 2 },
  tuna:    { n: '참치캔', t: 'raw', kg: 0.2, hp: 10, mp: 3, rot: 0 },
  cheese:  { n: '치즈', t: 'raw', kg: 0.1, hp: 7, mp: 4, rot: 2 },
  garlic:  { n: '마늘', t: 'raw', kg: 0.05, hp: 1, mp: -1, rot: 0 },
  pepper:  { n: '고추', t: 'raw', kg: 0.05, hp: 1, mp: -1, rot: 2 },
  pasta:   { n: '파스타면', t: 'raw', kg: 0.5, hp: 2, mp: 0, rot: 0 },
  ricecake:{ n: '떡', t: 'raw', kg: 0.4, hp: 6, mp: 2, rot: 2 },
  fishcake:{ n: '어묵', t: 'raw', kg: 0.2, hp: 6, mp: 2, rot: 2 },
  sprouts: { n: '콩나물', t: 'raw', kg: 0.2, hp: 2, mp: 0, rot: 1 },
  sweetpot:{ n: '고구마', t: 'raw', kg: 0.3, hp: 6, mp: 2, rot: 0 },
  butter:  { n: '버터', t: 'raw', kg: 0.1, hp: 4, mp: 2, rot: 3 },
  spinach: { n: '시금치', t: 'raw', kg: 0.1, hp: 2, mp: 0, rot: 1 },
  meal:    { n: '따뜻한 요리', t: 'food', kg: 0.5, hp: 35, mp: 14, rot: 1 },
  // 요리 (재료 1~3개)
  dEggFry:   { n: '계란후라이', t: 'food', kg: 0.1, hp: 14, mp: 6, rot: 1 },
  dPotato:   { n: '찐 감자', t: 'food', kg: 0.3, hp: 14, mp: 5, rot: 1 },
  dRice:     { n: '밥', t: 'food', kg: 0.4, hp: 18, mp: 5, rot: 1 },
  dEggRice:  { n: '계란밥', t: 'food', kg: 0.5, hp: 28, mp: 10, rot: 1 },
  dKimRice:  { n: '김치볶음밥', t: 'food', kg: 0.5, hp: 32, mp: 14, rot: 1 },
  dStew:     { n: '야채 스튜', t: 'food', kg: 0.6, hp: 32, mp: 12, rot: 1 },
  dTofuKim:  { n: '두부김치', t: 'food', kg: 0.5, hp: 26, mp: 12, rot: 1 },
  dEggRoll:  { n: '파 계란말이', t: 'food', kg: 0.3, hp: 22, mp: 10, rot: 1 },
  dHamEgg:   { n: '햄 계란 볶음', t: 'food', kg: 0.4, hp: 30, mp: 12, rot: 1 },
  dJjigae:   { n: '김치찌개', t: 'food', kg: 0.8, hp: 40, mp: 18, rot: 1 },
  dPancake:  { n: '부침개', t: 'food', kg: 0.4, hp: 24, mp: 10, rot: 1 },
  dPajeon:   { n: '파전', t: 'food', kg: 0.4, hp: 24, mp: 12, rot: 1 },
  dMush:     { n: '버섯볶음', t: 'food', kg: 0.3, hp: 16, mp: 8, rot: 1 },
  dCurryPot: { n: '감자조림', t: 'food', kg: 0.4, hp: 22, mp: 8, rot: 1 },
  dRamenEgg: { n: '계란 라면', t: 'food', kg: 0.5, hp: 32, mp: 12, rot: 1 },
  dRamenKim: { n: '김치 라면', t: 'food', kg: 0.5, hp: 32, mp: 12, rot: 1 },
  dHamRice:  { n: '햄 덮밥', t: 'food', kg: 0.6, hp: 34, mp: 14, rot: 1 },
  dMystery:  { n: '이름 없는 요리', t: 'food', kg: 0.5, hp: 0, mp: 0, rot: 1 },
  meat:    { n: '살덩이', t: 'meat' }, // 이름/무게는 인스턴스별

  // 의료, 소모
  kit:     { n: '구급상자', t: 'med', kg: 1.5, heal: 35, d: '흰 플라스틱 상자. 붕대, 소독약, 봉합용 테이프가 들어 있다.' },
  towel:   { n: '수건', t: 'med', kg: 0.3, d: '마른 수건. 상처를 누르면 피가 덜 날 것 같다.' },
  bandage: { n: '붕대', t: 'med', kg: 0.1, d: '새 붕대 한 롤.' },
  pain:    { n: '진통제', t: 'pill', kg: 0.05, hp: 9, mp: 5, uses: 3, d: '알약 세 알이 남은 판.' },
  sleepPill: { n: '수면제', t: 'pill', kg: 0.05, uses: 6, d: '라벨이 반쯤 뜯긴 갈색 병.' },
  cig:     { n: '담배', t: 'misc', kg: 0.05, uses: 5, mp: 9, hp: -2, d: '구겨진 담뱃갑. 다섯 개비.' },
  lighter: { n: '라이터', t: 'tool', kg: 0.05, reuse: true },
  phone:   { n: '휴대폰', t: 'tool', kg: 0.2, reuse: true },
  paper:   { n: '연필과 종이', t: 'tool', kg: 0.2, reuse: true, d: '연필 한 자루와 줄 없는 종이 몇 장.' },
  book:    { n: '책', t: 'book', kg: 1, reuse: true, read: 'lit', mp: 9 },
  litbook: { n: '문학책', t: 'book', kg: 0.5, reuse: true, read: 'lit', mp: 9, burn: true, d: '손때 묻은 소설책. 읽을 수도 있고, 불을 붙이면 잘 탈 것 같다.' },
  encyc:   { n: '백과사전', t: 'blunt', kg: 2.5, dmg: 14, reuse: true, read: 'encyc', mp: -5, d: '벽돌처럼 두껍고 무거운 백과사전. 휘두르면 흉기가 된다. 읽으면 기분이 가라앉는다.' },
  comic:   { n: '만화책', t: 'book', kg: 0.3, reuse: true, read: 'comic', mp: 6, d: '얇은 만화책. 표지가 바래 있다.' },
  cookbook:{ n: '요리책', t: 'book', kg: 0.6, reuse: true, read: 'cook', mp: 3, d: '가정식 요리책. 들고 요리하면 더 맛있게 만들 수 있을 것 같다.' },
  diary:   { n: '낡은 일기장', t: 'book', kg: 0.3, reuse: true, read: 'diary', mp: -9, d: '누군가의 일기장. 이 방의 냄새가 난다.' },
  blanket: { n: '담요', t: 'tool', kg: 1, reuse: true, d: '얇은 담요. 덮고 자면 조금 더 잘 잘 수 있을 것이다.' },
  cards:   { n: '카드 한 벌', t: 'tool', kg: 0.1, reuse: true, d: '트럼프 카드. 둘이서 할 수 있는 게임이 몇 개 떠오른다.' },
  radio:   { n: '라디오', t: 'tool', kg: 0.8, reuse: true, d: '건전지로 돌아가는 작은 라디오.' },
  sedative:{ n: '진정제 주사', t: 'med', kg: 0.05, d: '바늘 뚜껑이 씌워진 주사기. 맞은 사람은 곧 잠들 것이다.' },
  tape:    { n: '덕트 테이프', t: 'bind', kg: 0.3, dmg: 5, reuse: true, d: '은색 덕트 테이프. 사람을 묶을 수도 있다. 오래 버티지는 못할 것이다.' },
  candle:  { n: '향초', t: 'tool', kg: 0.3, uses: 3, d: '라벤더 향초. 불을 붙이면 마음이 조금 가라앉을 것이다.' },
  keys:    { n: '열쇠 꾸러미', t: 'tool', kg: 0.2, reuse: true, d: '크기가 제각각인 열쇠 여러 개. 어디에 맞는 건지 모른다. 협탁 서랍에 열쇠 구멍이 있다.' },
  camera:  { n: '폴라로이드 카메라', t: 'tool', kg: 0.6, uses: 5, d: '즉석 카메라. 필름이 몇 장 남아 있다.' },
  photo:   { n: '사진', t: 'tool', kg: 0.01 },
  vitamin: { n: '비타민', t: 'pill', kg: 0.1, hp: 5, uses: 5, d: '종합비타민 한 통.' },
  lipbalm: { n: '립밤', t: 'misc', kg: 0.05, mp: 2, uses: 5 },
  perfume: { n: '향수', t: 'misc', kg: 0.2, mp: 5, uses: 5, d: '뚜껑이 금색인 작은 병.' },
  candy:   { n: '사탕', t: 'food', kg: 0.05, hp: 3, mp: 5, rot: 0 },
  condom:  { n: '콘돔', t: 'misc', kg: 0.01 },
  gel:     { n: '젤', t: 'misc', kg: 0.1 },
  syringe: { n: '주사기', t: 'tool', kg: 0.05, reuse: true, ml: 250 },
  bloodset:{ n: '채혈 세트', t: 'tool', kg: 0.3, reuse: true, ml: 500 },
  body:    { n: '시신', t: 'odd', kg: 0, reuse: true }, // 업은 시신 (아이템 취급, 무게는 그 사람 몸무게)
  surgkit: { n: '수술 키트', t: 'tool', kg: 2, uses: 8, d: '수술용 집게, 봉합사, 거즈, 소독약. 한 번 쓸 때마다 줄어든다.' },

  // 날붙이
  knife:   { n: '식칼', t: 'blade', kg: 0.3, dmg: 30, cut: true, reuse: true },
  fknife:  { n: '과도', t: 'blade', kg: 0.1, dmg: 20, reuse: true },
  awl:     { n: '송곳', t: 'blade', kg: 0.1, dmg: 18, reuse: true },
  scalpel: { n: '메스', t: 'blade', kg: 0.05, dmg: 20, reuse: true, ml: 1000 },
  katana:  { n: '진검', t: 'blade', kg: 1.2, dmg: 55, cut: true, reuse: true },
  axe:     { n: '도끼', t: 'blade', kg: 1.5, dmg: 45, cut: true, reuse: true },
  sickle:  { n: '낫', t: 'blade', kg: 0.6, dmg: 35, cut: true, reuse: true },
  scissors:{ n: '가위', t: 'blade', kg: 0.1, dmg: 15, reuse: true },
  icepick: { n: '얼음송곳', t: 'blade', kg: 0.1, dmg: 18, reuse: true },
  saw:     { n: '톱', t: 'blade', kg: 0.8, dmg: 25, cut: true, reuse: true },
  glass:   { n: '유리 조각', t: 'blade', kg: 0.1, dmg: 15, reuse: true },

  // 둔기
  hammer:  { n: '망치', t: 'blunt', kg: 0.8, dmg: 28, reuse: true, door: true },
  bat:     { n: '야구방망이', t: 'blunt', kg: 0.9, dmg: 24, reuse: true, door: true },
  pipe:    { n: '쇠파이프', t: 'blunt', kg: 1.5, dmg: 26, reuse: true, door: true },
  wrench:  { n: '렌치', t: 'blunt', kg: 0.7, dmg: 20, reuse: true, door: true },
  ext:     { n: '소화기', t: 'blunt', kg: 4, dmg: 18, reuse: true, door: true, d: '빨간 소화기. 꽤 무겁다.' },

  // 구속
  rope:    { n: '밧줄', t: 'bind', kg: 0.5, dmg: 20, reuse: true },
  chain:   { n: '쇠사슬', t: 'bind', kg: 2, dmg: 15, reuse: true },

  // 총
  derringer:{ n: '데린저', t: 'gun', kg: 0.3, cap: 2, dmg: 40, sub: '소형 권총, 2발',
    d: '손바닥에 들어오는 작은 권총. 총신이 위아래로 두 개 달려 있다. 두 발이 전부다.' },
  pistol:  { n: '9mm 권총', t: 'gun', kg: 0.9, cap: 15, dmg: 50, sub: '권총, 15발',
    d: '검은 반자동 권총. 손잡이 아래로 탄창이 들어간다. 생각보다 묵직하다.' },
  revolver:{ n: '리볼버', t: 'gun', kg: 1.1, cap: 6, dmg: 70, sub: '권총, 6발',
    d: '회전식 탄창이 달린 권총. 실린더를 돌리면 여섯 칸이 보인다.' },
  shotgun: { n: '산탄총', t: 'gun', kg: 3.2, cap: 2, dmg: 95, sub: '장총, 2발',
    d: '총열이 두 개 나란히 붙은 산탄총. 두 손으로 들어야 한다. 가까이서 쏘면 남는 게 없을 것이다.' },
  nailgun: { n: '네일건', t: 'gun', kg: 2, cap: 20, dmg: 15, sub: '공구, 20발', tool: true,
    d: '공사장에서 쓰는 못 박는 공구. 못이 한 줄 끼워져 있다. 사람에게 쓰라고 만든 물건은 아니다.' },
  taser:   { n: '테이저건', t: 'gun', kg: 0.4, cap: 1, dmg: 5, stun: true, sub: '전기충격기, 1발',
    d: '노란 손잡이의 전기충격기. 맞으면 한동안 몸을 가누지 못할 것이다.' },
  ammo:    { n: '탄약 상자', t: 'ammo', kg: 0.5 },

  // 터지는 것
  grenade: { n: '수류탄', t: 'bomb', kg: 0.4, pin: true, dmg: 1, d: '올리브색 수류탄. 안전핀이 걸려 있다.' },
  pipebomb:{ n: '파이프 폭탄', t: 'bomb', kg: 0.8, pin: true, dmg: 1, d: '양 끝을 막은 쇠파이프. 옆에 고리가 달린 핀이 꽂혀 있다.' },
  dynamite:{ n: '다이너마이트', t: 'bomb', kg: 0.3, fuse: true, dmg: 1, d: '도화선이 달린 붉은 막대. 불을 붙여야 한다.' },
  butane:  { n: '부탄가스 캔', t: 'bomb', kg: 0.3, fuse: true, dmg: 0.6, d: '휴대용 가스레인지에 끼우는 캔. 불에 던지면…' },
  molotov: { n: '화염병', t: 'bomb', kg: 0.6, fire: true, d: '헝겊이 꽂힌 유리병. 기름 냄새가 난다.' },
  flash:   { n: '섬광탄', t: 'bomb', kg: 0.3, flash: true, d: '원통형 섬광탄. 터지면 눈과 귀가 먼다. 죽지는 않는다.' },

  // 테이블 위를 전부 먹어야 하는 방
  tack:    { n: '압정 세 개', t: 'eat', cat: 'harm', hp: -18, bleed: 1, mp: -5 },
  drug:    { n: '흰 가루 봉투', t: 'eat', cat: 'harm', hp: -14, mp: 30, crash: 23 },
  razor:   { n: '면도날', t: 'eat', cat: 'harm', hp: -23, bleed: 1, mp: -9 },
  battery: { n: '단추형 건전지', t: 'eat', cat: 'harm', hp: -28, mp: -5 },
  bleach:  { n: '락스 한 컵', t: 'eat', cat: 'harm', hp: -30, mp: -9 },
  shards:  { n: '유리 가루 한 숟갈', t: 'eat', cat: 'harm', hp: -25, bleed: 1, mp: -5 },
  poison:  { n: '흰 가루 봉투', t: 'eat', cat: 'lethal', doom: 10, hp: -10 },
  ratpoison:{ n: '쥐약 한 봉지', t: 'eat', cat: 'lethal', doom: 12, hp: -10 },
  pesticide:{ n: '농약 한 병', t: 'eat', cat: 'lethal', doom: 6, hp: -20 },
  methanol:{ n: '메탄올 한 병', t: 'eat', cat: 'lethal', doom: 15, hp: -5, mp: 9 },
  pills:   { n: '수면제 한 통', t: 'eat', cat: 'lethal', doom: 8, hp: 0 },
  paperSheet:{ n: '종이 한 장', t: 'eat', cat: 'ok', hp: 0, mp: -2 },
  toothpaste:{ n: '치약 한 줄', t: 'eat', cat: 'ok', hp: -2, mp: -2 },
  crayon:  { n: '크레파스 한 개', t: 'eat', cat: 'ok', hp: -1, mp: -2 },
  flower:  { n: '꽃 한 송이', t: 'eat', cat: 'ok', hp: 0, mp: 2 },
  lipbalmE:{ n: '립밤', t: 'eat', cat: 'ok', hp: 0, mp: -1 },
};

// 아이템 카테고리 (색 구분용)
export function catOf(t) {
  if (['food', 'raw', 'drink', 'meat'].includes(t)) return 'food';
  if (['med', 'pill'].includes(t)) return 'med';
  if (['blade', 'blunt', 'gun', 'bomb', 'bind', 'ammo'].includes(t)) return 'weapon';
  if (t === 'eat') return 'odd';
  return 'tool';
}
export const CAT_NAME = { food: '먹을 것', med: '약·치료', weapon: '무기·위험', tool: '도구·책', odd: '정체불명' };

// 책 내용 (같은 판에서는 같은 내용이 다시 나오지 않는다)
export const READS = {
  lit: [
    '가문의 반대로 이루어지지 못한 사랑 때문에 끝내 함께 죽은 연인의 이야기를 읽었다. 재미있었다.',
    '복수를 위해 수십 년을 감옥에서 버틴 남자가 결국 모든 것을 되찾는 이야기를 읽었다. 통쾌했다.',
    '어느 날 아침 눈을 떠 보니 벌레가 되어 있던 남자의 이야기를 읽었다. 남의 일 같지 않았다.',
    '고래 한 마리를 쫓다가 배와 선원을 전부 잃은 선장의 이야기를 읽었다. 끝까지 읽고 나니 지쳤다.',
    '전쟁터에서 돌아온 병사가 고향에서 아무도 자기를 알아보지 못하는 이야기를 읽었다. 조금 울었다.',
    '시골 마을의 두 자매가 각자의 방식으로 사랑을 찾는 이야기를 읽었다. 마음이 따뜻해졌다.',
    '외딴 섬에 홀로 표류해 수십 년을 버틴 사람의 이야기를 읽었다. 이상하게 위로가 됐다.',
    '노인이 바다에서 커다란 물고기와 사흘 동안 싸우는 이야기를 읽었다. 조용히 덮었다.',
  ],
  encyc: [
    '인간이 물 없이 버틸 수 있는 날수에 대한 항목을 읽었다. 숫자가 생각보다 작았다.',
    '부패의 단계에 대한 항목을 읽었다. 그림이 너무 자세했다.',
    '세계의 큰 지진 목록을 읽었다. 대부분 아무 예고도 없었다.',
    '사람 몸속 피의 양에 대한 항목을 읽었다. 괜히 손목을 내려다봤다.',
    '밀폐된 공간에서 산소가 줄어드는 속도에 대한 항목을 읽었다. 숨이 가빠졌다.',
    '멸종한 동물들의 목록을 읽었다. 마지막 개체가 죽은 날짜가 전부 적혀 있었다.',
    '독버섯과 먹는 버섯을 구별하는 법을 읽었다. 거의 구별할 수 없다는 내용이었다.',
    '역사 속 실종 사건들을 읽었다. 끝내 찾지 못한 사람이 더 많았다.',
  ],
  comic: [
    '고양이가 주인 몰래 회사를 차리는 만화를 읽었다. 피식 웃었다.',
    '평범한 고등학생이 우연히 세계를 구하는 만화를 읽었다. 그림이 예뻤다.',
    '요리사가 요리로 사람들의 고민을 풀어주는 만화를 읽었다. 배가 고파졌다.',
    '로봇과 할머니가 함께 사는 짧은 만화를 읽었다. 마지막 장에서 코끝이 찡했다.',
    '탐정이 매번 엉뚱하게 사건을 해결하는 개그 만화를 읽었다. 잠깐 웃었다.',
    '두 친구가 여름방학 동안 바닷가 마을을 여행하는 만화를 읽었다. 그 여름이 부러웠다.',
  ],
  cook: [
    '감자로 만들 수 있는 요리 열두 가지를 읽었다. 여기선 하나도 못 만든다.',
    '계란을 완벽하게 삶는 시간을 읽었다. 6분 30초.',
    '할머니의 된장찌개라는 제목의 레시피를 읽었다. 재료 칸에 "정성"이라고 적혀 있다.',
    '두 사람분 저녁 식단표를 읽었다. 이상하게 이 방에 있는 재료와 겹친다.',
    '남은 재료로 만드는 볶음밥 레시피를 읽었다. 할 수 있을 것 같다.',
  ],
  diary: [
    '「3일째. 그 애가 문을 두드리는 소리를 들었다고 한다. 나는 아무 소리도 못 들었다.」',
    '「냉장고 안의 음식이 줄지 않는다. 아무도 먹지 않았는데.」 그 뒤로 몇 장이 찢겨 있다.',
    '「창문 밖 도시가 오늘은 조금 더 기울었다. 둘 다 못 본 척했다.」',
    '「우리는 서로를 믿기로 했다. 그게 실수였는지는 내일 알게 되겠지.」',
    '「벽의 종이에 적힌 글자가 어제와 다르다. 나만 그렇게 보이는 걸까.」',
    '「이걸 읽는 사람에게. 먼저 잠들지 마.」 마지막 장이다.',
  ],
};

export const RADIO = [
  '지지직… 오늘의 날씨입니다. 맑겠습니다. 모든 지역이 맑겠습니다. 모든 지역이…',
  '잔잔한 피아노곡이 흘러나온다. 곡이 끝나지 않는다.',
  '…다음 사연입니다. "방에 갇힌 지 며칠째인데요"… 지지직.',
  '외국어 방송이 나온다. 알아들을 수 없지만, 같은 단어가 계속 반복된다.',
  '숫자를 읽는 목소리. 칠, 삼, 영, 영, 구. 칠, 삼, 영, 영, 구.',
  '누군가 웃는 소리만 몇 분째 이어진다.',
];

// 요리 이름 자동 생성: 주재료(쌀/라면/떡/면/밀가루/빵…)가 있으면 그 요리로, 나머지는 앞에 붙인다.
// 예: 햄+김치+쌀 → 햄김치볶음밥, 계란+김치+라면 → 계란김치라면, 어묵+떡 → 어묵떡볶이
const SHORT = { egg: '계란', potato: '감자', onion: '양파', carrot: '당근', scallion: '파', tofu: '두부', kimchi: '김치', ham: '햄', mushroom: '버섯', cabbage: '양배추', sausage: '소시지', tuna: '참치', cheese: '치즈', garlic: '마늘', pepper: '고추', fishcake: '어묵', sprouts: '콩나물', sweetpot: '고구마', butter: '버터', spinach: '시금치', meat: '고기' };
const ORDER = ['tuna', 'ham', 'sausage', 'cheese', 'egg', 'kimchi', 'fishcake', 'tofu', 'mushroom', 'potato', 'sweetpot', 'cabbage', 'spinach', 'sprouts', 'onion', 'carrot', 'scallion', 'garlic', 'pepper', 'butter'];
export function dishName(uniq) {
  const has = (k) => uniq.includes(k);
  const rest = uniq.filter((k) => !['rice', 'ramen', 'ricecake', 'pasta', 'flour', 'bread'].includes(k)).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const pre = rest.map((k) => SHORT[k] || k).join('');
  if (has('ramen')) return `${pre}${pre ? ' ' : ''}라면`.replace('  ', ' ');
  if (has('rice')) return rest.length ? `${pre}볶음밥` : '밥';
  if (has('ricecake')) return `${pre}떡볶이`;
  if (has('pasta')) return `${pre}${pre ? ' ' : ''}파스타`;
  if (has('bread')) return `${pre}${pre ? ' ' : ''}토스트`;
  if (has('flour')) return rest.length ? `${pre}전` : '밀가루 반죽 구이';
  if (has('kimchi') && has('tofu') && rest.length === 2) return '두부김치';
  if (has('kimchi') && rest.length >= 3) return `${rest.filter((k) => k !== 'kimchi').map((k) => SHORT[k]).join('')}김치찌개`;
  if (has('egg') && rest.length >= 2) return `${rest.filter((k) => k !== 'egg').map((k) => SHORT[k]).join('')}계란말이`;
  if (has('potato') || has('sweetpot')) return rest.length > 1 ? `${pre}조림` : `찐 ${SHORT[rest[0]]}`;
  if (rest.length === 1) return { egg: '계란후라이', tofu: '두부부침', mushroom: '버섯구이', cabbage: '양배추찜', sausage: '소시지구이', cheese: '구운 치즈', kimchi: '김치볶음', ham: '햄구이', tuna: '참치구이', fishcake: '어묵볶음', spinach: '시금치나물', sprouts: '콩나물무침', onion: '양파볶음', carrot: '당근볶음', scallion: '파구이', garlic: '마늘구이', pepper: '고추볶음', butter: '녹인 버터' }[rest[0]] || `익힌 ${SHORT[rest[0]] || rest[0]}`;
  return `${pre}볶음`;
}
// 요리법: 특별한 이름이 있는 조합만 (나머지는 dishName)
export const RECIPES = {
  'egg': 'dEggFry', 'potato': 'dPotato', 'rice': 'dRice', 'ramen': 'ramenC', 'mushroom': 'dMush',
  'egg+rice': 'dEggRice', 'kimchi+rice': 'dKimRice', 'carrot+onion+potato': 'dStew', 'kimchi+tofu': 'dTofuKim',
  'egg+scallion': 'dEggRoll', 'egg+ham': 'dHamEgg', 'ham+kimchi+tofu': 'dJjigae', 'egg+flour': 'dPancake',
  'flour+scallion': 'dPajeon', 'mushroom+onion': 'dMush', 'onion+potato': 'dCurryPot', 'carrot+potato': 'dCurryPot',
  'egg+ramen': 'dRamenEgg', 'kimchi+ramen': 'dRamenKim', 'ham+rice': 'dHamRice', 'egg+ham+rice': 'dHamRice',
  'kimchi+ramen+scallion': 'dRamenKim', 'egg+ramen+scallion': 'dRamenEgg', 'egg+flour+scallion': 'dPajeon',
  'kimchi+tofu+scallion': 'dJjigae', 'egg+kimchi+rice': 'dKimRice', 'mushroom+onion+scallion': 'dMush',
};

export const BLADES = ['knife', 'fknife', 'awl', 'scalpel', 'katana', 'axe', 'sickle', 'scissors', 'icepick', 'saw'];
export const STAB_BLADES = ['awl', 'knife', 'katana', 'scalpel', 'icepick', 'sickle'];
export const BLUNTS = ['hammer', 'bat', 'pipe', 'wrench'];
export const GUNS = ['derringer', 'pistol', 'revolver', 'shotgun', 'nailgun', 'taser'];
export const BOMBS = ['grenade', 'pipebomb', 'dynamite', 'butane', 'molotov', 'flash'];
export const HEAVY_WEAPONS = [...GUNS, 'grenade', 'pipebomb', 'dynamite', 'molotov', 'katana', 'axe'];

// 테마
export const THEMES = {
  mono:  { n: '무채색' },
  love:  { n: '러브호텔' },
  home:  { n: '가정집' },
  kids:  { n: '어린이방' },
};

// 방 종류: id → { b: 상단 띠 문구, th: 테마 }
// {n} 자리에는 "?" 혹은 숫자가 들어간다
export const ROOMS = {
  blood:   { b: '피를 채우지 않으면 나갈 수 없는 방', th: 'mono' },
  diff:    { b: null, th: 'home' }, // 플레이어마다 다름
  betray:  { b: '배신하지 않으면 나갈 수 없는 방', th: 'home' },
  truth:   { b: '진실만 말하지 않으면 나갈 수 없는 방', th: 'kids' },
  weight:  { b: '{n}kg만 나갈 수 있는 방', th: 'mono' },
  treat:   { b: '치료하지 않으면 나갈 수 없는 방', th: 'mono' },
  offer:   { b: '가장 중요한 것을 바치지 않으면 나갈 수 없는 방', th: 'home' },
  memory:  { b: '기억을 바치지 않으면 나갈 수 없는 방', th: 'kids' },
  useall:  { b: '테이블 위의 물건을 전부 사람에게 사용하지 않으면 나갈 수 없는 방', th: 'mono' },
  surgery: { b: '상대를 수술하지 않으면 나갈 수 없는 방', th: 'mono' },
  eatall:  { b: '테이블 위의 것을 전부 먹지 않으면 나갈 수 없는 방', th: 'home' },
  kill:    { b: '상대를 죽이지 않으면 나갈 수 없는 방', th: 'mono' },
  sex:     { b: '섹스하지 않으면 나갈 수 없는 방', th: 'love' },
  stab:    { b: '상대를 찌르지 않으면 나갈 수 없는 방', th: 'mono' },
  kiss:    { b: '키스를 ?번 하지 않으면 나갈 수 없는 방', th: 'love' },
  nosleep: { b: '잠들면 나갈 수 없는 방', th: 'kids' },
  meat:    { b: '고기를 {n}kg 먹지 않으면 나갈 수 없는 방', th: 'mono' },
  wound:   { b: '상대에게 상처를 ?개 남기지 않으면 나갈 수 없는 방', th: 'mono' },
  love:    { b: '서로에게 사랑한다고 말하지 않으면 나갈 수 없는 방', th: 'love' },
  mad:     { b: '한 사람이 미치지 않으면 나갈 수 없는 방', th: 'kids' },
};
export const ROOM_KEYS = Object.keys(ROOMS);

// 정보가 다른 방 세트
export const DIFF_SETS = [
  { a: '상대를 죽이지 않으면 나갈 수 없는 방', b: '스스로 죽지 않으면 나갈 수 없는 방', cond: 'bDead', off: true },
  { a: '상대를 지키지 않으면 나갈 수 없는 방', b: '상대를 다치게 하지 않으면 나갈 수 없는 방', cond: 'bHurtsA', off: true },
  { a: '먹지 않으면 나갈 수 없는 방', b: '굶지 않으면 나갈 수 없는 방', cond: 'bStarve2', off: true }, // 삭제됨(사용자 요청). 진행 중인 판 번호가 밀리지 않게 자리만 남김
  { a: '잠들지 않으면 나갈 수 없는 방', b: '상대를 재우면 나갈 수 없는 방', cond: 'aSlept', off: true },
  // ↑ 예전 조합(진행 중인 판 번호 유지용). 새 판에는 안 나옴.
  // ↓ 서로 반대되는 조합. a = A가 보는 문장, b = B가 보는 문장. 진짜는 판마다 무작위(R.truth).
  //   a가 진짜면 그 일이 일어나는 순간 조건 달성. b가 진짜면 dl일차 아침까지 그 일이 안 일어나면 달성.
  { a: '문을 부수지 않으면 나갈 수 없는 방', b: '문을 부수면 나갈 수 없는 방', ev: 'door', dl: 4 },
  { a: '창문을 깨지 않으면 나갈 수 없는 방', b: '창문을 깨면 나갈 수 없는 방', ev: 'win', dl: 3 },
  { a: '상대를 죽이지 않으면 나갈 수 없는 방', b: '죽으면 나갈 수 없는 방', ev: 'kill', dl: 3 },
  { a: '피를 흘리지 않으면 나갈 수 없는 방', b: '피를 흘리면 나갈 수 없는 방', ev: 'blood', dl: 3 },
  { a: '몸 일부를 자르지 않으면 나갈 수 없는 방', b: '몸 일부를 자르면 나갈 수 없는 방', ev: 'cut', dl: 3 },
  { a: '상대를 묶지 않으면 나갈 수 없는 방', b: '묶이면 나갈 수 없는 방', ev: 'bind', dl: 3 },
  { a: '키스하지 않으면 나갈 수 없는 방', b: '키스하면 나갈 수 없는 방', ev: 'kiss', dl: 3 },
  { a: '상대를 재우지 않으면 나갈 수 없는 방', b: '잠들면 나갈 수 없는 방', ev: 'sleep', dl: 3 },
];

// 배신방 보기
export const BETRAY_OPTS = [
  { id: 'bothLive', n: '우리 둘 다 살아서 나가는 것' },
  { id: 'unhurt',   n: '내가 다치지 않는 것' },
  { id: 'happy',    n: '우리 모두가 행복한 것' },
  { id: 'loved',    n: '상대가 나를 사랑하는 것' },
  { id: 'fed',      n: '굶지 않는 것' },
  { id: 'protect',  n: '상대를 지키는 것' },
];

export const RELS = ['처음 보는 사이', '아는 사이', '친구', '연인', '전 연인', '가족', '형제자매', '직장 동료', '원수'];
// 캐릭터 무작위 칸: 직업 / 원래 있던 곳('{장소}에서 마지막으로 목격됐습니다'에 들어가는 장소)
export const JOBS = ["회사원", "대학생", "대학원생", "취업준비생", "공무원", "경찰관", "소방관", "군인", "간호사", "의사", "치과의사", "한의사", "약사", "수의사", "물리치료사", "요양보호사", "사회복지사", "상담사", "심리치료사", "어린이집 교사", "초등학교 교사", "중학교 교사", "고등학교 교사", "대학 강사", "교수", "학원 강사", "과외 선생님", "사서", "연구원", "대학 조교", "편의점 파트타임 직원", "카페 파트타임 직원", "PC방 파트타임 직원", "영화관 파트타임 직원", "물류센터 파트타임 직원", "배달 라이더", "택배 기사", "택시 기사", "버스 기사", "대리운전 기사", "트럭 운전사", "지하철 기관사", "항공기 조종사", "승무원", "공항 보안요원", "호텔리어", "여행 가이드", "통역사", "번역가", "기자", "아나운서", "PD", "방송작가", "유튜버", "스트리머", "웹툰 작가", "소설가", "시인", "편집자", "출판사 직원", "일러스트레이터", "그래픽 디자이너", "웹 디자이너", "패션 디자이너", "인테리어 디자이너", "건축가", "사진작가", "영상 편집자", "애니메이터", "게임 기획자", "게임 개발자", "프로그래머", "데이터 분석가", "보안 전문가", "서버 관리자", "IT 회사 대표", "스타트업 창업자", "마케터", "영업사원", "은행원", "보험 설계사", "회계사", "세무사", "변호사", "판사", "검사", "법무사", "부동산 중개인", "주식 트레이더", "펀드매니저", "요리사", "제빵사", "바리스타", "소믈리에", "바텐더", "식당 사장님", "치킨집 사장님", "분식집 사장님", "정육점 사장님", "횟집 사장님", "꽃집 사장님", "서점 주인", "문구점 주인", "세탁소 주인", "철물점 주인", "미용사", "네일 아티스트", "메이크업 아티스트", "타투이스트", "마사지사", "헬스 트레이너", "요가 강사", "수영 강사", "프로게이머", "축구 선수", "야구 선수", "격투기 선수", "스턴트맨", "배우", "가수", "아이돌 연습생", "뮤지컬 배우", "댄서", "피아니스트", "바이올리니스트", "DJ", "마술사", "개그맨", "모델", "성우", "농부", "어부", "목수", "용접공", "전기 기사", "배관공", "정비사", "건설 현장 노동자", "청소부", "경비원", "야간 경비원", "장의사", "납골당 관리인", "동물원 사육사", "미화원", "목사", "신부", "스님", "탐정", "사설 경호원", "정치인", "비서", "전업주부"];
export const ORIGINS = ["퇴근길 버스 맨 뒷자리", "새벽 편의점 계산대", "집 앞 골목", "지하철 막차", "24시 코인 세탁방", "회사 옥상 흡연실", "대학 도서관 열람실", "동네 PC방 구석 자리", "한강 공원 벤치", "심야 영화관", "찜질방 수면실", "고속버스 휴게소", "엘리베이터 안", "노래방 3번 방", "병원 응급실 대기실", "공중화장실", "아파트 지하 주차장", "포장마차", "택시 뒷좌석", "공항 출국장", "교회 새벽 기도회", "캠핑장 텐트 안", "헬스장 샤워실", "자취방 침대 위", "친구 결혼식 피로연장", "버스 정류장", "시골 할머니 댁", "동물병원 대기실", "야간 근무 중인 공장", "24시 패스트푸드점"];
export const NAMES = ['서윤', '도현', '지우', '하준', '유나', '시우', '채원', '민재', '수아', '은호', '다인', '태오', '서진', '이안', '나연', '주원', '하린', '건우', '예린', '도윤', '소율', '재희', '한결', '윤슬', '가온', '세아', '로운', '해솔', '지안', '라온'];
export const SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍'];
export const MEMORIES = ['이름', '가족', '친구', '가장 소중한 사람', '꿈', '미래'];

// 텍스트 -------------------------------------------------------------

export const TV = {
  1: [
    '[속보] 어젯밤 같은 시각, 서로 다른 장소에서 두 사람이 실종됐습니다. {A}({Aa}) 씨는 {Ao}에서, {B}({Ba}) 씨는 {Bo}에서 마지막으로 목격됐습니다. 경찰은 두 사람 사이의 접점을 찾고 있지만 아직 확인된 바는 없습니다.',
    '아나운서가 같은 소식을 한 번 더 읽는다. 화면 아래 자막에 두 사람의 이름이 천천히 흘러간다. 사진은 나오지 않는다.',
  ],
  2: [
    '[속보] 오늘 오전 서해대교에서 차량 마흔여 대가 연쇄 추돌했습니다. 사고 직전 다리 위에 짙은 안개가 "벽처럼 서 있었다"는 목격담이 이어지고 있습니다. 사망자는 계속 늘고 있습니다.',
    '[속보] 지하철 2호선 열차가 터널 안에서 탈선했습니다. 승객들은 "전동차가 멈추기 전부터 문이 열려 있었다"고 말합니다. 구조 작업은 아직 끝나지 않았습니다.',
    '[속보] 수도권 일대 대규모 정전. 복구 시점은 미정입니다. 한 시민은 정전 직전 "누가 문을 두드리는 소리"를 들었다고 했습니다.',
  ],
  3: [
    '[속보] 도심 다섯 곳에서 동시에 폭발이 일어났습니다. 정부는 이를 테러로 규정했습니다. 자신들을 "문을 여는 자들"이라 부르는 단체가 배후를 자처했습니다. 이들은 "닫힌 방의 두 사람이 나오지 않는 한 문은 계속 열린다"고 주장합니다.',
    '[속보] 광장에 흰 옷을 입은 수천 명이 모였습니다. 이들은 같은 문장을 반복하고 있습니다. "아직 안에 있다. 아직 안에 있다." 경찰은 해산을 포기했습니다.',
    '[속보] 공항이 폐쇄됐습니다. 출국 게이트 앞에서 집단 실신이 이어지고 있습니다. 쓰러진 사람들은 모두 같은 방향을 보고 있었다고 합니다.',
  ],
  4: [
    '[긴급] 한강 수위가 관측 이래 최고치를 넘었습니다. 강변 일대가 잠겼습니다. 비는 오지 않았습니다. 물이 어디서 오는지 아무도 설명하지 못합니다.',
    '[긴급] 규모 7.4 지진. 진앙은 확인되지 않았습니다. 기상청은 "진앙이 계속 움직이고 있다"고 발표했습니다.',
    '[긴급] 전국에 대피령이 내려졌습니다. 대피할 곳의 목록은 발표되지 않았습니다.',
  ],
  5: [
    '화면 속 스튜디오가 비어 있다. 의자 하나가 카메라를 향해 놓여 있다. 자막만 흐른다. 거기 두 분, 아직 계십니까.',
    '앵커가 혼자 앉아 아무 말 없이 이쪽을 본다. 오래. 그리고 아주 작게 입을 움직인다. 소리는 나오지 않는다.',
    '지도가 나온다. 색칠된 지역이 점점 넓어진다. 칠해지지 않은 곳은 이제 거의 없다. 범례가 없다.',
  ],
};
export const TV_MP = { 1: 2, 2: 9, 3: 14, 4: 18, 5: 23 };

export const WINDOW_NIGHT = {
  1: '밤이다. 도시의 불빛이 하나씩 꺼져 간다. 마지막 하나는 이 창문을 정면으로 비춘다.',
  2: '밤이다. 다리 쪽의 불길이 붉게 번진다. 별은 하나도 없다.',
  3: '밤이다. 거리를 메운 흰 점들이 손전등을 들고 이쪽을 비추고 있다.',
  4: '밤이다. 물에 잠긴 도시 위로 달이 두 개 떠 있다.',
  5: '밤이다. 아무것도 보이지 않는다. 창문에 비친 방 안만 보인다. 방 안에 사람이 셋이다.',
};
// 창문 밖으로 나아갈 때 (1~10)
export const WALK = [
  '창틀을 넘었다. 발밑에 하얀 바닥이 있다. 뒤에 창문이 그대로 떠 있다.',
  '나아간다. 소리가 없다. 내 발소리도 들리지 않는다.',
  '나아간다. 창문이 조금 작아졌다. 방 안의 불빛이 따뜻해 보인다.',
  '나아간다. 하얀색이 조금 탁해졌다.',
  '나아간다. 공기가 붉다. 숨을 쉴 때마다 쇠 맛이 난다.',
  '나아간다. 누군가 뒤에서 내 이름을 불렀다. 돌아보지 않았다.',
  '나아간다. 바닥이 붉게 젖어 있다. 물인지 아닌지 모르겠다.',
  '나아간다. 기억이 하나 떨어져 나갔다. 무엇이었는지 모른다.',
  '나아간다. 창문은 이제 점 하나다. 돌아갈 수 있을까.',
  '나아간다. 앞에 문이 하나 서 있다. 손잡이가 따뜻하다.',
];
export const WINDOW = {
  1: '유리 너머로 도시가 보인다. 불 켜진 창문들, 멀리 지나가는 차의 불빛. 아무것도 이상하지 않다. 너무 평범해서 이상하다. 소리는 하나도 들리지 않는다.',
  2: '도시는 그대로다. 다만 저 멀리 다리 쪽에서 연기가 한 줄기 올라가고 있다. 사이렌 불빛이 깜빡인다. 여전히 아무 소리도 들리지 않는다.',
  3: '연기가 여러 갈래로 늘었다. 몇몇 건물은 불이 꺼졌다. 거리에 흰 점 같은 사람들이 모여 같은 쪽을 보고 서 있다. 이 창문 쪽이다.',
  4: '도시 절반이 물에 잠겨 있다. 아니, 기울어 있다. 아니, 둘 다다. 수평선이 조금 휘어 보인다.',
  5: '창밖에 도시가 있다. 있었다. 지금은 회색 평면과, 거기 띄엄띄엄 서 있는 문짝들만 보인다. 문들은 모두 닫혀 있다.',
};

export const PHONE_RX = {
  1: ['[엄마] 어디야? 전화 좀 받아', '[알 수 없음] (내용 없음)'],
  2: ['[긴급재난문자] 외출을 자제하고 문단속에 유의하십시오.', '[친구] 야 뉴스 봤냐 너 이름 나오던데', '[엄마] 경찰서 다녀왔어 제발 연락해'],
  3: ['[긴급재난문자] 모르는 사람이 문을 열어달라고 해도 절대 열지 마십시오.', '[알 수 없음] 안에 둘 있는 거 알아', '[친구] 여기 난리났어 너 어디있어 거기 안전해?'],
  4: ['[긴급재난문자] 대피하십시오. 대피하십시오. 대피하십시오.', '[엄마] 엄마는 괜찮아. 너만 무사하면 돼.', '[알 수 없음] 나오지 마'],
  5: ['[알 수 없음] 나와', '[알 수 없음] 아직이야?', '(배터리가 1%로 떨어졌다가, 다시 100%가 된다.)'],
};

// 문 / 템플릿
export const TEMPLATE_TXT = '벽에 종이 한 장이 붙어 있다. 인쇄된 글씨다.\n\n「{b}」\n\n그 아래 작은 글씨: 「조건이 충족되면 다음 날 문이 열린다.」';
export const DOOR_TXT = {
  1: '하얀 철문. 손잡이는 돌아가지만 문은 1밀리도 움직이지 않는다. 경첩도, 틈도 보이지 않는다. 벽에 그려진 문 같다. 그래도 어딘가 두드려 볼 만한 데가 있을 것 같다.',
  2: '문틀 위쪽에 머리카락 같은 금이 하나 가 있다. 어제는 없었다.',
  3: '금이 문틀을 따라 길게 번졌다. 세게 치면 무언가 될 것 같다.',
};
export const WINDOW_STURDY = '거실의 큰 창문. 손잡이를 돌리면 열린다. 창틀은 낡았고, 유리는 생각보다 얇다. 아주 튼튼해 보이지는 않는다.';

// 엔딩 ---------------------------------------------------------------
// W1: 망한 세상 귀환, 더 망가지지 않음
// W2: 꿈이었나
// W3: 살아나온 사람들만
export const ENDING_TITLE = {
  W1: '멈춘 세계',
  W2: '모든 게 꿈이었나',
  W3: '살아 나온 사람들',
  OPEN: '추락',
};

export const DEATH_TXT = {
  starve: '배고픔은 어느 순간부터 아프지 않았다. 그게 끝이었다.',
  bleed: '바닥이 따뜻하게 젖어 갔다. 몸이 가벼워졌다.',
  killed: '{K}의 손이 마지막으로 본 것이었다.',
  self: '스스로 택한 끝이었다.',
  poison: '목 안쪽부터 타들어 갔다. 시간이 아주 길게 늘어났다가, 끊겼다.',
  explode: '빛과 소리가 동시에 왔다. 그다음은 없었다.',
  shot: '총성은 생각보다 작았다.',
  hang: '발밑이 사라졌다.',
  blood: '그릇이 붉게 차오를수록 손끝이 차가워졌다.',
  surgery: '{K}의 손이 떨렸다. 마지막 기억은 천장의 형광등이었다.',
  offer: '바친 것은 돌아오지 않았다.',
  cut: '몸의 일부가 먼저 떠났고, 나머지가 뒤따랐다.',
  rampage: '자기가 무엇을 하는지 알지 못한 채였다.',
  lie: '거짓말의 값은 몸으로 치러졌다.',
  fire: '불은 오래 탔다.',
  fall: '구멍 바닥은 차갑고 미끄러웠다. 위쪽의 하얀 원이 점점 흐려졌다.',
  void: '검은 것이 전부 번진 채로, 아무도 오지 않았다.',
  exhaust: '등에 진 무게가 마지막이었다. 내려놓지 못했다.',
};

// 기다리는 동안 뜨는 한 줄 팁 (로딩창처럼)
export const TIPS = [
  '굶으면 체력이 깎입니다. 물도 못 마시면 훨씬 빨리 깎입니다.',
  '가끔 좋은 일이 일어납니다. 운수가 좋다면요.',
  '운이 나쁜 아침에는 나쁜 일이 찾아오기도 합니다.',
  '잠을 자면 체력과 멘탈이 회복됩니다. 담요가 있다면 조금 더.',
  '같은 회복은 하루에 한 번만 효과가 있습니다.',
  '하루는 15분입니다. 행동마다 시간이 흐릅니다.',
  '둘 다 잠들어야 다음 날이 옵니다.',
  '조건을 채우면 다음 날 아침에 문이 열립니다.',
  '피가 나는 동안 체력은 계속 빠져나갑니다. 수건이나 붕대로 눌러 주세요.',
  '구급상자는 다이스를 굴립니다. 손이 떨리면 반만 막힙니다.',
  '멘탈이 0이 되면 정신을 잃고 날뜁니다. 진정시키거나, 제압하거나.',
  '멘탈이 바닥에 가까우면 물건이 다른 것으로 보이기 시작합니다.',
  '죽음의 문턱에서 딱 한 번, 운이 당신을 붙잡아 줄 수 있습니다.',
  '상한 음식은 운이 좋으면 괜찮습니다. 운이 좋으면요.',
  '냉장고가 없는 방에서는 음식이 금방 상합니다.',
  '재료를 섞어 요리하면 그럴듯한 한 끼가 됩니다.',
  '다리를 잃으면 움직일 때마다 체력이 깎입니다.',
  '누군가를 업고 다니면 업은 사람이 지쳐 갑니다.',
  '남을 해치면 내 마음도 다칩니다. 나를 해치면 더.',
  '창문은 둘째 날부터, 문은 셋째 날부터 약해집니다.',
  '부서진 문 너머가 출구라는 보장은 없습니다.',
  '창밖으로 걸어 나간 사람의 목소리는 방까지 닿지 않습니다.',
  '죽은 사람도 1분에 한 번, 아주 짧게 말할 수 있습니다. 잘 들리지는 않지만요.',
  '책은 한 번 읽은 이야기를 다시 들려주지 않습니다.',
  '술은 마음을 달래지만 운을 흐립니다.',
  '상대가 대답하지 않으면 40초 뒤에 결정됩니다.',
  '상대를 대상으로 하는 공격은 바로 공격하고, 무기를 상대에게 사용하려는 경우에는 의향을 묻습니다.',
  '바로 공격하면 상대가 행운으로 피할 수 있습니다. 피하면 공격한 쪽이 중심을 잃어 다음 판정이 -1입니다.',
  '상대가 죽으면 그 사람의 소지품을 뒤질 수 있습니다.',
  '열쇠가 있다면 잠긴 서랍을 찾아보세요.',
];

// ── 연령 등급: 두 사람이 각자 고르고, 더 낮은 쪽으로 정해진다 ──
export const RATINGS = [12, 15, 19];
// 방마다 최소 등급 (없으면 12)
export const ROOM_RATING = { sex: 19, meat: 19, weight: 19, mad: 15, blood: 15, treat: 15, useall: 15, surgery: 15, kill: 15, stab: 15, wound: 15 };
// 정보가 다른 방에서 12세에 빼는 조합
export const DIFF_R15 = ['kill', 'blood', 'bind', 'sleep'];
export const DIFF_R19 = ['cut']; // 신체 절단은 19세

// 수위별 안내 (수위 고르는 칸) — 짧은 설명 + 펼치면 보이는 주의 요소
export const RATING_INFO = {
  12: { txt: '죽음과 공포 요소가 나옵니다. 주먹질 말고는 사람이 사람을 해치는 행동은 없습니다. 굶주림이나 정신 붕괴로 캐릭터가 죽을 수 있습니다.',
        warn: ['감금', '죽음', '굶주림', '주먹질', '정신 붕괴', '환각', '수면제', '갑작스러운 소리', '어둠', '화면 깜빡임'] },
  15: { txt: '폭력과 죽음, 출혈이 직접적으로 묘사됩니다. 신체 절단과 성적인 내용은 나오지 않습니다.', must: '두 사람 중 한 명의 죽음이 강제될 수 있습니다.',
        warn: ['무기 폭력', '살인', '출혈', '수술', '목 조르기', '결박', '진정제', '시신 운반', '주사기·채혈', '독극물', '음주', '흡연'] },
  19: { txt: '폭력, 죽음, 성적 내용 등의 요소가 직접적으로 표현됩니다.', must: '두 사람 중 한 명의 죽음이 강제될 수 있습니다.',
        warn: ['신체 절단', '시신 훼손', '자해', '자살 암시', '마약', '성적 내용', '성폭력', '시신 대상 성적 행위', '식인'] },
};
// 해당 수위까지의 주의 요소 전부 (낮은 수위 것 포함)
export const ratingWarns = (r) => RATINGS.filter((x) => x <= r).flatMap((x) => RATING_INFO[x].warn);

// ── 사랑해 방: 진짜 고백인지 가려내기 ──
// 대사 안의 '사랑' 하나하나를 보고, 고백하는 꼴(사랑해/사랑한다/사랑하고 있어…)이면서
// 부정·의문·비꼼·인용·명령 꼴(안 해, 할 줄 알았냐, 해?, 하라고, 해야, 해 줘…)이 아니면 인정한다.
const LOVE_STEM = /^(?:싸|사)(?:랑|릉)\s*(?:해(?!\s*라|\s*야|\s*줘|\s*달|\s*주세|\s*봐|\s*보)|행|한다(?!고|는|니)|합니다|합니당|해요|했어|했다|했었|했는데|했던|하고\s*있|하게\s*됐|하게\s*되었|하나\s*봐|하는\s*것\s*같|하는\s*거\s*같|하는\s*거야|하는\s*걸|할게|하잖아|해\s*왔|해왔|한대도|한다니까|한다고(?!\s*(?:할|하|해|말해\s*(?:봐|줘|라|$|[.!?~])|말하라|말할\s*줄|말할\s*리)))/;
const LOVE_NEG = /(?:지\s*않|지\s*마|안\s*해|안해|안\s*할|안할|안\s*한|못\s*해|못해|못\s*하|할\s*리|할리|할\s*줄|할줄|한\s*줄|할\s*수\s*없|할수없|겠냐|겠니|겠어\?|할까\s*보|긴\s*뭘|기는|하긴|하냐|하니\?|하지\?|해\s*\?|해요\s*\?|합니까|따위|같은\s*소리|은\s*무슨|는\s*무슨|무슨\s*사랑|개뿔|거짓|농담|장난|뻥|구라|웃기|헛소리|인\s*척|하는\s*척|한\s*척|연기|아니|싫|없어|없다|하라고|해\s*봐|해봐|하래|하길|해야|하면|한다면|했으면|할\s*까|할까|말할\s*줄|말해\s*봐|ㅋㅋㅋㅋ|ㅎㅎㅎㅎ)/;
const LOVE_SURE = /(?:싶었|싶어|싶다|싶은|할게|해\s*줄게|했잖|하는\s*거야|말할게|진심|정말로|진짜로)/;
export function isLoveConfession(text) {
  let t = String(text || '').toLowerCase().replace(/\s+/g, ' ');
  // "농담 아니야" 같은 건 오히려 진심 쪽
  t = t.replace(/(?:농담|장난|거짓말|거짓|빈말|구라|뻥)\s*(?:이\s*)?(?:아니|아냐|안\s*해)/g, '진심');
  // 영어
  if (/(?:^|[^a-z])(?:i\s*)?love\s*(?:you|ya|u)(?:[^a-z]|$)/.test(t) && !/(?:don'?t|do\s*not|never|not)\s*love/.test(t) && !/love\s*(?:you|ya|u)\s*\?/.test(t)) return true;
  if (/럽유|러브유/.test(t)) return true;
  const re = /(?:싸|사)(?:랑|릉)/g; let m;
  while ((m = re.exec(t))) {
    const i = m.index, after = t.slice(i), before = t.slice(Math.max(0, i - 6), i);
    if (!LOVE_STEM.test(after)) continue;
    if (/(?:안|못|절대)\s*$/.test(before)) continue;            // 안 사랑해, 못 사랑해
    const win = after.slice(2, 22);
    const sure = LOVE_SURE.test(win), neg = LOVE_NEG.test(win);
    const hardNeg = /(?:줄\s*알|할\s*리|무슨|개뿔|거짓|농담|장난|척|아니|하겠냐|웃기|헛소리)/.test(win);
    if (!neg || (sure && !hardNeg)) return true;
  }
  return false;
}
