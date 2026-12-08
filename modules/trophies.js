// modules/trophies.js — награда за победу над боссом: выбор одного из трёх постоянных трофеев.
// Отдельная дорожка от благословений богов, показывается следом за ними.

const TROPHIES = [
    { id: 'heart',   name: 'Сердце титана',    icon: '❤️', color: '#e5533d', mods: { hp: 40 },                 text: '+40 к максимальному HP' },
    { id: 'crystal', name: 'Кристалл мудрости', icon: '🔷', color: '#6fb7ff', mods: { mana: 30, spellPct: 0.10 }, text: '+30 маны, +10% урона заклинаний' },
    { id: 'eye',     name: 'Глаз бездны',      icon: '👁', color: '#9b4de0', mods: { dmgPct: 0.15, dmgTakenPct: 0.08 }, text: '+15% урона, но +8% получаемого урона' }
];
const TROPHY_BY_ID = {};
for (const t of TROPHIES) TROPHY_BY_ID[t.id] = t;

const TrophyMethods = {
    offerTrophy(bossName) {
        const have = this.player.trophies.map(x => x.id);
        const pool = TROPHIES.filter(t => !have.includes(t.id));
        if (!pool.length) return;                      // все три уже взяты в этом забеге
        const picks = Rand.shuffle(pool.slice()).slice(0, Math.min(3, pool.length));
        const options = picks.map(t => ({
            label: `${t.icon} ${t.name} — ${t.text}`,
            color: t.color,
            fn: () => { this.closeEventModal(); this.applyTrophy(t.id); this.offerBlessings('boss'); }
        }));
        this.showEventModal(`🏆 Трофей за победу над «${bossName}»`, 'Выберите постоянную награду. Она останется с вами до конца забега.', options, '', { noLeave: true });
    },

    applyTrophy(id) {
        const t = TROPHY_BY_ID[id], p = this.player;
        if (!t || p.trophies.some(x => x.id === id)) return;
        const hp0 = p.maxHp, mana0 = p.maxMana;
        p.trophies.push({ id: t.id });
        p.recalc();
        p.hp += Math.max(0, p.maxHp - hp0);
        p.mana += Math.max(0, p.maxMana - mana0);
        this.audio.play('levelup');
        this.renderer.showBanner(`${t.icon} ${t.name}`, t.color, 2.2);
        this.log(`<span style="color:${t.color}">Трофей получен: ${t.name} — ${t.text}</span>`);
        this.checkAchievements('trophy');
        this.updateUI();
    },

    renderTrophies() {
        const list = this.$('trophies-list');
        if (!list) return;
        const key = this.player.trophies.map(x => x.id).join(',');
        if (this._trophyKey === key) return;
        this._trophyKey = key;
        list.innerHTML = '';
        if (!this.player.trophies.length) { list.innerHTML = '<li class="inv-empty">Пока нет — победите босса</li>'; return; }
        for (const x of this.player.trophies) {
            const t = TROPHY_BY_ID[x.id];
            const li = document.createElement('li');
            li.className = 'gift';
            li.style.borderLeft = `4px solid ${t.color}`;
            li.innerHTML = `<span style="color:${t.color}">${t.icon} ${t.name}</span><small>${t.text}</small>`;
            list.appendChild(li);
        }
    }
};
