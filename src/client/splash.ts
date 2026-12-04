import '@fontsource/press-start-2p/400.css';
import { requestExpandedMode } from '@devvit/web/client';
import type { InitResponse } from '../shared/api';

const startButton = document.getElementById('start-button') as HTMLButtonElement;
const stats = document.getElementById('stats') as HTMLParagraphElement;

startButton.addEventListener('click', (e) => {
  requestExpandedMode(e, 'game');
});

async function loadStats(): Promise<void> {
  try {
    const res = await fetch('/api/init');
    if (!res.ok) return;
    const data = (await res.json()) as InitResponse;
    const top = data.leaderboard[0];
    stats.textContent = data.stats.best
      ? `Your best: ${data.stats.best}  |  KOs: ${data.stats.totalKills}`
      : top
        ? `Top Chad: ${top.name} (${top.score}). Your turn.`
        : '3 forests. 4 monsters. 1 giant boss.';
  } catch {
    // offline preview: keep default text
  }
}

void loadStats();
