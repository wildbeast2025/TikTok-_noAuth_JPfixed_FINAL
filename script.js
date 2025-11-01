// ===== 模式切换（正向定价 / 反推利润） =====
const forwardBtn = document.getElementById("forwardBtn");
const reverseBtn = document.getElementById("reverseBtn");
const forwardPanel = document.getElementById("forwardPanel");
const reversePanel = document.getElementById("reversePanel");

forwardBtn.addEventListener("click", () => {
  forwardBtn.classList.add("active");
  reverseBtn.classList.remove("active");
  forwardPanel.classList.add("show");
  reversePanel.classList.remove("show");
});

reverseBtn.addEventListener("click", () => {
  reverseBtn.classList.add("active");
  forwardBtn.classList.remove("active");
  reversePanel.classList.add("show");
  forwardPanel.classList.remove("show");
});

// ===== 导航平滑滚动 =====
document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', function(e) {
    e.preventDefault();
    const target = document.querySelector(this.getAttribute('href'));
    if (!target) return;
    window.scrollTo({
      top: target.offsetTop - 80,
      behavior: 'smooth'
    });
  });
});

// ===== 汇率获取 =====
let rates = {
  GBP: 9.0,
  EUR: 7.8,
  JPY: 0.048
};

async function fetchRates() {
  try {
    const res = await fetch('https://api.exchangerate.host/latest?base=CNY');
    const data = await res.json();
    rates = {
      GBP: 1 / data.rates.GBP,
      EUR: 1 / data.rates.EUR,
      JPY: 1 / data.rates.JPY
    };
  } catch (e) {
    // 如果接口失败，保留默认rates
  }

  // 更新顶部汇率条展示
  const liveRatesEl = document.getElementById("liveRates");
  liveRatesEl.textContent =
    "实时汇率 Live FX | GBP " + rates.GBP.toFixed(2) +
    " | EUR " + rates.EUR.toFixed(2) +
    " | JPY " + rates.JPY.toFixed(3);

  // 刷新计算
  calcForward();
  calcReverse();
}

// ===== 符号获取 =====
function getSymbol(currency) {
  switch(currency) {
    case 'GBP': return '£';
    case 'EUR': return '€';
    case 'JPY': return '¥';
    default: return '¥';
  }
}


// ===== 运费分段表 & 计算 =====

// 英国 / 欧盟使用线性费率
const euUkRates = {
  GBP: { parcel: 1.86, perKg: 5.1 },
  EUR: { parcel: 3.3,  perKg: 4.1 }
};

// 日本（普货）分段：根据重量选择档位
const jpTiers = [
  { maxKg: 1,  parcel: 530, perKg: 200 },
  { maxKg: 2,  parcel: 520, perKg: 240 },
  { maxKg: 5,  parcel: 510, perKg: 290 },
  { maxKg: 10, parcel: 500, perKg: 295 },
  { maxKg: 20, parcel: 500, perKg: 320 },
  { maxKg: 30, parcel: 500, perKg: 325 }
];

// 根据站点和重量，获取该单的固定费 & 每kg单价（本地币）
// 根据站点和重量，获取运费参数
// UK/EU: parcel = 固定整票费用, perKg = 每kg费用
// JP: parcel = 头程单价(每kg), perKg = 末端单价(每kg), 都按重量计费
function getShippingParams(country, weightKg) {
  if (country === 'JPY') {
    let tier = jpTiers[jpTiers.length - 1];
    for (const t of jpTiers) {
      if (weightKg <= t.maxKg) {
        tier = t;
        break;
      }
    }
    return { parcel: tier.parcel, perKg: tier.perKg, jp: true };
  } else {
    const base = euUkRates[country];
    return { parcel: base.parcel, perKg: base.perKg, jp: false };
  }
}
    }
    return { parcel: tier.parcel, perKg: tier.perKg };
  } else {
    const base = euUkRates[country];
    return { parcel: base.parcel, perKg: base.perKg };
  }
}

// 计算总运费（本地币）
// 计算总运费（本地币）
function calcShippingLocal(country, weightKg) {
  const p = getShippingParams(country, weightKg);
  if (p.jp) {
    // 日本：头程单价 + 末端单价，统统按重量计费
    return (p.parcel + p.perKg) * weightKg;
  } else {
    // 英国/欧盟：固定费用 + 重量费用
    return p.parcel + p.perKg * weightKg;
  }
}

