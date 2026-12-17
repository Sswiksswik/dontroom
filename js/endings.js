// 엔딩 문장 조립
import { DEATH_TXT, ENDING_TITLE } from './data.js?v=20261217111505';
import { PIDS, other, josa } from './engine.js?v=20261217111505';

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

  // 창문 → 열 걸음을 걸어 나간 결말
  if (via === 'window') {
    lines.push('창틀을 넘어 나아가자 점점 시야가 뿌옇게 점멸했다. 너머로 걸어가면 시작도 끝도 보이지 않는다. 뒤를 돌아보면 이제는 창문도 문도 그 무엇도 없다.');
    if (o.out && o.out.via === 'window') lines.push(`어딘가에서 ${oName}의 발소리가 먹먹히 들린다. 나는 ${josa(oName, '이')} 무사히 이곳을 빠져나갔다고 믿기로 했다.`);
    else if (!o.alive) lines.push(`${oName}도 내 곁에 없다. 아무것도 없다.`);
    else if (o.out && o.out.via === 'door') lines.push(`${josa(oName, '은')} 돌아간 것 같다. 아무 소리도 들리지 않는다.`);
    else lines.push(`${josa(oName, '은')} 아직 방 안에 있을까?`);
    lines.push('나는 계속 걷고 있다.');
    extras(S, p, lines);
    return { title: ENDING_TITLE.OPEN, text: lines.join('\n\n'), W: 'OPEN' };
  }

  const origin = p.origin || '익숙한 곳';
  const oSurvived = o.alive && o.out && o.out.via === 'door';
  if (W === 'W1') {
    if (!dead) {
      lines.push(`눈을 떴을 때는 ${ida(origin)}다. 세상은 망가졌고 사람들은 말을 아꼈다.`);
      lines.push('하지만 돌아온 이후 세상은 그 이상 아무것도 바뀌지 않았다.');
      lines.push('모든 게 시작된 날은 우리가 그 방에서 눈을 뜬 날이었다.');
      if (oSurvived) lines.push(p.forgetPartner ? '가끔 모르는 얼굴이 떠오른다. 누군지는 모르겠다.' : `${oName}도 어딘가에서 같은 생각을 하고 있을까...`);
      else if (!o.alive) lines.push(`하나 확실하게 알 수 있는 것은 이제는 ${josa(oName, '이')} 없다는 것 뿐이다.`);
    } else {
      lines.push(`${origin}에서 ${nm}의 시신이 발견됐다. 아무도 어떻게 거기 있었는지 설명하지 못했다.`);
      lines.push('그날 이후로 세상은 더 망가지지 않았다. 무언가 멈춘 것처럼. 시작은 두 사람이 사라진 날이었다.');
    }
  } else if (W === 'W2') {
    if (!dead) {
      lines.push(`${origin}에서 눈을 떴다. 모든 게 꿈이었을까?`);
      lines.push('자리에서 일어나 시계를 본다. 여전히 오늘이고 달라진 것은 없다. 세상은 그대로 평범하다. 사소한 사고들과 범죄, 연예인 열애설 따위.');
      if (oSurvived) lines.push(p.forgetPartner ? '달라진 것이라곤 핸드폰 연락처에 모르는 사람의 번호가 저장되어 있다는 것 뿐이다.' : '달라진 것이라곤 핸드폰 연락처에 적은 적 없는 사람의 번호가 저장되어 있다는 것 뿐이다.');
      else lines.push(p.forgetPartner ? `실종 소식을 보도하는 뉴스에서 낯선 이름을 봤다. ${on}. 마지막 목격 장소는 ${o.origin}. 이상하게 그 이름에서 눈을 뗄 수가 없었다.` : `며칠 뒤 실종자를 찾는 뉴스에서 익숙한 이름을 봤다. ${on}. 마지막 목격 장소는 ${o.origin}... 꿈에서 본 얼굴이었다.`);
    } else {
      lines.push(`${josa(nm, '은')} 돌아오지 않았다. 당신은 ${origin}에서 마지막으로 목격된 뒤 실종 처리되었다.`);
      lines.push('세상은 당신이 없어도 그대로 돌아간다.');
    }
  } else {
    if (!dead) {
      lines.push(`문을 나서니 ${ida(origin)}다. 아니, ${ida(origin)}던 곳이라고 해야 할까... 세상은 이미 끝나 있었다. 세상은 너무 고요해서 남은 것은 아무것도 없어 보였다.`);
      if (oSurvived) lines.push(p.forgetPartner ? '내 옆에는 모르는 누군가가 서 있다.' : `이제 내 곁에는 ${oName} 뿐이다.`);
      else lines.push('이제 완전히 혼자다.');
    } else {
      lines.push(p.death && ['fall', 'void'].includes(p.death.cause) ? '아무것도 보이지 않는 곳에서 당신의 삶은 끝났다.' : '작은 방 안에서 당신의 삶은 끝났다. 이제 무엇도 느껴지지 않는다.');
    }
  }
  extras(S, p, lines);
  return { title: ENDING_TITLE[W], text: lines.join('\n\n'), W };
}

function extras(S, p, lines) {
  if (p.lostThing) lines.push(`당신은 「${p.lostThing}」${josa('「' + p.lostThing, '을').slice(p.lostThing.length + 1)} 잃었다.`);
  if (p.lost && p.lost.length) lines.push(`잃어버린 기억: ${p.lost.join(', ')}.`);
  if (p.forgetTrip) lines.push('그 방에 대한 기억은 없다. 왜 이렇게 허전한지 모르겠다.');
  if (p.forgetSelf) lines.push('내가 누구였는지 모른다. 지갑 속 신분증의 얼굴이 낯설다.');
  const cuts = Object.keys(p.cut || {});
  if (p.alive && cuts.length) lines.push('몸의 일부는 그 방에 두고 왔다.');
}
