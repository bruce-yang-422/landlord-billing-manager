function currentBillingSeason() {
  return billingSeasonDays(document.getElementById('taipowerStartDate')?.value || '', document.getElementById('taipowerEndDate')?.value || '');
}

function currentMeterAlignment() {
  const value = id => document.getElementById(id)?.value || '';
  if (value('reading6Prev') === '' || value('reading6Curr') === '') throw new Error('請選擇台電計費期間的起始與結束抄表紀錄。');
  const first = { date: value('billingStartReading'), reading: Number(value('reading6Prev')) };
  const last = { date: value('billingEndReading'), reading: Number(value('reading6Curr')) };
  const from = value('taipowerStartDate'), to = value('taipowerEndDate');
  const result = alignMeterPeriod(first, last, from, to);
  return { ...result, note: meterAlignmentNote(first, last, from, to, result) };
}

// ── 即時電費預覽 ───────────────────────────────────────────

function updateElectricityPreview() {
  const totalBill  = parseFloat(document.getElementById('taipowerBill')?.value) || 0;
  const totalUnits = parseFloat(document.getElementById('taipowerUnits')?.value) || 0;
  let period;
  try { period = currentBillingSeason(); } catch (_) { /* 等待有效帳期 */ }
  const seasonEl = document.getElementById('season');
  if (seasonEl) seasonEl.value = period?.season || '';
  const seasonHint = document.getElementById('seasonPeriodHint');
  if (seasonHint) seasonHint.textContent = period ? billingSeasonNote(period) : '填寫帳單用電起訖日後，自動計算夏月及非夏月天數。';

  const hasReadings = document.getElementById('reading6Prev')?.value !== '' && document.getElementById('reading6Curr')?.value !== '';
  let alignment;
  try { alignment = currentMeterAlignment(); } catch (_) { /* 未完成或無效資料不預覽電費 */ }
  const e6 = alignment?.usage ?? NaN;
  const e5 = totalUnits - e6;

  // 更新度數顯示
  const usage5El = document.getElementById('usage5F');
  const usage6El = document.getElementById('usage6F');
  if (usage5El) usage5El.textContent = (hasReadings && totalUnits > 0 && e5 >= 0) ? `${Number(e5.toFixed(2))} 度` : '—';
  if (usage6El) usage6El.textContent = (hasReadings && e6 >= 0) ? `${Number(e6.toFixed(2))} 度${alignment.estimated ? '（估算）' : ''}` : '—';

  if (hasReadings && totalBill > 0 && totalUnits > 0 && e6 >= 0 && e5 >= 0) {
    const result = calcProgressiveSplit(totalBill, totalUnits, e6, period);
    const f5 = `$${result.fee5.toLocaleString()}`;
    const f6 = `$${result.fee6.toLocaleString()}`;

    const ids5 = ['elecFee5F', 'elecFee5F_card'];
    const ids6 = ['elecFee6F', 'elecFee6F_card'];
    ids5.forEach(id => { const el = document.getElementById(id); if (el) el.textContent = f5; });
    ids6.forEach(id => { const el = document.getElementById(id); if (el) el.textContent = f6; });
  } else {
    ['elecFee5F', 'elecFee5F_card', 'elecFee6F', 'elecFee6F_card'].forEach(id => {
      const el = document.getElementById(id); if (el) el.textContent = '—';
    });
  }
  updateBillTotals();
}

// ── 即時水費預覽 ───────────────────────────────────────────

function currentWaterSettlement() {
  return calcWaterSettlement(Number(document.getElementById('totalWater')?.value || 0), appData.units,
    document.getElementById('waterStartDate')?.value || '', document.getElementById('waterEndDate')?.value || '');
}

function waterChargeIsEnabled() { return document.getElementById('includeWater')?.checked !== false; }
function rentChargeIsEnabled(unitId) { return document.getElementById(`${unitId}_includeRent`)?.checked !== false; }

function waivedWaterNote(settlement) {
  const total = settlement.owner + Object.values(settlement.fees).reduce((sum, fee) => sum + fee, 0);
  return `【本期水費不收取】\n原分攤金額保留供核對，不計入應繳總額，也不抵扣儲值。\n本期水費共 ${total.toLocaleString('zh-TW')} 元，全數由房東吸收。`;
}

