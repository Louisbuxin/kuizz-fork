// Teams of a party. A team scores the average of its players, so that a team of
// two can beat a team of four, and everybody weighs on the result.
export const TEAMS = [
  { id: "red", name: "Les Rouges", icon: "🔴" },
  { id: "blue", name: "Les Bleus", icon: "🔵" },
  { id: "green", name: "Les Verts", icon: "🟢" },
  { id: "yellow", name: "Les Jaunes", icon: "🟡" },
];

export const TEAM_PENALTY = 25;

export function cleanTeams(value) {
  const count = Number(value);
  return Number.isInteger(count) && count >= 2 ? Math.min(count, TEAMS.length) : 0;
}

export const roomTeams = (room) => TEAMS.slice(0, room.config?.teams ?? 0);

const members = (room, id) => room.order.map((name) => room.players.get(name)).filter((p) => p.team === id);

// A newcomer joins the smallest team.
export function assignTeam(room, player) {
  const teams = roomTeams(room);
  if (!teams.length || player.team) return;
  player.team = teams.reduce((small, t) => (members(room, t.id).length < members(room, small.id).length ? t : small)).id;
}

export function rankTeams(room) {
  let previous = null;
  return roomTeams(room)
    .map((team) => {
      const players = members(room, team.id);
      const total = players.reduce((sum, p) => sum + p.score, 0);
      return { ...team, players: players.map((p) => p.name), score: players.length ? Math.round(total / players.length) : 0 };
    })
    .sort((a, b) => Number(b.players.length > 0) - Number(a.players.length > 0) || b.score - a.score)
    .map((team, index) => {
      const rank = previous && previous.score === team.score ? previous.rank : index + 1;
      previous = { score: team.score, rank };
      return { ...team, rank };
    });
}
