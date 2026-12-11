export type Player = { team: string; name: string; goals: number; assists: number };
export type Match = { team_a: string; team_b: string; score_a: number; score_b: number; round: number };
type Goalkeeper = { name: string; team: string; matches: number; clean_sheets: number };

export type Recap = {
  group_id: string;
  date: string;
  teams: Record<string, string>;
  matches: Match[];
  players: Player[];
  goalkeepers?: Goalkeeper[];
  recent_posts: string[];
};

export type Story = { id: string; text: string };

type TeamMatch = { opponent: string; round: number; scored: number; conceded: number };

function plural(value: number, forms: [string, string, string]) {
  const last = value % 10;
  const lastTwo = value % 100;
  const form = last === 1 && lastTwo !== 11 ? 0 : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 1 : 2;
  return `${value} ${forms[form]}`;
}

const goals = (value: number) => plural(value, ['гол', 'гола', 'голов']);
const assists = (value: number) => plural(value, ['передача', 'передачи', 'передач']);
const matches = (value: number) => plural(value, ['матч', 'матча', 'матчей']);

function teamMatches(facts: Recap) {
  const results = new Map<string, TeamMatch[]>();
  for (const match of facts.matches) {
    for (const [team, opponent, scored, conceded] of [
      [match.team_a, match.team_b, match.score_a, match.score_b],
      [match.team_b, match.team_a, match.score_b, match.score_a],
    ] as const) {
      const row = { opponent, round: match.round, scored, conceded };
      const list = results.get(team);
      if (list) list.push(row);
      else results.set(team, [row]);
    }
  }
  return results;
}

function leadingPlayers(players: Player[], value: (player: Player) => number) {
  const maximum = Math.max(0, ...players.map(value));
  return maximum > 0 ? players.filter((player) => value(player) === maximum) : [];
}

function contributions(player: Player) {
  return [player.goals ? goals(player.goals) : '', player.assists ? assists(player.assists) : '']
    .filter(Boolean)
    .join(' и ');
}

