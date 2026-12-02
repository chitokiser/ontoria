// ONETORIA Relay Race — Physics, AI, Skills & Events
export const LEGS       = 4;
export const LEG_DIST   = 100;
export const TOTAL_DIST = LEGS * LEG_DIST;
export const NUM_TEAMS  = 6;

const GRADE_SPD = { S: 1.15, A: 1.07, B: 1.00, C: 0.94, D: 0.87 };
export const GRADE_ODDS = { S: 1.5, A: 2.0, B: 4.0, C: 8.0, D: 15.0 };

const EVENTS = [
  { id: 'slip',     label: '😱 미끄러짐!',  prob: 0.008, spd: -0.35, dur: 1.5 },
  { id: 'baton',    label: '⚠️ 바통 흔들!', prob: 0.006, spd: -0.25, dur: 2.0 },
  { id: 'lace',     label: '👟 신발끈!',    prob: 0.005, spd: -0.20, dur: 1.8 },
  { id: 'crowd',    label: '📣 관중 응원!', prob: 0.007, spd: +0.20, dur: 3.0 },
  { id: 'comeback', label: '🔥 대역전!',    prob: 0.004, spd: +0.35, dur: 2.5 },
];

export const SKILL_DEFS = {
  trip:   { name: '걸기',     emoji: '🦵', cd: 18, desc: '선두 감속 -20% (2초)', type: 'debuff' },
  apple:  { name: '사과투척', emoji: '🍎', cd: 20, desc: '선두 혼란 -25% (3초)', type: 'debuff' },
  boost:  { name: '부스트',   emoji: '💨', cd: 15, desc: '속도 +40% (3초)',      type: 'buff'   },
  sprint: { name: '스퍼트',   emoji: '⚡', cd: 25, desc: '스태미나 무시 (5초)',  type: 'buff'   },
  iron:   { name: '강철몸',   emoji: '🛡️', cd: 30, desc: '피로 무효 (10초)',     type: 'buff'   },
};

const GRADE_NUM = { S: 5, A: 4, B: 3, C: 2, D: 1 };

export function teamGrade(chars, CHARS) {
  const avg = chars.reduce((s, id) => s + GRADE_NUM[CHARS[id].grade], 0) / chars.length;
  if (avg >= 4.5) return 'S';
  if (avg >= 3.5) return 'A';
  if (avg >= 2.5) return 'B';
  if (avg >= 1.5) return 'C';
  return 'D';
}

function makeRunner(charId, CHARS) {
  const c = CHARS[charId];
  return {
    id: charId, name: c.name, grade: c.grade, type: c.type, color: c.color,
    stats: c, dist: 0, stamina: 100,
    fatigueRate: 0.04 + (1 - c.stamina / 100) * 0.06,
    spd: 0, spdMult: 1.0, spdTime: 0,
    eventLabel: '', eventTs: 0, done: false,
    animFrame: 0, animTs: 0,
  };
}

export function buildTeam(charIds, CHARS, label, color, isPlayer) {
  return {
    label, color, isPlayer,
    grade: teamGrade(charIds, CHARS),
    runners: charIds.map(id => makeRunner(id, CHARS)),
    legIdx: 0, totDist: 0, legDist: 0,
    batonPass: false, batonTimer: 0,
    finishTime: null, rank: 0,
    tapBonus: 0, tapTime: 0,
    batonGrade: null,   // 플레이어 배턴 타이밍: null | 'good' | 'perfect'
    skilledUntil: {}, skillCd: {},
  };
}

function runnerSpeed(runner, team, tapBonus) {
  const { stats, stamina, spdMult } = runner;
  const gradeMult = GRADE_SPD[stats.grade];
  const baseSpd   = 4.5 + stats.speed * 0.065;
  const stFactor  = 0.65 + (stamina / 100) * 0.45;
  const rand      = 0.90 + Math.random() * 0.20;
  if (team.batonPass) return 0;

  let aiFactor = 1.0;
  if (!team.isPlayer) {
    aiFactor = 1.08;
    if (runner.type === 'aggressive') aiFactor = 1.12;
    if (runner.type === 'defensive' && team.totDist > TOTAL_DIST * 0.6) aiFactor = 1.15;
    if (team.rank > 3) aiFactor *= 1.05;
  }
  return baseSpd * gradeMult * stFactor * rand * spdMult * aiFactor * (1 + tapBonus * 0.45);
}