function updateWaterPreview() {
  let result, error;
  try { result = currentWaterSettlement(); } catch (e) { error = e; }
  appData.units.forEach(u => {
    [`waterFee${u.id}`, `waterFee${u.id}_card`].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = result ? `$${result.fees[u.id].toLocaleString()}${waterChargeIsEnabled() ? '' : '（本期不收）'}` : '待確認';
    });
  });
  const owner = document.getElementById('waterOwnerFee');
  if (owner) owner.textContent = result ? `$${(result.owner + (waterChargeIsEnabled() ? 0 : Object.values(result.fees).reduce((sum, fee) => sum + fee, 0))).toLocaleString()}` : '—';
  const hint = document.getElementById('waterPeriodHint');
  if (hint) hint.textContent = error ? error.message : [result.note || '本次無水費。', waterChargeIsEnabled() ? '' : waivedWaterNote(result)].filter(Boolean).join('\n\n');
  updateBillTotals();
}

// ── 存檔單戶帳單 ───────────────────────────────────────────

function selectedBillCreditItems(unitId) {
  return CREDIT_ITEMS.filter(([key]) => {
    const checkbox = document.getElementById(`${unitId}_credit_${key}`);
    return checkbox ? checkbox.checked : DEFAULT_CREDIT_ITEMS.includes(key);
  }).map(([key]) => key);
}

function currentBillDraft() {
  const number = id => {
    const value = document.getElementById(id)?.value ?? '';
    const result = value === '' ? 0 : Number(value);
    if (!Number.isFinite(result) || result < 0) throw new Error('費用與讀數請填入有效的非負數字。');
    return result;
  };
  const includeElectricity = document.getElementById('includeElectricity')?.checked !== false;
  number('totalWater');
  const waterSettlement = currentWaterSettlement();
  const waterChargeEnabled = waterChargeIsEnabled();
  const water = waterSettlement.fees;
  let split = null, alignment = null;
  let period = null;
  const totalBill = includeElectricity ? number('taipowerBill') : 0;
  const totalUnits = includeElectricity ? number('taipowerUnits') : 0;
  const previous = includeElectricity ? number('reading6Prev') : 0;
  const current = includeElectricity ? number('reading6Curr') : 0;
  if (includeElectricity) {
    if (typeof refreshBillingReadings === 'function') {
      const from = document.getElementById('taipowerStartDate').value;
      const to = document.getElementById('taipowerEndDate').value;
      if (!validBillingDate(from) || !validBillingDate(to) || from >= to) throw new Error('請填寫有效的台電帳單區間。');
    }
    if (totalBill <= 0 || totalUnits <= 0) throw new Error('請填入台電帳單金額與總度數；本次不收電費可取消勾選。');
    if (!document.getElementById('reading6Prev')?.value || !document.getElementById('reading6Curr')?.value) throw new Error('請選擇台電計費期間的起始與結束抄表紀錄。');
    alignment = currentMeterAlignment();
    const usage = alignment.usage;
    if (usage < 0 || usage > totalUnits) throw new Error('分表用電量須介於 0 與台電總度數之間。');
    period = currentBillingSeason();
    split = calcProgressiveSplit(totalBill, totalUnits, usage, period);
  }
  const units = appData.units.map(unit => {
    const extras = { gas: number(`${unit.id}_gas`), management: number(`${unit.id}_management`), other: number(`${unit.id}_other`), otherDescription: document.getElementById(`${unit.id}_otherDescription`)?.value.trim() || '' };
    const fee = split ? (unit.id === '5F' ? split.fee5 : split.fee6) : 0;
    const usage = split ? (unit.id === '5F' ? split.e5 : split.e6) : 0;
    const selected = selectedBillCreditItems(unit.id);
    const rentChargeEnabled = rentChargeIsEnabled(unit.id);
    const preview = buildRecord(unit.id, '', fee, usage, water[unit.id], extras, selected, waterChargeEnabled, rentChargeEnabled);
    return { id: unit.id, selected, rent: unit.rent || 0, rentChargeEnabled, fee, usage, water: water[unit.id], extras,
      utilityCredit: preview.utilityCredit,
      total: preview.total };
  });
  return { includeElectricity, split, season: period?.season, period, totalBill, totalUnits, previous, current, alignment, waterSettlement, waterChargeEnabled, units };
}