export function recapStories(facts: Recap): Story[] {
  const stories: Story[] = [];
  const teams = teamMatches(facts);
  const title = (team: string) => facts.teams[team]?.replace(/е(?=ные$)/u, 'ё') ?? team;
  const scorers = leadingPlayers(facts.players, (player) => player.goals);
  const teamStories = new Set<string>();

  for (const [team, games] of teams) {
    const wins = games.filter((game) => game.scored > game.conceded);
    const scoring = games.filter((game) => game.scored > 0);
    const oneGame = scoring[0];
    if (games.length >= 4 && scoring.length === 1 && oneGame.scored >= 3) {
      stories.push({
        id: `one-scoring-match-${team}`,
        text: `${title(team)} за вечер забили ${goals(oneGame.scored)}. За сколько матчей? За один: ${oneGame.scored}:${oneGame.conceded} против команды «${title(oneGame.opponent)}». Остальным соперникам ничего не досталось.`,
      });
    }

    const sameRound = wins.filter((game) => game.round === wins[0]?.round);
    if (wins.length === 2 && sameRound.length === 2 && sameRound[0].opponent !== sameRound[1].opponent) {
      stories.push({
        id: `one-winning-round-${team}`,
        text: `${title(team)}, если будете пересказывать вечер, начинайте с круга №${wins[0].round}: ${wins.map((game) => `${game.scored}:${game.conceded} против команды «${title(game.opponent)}»`).join(' и ')}. Если спросят, где ещё были победы, можно ещё раз пересказать этот круг.`,
      });
    }

    for (const win of wins) {
      const loss = games.find((game) => game.opponent === win.opponent && game.round === win.round + 1 && game.conceded - game.scored >= 2);
      const pair = [team, win.opponent].sort().join('-');
      if (win.scored - win.conceded < 2 || !loss || teamStories.has(pair)) continue;
      teamStories.add(pair);
      stories.push({
        id: `revenge-${team}-${win.opponent}`,
        text: `${title(team)} вынесли соперника ${win.scored}:${win.conceded}. В следующем круге ${title(win.opponent)} ответили ${loss.conceded}:${loss.scored} — без переписки в чате, всё на месте. Теперь обеим командам есть что скинуть в чат. Главное — чтобы в кадр не попал соседний круг.`,
      });
    }
  }

  if (scorers.length === 2 && scorers[0].goals >= 4) {
    stories.push({
      id: 'shared-scoring-lead',
      text: `${goals(scorers[0].goals)} за сбор — можно открывать список бомбардиров сверху. ${scorers[0].name} и ${scorers[1].name} открыли и встретили там друг друга.`,
    });
  }

  const teamCounts = [...teams].map(([team, games]) => ({
    team,
    wins: games.filter((game) => game.scored > game.conceded).length,
  })).sort((a, b) => b.wins - a.wins);
  const leader = teamCounts[0];
  const second = teamCounts[1];
  if (!stories.length && leader && (!second || leader.wins > second.wins)) {
    const games = teams.get(leader.team) ?? [];
    const losses = games.filter((game) => game.scored < game.conceded);
    const opposingTeam = losses[0]?.opponent;
    if (losses.length >= 2 && losses.every((game) => game.opponent === opposingTeam)) {
      stories.push({
        id: 'leader-with-uncomfortable-opponent',
        text: `Больше всех побед у команды «${title(leader.team)}» — ${leader.wins}. Если будете сообщать это команде «${title(opposingTeam)}», покажите и таблицу: все поражения лидеру нанесли именно они.`,
      });
    }
  }

  const totalGoals = facts.matches.reduce((total, match) => total + match.score_a + match.score_b, 0);
  const keeper = facts.goalkeepers?.find((item) => item.clean_sheets >= 4);
  if (keeper && totalGoals >= 24) {
    stories.push({
      id: 'keeper-in-high-scoring-session',
      text: `На сборе забили ${goals(totalGoals)}, а ${keeper.name} отстоял на ноль ${matches(keeper.clean_sheets)}. Судя по цифрам, у его ворот вечер был заметно тише.`,
    });
  }

  if (stories.length) return stories;

  if (leader?.wins && (!second || leader.wins > second.wins)) {
    return [{
      id: 'most-wins',
      text: `${title(leader.team)} выиграли больше всех: ${leader.wins}. Всего сыграли ${matches(facts.matches.length)} и забили ${goals(totalGoals)}.`,
    }];
  }

  if (scorers.length === 1) {
    return [{ id: 'scoring-leader', text: `${scorers[0].name} стал лучшим бомбардиром сбора: ${goals(scorers[0].goals)}. Всего за вечер сыграли ${matches(facts.matches.length)}.` }];
  }

  return [{ id: 'session-summary', text: `За вечер сыграли ${matches(facts.matches.length)} и забили ${goals(totalGoals)}.` }];
}

export function playerNotes(facts: Recap, storyId: string) {
  const names = new Set<string>();
  const notes: string[] = [];
  const leaders = leadingPlayers(facts.players, (player) => player.goals + player.assists);
  if (leaders.length) {
    const line = leaders.map((player) => `${player.name}: ${contributions(player)}`).join('; ');
    notes.push(`Больше всех по «гол + пас» — ${line}.`);
    for (const player of leaders) names.add(player.name);
  }

  const creators = leadingPlayers(facts.players, (player) => player.assists);
  if (creators.some((player) => !names.has(player.name))) {
    const [creator] = creators;
    if (creators.length === 1) {
      const extra = creator.goals ? `, плюс ${goals(creator.goals)}` : '';
      notes.push(`${creator.name} — лучший по передачам: ${assists(creator.assists)}${extra}.`);
    } else {
      const message = creators.map((player) => player.name).join(' и ');
      notes.push(`По передачам первое место разделили ${message} — по ${assists(creator.assists)}.`);
    }
  }

  const keepers = (storyId === 'keeper-in-high-scoring-session' ? [] : facts.goalkeepers ?? []).filter((item) => item.clean_sheets >= 3);
  const best = Math.max(0, ...keepers.map((item) => item.clean_sheets));
  for (const keeper of keepers.filter((item) => item.clean_sheets === best)) {
    const extra = facts.players.find((player) => player.name === keeper.name && player.team === keeper.team);
    notes.push(`${keeper.name} отстоял на ноль ${matches(keeper.clean_sheets)}${extra ? ` и добавил ${contributions(extra)}` : ''}.`);
  }

  if (keepers.some((keeper) => keeper.clean_sheets === best && facts.players.some(
    (player) => player.name === keeper.name && player.team === keeper.team && player.assists > 0,
  ))) {
    notes.push('Кто сказал, что у вратаря работа только у своих ворот?');
  }

  return notes.join(' ');
}