// 渲染运费明细表（正向/反推都会用）
// 渲染运费明细表（正向/反推都会用）
function updateShippingDetail(targetId, country, weightKg, rmbPerLocal) {
  const params = getShippingParams(country, weightKg);
  const symbol = getSymbol(country);

  let fixedLocal, weightLocal, totalLocal;
  let fixedLabel, weightLabel;

  if (params.jp) {
    // 日本：parcel=头程单价(每kg), perKg=末端单价(每kg)
    fixedLocal  = params.parcel * weightKg;     // 头程费用
    weightLocal = params.perKg   * weightKg;    // 末端费用
    totalLocal  = fixedLocal + weightLocal;
    fixedLabel  = "头程费用";
    weightLabel = "末端费用";
  } else {
    // 英国/欧盟
    fixedLocal  = params.parcel;                // 固定整票
    weightLocal = params.perKg * weightKg;      // 重量费用
    totalLocal  = fixedLocal + weightLocal;
    fixedLabel  = "固定费用";
    weightLabel = "重量费用";
  }

  const fixedRmb  = fixedLocal  * rmbPerLocal;
  const weightRmb = weightLocal * rmbPerLocal;
  const totalRmb  = totalLocal  * rmbPerLocal;

  const html = `
    <div class="ship-header">运费明细（Cargo Cost Details）</div>
    <div class="ship-note">
      当前汇率：1 ${country} = ${rmbPerLocal.toFixed(3)} RMB<br>
      注：运费计算基于当前汇率自动折算，仅供参考
    </div>
    <table class="shipping-table">
      <thead>
        <tr>
          <th>项目</th>
          <th>数值（${country}）</th>
          <th>折合人民币</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${fixedLabel}</td>
          <td>${symbol}${fixedLocal.toFixed(1)}</td>
          <td>￥${fixedRmb.toFixed(1)}</td>
        </tr>
        <tr>
          <td>${weightLabel}</td>
          <td>${symbol}${weightLocal.toFixed(1)}</td>
          <td>￥${weightRmb.toFixed(1)}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th>总运费</th>
          <th>${symbol}${totalLocal.toFixed(1)}</th>
          <th>￥${totalRmb.toFixed(1)}</th>
        </tr>
      </tfoot>
    </table>
  `;

  const box = document.getElementById(targetId);
  if (box) {
    box.innerHTML = html;
  }
} = ${rmbPerLocal.toFixed(3)} RMB<br>
      注：运费计算基于当前汇率自动折算，仅供参考
    </div>
    <table class="shipping-table">
      <thead>
        <tr>
          <th>项目</th>
          <th>数值（${country}）</th>
          <th>折合人民币</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>固定费用</td>
          <td>${symbol}${fixedLocal.toFixed(1)}</td>
          <td>￥${fixedRmb.toFixed(1)}</td>
        </tr>
        <tr>
          <td>重量费用</td>
          <td>${symbol}${weightLocal.toFixed(1)}</td>
          <td>￥${weightRmb.toFixed(1)}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th>总运费</th>
          <th>${symbol}${totalLocal.toFixed(1)}</th>
          <th>￥${totalRmb.toFixed(1)}</th>
        </tr>
      </tfoot>
    </table>
  `;

  const box = document.getElementById(targetId);
  if (box) {
    box.innerHTML = html;
  }
}

// ===== 正向定价计算：成本 -> 售价（含佣金/退货率/广告成本） =====
function calcForward() {
  const country = document.getElementById('country').value;

  const costCNY = parseFloat(document.getElementById('cost_forward').value) || 0;
  const weight = parseFloat(document.getElementById('weight_forward').value) || 0;

  const mode = document.getElementById('price_mode_forward').value;
  const marginPctInput = parseFloat(document.getElementById('margin_forward').value) || 0;
  const profitFixedCNY = parseFloat(document.getElementById('profit_forward').value) || 0;

  const adCostCNY = parseFloat(document.getElementById('adcost_forward').value) || 0;
  const commissionPct = parseFloat(document.getElementById('commission_forward').value) || 0;
  const returnPct = parseFloat(document.getElementById('return_forward').value) || 0;

  // 每1本地币 = ? RMB
  const rmbPerLocal = rates[country] || 9.0;

  // 运费(本地币) 以及(人民币)
  const shipLocal = calcShippingLocal(country, weight);
  const shipCNY = shipLocal * rmbPerLocal;

  // 实际总成本 (人民币) = 产品成本 + 物流成本 + 广告费
  const effectiveCostCNY = costCNY + shipCNY + adCostCNY;

  // 平台抽成、退货损耗后卖家拿到的占比
  const takeRate = 1 - (commissionPct / 100) - (returnPct / 100);
  // 目标利润率（到手收入为基准）
  const marginPct = marginPctInput / 100;

  let revenueAfterFeesCNY; // 目标到手收入(人民币)
  if (mode === 'margin') {
    // 到手收入 = 成本 / (1 - 目标利润率)
    revenueAfterFeesCNY = effectiveCostCNY / (1 - marginPct);
  } else {
    // 固定利润
    revenueAfterFeesCNY = effectiveCostCNY + profitFixedCNY;
  }

  // 售价(本地币) = 到手收入(人民币) / [ takeRate * 汇率 ]
  const finalLocal = revenueAfterFeesCNY / (takeRate * rmbPerLocal);

  document.getElementById('priceLocal_forward').textContent =
    getSymbol(country) + finalLocal.toFixed(1);
  document.getElementById('priceRMB_forward').textContent =
    "≈ " + (finalLocal * rmbPerLocal).toFixed(1) + " RMB";

  // 更新运费明细卡片
  updateShippingDetail("shipping_forward", country, weight, rmbPerLocal);
}

// ===== 反推利润计算：售价 -> 净利润（含佣金/退货率/广告成本） =====
function calcReverse() {
  const country = document.getElementById('country').value;

  const sellLocal = parseFloat(document.getElementById('sell_reverse').value) || 0;
  const weightR = parseFloat(document.getElementById('weight_reverse').value) || 0;
  const costCNY_R = parseFloat(document.getElementById('cost_reverse').value) || 0;
  const adCostCNY_R = parseFloat(document.getElementById('adcost_reverse').value) || 0;
  const commissionPctR = parseFloat(document.getElementById('commission_reverse').value) || 0;
  const returnPctR = parseFloat(document.getElementById('return_reverse').value) || 0;

  // 1本地币 = ? RMB
  const rmbPerLocal = rates[country] || 9.0;

  // 运费
  const shipLocalR = calcShippingLocal(country, weightR);
  const shipCNY_R = shipLocalR * rmbPerLocal;

  // 成本合计(RMB) = 货值 + 物流 + 广告
  const effectiveCostCNY_R = costCNY_R + shipCNY_R + adCostCNY_R;

  // 到手收入(人民币) = 售价(本地币)*汇率*(1-佣金-退货)
  const revenueAfterFeesCNY_R =
    sellLocal * rmbPerLocal * (1 - (commissionPctR / 100) - (returnPctR / 100));

  // 净利润
  const profitCNY = revenueAfterFeesCNY_R - effectiveCostCNY_R;

  // 净利润率%
  let profitRate = 0;
  if (revenueAfterFeesCNY_R > 0) {
    profitRate = (profitCNY / revenueAfterFeesCNY_R) * 100;
  }

  document.getElementById('profitAmount_reverse').textContent =
    profitCNY.toFixed(1) + " RMB";
  document.getElementById('profitRate_reverse').textContent =
    profitRate.toFixed(1) + " %";

  // 更新运费明细卡片
  updateShippingDetail("shipping_reverse", country, weightR, rmbPerLocal);
}

// ===== 事件绑定 =====
[
 'country',
 'cost_forward','weight_forward','price_mode_forward',
 'margin_forward','profit_forward',
 'adcost_forward','commission_forward','return_forward'
].forEach(id => {
  document.getElementById(id).addEventListener('input', () => {
    calcForward();
    calcReverse(); // 同时刷新反推视图
  });
});

[
 'sell_reverse','weight_reverse','cost_reverse',
 'adcost_reverse','commission_reverse','return_reverse'
].forEach(id => {
  document.getElementById(id).addEventListener('input', () => {
    calcForward();
    calcReverse();
  });
});

// ===== 初始化 =====
window.onload = async () => {
  await fetchRates();
  calcForward();
  calcReverse();
};