function updateBillTotals() {
  const status = document.getElementById('billDraftStatus');
  const section = document.getElementById('electricityBillingSection');
  const included = document.getElementById('includeElectricity')?.checked !== false;
  if (section) section.hidden = !included;
  const money = value => '$' + value.toLocaleString();
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  appData.units.forEach(unit => {
    const choices = document.getElementById(`${unit.id}_creditChoices`);
    if (choices) { choices.disabled = !utilityEnabled(unit.id); choices.hidden = !utilityEnabled(unit.id); }
    document.querySelectorAll(`.preview-rent-${unit.id}`).forEach(el => { el.textContent = money(unit.rent || 0) + (rentChargeIsEnabled(unit.id) ? '' : '（本期不收）'); });
    for (const [field, label] of [['gas','gasFee'],['management','managementFee'],['other','otherFee']]) {
      const value = Number(document.getElementById(`${unit.id}_${field}`)?.value || 0);
      set(`${label}${unit.id}_card`, Number.isFinite(value) && value >= 0 ? money(value) : '請確認金額');
    }
    const description = document.getElementById(`otherDescription${unit.id}_card`);
    if (description) {
      description.textContent = document.getElementById(`${unit.id}_otherDescription`)?.value.trim() || '';
      description.hidden = !description.textContent;
    }
    if (!included) set(`elecFee${unit.id}_card`, '本次不收取');
  });
  try {
    const draft = currentBillDraft();
    draft.units.forEach(unit => {
      set(`total${unit.id}_card`, money(unit.total));
      set(`credit${unit.id}_card`, money(unit.utilityCredit));
      set(`balance${unit.id}_card`, money(utilityBalance(unit.id) - unit.utilityCredit));
      set(`waterFee${unit.id}_card`, money(unit.water) + (draft.waterChargeEnabled ? '' : '（本期不收）'));
      set(`elecFee${unit.id}_card`, included ? money(unit.fee) : '本次不收取');
    });
    if (status) status.textContent = '房租依各戶收費開關計入；已另繳可取消勾選。儲值只抵扣勾選費用，依電費、水費、瓦斯、管理費、雜費順序，不抵房租。';
  } catch (error) {
    appData.units.forEach(unit => {
      set(`total${unit.id}_card`, '待完成資料');
      set(`credit${unit.id}_card`, '—');
      set(`balance${unit.id}_card`, '—');
    });
    if (status) status.textContent = error.message;
  }
}

