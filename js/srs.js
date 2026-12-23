/* Infinity Memory — repetição espaçada (variante do SM-2 usado pelo Anki)
   Estados: new → learning → review ⇄ relearning
   Notas: 1 = Errei, 2 = Difícil, 3 = Bom, 4 = Fácil */
const SRS = (() => {
  const MIN = 60e3, DAY = 864e5;
  const DEFAULTS = {
    againMin: 5,          // Errei   → volta em 5 minutos
    hardMin: 20,          // Difícil → volta em 20 minutos
    goodDays: 5,          // Bom     → 5 dias (mínimo; cresce nas revisões seguintes)
    easyDays: 30,         // Fácil   → 30 dias (mínimo; cresce nas revisões seguintes)
    startingEase: 2.5,
    easyBonus: 1.3,
    maxInterval: 36500,
    learnAheadMin: 0,     // respeita exatamente os 5 e 20 minutos
  };
  let cfg = { ...DEFAULTS };

  function fuzz(days) {
    if (days < 2.5) return days;
    const f = Math.max(1, Math.round(days * 0.05));
    return days + Math.round((Math.random() * 2 - 1) * f);
  }
  const clampIvl = (d) => Math.min(cfg.maxInterval, Math.max(1, Math.round(d)));

  // Devolve os novos campos do card após uma resposta (não altera o original)
  //  Errei   → 5 min  (o card volta a ser praticado no curto prazo)
  //  Difícil → 20 min (idem)
  //  Bom     → 5 dias na 1ª vez; depois o intervalo cresce (intervalo × facilidade)
  //  Fácil   → 30 dias na 1ª vez; depois cresce ainda mais
  function answer(card, rating, now = Date.now(), { noFuzz = false } = {}) {
    const c = { ...card };
    const F = noFuzz ? (d) => d : fuzz;
    c.reps = (c.reps || 0) + 1;
    c.lastReview = now;
    const state = c.state || 'new';
    if (state === 'new') { c.ease = cfg.startingEase; c.interval = 0; }
    const ivl = c.interval || 0;                 // último intervalo em dias (0 = nunca graduou)
    const ease = c.ease || cfg.startingEase;
    const emRevisao = state === 'review';
    const daysLate = emRevisao ? Math.max(0, (now - (c.due || now)) / DAY) : 0;

    const curto = (mins, novoEstado) => {
      c.state = novoEstado; c.step = 0;
      c.due = now + mins * MIN;
    };
    const agendar = (dias) => {
      c.state = 'review'; c.step = 0;
      c.interval = clampIvl(F(dias));
      c.due = now + c.interval * DAY;
    };

    if (rating === 1) {                          // Errei
      if (emRevisao) {
        c.lapses = (c.lapses || 0) + 1;
        c.ease = Math.max(1.3, ease - 0.2);
        c.interval = Math.max(1, Math.round(ivl * 0.2));   // esquecer encurta o próximo intervalo
      }
      curto(cfg.againMin, ivl > 0 ? 'relearning' : 'learning');
    } else if (rating === 2) {                   // Difícil
      if (emRevisao) c.ease = Math.max(1.3, ease - 0.15);
      curto(cfg.hardMin, ivl > 0 ? 'relearning' : 'learning');
    } else if (rating === 3) {                   // Bom
      const cresce = emRevisao ? (ivl + daysLate / 2) * ease : ivl;
      agendar(Math.max(cfg.goodDays, cresce));
    } else {                                     // Fácil
      const cresce = emRevisao ? (ivl + daysLate) * ease * cfg.easyBonus : ivl * cfg.easyBonus;
      agendar(Math.max(cfg.easyDays, cresce));
      c.ease = ease + 0.15;
    }
    return c;
  }

  // Prévia do intervalo de cada botão
  function preview(card, now = Date.now()) {
    return [1, 2, 3, 4].map((r) => {
      const n = answer(card, r, now, { noFuzz: true });
      return n.due - now;
    });
  }

  function fmt(ms) {
    const m = ms / MIN;
    if (m < 1) return '<1 min';
    if (m < 60) return `${Math.round(m)} min`;
    const h = m / 60;
    if (h < 24) return `${Math.round(h)} h`;
    const d = h / 24;
    if (d < 45) return `${Math.round(d)} d`;
    if (d < 365) return `${(d / 30).toFixed(d < 300 ? 1 : 0).replace('.0', '').replace('.', ',')} mês`;
    return `${(d / 365).toFixed(1).replace('.0', '').replace('.', ',')} ano${d >= 730 ? 's' : ''}`;
  }

  return { answer, preview, fmt, MIN, DAY, get cfg() { return cfg; }, setCfg(p) { cfg = { ...cfg, ...p }; } };
})();
