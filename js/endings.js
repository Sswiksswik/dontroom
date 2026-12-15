// 엔딩 문장 조립
import { DEATH_TXT, ENDING_TITLE } from './data.js?v=20261216012012';
import { PIDS, other, josa } from './engine.js?v=20261216012012';

const ida = (w) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '이었' : '였'); };

export function buildEndings(S) {
  return PIDS.map((pid) => ({ pid, ...one(S, pid) }));
}

function one(S, pid) {
  const p = S.p[pid], o = S.p[other(pid)];
  const W = S.w.W || 'W1';
  const nm = p.name, on = o.name;
  const oName = p.forgetPartner ? '모르는 사람' : on;
  const lines = [];
  const dead = !p.alive;
  const via = p.out ? p.out.via : null;

  if (dead) {
    const killer = p.death.by ? S.p[p.death.by].name : '';
    lines.push((DEATH_TXT[p.death.cause] || DEATH_TXT.bleed).replace('{K}', killer));
  }

  // 창문 → 추락 (열린 결말)
  if (p.fell) {
    lines.length = 0;
    lines.push('깨진 창틀 밖으로 몸을 던졌다.');
    lines.push('바람이 없었다. 소리도 없었다. 아래에는 도시도 바닥도 없이, 하얀 것만 끝없이 펼쳐져 있었다.');
    lines.push('떨어진다. 한참을 떨어진다. 바닥은 오지 않는다.');
    if (o.fell) lines.push(`멀리, 같은 높이에서 ${oName}도 떨어지고 있다. 손을 뻗으면 닿을 것 같은데, 닿지 않는다.`);
    else if (!o.alive) lines.push(`${josa(oName, '은')} 방에 두고 왔다.`);
    else if (o.out) lines.push(`${josa(oName, '은')} 문으로 나갔다. 여기에는 없다.`);
    else lines.push(`위쪽 어딘가, 깨진 창틀에 ${oName}의 얼굴이 작게 보인다.`);
    lines.push('세상에서는 실종 처리되었다. 아무도 찾지 못했다.');
    lines.push('아직 떨어지고 있다.');
    extras(S, p, lines);
    return { title: ENDING_TITLE.OPEN, text: lines.join('\n\n'), W: 'OPEN' };
  }
  if (via === 'window') {
    lines.push('깨진 창틀을 넘어, 열 걸음을 걸었다. 걸을 때마다 세상이 붉어졌다.');
    lines.push('열 번째 걸음 앞에 문이 하나 서 있었다. 손잡이가 따뜻했다. 열었다.');
    lines.push('문 너머도 하얗다. 뒤를 돌아보니 창문은 이제 없다. 방도 없다. 형광등 소리만 아주 멀리서 웅웅거린다.');
    if (o.out && o.out.via === 'window') lines.push(`옆 어딘가에서 ${oName}의 발소리가 들린다. 보이지는 않는다. 같은 쪽으로 걷고 있다고 믿기로 했다.`);
    else if (!o.alive) lines.push(`${josa(oName, '은')} 방에 두고 왔다.`);
    else if (o.out && o.out.via === 'door') lines.push(`${josa(oName, '은')} 다른 문으로 나갔다. 여기에는 없다.`);
    else lines.push(`${josa(oName, '은')} 아직 방 안에 있다. 창문은 이제 없다.`);
    lines.push('걷는다. 아직 걷고 있다.');
    extras(S, p, lines);
    return { title: ENDING_TITLE.OPEN, text: lines.join('\n\n'), W: 'OPEN' };
  }

  const origin = p.origin || '익숙한 곳';
  const oSurvived = o.alive && o.out && o.out.via === 'door';
  if (W === 'W1') {
    if (!dead) {
      lines.push(`눈을 떴다. ${ida(origin)}다.`);
      lines.push('창밖은 조용했다. 텔레비전에서 본 것들은 전부 진짜였다. 거리는 반쯤 무너져 있었고, 사람들은 말을 아꼈다.');
      lines.push('그런데 그날 이후로 세상은 더 망가지지 않았다. 무언가 멈춘 것처럼.');
      lines.push('날짜를 세어 보았다. 모든 게 시작된 날은 — 우리가 그 방에서 눈을 뜬 날이었다.');
      lines.push('어쩌면, 우리가 들어간 것이 시작이었는지도 모른다.');
      if (oSurvived) lines.push(p.forgetPartner ? '가끔 모르는 얼굴이 떠오른다. 누군지는 모르겠다.' : `${oName}도 어딘가에서 같은 계산을 하고 있을 것이다.`);
      else if (!o.alive) lines.push(`${josa(oName, '은')} 돌아오지 못했다.`);
    } else {
      lines.push(`${origin}에서 ${nm}의 시신이 발견됐다. 아무도 어떻게 거기 있었는지 설명하지 못했다.`);
      lines.push('그날 이후로 세상은 더 망가지지 않았다. 무언가 멈춘 것처럼. 시작은 두 사람이 사라진 날이었다.');
    }
  } else if (W === 'W2') {
    if (!dead) {
      lines.push(`${origin}. 눈을 떴다.`);
      lines.push('모든 게 꿈이었나?');
      lines.push('자리에서 일어난다. 휴대폰 시계는 그날 그 시각에서 몇 분도 지나 있지 않다. 뉴스는 평범하다. 날씨, 교통, 연예인 열애설.');
      lines.push('세상은 그대로 돌아간다.');
      if (oSurvived) lines.push(p.forgetPartner ? '모르는 번호로 메시지가 와 있었다. 「혹시, 너도 꿨어?」 누군지 몰라서 지웠다.' : `모르는 번호로 메시지가 와 있었다. 「혹시, 너도 꿨어?」 — ${ida(oName)}다.`);
      else lines.push(p.forgetPartner ? `며칠 뒤, 뉴스에서 낯선 이름을 봤다. ${on}. 실종. 마지막 목격 장소는 ${o.origin}. 이상하게 그 이름에서 눈을 뗄 수가 없었다.` : `며칠 뒤, 뉴스에서 그 이름을 봤다. ${on}. 실종. 마지막 목격 장소는 ${o.origin}. 꿈에서 본 얼굴이었다.`);
    } else {
      lines.push(`${josa(nm, '은')} 돌아오지 않았다. ${origin}에서 마지막으로 목격된 뒤 실종 처리되었다.`);
      lines.push('세상은 그대로 돌아간다. 그 사람이 없는 채로.');
    }
  } else {
    if (!dead) {
      lines.push(`문을 나서자 ${ida(origin)}다. 아니, ${ida(origin)}던 곳이었다.`);
      lines.push('세상은 이미 끝나 있었다. 살아남은 건 방에서 걸어 나온 사람들뿐이었다.');
      lines.push('회색 평면 위에 문들이 띄엄띄엄 서 있고, 하나둘 열리며 사람들이 둘씩, 혹은 혼자 걸어 나왔다.');
      if (oSurvived) lines.push(p.forgetPartner ? '옆에 누군가 서 있다. 모르는 사람이다. 그런데 손을 놓을 수가 없다.' : `${josa(oName, '이')} 옆에 서 있었다.`);
      else lines.push('나는 혼자 나왔다.');
    } else {
      lines.push('방 안에서 끝났다. 바깥의 세상도 곧 끝났다.');
      lines.push(`살아 나온 사람들의 명단에 ${nm}의 이름은 없다.`);
    }
  }
  extras(S, p, lines);
  return { title: ENDING_TITLE[W], text: lines.join('\n\n'), W };
}

function extras(S, p, lines) {
  if (p.lostThing) lines.push(`당신은 「${p.lostThing}」를 잃었다.`);
  if (p.lost && p.lost.length) lines.push(`잃어버린 기억: ${p.lost.join(', ')}.`);
  if (p.forgetTrip) lines.push('그 방에 대한 기억은 없다. 왜 이렇게 허전한지 모르겠다.');
  if (p.forgetSelf) lines.push('내가 누구였는지 모른다. 지갑 속 신분증의 얼굴이 낯설다.');
  const cuts = Object.keys(p.cut || {});
  if (p.alive && cuts.length) lines.push('몸의 일부는 그 방에 두고 왔다.');
}
