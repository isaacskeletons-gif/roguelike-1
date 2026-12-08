// modules/encounters.js — случайные встречи и новые типы комнат:
// странник, раненый авантюрист, заброшенный лагерь, торговец проклятиями, пленник,
// заражённая комната, сокровищница, библиотека, места отдыха (костёр/источник),
// а также скрытая «репутация» (карма), которая незаметно подталкивает мир в ту или иную сторону.
// Подмешивается в класс Roguelike (см. конец game.js).

const ENCOUNTER_KINDS = ['wanderer', 'wounded', 'camp', 'curseTrader', 'prisoner', 'infested', 'treasure', 'library', 'rest'];

const EncounterMethods = {

    // Вызывается из populateLevel (events.js) для событий этого модуля
    buildEncounter(r, kind, takeCell, used) {
        const floor = this.floor;
        if (kind === 'wanderer') {
            const c = takeCell(r); if (!c) return;
            this.entities.push({ type: 'npc_event', kind: 'wanderer', x: c.x + 0.5, y: c.y + 0.5, done: false, sprite: SpriteFactory.wanderer() });
        } else if (kind === 'wounded') {
            const c = takeCell(r); if (!c) return;
            this.entities.push({ type: 'npc_event', kind: 'wounded', x: c.x + 0.5, y: c.y + 0.5, done: false, sprite: SpriteFactory.woundedNpc() });
        } else if (kind === 'camp') {
            const c = takeCell(r); if (!c) return;
            this.entities.push({ type: 'npc_event', kind: 'camp', x: c.x + 0.5, y: c.y + 0.5, done: false });
        } else if (kind === 'curseTrader') {
            const c = takeCell(r); if (!c) return;
            const offer = ItemGenerator.randomGear(floor, 1.0, true);     // всегда редкий и всегда проклятый — такова цена
            this.entities.push({ type: 'npc_event', kind: 'curseTrader', x: c.x + 0.5, y: c.y + 0.5, done: false, offer, sprite: SpriteFactory.curseTraderNpc() });
        } else if (kind === 'prisoner') {
            const c = takeCell(r); if (!c) return;
            this.entities.push({ type: 'npc_event', kind: 'prisoner', x: c.x + 0.5, y: c.y + 0.5, done: false });
        } else if (kind === 'infested') {
            used.add(r.cx + ',' + r.cy);
            const n = Rand.int(3, 5);
            for (let i = 0; i < n; i++) {
                const c = takeCell(r);
                if (c) this.entities.push({ type: 'hazard', kind: 'spore', x: c.x + 0.5, y: c.y + 0.5, r: 1.5, pulseT: Rand.range(0, 2) });
            }
            const cc = takeCell(r);
            if (cc) this.entities.push(this.makeChest(cc.x + 0.5, cc.y + 0.5, false, 0.45));  // награда за риск
        } else if (kind === 'treasure') {
            for (let i = 0; i < 3; i++) {
                const c = takeCell(r);
                if (c) this.entities.push(this.makeChest(c.x + 0.5, c.y + 0.5, false, 0.2));
            }
        } else if (kind === 'library') {
            const kinds = ['spell', 'buff', 'lore'];
            for (let i = 0; i < Rand.int(2, 3); i++) {
                const c = takeCell(r);
                if (c) this.entities.push({ type: 'npc_event', kind: 'book', bookKind: Rand.pick(kinds), x: c.x + 0.5, y: c.y + 0.5, done: false });
            }
        } else if (kind === 'rest') {
            const c = takeCell(r); if (!c) return;
            this.entities.push({ type: 'rest', kind: Rand.chance(0.5) ? 'campfire' : 'spring', x: c.x + 0.5, y: c.y + 0.5, uses: 2 });
        }
    },

    // ---------- Взаимодействие (вызывается из interact()/E) ----------
    useEncounter(e) {
        switch (e.kind) {
            case 'wanderer': return this.talkWanderer(e);
            case 'wounded': return this.talkWounded(e);
            case 'camp': return this.useCamp(e);
            case 'curseTrader': return this.talkCurseTrader(e);
            case 'prisoner': return this.talkPrisoner(e);
            case 'book': return this.readBook(e);
        }
    },

    adjustKarma(n) { this.karma = Math.max(-100, Math.min(100, (this.karma || 0) + n)); },

    // Показывает чекпойнт на минимапе/карте, как «слух» от странника
    revealFloorHint() {
        this.floorRevealed = true;
        this.renderer.showBanner('Странник указал путь — карта чуть яснее', '#9cf', 1.8);
    },

    talkWanderer(e) {
        const p = this.player;
        const potionIdx = p.inventory.findIndex(it => it.itemType === 'potion');
        this.showEventModal('🧳 Странник', 'У костра сидит путник. «Поделишься чем-нибудь? Я в долгу не останусь».', [
            { label: potionIdx >= 0 ? 'Отдать зелье лечения' : 'Отдать зелье лечения (нет зелий)', disabled: potionIdx < 0,
              fn: () => { p.inventory.splice(potionIdx, 1); const g = p.gainGold(20 + this.floor * 4); this.revealFloorHint(); this.adjustKarma(5);
                          this.log(`<span style="color:#9cf">Странник благодарен: +${g} 💰 и слух о подземелье.</span>`); e.done = true; this.closeEventModal(); this.updateUI(); } },
            { label: `Дать ${25 + this.floor * 3} 💰`, disabled: p.gold < 25 + this.floor * 3,
              fn: () => { p.gold -= 25 + this.floor * 3; const it = ItemGenerator.randomGear(this.floor); this.giveItem(it); this.adjustKarma(5);
                          this.log(`<span style="color:#9cf">Странник отдаёт вещь: ${it.name}</span>`); e.done = true; this.closeEventModal(); this.updateUI(); } },
            { label: 'Прогнать', fn: () => { this.adjustKarma(-5); this.log('Странник уходит ни с чем.'); e.done = true; this.closeEventModal(); } }
        ], '', { noLeave: true });
    },

    talkWounded(e) {
        const p = this.player;
        this.showEventModal('🩸 Раненый авантюрист', 'У стены сидит израненный искатель приключений, еле держится.', [
            { label: 'Спасти (перевязать раны)', fn: () => {
                  const g = p.gainGold(15 + this.floor * 5); const it = Rand.chance(0.5) ? ItemGenerator.randomGear(this.floor) : null;
                  this.adjustKarma(10); this.audio.play('pickup');
                  this.log(`<span style="color:#7f7">Спасён! +${g} 💰${it ? ', ' + it.name : ''}</span>`);
                  if (it) this.giveItem(it);
                  e.done = true; this.closeEventModal(); this.updateUI();
              } },
            { label: 'Ограбить', fn: () => { const g = p.gainGold(10 + this.floor * 4); this.adjustKarma(-15); this.audio.play('coin');
                  this.log(`<span style="color:#f93">Вы забрали его последнее: +${g} 💰</span>`); e.done = true; this.closeEventModal(); this.updateUI(); } },
            { label: 'Оставить', fn: () => { e.done = true; this.closeEventModal(); } }
        ], '', { noLeave: true });
    },

    useCamp(e) {
        if (e.done) return;
        e.done = true;
        if (Rand.chance(0.3)) {
            this.audio.play('alarm');
            this.renderer.showBanner('Это была засада!', '#f55');
            this.log('<span style="color:#f55">В лагере засада!</span>');
            for (let i = 0; i < 2; i++) {
                const a = Math.random() * Math.PI * 2, x = e.x + Math.cos(a) * 1.3, y = e.y + Math.sin(a) * 1.3;
                if (!this.mapGen.isWalkable(this.map, x, y)) continue;
                const en = this.spawnEnemy(this.pickEnemyType(), x, y);
                en.alert = 12;
                this.entities.push(en);
            }
        } else {
            const g = this.player.gainGold(15 + this.floor * 5);
            this.audio.play('pickup');
            this.log(`<span style="color:gold">Лагерь заброшен, но в нём есть припасы: +${g} 💰</span>`);
            if (Rand.chance(0.5)) this.entities.push(ItemGenerator.place(ItemGenerator.generatePotion(this.floor), e.x, e.y));
            this.updateUI();
        }
    },

    talkCurseTrader(e) {
        const p = this.player, price = 45 + this.floor * 10;
        this.showEventModal('🕯 Торговец проклятиями', 'Фигура в капюшоне протягивает мощный предмет. «Сила есть сила — платить придётся тьмой».', [
            { label: `Принять дар за ${price} 💰: ${e.offer.name}`, disabled: p.gold < price,
              fn: () => { p.gold -= price; this.giveItem(e.offer); this.adjustKarma(-5); this.audio.play('curse');
                          this.log(`<span style="color:#d6407a">Получено проклятое: ${e.offer.name}</span>`); e.done = true; this.closeEventModal(); this.updateUI(); } }
        ], describeItem(e.offer), { noLeave: false });
    },

    talkPrisoner(e) {
        const p = this.player;
        this.showEventModal('⛓ Пленник', 'В клетке сидит незнакомец. «Выпусти меня, не пожалеешь!»', [
            { label: 'Освободить', fn: () => {
                  const roll = Rand.next();
                  this.adjustKarma(15);
                  if (roll < 0.1) {
                      this.audio.play('mimic');
                      const en = this.spawnEnemy(ENEMY_TYPES.find(t => t.bandit), e.x, e.y, true);
                      en.alert = 12; this.entities.push(en);
                      this.renderer.showBanner('Обман! Это ловушка', '#f55');
                      this.log('<span style="color:#f55">Это была ловушка — пленник нападает!</span>');
                  } else {
                      const g = p.gainGold(20 + this.floor * 6); const it = ItemGenerator.randomGear(this.floor, roll < 0.3 ? 0.3 : 0);
                      this.giveItem(it); this.audio.play('levelup');
                      this.log(`<span style="color:#7f7">Пленник благодарен: +${g} 💰, ${it.name}</span>`);
                  }
                  e.done = true; this.closeEventModal(); this.updateUI();
              } },
            { label: 'Ограбить клетку', fn: () => { const g = p.gainGold(10 + this.floor * 3); this.adjustKarma(-10);
                  this.log(`<span style="color:#f93">Забрано из клетки: +${g} 💰</span>`); e.done = true; this.closeEventModal(); this.updateUI(); } },
            { label: 'Уйти', fn: () => { e.done = true; this.closeEventModal(); } }
        ], '', { noLeave: true });
    },

    readBook(e) {
        if (e.done) return;
        e.done = true;
        const p = this.player;
        if (e.bookKind === 'spell') {
            const it = ItemGenerator.generateScroll(Rand.chance(0.5) ? 'fireball' : 'cleanse');
            this.giveItem(it);
            this.audio.play('pickup');
            this.log(`<span style="color:#9cf">Книга заклинаний: получен ${it.name}</span>`);
        } else if (e.bookKind === 'buff') {
            p.blessing = Rand.pick(['rage', 'haste', 'regen']);
            p.recalc();
            this.audio.play('levelup');
            const names = { rage: '+25% урона', haste: 'скорость', regen: 'регенерация' };
            this.log(`<span style="color:#9cf">Книга тайн: благословение до конца этажа — ${names[p.blessing]}</span>`);
        } else {
            const candidates = ENEMY_TYPES.filter(t => !t.minion && !(this.bestiary[t.name] && this.bestiary[t.name].seen));
            if (candidates.length) {
                const t = Rand.pick(candidates);
                this.entry(t.name).seen = 1;
                this.saveBestiary();
                this.log(`<span style="color:#9cf">Книга знаний: открыта запись о «${t.name}» в бестиарии (${controlKeyName(this.controls.bestiary)})</span>`);
            } else { p.gainXp(Math.round(10 + this.floor * 2)); this.log('<span style="color:#9cf">Книга знаний: немного опыта.</span>'); }
            this.audio.play('ui');
        }
        this.updateUI();
    },

    // ---------- Места отдыха ----------
    useRest(e) {
        if (e.uses <= 0) return;
        const p = this.player;
        e.uses--;
        if (Rand.chance(0.18)) {
            this.audio.play('alarm');
            this.renderer.showBanner('Отдых потревожен!', '#f55', 1.6);
            this.log('<span style="color:#f55">Отдых прерван нападением!</span>');
            for (let i = 0; i < 2; i++) {
                const a = Math.random() * Math.PI * 2, x = e.x + Math.cos(a) * 1.4, y = e.y + Math.sin(a) * 1.4;
                if (!this.mapGen.isWalkable(this.map, x, y)) continue;
                const en = this.spawnEnemy(this.pickEnemyType(), x, y);
                en.alert = 12; this.entities.push(en);
            }
            return;
        }
        if (e.kind === 'campfire') {
            const h = Math.round(p.maxHp * 0.3 + this.floor);
            p.heal(h);
            this.renderer.addEffect('ring', e.x, e.y, 0.6, 0.8);
            this.audio.play('drink');
            this.log(`<span style="color:#f93">Костёр: +${h} HP (осталось использований: ${e.uses})</span>`);
        } else {
            const m = Math.round(p.maxMana * 0.3 + this.floor);
            p.restoreMana(m);
            this.renderer.addEffect('ring_ice', e.x, e.y, 0.6, 0.8);
            this.audio.play('drink');
            this.log(`<span style="color:#8cf">Источник: +${m} маны (осталось использований: ${e.uses})</span>`);
        }
        this.updateStats();
    },

    // ---------- Заражённая комната: периодический урон ядом ----------
    updateHazards(dt) {
        if (!this._hazardHit) this._hazardHit = {};
        for (const h of this.entities) {
            if (h.type !== 'hazard') continue;
            h.pulseT -= dt;
            if (h.pulseT > 0) continue;
            h.pulseT = 1.4;
            if (this.dist(this.player, h) < h.r) this.inflictPlayer('poison', 2.2);
            for (const en of this.entities) {
                if (en.type === 'enemy' && en.alive && !en.passive && this.dist(en, h) < h.r) Status.add(en, 'poison', 2.2, this.enemyStatusPower('poison') * 0.6);
            }
        }
    },

    // Общий помощник: даёт предмет в инвентарь или кладёт на пол, если он полон
    giveItem(it) {
        const p = this.player;
        if (p.inventory.length < BALANCE.player.maxInventory) p.inventory.push(it);
        else this.entities.push(ItemGenerator.place(it, p.x, p.y));
    }
};
