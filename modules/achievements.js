// modules/achievements.js — достижения. Хранятся между забегами (как бестиарий).
// Пока не открывают новый контент — только фиксируют успехи и дают небольшую разовую награду в золоте.

const ACHIEVEMENTS = [
    { id: 'first_floor',  name: 'Первый шаг',           desc: 'Спуститься на 2-й этаж',                 reward: 20 },
    { id: 'kills_100',    name: 'Убийца чудовищ',       desc: 'Убить 100 врагов (за все забеги)',       reward: 60 },
    { id: 'no_hit_boss',  name: 'Без единой царапины',  desc: 'Победить босса, не получив урона',       reward: 80 },
    { id: 'rich_run',     name: 'Богатый путешественник', desc: 'Собрать 1000 золота за один забег',    reward: 50 },
    { id: 'necro_army',   name: 'Повелитель мертвецов', desc: 'Поднять 20 мертвецов (за все забеги)',   reward: 60 },
    { id: 'no_curse',     name: 'Неискушённый',         desc: 'Спуститься на новый этаж, ни разу не надев проклятую вещь в этом забеге', reward: 40 },
    { id: 'low_hp_kill',  name: 'Последний шанс',       desc: 'Убить врага, имея меньше 10% здоровья',  reward: 30 },
    { id: 'floor_10',     name: 'Исследователь глубин', desc: 'Достичь 10-го этажа',                    reward: 100 },
    { id: 'floor_20',     name: 'Покоритель бездны',    desc: 'Достичь 20-го этажа',                    reward: 150 },
    { id: 'bandit_fight', name: 'Не запугать',          desc: 'Победить разбойников в бою',             reward: 30 },
    { id: 'all_trophies', name: 'Коллекционер трофеев', desc: 'Получить все три трофея боссов за один забег', reward: 70 }
];
const ACH_BY_ID = {};
for (const a of ACHIEVEMENTS) ACH_BY_ID[a.id] = a;

const AchievementMethods = {
    loadAchievements() { try { return JSON.parse(localStorage.getItem('rogue_achievements')) || {}; } catch (e) { return {}; } },
    saveAchievements() { try { localStorage.setItem('rogue_achievements', JSON.stringify(this.achievements)); } catch (e) {} },

    unlock(id) {
        if (this.achievements[id]) return;
        const a = ACH_BY_ID[id];
        if (!a) return;
        this.achievements[id] = { at: new Date().toISOString() };
        this.saveAchievements();
        const g = this.player.gainGold(a.reward);
        this.audio.play('levelup');
        this.renderer.showBanner(`🏅 ${a.name}`, '#ffd34a', 2.4);
        this.log(`<span style="color:#ffd34a">🏅 Достижение: ${a.name} — ${a.desc} (+${g} 💰)</span>`);
        this.updateUI();
    },

    // Вызывается в разных местах игры при событиях
    checkAchievements(kind, data) {
        const st = this.achStats;
        if (kind === 'floor') {
            if (this.floor >= 2) this.unlock('first_floor');
            if (this.floor >= 10) this.unlock('floor_10');
            if (this.floor >= 20) this.unlock('floor_20');
            if (!this.player.hasCursedGear()) this.unlock('no_curse');
        } else if (kind === 'kill') {
            st.kills = (st.kills || 0) + 1;
            if (st.kills >= 100) this.unlock('kills_100');
            if (this.player.hp / this.player.maxHp < 0.10) this.unlock('low_hp_kill');
        } else if (kind === 'raise') {
            st.raises = (st.raises || 0) + 1;
            if (st.raises >= 20) this.unlock('necro_army');
        } else if (kind === 'boss_no_hit') this.unlock('no_hit_boss');
        else if (kind === 'bandit_fight_won') this.unlock('bandit_fight');
        else if (kind === 'gold') { if (this.player.gold >= 1000) this.unlock('rich_run'); }
        else if (kind === 'trophy') { if (this.player.trophies.length >= 3) this.unlock('all_trophies'); }
        this.saveAchStats();
    },
    loadAchStats() { try { return JSON.parse(localStorage.getItem('rogue_ach_stats')) || {}; } catch (e) { return {}; } },
    saveAchStats() { try { localStorage.setItem('rogue_ach_stats', JSON.stringify(this.achStats)); } catch (e) {} },

    toggleAchievements() {
        if (!this.$('achievements-modal').classList.contains('hidden')) { this.closeAllModals(); return; }
        if (this.paused || this.inMenu || this.isGameOver) return;
        this.pauseForModal();
        this.renderAchievements();
        this.$('achievements-modal').classList.remove('hidden');
    },

    renderAchievements() {
        const list = this.$('achievements-list');
        list.innerHTML = '';
        let n = 0;
        for (const a of ACHIEVEMENTS) {
            const got = !!this.achievements[a.id];
            if (got) n++;
            const row = document.createElement('div');
            row.className = 'best-row' + (got ? '' : ' unknown');
            row.innerHTML = `<div class="best-thumb">${got ? '🏅' : '?'}</div>
                <div><b>${got ? a.name : '???'}</b><br><small>${got ? a.desc : 'Ещё не открыто'}</small></div>`;
            list.appendChild(row);
        }
        this.setText('achievements-count', `${n} / ${ACHIEVEMENTS.length}`);
    }
};
