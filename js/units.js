// 從 localStorage 讀取 units 設定，合併進 appData.units
function loadUnits() {
  try {
    const saved = localStorage.getItem('landlord_units');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        // 對每個預設 unit 套用儲存的值
        appData.units = appData.units.map(defaultUnit => {
          const saved = parsed.find(u => u.id === defaultUnit.id);
          return saved ? { ...defaultUnit, ...saved } : defaultUnit;
        });
      }
    }
  } catch (e) {
    console.error('載入 units 設定失敗:', e);
  }
}

// 儲存 units 設定到 localStorage
function saveUnits() {
  try {
    localStorage.setItem('landlord_units', JSON.stringify(appData.units));
  } catch (e) {
    console.error('儲存 units 設定失敗:', e);
  }
}

// 取得單一 unit
function getUnit(id) {
  return appData.units.find(u => u.id === id);
}

// 更新單一 unit 的設定並儲存
function updateUnit(id, fields) {
  const unit = getUnit(id);
  if (unit) {
    Object.assign(unit, fields);
    saveUnits();
  }
}

// 從設定面板讀取兩戶的值並儲存
function saveUnitSettings() {
  const units = appData.units.map(unit => {
    const get = (field) => {
      const el = document.getElementById(`${unit.id}_${field}`);
      return el ? el.value : '';
    };
    const getNum = (field) => {
      const el = document.getElementById(`${unit.id}_${field}`);
      return el ? (parseFloat(el.value) || 0) : 0;
    };

    return {
      ...unit,
      label: document.getElementById(`${unit.id}_label`) ? get('label').trim() || (unit.id === '5F' ? 'A 戶' : 'B 戶') : unit.label,
      utilityEnabled: document.getElementById(`${unit.id}_utilityEnabled`)?.checked ?? (unit.utilityEnabled !== false),
      rent:          getNum('rent'),
      persons:       getNum('persons'),
      moveInDate:    get('moveInDate'),
      bankName:      get('bankName'),
      branchName:    get('branchName'),
      bankCode:      get('bankCode'),
      payeeName:     get('payeeName'),
      accountNumber: get('accountNumber'),
      tenantNote:    get('tenantNote'),
      landlordNote:  get('landlordNote'),
    };
  });
  try {
    for (const unit of units) if (unit.moveInDate && (!/^\d{4}-\d{2}-\d{2}$/.test(unit.moveInDate) || !Number.isFinite(Date.parse(unit.moveInDate)) || new Date(unit.moveInDate).toISOString().slice(0, 10) !== unit.moveInDate)) throw new Error('請填寫有效的入住日期。');
    localStorage.setItem('landlord_units', JSON.stringify(units));
  }
  catch (error) { alert('設定未儲存：' + error.message); return; }
  appData.units = units;
  renderUnitNames();
  if (typeof renderUtilityDeposits === 'function') renderUtilityDeposits();
  if (typeof renderHistory === 'function') renderHistory();
  alert('✅ 房客設定已儲存！');
  updateWaterPreview();
  navigateTo('calculate');
}

// 將 units 設定填入設定面板
function renderUnitNames() {
  document.querySelectorAll?.('[data-unit-name]').forEach(element => {
    element.textContent = getUnit(element.dataset.unitName)?.label ?? '';
  });
}

function fillUnitSettingsForm() {
  renderUnitNames();
  appData.units.forEach(unit => {
    const set = (field, value) => {
      const el = document.getElementById(`${unit.id}_${field}`);
      if (el) el.value = value ?? '';
    };
    const toggle = document.getElementById(`${unit.id}_utilityEnabled`);
    if (toggle) toggle.checked = unit.utilityEnabled !== false;
    set('label',         unit.label);
    set('rent',          unit.rent);
    set('persons',       unit.persons);
    set('moveInDate',    unit.moveInDate);
    set('bankName',      unit.bankName);
    set('branchName',    unit.branchName);
    set('bankCode',      unit.bankCode);
    set('payeeName',     unit.payeeName);
    set('accountNumber', unit.accountNumber);
    set('tenantNote',    unit.tenantNote);
    set('landlordNote',  unit.landlordNote);
  });
}