function saveBill(unitId) {
  if (typeof refreshBillingReadings === 'function') refreshBillingReadings();
  const billDate = document.getElementById('billDate')?.value;
  if (!billDate) { alert('請選擇帳單日期！'); return; }
  let draft;
  try { draft = currentBillDraft(); } catch (error) { alert(error.message); return; }
  const unit = draft.units.find(row => row.id === unitId);
  if (!unit) return;
  if (appData.records.some(row => row.unitId === unitId && row.date === billDate) &&
      !confirm('這個戶別在同一天已有帳單。再次存檔會新增帳單並再次抵扣水電費，確定繼續？')) return;
  const record = buildRecord(unitId, billDate, unit.fee, unit.usage, unit.water, unit.extras, unit.selected, draft.waterChargeEnabled, unit.rentChargeEnabled);
  record.currentNote = document.getElementById(`${unitId}_currentNote`)?.value || '';
  if (draft.waterSettlement.note) {
    record.currentNote = [record.currentNote, draft.waterSettlement.note].filter(Boolean).join('\n');
    record.waterPeriodStart = document.getElementById('waterStartDate').value;
    record.waterPeriodEnd = document.getElementById('waterEndDate').value;
  }
  if (!draft.waterChargeEnabled) record.currentNote = [record.currentNote, waivedWaterNote(draft.waterSettlement)].filter(Boolean).join('\n\n');
  record.tenantNote = getUnit(unitId).tenantNote || '';
  if (draft.includeElectricity) {
    record.currentNote = [record.currentNote, unitId === '6F' ? draft.alignment.note : '', billingSeasonNote(draft.period)].filter(Boolean).join('\n');
    if (unitId === '6F') {
      record.electricity.prevReading = draft.previous;
      record.electricity.currReading = draft.current;
    }
    record.electricity.season = draft.season;
    const periodStart = document.getElementById('taipowerStartDate')?.value;
    const periodEnd = document.getElementById('taipowerEndDate')?.value;
    if (periodStart && periodEnd) Object.assign(record.electricity, { periodStart, periodEnd });
    record.electricity.prevDate = document.getElementById('billingStartReading').value;
    record.electricity.currDate = document.getElementById('billingEndReading').value;
    const s = draft.split;
    record.splitInfo = { totalBill: draft.totalBill, totalUnits: draft.totalUnits, e5: s.e5, e6: s.e6,
      c5Theory: s.c5Theory, c6Theory: s.c6Theory, deltaC: s.deltaC, ratio5: s.ratio5, ratio6: s.ratio6 };
  }
  try { addRecord(record); } catch (error) { alert('帳單未儲存：' + error.message); return; }
  const noteInput = document.getElementById(`${unitId}_currentNote`);
  if (noteInput) noteInput.value = '';
  if (typeof saveInputs === 'function') saveInputs();
  renderHistory();
  renderMeterHistory();
  if (typeof renderUtilityDeposits === 'function') renderUtilityDeposits();
  updateBillTotals();
  generateReport(record);
  alert(`✅ ${getUnit(unitId).label} 帳單已存檔！`);
  window.PWAInstall?.showAfterEngagement();
}

// ── LINE 報表 ──────────────────────────────────────────────

