// modules/ui.js — интерфейс: лог, панели, инвентарь, окна (торговец, события, навыки), рекорды, меню.
// Подмешивается в класс Roguelike (см. конец game.js).

const UIMethods = {

    $(id) { return document.getElementById(id); },
    setText(id, v) { const el = document.getElementById(id); if (el) el.innerText = v; },

    log(msg) {
        const logEl = this.$('log');
        if (!logEl) return;
        const entry = document.createElement('div');
        entry.innerHTML = `> ${msg}`;
        logEl.insertBefore(entry, logEl.firstChild);
        while (logEl.children.length > 25) logEl.removeChild(logEl.lastChild);
    },

    // ---------- Панели ----------
    updateStats() {
        const p = this.player, b = p.bonus;
        const st = (base, bonus) => `${base + bonus}`;
        this.setText('floor', this.floor);
        this.setText('biome-name', this.biome ? this.biome.name : '');
        this.setText('class-name', `${CLASSES[p.classId].icon} ${p.className}`);
        this.setText('level', p.level);
        this.setText('hp', Math.max(0, Math.ceil(p.hp)));
        this.setText('max-hp', p.maxHp);
        this.setText('mana', Math.floor(p.mana));
        this.setText('max-mana', p.maxMana);
        this.setText('xp', `${p.xp} / ${BALANCE.xpToNext(p.level)}`);
        this.setText('points', p.points);
        this.setText('skill-points', p.skillPoints);
        this.setText('gold', p.gold);
        const sp = SPELLS[p.currentSpell];
        this.setText('spell-label', `${sp.name} (${controlKeyName(this.controls.cycleSpell)}) · ${p.spellCostFor(p.currentSpell)} МП`);
        this.setText('status-label', Status.text(p));
        const q = this.quest;
        this.setText('quest-label', q ? `📜 ${q.text}: ${q.type === 'kill' ? q.progress + '/' + q.count : Math.min(p.stones, q.count) + '/' + q.count} (до эт. ${q.deadline})` : '');
        this.setText('shield-label', p.shield > 0 ? `${p.shieldKind === 'magic' ? '🔵 Магический барьер' : '🛡 Защитный щит'}: ${Math.ceil(p.shield)} · ${Math.ceil(p.shieldT)} с` : '');
        this.renderGifts();
        this.renderTrophies();
        this.renderArmy();
        this.setText('str', st(p.str, b.str || 0));
        this.setText('dex', st(p.dex, b.dex || 0));
        this.setText('int', st(p.int, b.int || 0));
        this.setText('armor', `${p.armorValue} · −${Math.round(p.armorValue / (p.armorValue + BALANCE.loot.armorK) * 100)}%`);
        this.setText('seed-label', this.runSeed ? `Сид: ${this.runSeed}${this.isDaily ? ' (ежедневный)' : ''}` : '');
        const ab = ABILITIES[p.ability];
        this.setText('ability-label', `${ab.name} (${controlKeyName(this.controls.ability)}) · ${p.abilityCooldown > 0 ? Math.ceil(p.abilityCooldown) + ' с' : 'готово'}`);
        const bl = { rage: 'Ярость +25% урона', haste: 'Спешка', regen: 'Регенерация' };
        this.setText('blessing-label', p.blessing ? `Благословение: ${bl[p.blessing]}` : '');

        this.updateEquipmentPanel();
        const blockHint = p.canPhysicalBlock ? (p.blockActive ? 'активен' : 'готов') : 'нет';
        this.setText('block-label', `Блок: ${blockHint}`);
        this.setText('dodge-label', `Уворот: ${Math.round(p.dodgeChance * 100)}%`);
    },

    // Список благословений богов (перестраиваем, только если изменился)
    renderGifts() {
        const list = this.$('gifts-list');
        if (!list) return;
        const key = this.player.gifts.map(g => g.id + g.q).join(',');
        if (this._giftKey === key) return;
        this._giftKey = key;
        list.innerHTML = '';
        if (!this.player.gifts.length) { list.innerHTML = '<li class="inv-empty">Пока нет — ищите святилища, арены и побеждайте боссов</li>'; return; }
        const grouped = {};
        for (const g of this.player.gifts) (grouped[g.id] = grouped[g.id] || []).push(g);
        for (const id in grouped) {
            const b = BLESSING_BY_ID[id], god = GODS[b.god], arr = grouped[id];
            const li = document.createElement('li');
            li.className = 'gift';
            li.style.borderLeft = `4px solid ${god.color}`;
            li.title = arr.map(g => b.text(g.q)).join('\n');
            li.innerHTML = `<span style="color:${god.color}">${god.icon} ${b.name}${arr.length > 1 ? ' ×' + arr.length : ''}</span><small>${b.text(arr[0].q)}</small>`;
            list.appendChild(li);
        }
    },

    updateEquipmentPanel() {
        const p = this.player;
        const avatar = this.$('gear-avatar');
        if (avatar) {
            const ctx = avatar.getContext('2d');
            ctx.clearRect(0, 0, avatar.width, avatar.height);
            ctx.fillStyle = '#171717'; ctx.fillRect(0, 0, avatar.width, avatar.height);
            const spr = SpriteFactory.hero(p.classId);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(spr.canvas, 8, 2, 80, 104);
            this.renderer.drawHeroEquipment(ctx, p, 48, 106, 104);
        }
        this.setText('gear-class-label', p.className);
        const slots = [
            ['equip-weapon', p.equipment.weapon], ['equip-offhand', p.equipment.offhand],
            ['equip-armor', p.equipment.armor], ['equip-accessory', p.equipment.accessory]
        ];
        for (const [id, item] of slots) {
            const el = this.$(id); if (!el) continue;
            const canvas = el.querySelector('canvas'), name = el.querySelector('span');
            if (name) { name.textContent = item ? item.name : 'Пусто'; name.style.color = item && item.color ? item.color : '#aaa'; }
            if (canvas) {
                const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, canvas.width, canvas.height);
                if (item) { const icon = SpriteFactory.icon(SpriteFactory.itemIconKind(item)); ctx.imageSmoothingEnabled = false; ctx.drawImage(icon.canvas, 2, 2, 36, 36); }
            }
            el.title = item ? describeItem(item) : 'Слот пуст. Нажмите, чтобы снять экипированный предмет.';
            el.classList.toggle('empty', !item);
        }
    },

    updateInventory() {
        const grid = this.$('inventory-list');
        if (!grid) return;
        const items = this.player.inventory;
        if (this.selectedInventoryIndex >= items.length) this.selectedInventoryIndex = null;
        grid.innerHTML = '';
        for (let i = 0; i < BALANCE.player.maxInventory; i++) {
            const item = items[i];
            const slot = document.createElement('button');
            slot.type = 'button'; slot.className = 'inventory-slot' + (item ? '' : ' empty') + (this.selectedInventoryIndex === i ? ' selected' : '');
            slot.setAttribute('aria-label', item ? item.name : `Пустая ячейка ${i + 1}`);
            if (item) {
                slot.title = `${item.name}\n${describeItem(item)}\nНажмите, чтобы выбрать предмет`;
                slot.style.borderColor = item.color || '#777';
                const icon = SpriteFactory.icon(SpriteFactory.itemIconKind(item));
                const canvas = document.createElement('canvas'); canvas.width = canvas.height = 40;
                const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(icon.canvas, 1, 1, 38, 38);
                slot.appendChild(canvas);
                if (item.amount > 1) {
                    const amount = document.createElement('span'); amount.className = 'slot-amount'; amount.textContent = `×${item.amount}`; slot.appendChild(amount);
                }
                slot.addEventListener('click', () => { this.selectedInventoryIndex = i; this.updateInventory(); });
            }
            grid.appendChild(slot);
        }
        this.setText('inventory-count', `${items.length}/${BALANCE.player.maxInventory}`);
        this.renderInventoryDetails();
    },

    renderInventoryDetails() {
        const i = this.selectedInventoryIndex, item = i == null ? null : this.player.inventory[i];
        const box = this.$('inventory-info'), use = this.$('inventory-use'), drop = this.$('inventory-drop');
        if (box) {
            if (!item) box.textContent = 'Выберите предмет';
            else {
                const qty = item.amount > 1 ? ` ×${item.amount}` : '';
                const desc = describeItem(item);
                box.textContent = `${item.name}${qty}${desc ? '\n' + desc : ''}`;
            }
        }
        const usable = item && ['weapon','offhand','armor','accessory','potion','mana_potion','scroll'].includes(item.itemType);
        if (use) { use.disabled = !usable; use.textContent = item ? (['weapon','offhand','armor','accessory'].includes(item.itemType) ? 'Экипировать' : item.itemType === 'potion' ? 'Выпить' : item.itemType === 'mana_potion' ? 'Выпить МП' : 'Применить') : 'Применить'; }
        if (drop) drop.disabled = !item;
    },

    useSelectedItem() { if (this.selectedInventoryIndex != null) this.useItem(this.selectedInventoryIndex); },
    dropSelectedItem() { if (this.selectedInventoryIndex != null) this.dropItem(this.selectedInventoryIndex); },

    updateUI() { this.updateStats(); this.updateInventory(); },

    updateViewUI() { this.setText('view-label', `Камера: ${VIEW_NAMES[this.renderer.viewMode]}`); },
    updateSoundUI() { this.setText('sound-btn', this.audio.enabled ? `🔊 Звук (${controlKeyName(this.controls.sound)})` : `🔇 Звук (${controlKeyName(this.controls.sound)})`); },

    // ---------- Меню ----------
    updateKeyUI() {
        const host = this.$('key-bindings'); if (!host) return;
        host.innerHTML = '';
        for (const action of Object.keys(CONTROL_LABELS)) {
            const row = document.createElement('div'); row.className = 'key-bind-row';
            const label = document.createElement('span'); label.textContent = CONTROL_LABELS[action];
            const btn = document.createElement('button'); btn.id = `bind-${action}`;
            btn.textContent = this.rebinding === action ? 'Нажмите клавишу…' : controlKeyName(this.controls[action]);
            btn.addEventListener('click', () => this.rebindKey(action));
            row.append(label, btn); host.appendChild(row);
        }
        const put = (id, action, text) => this.setText(id, `${controlKeyName(this.controls[action])} — ${text}`);
        put('help-movement','forward','вперёд');
        this.setText('help-movement', `${controlKeyName(this.controls.forward)} / ${controlKeyName(this.controls.backward)} / ${controlKeyName(this.controls.left)} / ${controlKeyName(this.controls.right)} — движение`);
        put('help-attack','attack','атака (также ЛКМ)'); put('help-spell','spell','заклинание (также ПКМ)');
        put('help-ability','ability','умение класса'); put('help-potion','potion','быстрое зелье');
        put('help-interact','interact','действие: сундук, алтарь, торговец'); put('help-cycle','cycleSpell','сменить заклинание');
        put('help-raise','raise','поднять павшего'); put('help-hypno','hypno','гипноз');
        put('help-block','block','физический блок (удерживать)'); put('help-magic-shield','magicShield','магический щит');
        put('help-skills','skills','навыки'); put('help-bestiary','bestiary','бестиарий');
        put('help-sound','sound','звук'); put('help-pause','pause','пауза');
        this.setText('help-camera', `${controlKeyName(this.controls.camera)} — сменить камеру · ${controlKeyName(this.controls.viewFps)} — первое лицо · ${controlKeyName(this.controls.viewTps)} — третье лицо · ${controlKeyName(this.controls.viewTop)} — сверху`);
        this.setText('camera-cycle-btn', `Камера (${controlKeyName(this.controls.camera)})`);
        this.setText('pause-open-btn', `Пауза (${controlKeyName(this.controls.pause)})`);
        this.setText('bestiary-open-btn', `📖 Бестиарий (${controlKeyName(this.controls.bestiary)})`);
        this.setText('skills-open-btn', `Умения (${controlKeyName(this.controls.skills)})`);
        this.setText('skills-close-btn', `ЗАКРЫТЬ (${controlKeyName(this.controls.skills)})`);
        this.setText('bestiary-close-btn', `ЗАКРЫТЬ (${controlKeyName(this.controls.bestiary)})`);
    },
    showSettings() { this.updateKeyUI(); this.$('settings-menu').classList.remove('hidden'); },
    hideSettings() { this.rebinding = null; this.$('settings-menu').classList.add('hidden'); this.updateKeyUI(); },
    rebindKey(action) { this.rebinding = action; this.updateKeyUI(); },
    resetControls() {
        this.controls = Object.assign({}, DEFAULT_CONTROLS);
        try { localStorage.setItem('rogue_keys', JSON.stringify(this.controls)); } catch (e) {}
        this.rebinding = null; this.updateKeyUI();
    },

    selectClass(id) {
        this.classId = id;
        document.querySelectorAll('.class-btn').forEach(b => b.classList.toggle('selected', b.dataset.cls === id));
        const c = CLASSES[id];
        this.setText('class-desc', `${c.desc}  [умение: ${controlKeyName(this.controls.ability)} · СИЛ ${c.str} · ЛОВ ${c.dex} · ИНТ ${c.int} · HP ${c.hp} · мана ${c.mana}]`);
    },

    renderMenuRecords() {
        const r = this.records, parts = [];
        if (r.best) parts.push(`🏆 Рекорд: ${r.best.score} очков (этаж ${r.best.floor}, ${r.best.cls}, сид «${r.best.seed}»)`);
        const d = r.daily && r.daily[this.todayKey()];
        parts.push(d ? `📅 Сегодняшний забег: ${d.score} очков (этаж ${d.floor})` : '📅 Ежедневный забег сегодня ещё не пройден');
        this.setText('record-line', parts.join('\n'));
    },

    // ---------- Рекорды ----------
    todayKey() {
        const d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    },
    loadRecords() { try { return JSON.parse(localStorage.getItem('rogue_records')) || {}; } catch (e) { return {}; } },
    saveRecords() { try { localStorage.setItem('rogue_records', JSON.stringify(this.records)); } catch (e) {} },
    computeScore() {
        const p = this.player;
        return this.floor * 120 + this.stats.kills * 6 + p.level * 25 + Math.floor(p.gold / 5);
    },
    submitRecord(final) {
        const score = this.computeScore(), r = this.records;
        let newBest = false;
        if (!r.best || score > r.best.score) { r.best = { score, floor: this.floor, seed: this.runSeed, cls: this.player.className }; newBest = true; }
        if (this.isDaily) {
            r.daily = r.daily || {};
            const k = this.todayKey();
            if (!r.daily[k] || score > r.daily[k].score) r.daily[k] = { score, floor: this.floor };
        }
        if (final) r.runs = (r.runs || 0) + 1;
        this.saveRecords();
        return { score, newBest };
    },

    showGameOver() {
        const res = this.submitRecord(true), p = this.player;
        this.setText('gameover-text',
            `Этаж: ${this.floor}   Уровень: ${p.level}   Убито: ${this.stats.kills}\n` +
            `Очки: ${res.score}${res.newBest ? '  🏆 НОВЫЙ РЕКОРД!' : ''}\n` +
            `Класс: ${p.className}   Сид: ${this.runSeed}${this.isDaily ? ' (ежедневный)' : ''}`);
        this.$('gameover-screen').classList.remove('hidden');
    },
    restartSameSeed() { try { localStorage.setItem('rogue_last_seed', this.runSeed); } catch (e) {} location.reload(); },
    restartNew() { try { localStorage.removeItem('rogue_last_seed'); } catch (e) {} location.reload(); },

    // ---------- Окна ----------
    pauseForModal() {
        this.modalGuardUntil = performance.now() + 500;      // защита от «сквозного» нажатия (палец ещё на экране)
        this.paused = true;
        this.keys = {};
        this.touchMove = { x: 0, y: 0 };
        if (document.pointerLockElement) document.exitPointerLock();
    },
    closeAllModals() {
        for (const id of ['trader-modal', 'event-modal', 'skills-modal', 'pause-menu', 'bestiary-modal', 'achievements-modal']) this.$(id).classList.add('hidden');
        document.body.classList.remove('drawer-open', 'drawer-left-open');
        this.paused = false;
    },
    isModalOpen() { return this.paused; },

    leaveDrawer() {
        const cl = document.body.classList;
        if (cl.contains('drawer-open') || cl.contains('drawer-left-open')) this.closeAllModals();
    },

    openPause() {
        this.leaveDrawer();
        if (this.paused || this.inMenu || this.isGameOver) return;
        this.pauseForModal();
        this.$('pause-menu').classList.remove('hidden');
    },

    showEventModal(title, text, options, extra = '', opts = {}) {
        this.pauseForModal();
        this.setText('event-title', title);
        this.setText('event-text', text);
        this.setText('event-extra', extra);
        const box = this.$('event-options');
        box.innerHTML = '';
        for (const o of options) {
            const b = document.createElement('button');
            b.className = 'menu-btn wide';
            b.textContent = o.label;
            b.disabled = !!o.disabled;
            if (o.color) { b.style.borderLeft = `8px solid ${o.color}`; b.style.textAlign = 'left'; }
            b.onclick = o.fn;
            box.appendChild(b);
        }
        if (!opts.noLeave) {
            const leave = document.createElement('button');
            leave.className = 'menu-btn wide secondary';
            leave.textContent = 'Уйти';
            leave.onclick = () => this.closeEventModal();
            box.appendChild(leave);
        }
        this.$('event-modal').classList.remove('hidden');
    },
    closeEventModal() { this.$('event-modal').classList.add('hidden'); this.paused = false; },

    // ---------- Дерево навыков ----------
    toggleSkills() {
        this.leaveDrawer();
        if (!this.$('skills-modal').classList.contains('hidden')) { this.closeAllModals(); return; }
        if (this.paused || this.inMenu || this.isGameOver) return;
        this.pauseForModal();
        this.renderSkills();
        this.$('skills-modal').classList.remove('hidden');
    },
    renderSkills() {
        const p = this.player, wrap = this.$('skills-tree');
        this.setText('skills-points', p.skillPoints);
        wrap.innerHTML = '';
        for (const bid in BRANCHES) {
            if (bid === 'necro' && p.classId !== 'necromancer') continue;
            const col = document.createElement('div');
            col.className = 'skill-branch';
            col.innerHTML = `<h3>${BRANCHES[bid]}</h3>`;
            for (const sk of SKILLS.filter(s => s.branch === bid)) {
                const rank = p.skills[sk.id] || 0;
                const unlocked = !sk.req || (p.skills[sk.req] || 0) > 0;
                const node = document.createElement('div');
                node.className = 'skill-node' + (rank ? ' learned' : '') + (unlocked ? '' : ' locked');
                node.innerHTML = `<div class="skill-name">${sk.name} <span class="skill-rank">${rank}/${sk.max}</span></div>
                                  <div class="skill-desc">${sk.desc}${sk.req && !unlocked ? `<br><i>Требуется: ${SKILL_BY_ID[sk.req].name}</i>` : ''}</div>`;
                const btn = document.createElement('button');
                btn.textContent = rank >= sk.max ? 'Макс.' : 'Изучить';
                btn.disabled = !p.canLearn(sk.id);
                btn.onclick = () => this.learnSkill(sk.id);
                node.appendChild(btn);
                col.appendChild(node);
            }
            wrap.appendChild(col);
        }
    },
    learnSkill(id) {
        if (this.player.learn(id)) {
            this.refreshAllies();
            this.audio.play('levelup');
            this.renderSkills();
            this.updateUI();
        }
    }
};