export function tickRace(teams, dt, now, CHARS) {
  const finishedCount = teams.filter(t => t.finishTime !== null).length;

  teams.forEach(team => {
    if (team.finishTime !== null) return;

    if (team.batonPass) {
      team.batonTimer -= dt;
      if (team.batonTimer <= 0) {
        team.batonPass = false;
        team.legIdx++;
        if (team.legIdx >= LEGS) {
          team.finishTime = now;
          team.rank = teams.filter(t => t.finishTime !== null).length;
          return;
        }
        team.runners[team.legIdx].dist = 0;
        team.runners[team.legIdx].stamina = 100;
        if (team.batonGrade === 'perfect') {
          const next = team.runners[team.legIdx];
          next.spdMult = 1.25; next.spdTime = 2; next.eventLabel = '⚡ 완벽한 배턴!'; next.eventTs = now;
        }
        team.batonGrade = null;
      }
      return;
    }

    const runner = team.runners[team.legIdx];
    if (!runner || runner.done) return;

    if (runner.spdTime > 0) {
      runner.spdTime -= dt;
      if (runner.spdTime <= 0) { runner.spdMult = 1.0; runner.spdTime = 0; }
    }
    if (team.tapBonus > 0) {
      team.tapBonus = Math.max(0, team.tapBonus - dt * 0.55);
    }

    const ironActive = (team.skilledUntil.iron || 0) > now;
    const sprintActive = (team.skilledUntil.sprint || 0) > now;
    if (!ironActive) {
      runner.stamina = Math.max(0, runner.stamina - runner.fatigueRate * (sprintActive ? 2.5 : 1) * dt * 60);
    }

    const spd = runnerSpeed(runner, team, team.tapBonus);
    runner.spd = spd;

    EVENTS.forEach(ev => {
      if (Math.random() < ev.prob * dt) {
        runner.spdMult = 1 + ev.spd;
        runner.spdTime = ev.dur;
        runner.eventLabel = ev.label;
        runner.eventTs = now;
      }
    });

    const move = spd * dt;
    runner.dist += move;
    team.legDist = runner.dist;
    team.totDist = team.legIdx * LEG_DIST + runner.dist;

    runner.animTs += dt * 1000;
    const frameDur = Math.max(60, 200 - spd * 12);
    if (runner.animTs >= frameDur) {
      runner.animTs = 0;
      const frameCount = CHARS[runner.id]?.frameCount || 6;
      runner.animFrame = (runner.animFrame + 1) % frameCount;
    }

    if (runner.dist >= LEG_DIST) {
      runner.dist = LEG_DIST;
      runner.done = true;
      if (team.legIdx < LEGS - 1) {
        team.batonPass = true;
        team.batonTimer = team.batonGrade === 'perfect' ? 0.1
          : team.batonGrade === 'good' ? 0.35
          : 0.3 + Math.random() * 0.9;
        team.legDist = 0;
        if (team.onBaton) team.onBaton();
      } else {
        team.finishTime = now;
        team.rank = finishedCount + 1;
        if (team.onFinish) team.onFinish(team.rank);
      }
    }
  });

  teams.filter(t => !t.isPlayer && t.finishTime === null).forEach(team => {
    const runner = team.runners[team.legIdx];
    if (!runner) return;
    if (runner.stamina < 30 && !team.skilledUntil.sprint && Math.random() < 0.005 * dt * 60) {
      team.skilledUntil.sprint = now + 5000;
    }
    if (runner.stamina < 20 && !team.skilledUntil.iron && Math.random() < 0.004 * dt * 60) {
      team.skilledUntil.iron = now + 10000;
    }
  });
}

// 배턴 터치 구간: 85m부터 누를 수 있고 92~98m가 PERFECT. 한 구간에 한 번만 판정
export const BATON_ZONE = { from: 85, perfectFrom: 92, perfectTo: 98 };

export function tapBaton(team) {
  const runner = team.runners[team.legIdx];
  if (!runner || runner.done || team.batonPass || team.batonGrade) return null;
  if (team.legIdx >= LEGS - 1 || runner.dist < BATON_ZONE.from) return null;
  team.batonGrade = runner.dist >= BATON_ZONE.perfectFrom && runner.dist <= BATON_ZONE.perfectTo ? 'perfect' : 'good';
  return team.batonGrade;
}

export function playerTap(team) {
  const runner = team.runners[team.legIdx];
  if (!runner || runner.done || team.batonPass) return;
  team.tapBonus = Math.min(1.0, (team.tapBonus || 0) + 0.12);
  team.tapTime = 0.8;
  runner.stamina = Math.max(0, runner.stamina - 1.5);
}

export function useSkill(skillId, playerTeam, allTeams, now) {
  const cd = SKILL_DEFS[skillId]?.cd || 15;
  if ((playerTeam.skillCd[skillId] || 0) > now) return false;
  playerTeam.skillCd[skillId] = now + cd * 1000;
  const runner = playerTeam.runners[playerTeam.legIdx];

  switch (skillId) {
    case 'boost':
      runner.spdMult = 1.4; runner.spdTime = 3; break;
    case 'sprint':
      playerTeam.skilledUntil.sprint = now + 5000; break;
    case 'iron':
      playerTeam.skilledUntil.iron = now + 10000; break;
    case 'trip': {
      const leader = allTeams.filter(t => t !== playerTeam && t.finishTime === null).sort((a, b) => b.totDist - a.totDist)[0];
      if (leader) {
        const lr = leader.runners[leader.legIdx];
        if (lr) { lr.spdMult = 0.8; lr.spdTime = 2; lr.eventLabel = '🦵 걸림!'; lr.eventTs = now; }
      }
      break;
    }
    case 'apple': {
      const leader = allTeams.filter(t => t !== playerTeam && t.finishTime === null).sort((a, b) => b.totDist - a.totDist)[0];
      if (leader) {
        const lr = leader.runners[leader.legIdx];
        if (lr) { lr.spdMult = 0.75; lr.spdTime = 3; lr.eventLabel = '🍎 사과 명중!'; lr.eventTs = now; }
      }
      break;
    }
  }
  return true;
}