function fmtDate(dateStr) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d)) throw new Error();
    return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`;
  } catch {
    return dateStr || '—';
  }
}

function tenantCurrentNote(record) {
  if (record.unitId !== '5F') return record.currentNote || '';
  // 舊帳單也移除自動產生的 6F 抄表估算段落，保留其他備註。
  return (record.currentNote || '')
    .replace(/【電費估算】[\s\S]*?(?=【|$)/g, '')
    .replace(/^(?:台電計費 |台電本次抄表日為)[^\n]*(?:\n|$)/gm, '').trim();
}

function generateReport(record) {
  const unit = getUnit(record.unitId);
  const currentNote = tenantCurrentNote(record);
  const structuredNotes = currentNote.includes('【電費估算】');
  let r = `📅 ${fmtDate(record.date)} ${record.rentChargeEnabled === false ? '費用結算通知' : '房租費用通知'}（${unit.label}）\n\n`;

  if (!structuredNotes && record.electricity?.periodStart && record.electricity?.periodEnd) {
    r += `台電用電區間：${record.electricity.periodStart}～${record.electricity.periodEnd}\n`;
    if (record.unitId === '6F' && record.electricity.prevDate && record.electricity.currDate) r += `採用抄表區間：${record.electricity.prevDate}～${record.electricity.currDate}\n\n`;
  }

  // 電費計算說明
  if (record.electricity?.fee > 0 && record.splitInfo) {
    const s = record.splitInfo;
    const isThis6F = record.unitId === '6F';
    const myUsage  = isThis6F ? s.e6 : s.e5;
    r += `⚡ 電費計算（累進分攤）\n`;
    r += `台電帳單：$${s.totalBill.toLocaleString()}｜總用電：${s.totalUnits} 度\n`;
    r += `本戶用電：${Number(myUsage.toFixed(2))} 度（佔 ${((myUsage/s.totalUnits)*100).toFixed(1)}%）\n`;
    if (record.unitId === '5F') r += `${getUnit('6F').label} 用電：${Number(s.e6.toFixed(2))} 度\n`;
    r += `本戶電費：$${record.electricity.fee.toLocaleString()}\n\n`;
  }
  if (!structuredNotes && record.unitId === '6F' && record.electricity?.prevReading != null && record.electricity?.currReading != null) {
    r += `上期電表讀數：${record.electricity.prevReading} 度\n本期電表讀數：${record.electricity.currReading} 度\n\n`;
  }

  r += `💰 應繳金額\n`;
  if (record.rent > 0)           r += `房租：$${record.rent.toLocaleString()}${record.rentChargeEnabled === false ? '（本期不收／已另繳）' : ''}\n`;
  if (record.electricity?.fee > 0) r += `電費：$${record.electricity.fee.toLocaleString()}\n`;
  if (record.waterFee > 0)       r += `水費：$${record.waterFee.toLocaleString()}${record.waterChargeEnabled === false ? '（本期不收，由房東吸收）' : ''}\n`;
  if (record.gasFee > 0)         r += `瓦斯：$${record.gasFee.toLocaleString()}\n`;
  if (record.managementFee > 0)  r += `管理費：$${record.managementFee.toLocaleString()}\n`;
  if (record.otherFee > 0)       r += `其他：$${record.otherFee.toLocaleString()}\n`;
  if (record.otherDescription?.trim()) r += `其他費用內容：${record.otherDescription}\n`;
  if (record.utilityCredit !== undefined) {
    r += `儲值抵扣：-$${record.utilityCredit.toLocaleString()}\n`;
    r += `抵扣項目：${creditItemSummary(record) || '無'}\n`;
    const offsets = recordCreditItems(record);
    r += `水電費另需繳付：$${(record.electricity.fee + payableWaterFee(record) - (offsets.electricity || 0) - (offsets.water || 0)).toLocaleString()}\n`;
    r += `存檔時儲值餘額：$${record.utilityBalanceAfter.toLocaleString()}\n`;
  }
  r += `──────────────\n`;
  r += `總計：$${record.total.toLocaleString()}\n\n`;

  if (unit.accountNumber) {
    r += `🏦 匯款資訊\n`;
    if (unit.bankName?.trim()) r += `銀行名稱：${unit.bankName}\n`;
    if (unit.branchName?.trim()) r += `分行名稱：${unit.branchName}\n`;
    if (unit.bankCode) r += `銀行代號：${unit.bankCode}\n`;
    r += `戶名：${unit.payeeName || ''}\n`;
    r += `帳號：${unit.accountNumber}\n\n`;
  }

  const fixedNote = record.tenantNote ?? unit.tenantNote;
  if (fixedNote?.trim()) r += `📝 固定備註\n${fixedNote}\n\n`;
  if (currentNote.trim()) r += `${structuredNotes ? '' : '📝 當期備註\n'}${currentNote}\n\n`;

  const reportText = document.getElementById('reportText');
  const reportSection = document.getElementById('reportSection');
  if (reportText) reportText.textContent = r;
  const summary = document.getElementById('reportSummary');
  if (summary && typeof buildShortReport === 'function') summary.textContent = buildShortReport(record, unit);
  if (typeof renderBillImage === 'function') renderBillImage(record, unit, r);
  if (reportSection) {
    reportSection.style.display = 'block';
    navigateTo('backup');
    setTimeout(() => reportSection.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  }
}

function copyReport() {
  const text = document.getElementById('reportSummary')?.textContent;
  if (!text) { alert('❌ 找不到報表內容'); return; }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text)
      .then(() => alert('✅ 報表已複製到剪貼簿！'))
      .catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:-999px;left:-999px';
  document.body.appendChild(ta);
  ta.focus(); ta.select();
  try { document.execCommand('copy'); alert('✅ 報表已複製到剪貼簿！'); }
  catch { alert('❌ 複製失敗，請手動選取文字複製'); }
  document.body.removeChild(ta);
}

// ── 歷史記錄 ───────────────────────────────────────────────

let historyFilter = 'all'; // 'all' | '5F' | '6F'

function setHistoryFilter(filter) {
  historyFilter = filter;
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === filter);
  });
  renderHistory();
}

let historyView = 'cards';
try { if (localStorage.getItem('landlord_history_view') === 'table') historyView = 'table'; } catch (_) {}

function setHistoryView(view) {
  historyView = view === 'table' ? 'table' : 'cards';
  try { localStorage.setItem('landlord_history_view', historyView); } catch (_) {}
  renderHistory();
}

function renderHistory() {
  const wall = document.getElementById('historyBody');
  if (!wall) return;
  wall.replaceChildren();
  wall.className = historyView === 'table' ? 'history-table-scroll' : 'history-wall';
  document.querySelectorAll('[data-history-view]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.historyView === historyView));
  });
  const records = appData.records.filter(r => historyFilter === 'all' || r.unitId === historyFilter)
    .slice().sort((a, b) => b.date.localeCompare(a.date) || Number(b.id) - Number(a.id));
  const amount = value => value == null ? '未記錄' : '$' + Number(value).toLocaleString('zh-TW');
  const number = value => value == null ? '未記錄' : Number(value).toLocaleString('zh-TW');
  const summary = document.getElementById('historySummary');
  if (summary) summary.textContent = `${records.length} 筆帳單 · 依日期由新到舊 · 應收合計 ${amount(records.reduce((sum, r) => sum + r.total, 0))}`;
  const node = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  if (!records.length) {
    wall.append(node('p', 'history-empty', historyFilter === 'all' ? '尚無歷史帳單，儲存帳單後會顯示在這裡。' : '此戶別尚無歷史帳單。'));
    return;
  }
  let tableBody;
  if (historyView === 'table') {
    const table = node('table', 'history-data-table');
    const caption = node('caption', 'screen-hint', '歷史帳單費用比較（元）；窄螢幕可左右滑動。');
    const head = node('thead');
    const headings = node('tr');
    ['日期', '戶別', '租金', '電費', '水費', '瓦斯', '管理費', '其他', '儲值抵扣', '應收總額', '明細與操作'].forEach(label => {
      const th = node('th', '', label); th.scope = 'col'; headings.append(th);
    });
    head.append(headings);
    tableBody = node('tbody');
    table.append(caption, head, tableBody);
    wall.tabIndex = 0;
    wall.setAttribute('role', 'region');
    wall.setAttribute('aria-label', '歷史帳單表格，可左右捲動');
    wall.append(table);
  } else {
    wall.removeAttribute('tabindex');
    wall.removeAttribute('role');
    wall.removeAttribute('aria-label');
  }
  records.forEach(record => {
    const card = node('article', 'bill-note');
    const header = node('div', 'bill-note-header');
    header.append(node('span', 'bill-note-unit', getUnit(record.unitId)?.label ?? record.unitId));
    const date = node('time', '', fmtDate(record.date));
    date.dateTime = record.date;
    header.append(date);
    card.append(header, node('h4', 'bill-note-total', amount(record.total)), node('p', 'bill-note-caption', '本期應收金額'));
    const fees = node('dl', 'bill-note-fees');
    const row = (list, label, value) => {
      const item = node('div');
      item.append(node('dt', '', label), node('dd', '', value));
      list.append(item);
    };
    for (const [label, value] of [[record.rentChargeEnabled === false ? '租金（本期不收）' : '租金', record.rent], ['電費', record.electricity?.fee], [record.waterChargeEnabled === false ? '水費（本期不收）' : '水費', record.waterFee], ['瓦斯費', record.gasFee], ['管理費', record.managementFee], ['其他費用', record.otherFee]]) row(fees, label, amount(value));
    row(fees, '儲值抵扣', amount(record.utilityCredit || 0));
    card.append(fees);
    const details = node('details', 'bill-note-details');
    details.append(node('summary', '', '用電、計算與備註'));
    const list = node('dl');
    const e = record.electricity || {};
    row(list, '本戶用電', e.usage == null ? '未記錄' : number(e.usage) + ' 度');
    row(list, '計費季節', ({ summer: '夏月', other: '非夏月', mixed: '夏月＋非夏月' })[e.season] || '未記錄');
    row(list, '台電用電起日', e.periodStart ? fmtDate(e.periodStart) : '未記錄');
    row(list, '台電用電迄日', e.periodEnd ? fmtDate(e.periodEnd) : '未記錄');
    row(list, '起始抄表日期', e.prevDate ? fmtDate(e.prevDate) : '未記錄');
    row(list, '結束抄表日期', e.currDate ? fmtDate(e.currDate) : '未記錄');
    if (record.unitId === '6F') {
      row(list, '上期電表讀數', number(e.prevReading));
      row(list, '本期電表讀數', number(e.currReading));
    }
    const split = record.splitInfo;
    if (split) {
      for (const [label, key, format] of [
        ['台電帳單金額', 'totalBill', amount], ['台電總度數', 'totalUnits', number],
        [`${getUnit('5F').label} 用電度數`, 'e5', number], [`${getUnit('6F').label} 用電度數`, 'e6', number],
        [`${getUnit('5F').label} 理論電費`, 'c5Theory', amount], [`${getUnit('6F').label} 理論電費`, 'c6Theory', amount],
        ['電費差額', 'deltaC', amount],
        [`${getUnit('5F').label} 分攤比例`, 'ratio5', v => v == null ? '未記錄' : (v * 100).toFixed(2) + '%'],
        [`${getUnit('6F').label} 分攤比例`, 'ratio6', v => v == null ? '未記錄' : (v * 100).toFixed(2) + '%']
      ]) row(list, label, format(split[key]));
    }
    row(list, '固定備註（存檔內容）', record.tenantNote === undefined ? '舊帳單未保存，報表沿用目前設定' : record.tenantNote || '無');
    row(list, '其他費用內容', record.otherDescription || '未填寫');
    row(list, '當期備註', record.currentNote || '無');
    if (record.utilityBalanceAfter !== undefined) row(list, '存檔時儲值餘額', amount(record.utilityBalanceAfter));
    row(list, '抵扣項目', creditItemSummary(record) || '無');
    row(list, '帳單編號', String(record.id));
    details.append(list);
    card.append(details);
    const actions = node('div', 'bill-note-actions');
    const view = node('button', 'view-record', '圖文帳單');
    view.type = 'button';
    view.addEventListener('click', () => viewRecord(record.id));
    const remove = node('button', 'delete-record', '刪除');
    remove.type = 'button';
    remove.setAttribute('aria-label', `刪除 ${record.date} ${record.unitId} 帳單`);
    remove.addEventListener('click', () => deleteRecord(record.id));
    actions.append(view, remove);
    if (typeof availableRecordCredit === 'function' && availableRecordCredit(record, CREDIT_ITEMS.map(([key]) => key)) > 0) {
      const credit = node('button', 'view-record', '選擇抵扣項目');
      credit.type = 'button';
      credit.addEventListener('click', () => navigateTo('utility'));
      actions.append(credit);
    }
    card.append(actions);
    if (tableBody) {
      const tr = node('tr');
      for (const value of [fmtDate(record.date), getUnit(record.unitId)?.label ?? record.unitId,
        ...[record.rent, record.electricity?.fee, record.waterFee, record.gasFee, record.managementFee, record.otherFee, record.utilityCredit || 0, record.total].map((value, index) => amount(value) + ((index === 0 && record.rentChargeEnabled === false) || (index === 2 && record.waterChargeEnabled === false) ? '（本期不收）' : ''))]) {
        tr.append(node('td', '', value));
      }
      const cell = node('td');
      cell.append(details, actions);
      tr.append(cell);
      tableBody.append(tr);
    } else wall.append(card);
  });
}

function viewRecord(id) {
  const record = appData.records.find(r => String(r.id) === String(id));
  if (record) {
    generateReport(record);
  }
}

// ── 設定面板開關 ───────────────────────────────────────────

function toggleSettings() {
  navigateTo('settings');
}

function switchSettingsTab(btn, unitId, tab) {
  // 更新 tab 按鈕狀態
  btn.closest('.unit-settings-card').querySelectorAll('.settings-tab').forEach(b => {
    b.classList.remove('active');
  });
  btn.classList.add('active');

  // 切換面板
  ['basic', 'notes'].forEach(t => {
    const panel = document.getElementById(`${unitId}_tab_${t}`);
    if (panel) panel.style.display = t === tab ? 'block' : 'none';
  });
}
