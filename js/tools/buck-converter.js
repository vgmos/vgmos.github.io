// The module is cached. Each visit owns fresh controls, results and animation state.
export default function mountConverter(container) {
  if (!container) return;
  var pageSignal = container.closest("main").vgmosSignal;
  var disposed = false;

  /* ---------- parameter definitions ---------- */
  // Internal state is SI; number inputs may use a display scale (µH, µF, kHz).
  var PARAMS = {
    vin:   { min: 1,       max: 100,     log: true,  scale: 1,    digits: 1, unit: "V" },
    vout:  { min: 0.5,     max: 100,     log: true,  scale: 1,    digits: 1, unit: "V" },
    iload: { min: 0.05,    max: 20,      log: true,  scale: 1,    digits: 2, unit: "A" },
    fsw:   { min: 50e3,    max: 6e6,     log: true,  scale: 1e-3, digits: 0, unit: "kHz" },
    l:     { min: 0.22e-6, max: 25e-6,   log: true,  scale: 1e6,  digits: 2, unit: "µH" },
    c:     { min: 1e-6,    max: 1000e-6, log: true,  scale: 1e6,  digits: 0, unit: "µF" },
    iripple: { min: 0.05,  max: 0.8,     log: false, scale: 100,  digits: 0, unit: "%" },
    vripple: { min: 1e-3,  max: 20e-3,   log: true,  scale: 1e3, digits: 1, unit: "mV" },
    izc:      { min: 0,     max: 1,       log: false, scale: 1e3, digits: 0, unit: "mA" },
    csw:      { min: 0,     max: Infinity, log: false, scale: 1e12, digits: 0, unit: "pF" },
    esr:      { min: 0,     max: Infinity, log: false, scale: 1e3, digits: 0, unit: "mΩ" }
  };

  // clickable jump ticks under selected sliders: [value, label]
  var TICKS = {
    vin:   [[5, "5"], [12, "12"], [24, "24"], [48, "48"], [100, "100"]],
    vout:  [[1, "1"], [3.3, "3.3"], [5, "5"], [12, "12"]],
    iload: [[0.2, "0.2"], [1, "1"], [2, "2"], [5, "5"], [10, "10"]],
    fsw:   [[500e3, "500kHz"], [1e6, "1MHz"], [2e6, "2MHz"]],
    l:     [[0.33e-6, "0.33"], [0.68e-6, "0.68"], [1e-6, "1"], [2.2e-6, "2.2"], [4.7e-6, "4.7"]],
    c:     [[22e-6, "22"], [110e-6, "110"], [220e-6, "220"]],
    iripple: [[0.25, "25"], [0.5, "50"]],
    vripple: [[1e-3, "1"], [2e-3, "2"], [5e-3, "5"], [10e-3, "10"]],
    izc: [[0, "0"], [0.1, "100"], [0.25, "250"], [0.5, "500"], [1, "1000"]]
  };

  var PRESETS = {
    // LT83402 data sheet, Figure 59 at 12V in. Four nominal 22µF output capacitors.
    lt83402: { vin: 12, vout: 3.3, iload: 2.5, fsw: 2e6, l: 2.2e-6, c: 88e-6 },
    pol:  { vin: 12, vout: 3.3, iload: 2, fsw: 2e6,   l: 2.2e-6, c: 110e-6 },
    bus:  { vin: 48, vout: 12,  iload: 5, fsw: 300e3, l: 22e-6,  c: 100e-6 },
    core: { vin: 5,  vout: 1.8, iload: 3, fsw: 1e6,   l: 1e-6,   c: 100e-6 }
  };
  var DEFAULT_TARGETS = { iripple: 0.3, vripple: 10e-3, izc: 0, csw: 0, esr: 0 };
  var DCM_IDLE_EPS = 1e-5;

  var requestedPreset = new URLSearchParams(location.search).get("preset");
  var state = Object.assign({}, DEFAULT_TARGETS, Object.hasOwn(PRESETS, requestedPreset) ? PRESETS[requestedPreset] : PRESETS.pol);
  var mode = "analyze";
  var dcmEnabled = false;

  function isBuckHistoryEntry() {
    var pathname = window.location.pathname
      .replace(/\/index\.html$/, "/")
      .replace(/\/+$/, "");
    return /(?:^|\/)tools\/buck-converter$/.test(pathname);
  }

  function restoreBuckHistoryState() {
    var payload = window.history.state && window.history.state.buckConverter;
    if (!payload || payload.version !== 1 || !payload.state) { return; }

    Object.keys(PARAMS).forEach(function (key) {
      var value = payload.state[key];
      if (typeof value === "number" && isFinite(value)) {
        state[key] = clampParam(key, value);
      }
    });
    mode = payload.mode === "design" ? "design" : "analyze";
    dcmEnabled = payload.dcmEnabled === true;
    enforceBuck();
  }

  function persistBuckHistoryState() {
    if (disposed || !isBuckHistoryEntry() || !window.history.replaceState) { return; }
    var next = Object.assign({}, window.history.state);
    next.buckConverter = {
      version: 1,
      state: Object.assign({}, state),
      mode: mode,
      dcmEnabled: dcmEnabled
    };
    try {
      window.history.replaceState(next, "", window.location.href);
    } catch (error) {}
  }

  restoreBuckHistoryState();

  /* ---------- slider <-> value mapping ---------- */
  function toSlider(key, v) {
    var p = PARAMS[key];
    var f = p.log
      ? Math.log(v / p.min) / Math.log(p.max / p.min)
      : (v - p.min) / (p.max - p.min);
    return Math.round(1000 * Math.min(1, Math.max(0, f)));
  }
  function fromSlider(key, x) {
    var p = PARAMS[key], f = x / 1000;
    return p.log ? p.min * Math.pow(p.max / p.min, f) : p.min + f * (p.max - p.min);
  }
  function clampParam(key, v) {
    var p = PARAMS[key];
    if (!isFinite(v)) { return state[key]; }
    return Math.min(p.max, Math.max(p.min, v));
  }

  function roundTo(v, step) {
    if (!isFinite(v) || step <= 0) { return v; }
    return Math.round(v / step) * step;
  }

  function snapSliderValue(key, v) {
    if (key === "vin" || key === "vout") { return roundTo(v, 0.1); }
    if (key === "fsw") { return roundTo(v, 10e3); }
    if (key === "iripple") { return roundTo(v, 0.05); }
    if (key === "vripple") { return roundTo(v, 0.1e-3); }
    if (key === "iload") { return roundTo(v, v > 1 ? 0.1 : 0.01); }
    if (key === "l") { return roundTo(v, v > 1e-6 ? 0.1e-6 : 0.01e-6); }
    return v;
  }

  /* ---------- formatting ---------- */
  function eng(v, unit, digits) {
    if (v === 0) { return "0" + unit; }
    var a = Math.abs(v);
    var table = [[1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"]];
    for (var i = 0; i < table.length; i++) {
      if (a >= table[i][0] * 0.9995 || i === table.length - 1) {
        var s = v / table[i][0];
        var d = (digits !== undefined) ? digits : (Math.abs(s) >= 100 ? 0 : (Math.abs(s) >= 10 ? 1 : 2));
        var mag = Math.abs(s).toFixed(d);
        var sign = s < 0 && parseFloat(mag) !== 0 ? "\u2212" : "";
        return sign + mag + table[i][1] + unit;
      }
    }
  }

  function displayParameter(key, value) {
    var param = PARAMS[key];
    return (value * param.scale).toFixed(param.digits).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
  }

  function parameterValueText(key, value) {
    var display = displayParameter(key, value);
    return key === "fsw" && Number(display) >= 1000
      ? Number(display) / 1000 + "MHz"
      : display + PARAMS[key].unit;
  }

  /* ---------- physics ---------- */
  function ccmChargeAt(s, r, tc) {
    var Ton = r.D * r.T;
    var Toff = r.T - Ton;
    var on = tc <= Ton;
    return on
      ? -r.dIL / 2 * tc + (Ton > 0 ? r.dIL * tc * tc / (2 * Ton) : 0)
      : r.dIL / 2 * (tc - Ton) - (Toff > 0 ? r.dIL * (tc - Ton) * (tc - Ton) / (2 * Toff) : 0);
  }

  function ccmRawAt(s, r, t) {
    var tc = t % r.T;
    var Ton = r.D * r.T;
    var Toff = r.T - Ton;
    var on = tc <= Ton;
    return {
      vsw: on ? s.vin : 0,
      il: on
        ? r.iVal + (Ton > 0 ? r.dIL * tc / Ton : 0)
        : r.iPk - (Toff > 0 ? r.dIL * (tc - Ton) / Toff : 0),
      q: ccmChargeAt(s, r, tc)
    };
  }

  function computeCcm(s) {
    var D = s.vout / s.vin;               // duty cycle
    var T = 1 / s.fsw;                    // switching period t_SW
    var dIL = (s.vin - s.vout) * D * T / s.l;
    var dV = dIL * T / (8 * s.c);
    var r = {
      conduction: "ccm",
      requestedDcm: false,
      dcmValid: false,
      D: D, D2: 1 - D, D3: 0, T: T,
      tDecay: (1 - D) * T,
      tIdle: 0,
      dIL: dIL, dV: dV,
      iPk: s.iload + dIL / 2,
      iVal: s.iload - dIL / 2,
      iZc: null,
      iMin: s.iload - dIL / 2,
      iMax: s.iload + dIL / 2,
      iRipple: dIL,
      ratio: dIL / s.iload,
      // cycle average of the capacitor-ripple integral (used to centre on v_OUT)
      vcMean: dIL * T * (1 - 2 * D) / (12 * s.c),
      icMean: 0
    };
    return s.esr > 0 ? finalizeTerminalStats(s, r, true) : r;
  }

  function dcmChargeBeforeIdle(s, r) {
    var Ton = r.D * r.T;
    var Tdecay = r.D2 * r.T;
    var qOnEnd = (r.iZc - s.iload) * Ton + r.dIL * Ton / 2;
    return qOnEnd + (r.iPk - s.iload) * Tdecay - r.dIL * Tdecay / 2;
  }

  function dcmChargeAt(s, r, tc) {
    var Ton = r.D * r.T;
    var Tdecay = r.D2 * r.T;
    var A = r.dIL;
    var qOnEnd = (r.iZc - s.iload) * Ton + A * Ton / 2;

    if (tc <= Ton) {
      return (r.iZc - s.iload) * tc + (Ton > 0 ? A * tc * tc / (2 * Ton) : 0);
    }
    if (tc <= Ton + Tdecay) {
      var x = tc - Ton;
      return qOnEnd + (r.iPk - s.iload) * x - (Tdecay > 0 ? A * x * x / (2 * Tdecay) : 0);
    }
    var idleT = tc - Ton - Tdecay;
    if (r.idle) {
      return dcmChargeBeforeIdle(s, r) + interpolateIdle(r.idle, idleT).q;
    }
    return dcmChargeBeforeIdle(s, r) + (r.iZc - s.iload) * idleT;
  }

  function dcmChargeStats(s, r) {
    var n = 720, sum = 0, qMin = Infinity, qMax = -Infinity;
    for (var i = 0; i <= n; i++) {
      var q = dcmChargeAt(s, r, i / n * r.T);
      sum += q;
      qMin = Math.min(qMin, q);
      qMax = Math.max(qMax, q);
    }
    return { mean: sum / (n + 1), p2p: qMax - qMin };
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function idleDerivatives(s, v, i) {
    if (v <= 0 && i > 0) {
      return { dv: 0, di: -s.vout / s.l };
    }
    if (v >= s.vin && i < 0) {
      return { dv: 0, di: (s.vin - s.vout) / s.l };
    }
    return { dv: -i / s.csw, di: (v - s.vout) / s.l };
  }

  function buildDcmIdle(s, r) {
    if (s.csw <= 0 || r.tIdle <= 0) { return null; }
    var omega = 1 / Math.sqrt(s.l * s.csw);
    if (!isFinite(omega) || omega <= 0) { return null; }
    var ringCycles = r.tIdle * omega / (2 * Math.PI);
    var steps = Math.min(2400, Math.max(180, Math.ceil(ringCycles * 96)));
    var dt = r.tIdle / steps;
    var t = [0], v = [0], i = [r.iZc], q = [0];
    var vv = 0, ii = r.iZc, qq = 0;

    for (var n = 1; n <= steps; n++) {
      var prevI = ii;
      var d1 = idleDerivatives(s, vv, ii);
      var midV = clamp(vv + d1.dv * dt / 2, 0, s.vin);
      var midI = ii + d1.di * dt / 2;
      var d2 = idleDerivatives(s, midV, midI);
      vv = clamp(vv + d2.dv * dt, 0, s.vin);
      ii = ii + d2.di * dt;
      qq += ((prevI - s.iload) + (ii - s.iload)) * dt / 2;
      t.push(n * dt);
      v.push(vv);
      i.push(ii);
      q.push(qq);
    }
    return { t: t, v: v, i: i, q: q, steps: steps };
  }

  function buildDcmResult(s, D) {
    var T = 1 / s.fsw;
    var D2 = D * (s.vin - s.vout) / s.vout;
    var D3 = 1 - D - D2;
    if (!isFinite(D) || !isFinite(D2) || D <= 0 || D2 <= 0 || D3 <= DCM_IDLE_EPS) { return null; }

    var dIL = (s.vin - s.vout) * D * T / s.l;
    var r = {
      conduction: "dcm",
      requestedDcm: true,
      dcmValid: true,
      dcmFallback: false,
      D: D, D2: D2, D3: D3, T: T,
      tDecay: D2 * T,
      tIdle: D3 * T,
      dIL: dIL,
      dV: 0,
      iPk: s.izc + dIL,
      iVal: s.izc,
      iZc: s.izc,
      iMin: s.izc,
      iMax: s.izc + dIL,
      iRipple: dIL,
      ratio: dIL / s.iload,
      vcMean: 0,
      icMean: 0,
      idle: null
    };
    r.idle = buildDcmIdle(s, r);
    return r;
  }

  function dcmCycleChargeEnd(s, r) {
    var q = dcmChargeBeforeIdle(s, r);
    if (r.idle) {
      return q + r.idle.q[r.idle.q.length - 1];
    }
    return q + (r.iZc - s.iload) * r.tIdle;
  }

  function solveDcmDutyWithCsw(s) {
    var boundaryD = s.vout / s.vin;
    var lo = Math.max(1e-9, boundaryD * 1e-7);
    var hi = boundaryD * (1 - 1e-7);
    var prev = buildDcmResult(s, lo);
    if (!prev) {
      return { reason: "The selected operating point leaves no positive DCM ON-time." };
    }
    var prevF = dcmCycleChargeEnd(s, prev);
    if (prevF > 0) {
      return { reason: "The switch-node tank current already averages above the load before a positive ON-time can be applied." };
    }

    var loD = lo, hiD = hi, found = false;
    for (var j = 1; j <= 96; j++) {
      var D = lo + (hi - lo) * j / 96;
      var candidate = buildDcmResult(s, D);
      if (!candidate) { continue; }
      var f = dcmCycleChargeEnd(s, candidate);
      if (f >= 0) {
        hiD = D;
        found = true;
        break;
      }
      loD = D;
    }

    if (!found) {
      return { reason: "This operating point reaches the next cycle before the inductor current and switch-node capacitance can support the load in DCM." };
    }

    for (var i = 0; i < 56; i++) {
      var midD = (loD + hiD) / 2;
      var mid = buildDcmResult(s, midD);
      if (!mid) {
        hiD = midD;
        continue;
      }
      if (dcmCycleChargeEnd(s, mid) >= 0) {
        hiD = midD;
      } else {
        loD = midD;
      }
    }

    var solved = buildDcmResult(s, hiD);
    if (solved) { solved.dcmSolvedCsw = true; }
    return solved ? { r: solved } : { reason: "The DCM duty solve did not converge for this C<sub>SW</sub> value." };
  }

  function interpolateIdle(idle, t) {
    if (!idle || t <= 0) {
      return { v: 0, i: idle ? idle.i[0] : 0, q: 0 };
    }
    var last = idle.t.length - 1;
    if (t >= idle.t[last]) {
      return { v: idle.v[last], i: idle.i[last], q: idle.q[last] };
    }
    var f = t / idle.t[last] * last;
    var idx = Math.floor(f);
    var a = f - idx;
    return {
      v: idle.v[idx] + (idle.v[idx + 1] - idle.v[idx]) * a,
      i: idle.i[idx] + (idle.i[idx + 1] - idle.i[idx]) * a,
      q: idle.q[idx] + (idle.q[idx + 1] - idle.q[idx]) * a
    };
  }

  function dcmRawAt(s, r, t) {
    var tc = t % r.T;
    var Ton = r.D * r.T;
    var Tdecay = r.D2 * r.T;
    if (tc <= Ton) {
      return {
        vsw: s.vin,
        il: r.iZc + (Ton > 0 ? r.dIL * tc / Ton : 0),
        q: dcmChargeAt(s, r, tc)
      };
    }
    if (tc <= Ton + Tdecay) {
      var x = tc - Ton;
      return {
        vsw: 0,
        il: r.iPk - (Tdecay > 0 ? r.dIL * x / Tdecay : 0),
        q: dcmChargeAt(s, r, tc)
      };
    }
    if (r.idle) {
      var idle = interpolateIdle(r.idle, tc - Ton - Tdecay);
      return {
        vsw: idle.v,
        il: idle.i,
        q: dcmChargeBeforeIdle(s, r) + idle.q
      };
    }
    return {
      vsw: s.vout,
      il: r.iZc,
      q: dcmChargeAt(s, r, tc)
    };
  }

  function rawAt(s, r, t) {
    return r.dcmValid ? dcmRawAt(s, r, t) : ccmRawAt(s, r, t);
  }

  function finalizeTerminalStats(s, r, keepCurrent) {
    var n = r.idle ? Math.max(720, r.idle.steps) : 720;
    var samples = [];
    var sumCap = 0, sumIc = 0;
    var iMin = Infinity, iMax = -Infinity;
    for (var idx = 0; idx < n; idx++) {
      var raw = rawAt(s, r, idx / n * r.T);
      var cap = raw.q / s.c;
      var ic = raw.il - s.iload;
      sumCap += cap;
      sumIc += ic;
      iMin = Math.min(iMin, raw.il);
      iMax = Math.max(iMax, raw.il);
      samples.push({ cap: cap, ic: ic });
    }
    r.vcMean = sumCap / n;
    r.icMean = sumIc / n;

    var vMin = Infinity, vMax = -Infinity;
    samples.forEach(function (sample) {
      var terminal = sample.cap - r.vcMean + s.esr * (sample.ic - r.icMean);
      vMin = Math.min(vMin, terminal);
      vMax = Math.max(vMax, terminal);
    });
    r.dV = vMax - vMin;
    if (!keepCurrent) {
      r.iMin = iMin;
      r.iMax = iMax;
      r.iRipple = iMax - iMin;
      r.ratio = r.iRipple / s.iload;
    }
    return r;
  }

  function computeDcm(s) {
    var fallback = computeCcm(s);
    fallback.requestedDcm = true;
    fallback.dcmFallback = true;

    if (fallback.iVal > s.izc) {
      fallback.dcmReason = "DCM is enabled, but the CCM valley current is still above the zero-cross threshold, so this load remains in CCM.";
      return fallback;
    }

    var Ieff = s.iload - s.izc;
    if (Ieff <= 0) {
      fallback.dcmReason = "Zero-cross current is at or above load current, so no positive DCM energy packet can support the load.";
      return fallback;
    }

    var denom = s.vin * (s.vin - s.vout);
    var dutyArg = 2 * s.l * s.fsw * s.vout * Ieff / denom;
    var D = Math.sqrt(Math.max(0, dutyArg));
    var r = s.csw > 0 ? null : buildDcmResult(s, D);

    if (s.csw > 0) {
      var solved = solveDcmDutyWithCsw(s);
      if (!solved.r) {
        fallback.dcmReason = solved.reason;
        return fallback;
      }
      r = solved.r;
    }

    if (!r) {
      fallback.dcmReason = "This operating point reaches the next cycle before inductor current returns to the zero-cross threshold, so fixed-frequency DCM has no idle interval.";
      return fallback;
    }

    if (r.idle || s.esr > 0) {
      finalizeTerminalStats(s, r, !r.idle);
    } else {
      var stats = dcmChargeStats(s, r);
      r.vcMean = stats.mean / s.c;
      r.dV = stats.p2p / s.c;
    }
    return r;
  }

  function compute(s) {
    return dcmEnabled ? computeDcm(s) : computeCcm(s);
  }

  function rippleForDesignCap(s, l, c) {
    var trial = Object.assign({}, s, { l: l, c: c });
    var r = computeCcm(trial);
    return r.dV;
  }

  function solveDesignCap(s, l, idealC, dIL) {
    var minEsrRipple = dIL * s.esr;
    if (s.esr <= 0) {
      return { c: idealC, noSolution: false, minEsrRipple: minEsrRipple };
    }
    if (s.vripple <= minEsrRipple * (1 + 1e-9)) {
      return { c: idealC, noSolution: true, minEsrRipple: minEsrRipple };
    }

    var target = s.vripple;
    var lo = 1e-12;
    var hi = Math.max(idealC, PARAMS.c.max);
    var hiRipple = rippleForDesignCap(s, l, hi);
    var guard = 0;

    while (hiRipple > target && hi < 10 && guard < 20) {
      hi *= 2;
      hiRipple = rippleForDesignCap(s, l, hi);
      guard += 1;
    }

    if (hiRipple > target) {
      return { c: idealC, noSolution: true, minEsrRipple: Math.max(minEsrRipple, hiRipple) };
    }

    for (var i = 0; i < 48; i++) {
      var mid = Math.sqrt(lo * hi);
      if (rippleForDesignCap(s, l, mid) > target) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return { c: hi, noSolution: false, minEsrRipple: minEsrRipple };
  }

  function designValues(s) {
    var D = s.vout / s.vin;
    var dIL = Math.max(1e-12, s.iripple * s.iload);
    var l = (s.vin - s.vout) * D / (s.fsw * dIL);
    var idealC = dIL / (8 * s.fsw * s.vripple);
    var cap = solveDesignCap(s, l, idealC, dIL);
    return { l: l, c: cap.c, dIL: dIL, dV: s.vripple, capNoSolution: cap.noSolution, minEsrRipple: cap.minEsrRipple };
  }

  function workingState() {
    if (mode !== "design") { return Object.assign({}, state); }
    var d = designValues(state);
    return Object.assign({}, state, { l: d.l, c: d.c });
  }

  // instantaneous values at time t (for the probe cursor)
  function probe(s, r, t) {
    var raw = rawAt(s, r, t);
    var ic = raw.il - s.iload;
    return {
      vsw: raw.vsw,
      il: raw.il,
      vc: s.vout + raw.q / s.c - r.vcMean + s.esr * (ic - (r.icMean || 0))
    };
  }

  /* ---------- waveform sampling (3 cycles) ---------- */
  var NPC = 120, CYCLES = 3;

  function sampleWaves(s, r) {
    var ts = [], il = [], vsw = [], vc = [];
    var n = r.idle ? Math.min(3600, Math.max(NPC * CYCLES, r.idle.steps * CYCLES)) : NPC * CYCLES;
    for (var i = 0; i <= n; i++) {
      var t = (i / n) * CYCLES * r.T;
      var p = probe(s, r, i === n ? t - 1e-9 * r.T : t);
      ts.push(t); il.push(p.il); vsw.push(p.vsw); vc.push(p.vc);
    }
    return { t: ts, il: il, vsw: vsw, vc: vc };
  }

  /* ---------- SVG plotting ---------- */
  var NS = "http://www.w3.org/2000/svg";
  // Plot width in SVG units. Phones use a narrower width so labels render near 12 px, not 8 px.
  var W_DESKTOP = 680;
  var W_MOBILE = 440;
  var W = W_DESKTOP;
  function plotWidth() {
    return window.innerWidth <= 700 ? W_MOBILE : W_DESKTOP;
  }
  var M = { l: 8, r: 76, t: 24, b: 8 };
  var AXIS_H = 24;

  var PANEL_IDS = ["p-vsw", "p-il", "p-vout"];
  var registryCursor = {};   // per-panel cursor, marker, scale, and label elements

  function plotMargin() {
    return M;
  }

  function panelY(meta, value) {
    var span = meta.ymax - meta.ymin || 1;
    var y = meta.m.t + (1 - (value - meta.ymin) / span) * (meta.bh - meta.m.t - meta.m.b);
    return clamp(y, meta.m.t, meta.bh - meta.m.b);
  }

  function mk(tag, attrs, textContent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) { e.setAttribute(k, attrs[k]); }
    if (textContent !== undefined) { e.textContent = textContent; }
    return e;
  }

  // text with subscript segments: segs = [["v"], ["SW", true], [" more"]]
  function segText(cls, x, y, segs, anchor) {
    var t = mk("text", { "class": cls, x: x, y: y });
    if (anchor) { t.setAttribute("text-anchor", anchor); }
    var prevSub = false;
    segs.forEach(function (sg) {
      var isSub = !!sg[1];
      var sp = mk("tspan", {}, sg[0]);
      if (isSub) { sp.setAttribute("font-size", "9"); }
      if (isSub && !prevSub) { sp.setAttribute("dy", 2.5); }
      if (!isSub && prevSub) { sp.setAttribute("dy", -2.5); }
      t.appendChild(sp);
      prevSub = isSub;
    });
    t.bcPrevSub = prevSub;
    return t;
  }

  // opts: { D, T, tEnd, ymin, ymax, chan (segs), drive, refs:[{y,segs}],
  //         bracket:{y1,y2,name,sub,value}, rail:[{y,segs}], xAxis }
  function panel(svg, h, xs, ys, opts) {
    var m = plotMargin();
    var mob = window.innerWidth <= 700;
    var flagH = mob ? 22 : 17;
    var flagCw = mob ? 8.7 : 6.6;
    var bh = opts.xAxis ? h - AXIS_H : h;
    var X = function (t) { return m.l + (t / opts.tEnd) * (W - m.l - m.r); };
    var Y = function (v) {
      return m.t + (1 - (v - opts.ymin) / (opts.ymax - opts.ymin)) * (bh - m.t - m.b);
    };

    while (svg.firstChild) { svg.removeChild(svg.firstChild); }
    svg.setAttribute("viewBox", "0 0 " + W + " " + h);
    registryCursor[svg.id] = {};

    // ON-time shading
    for (var c = 0; c < CYCLES; c++) {
      svg.appendChild(mk("rect", {
        "class": "shade",
        x: X(c * opts.T).toFixed(1), y: m.t,
        width: (X(opts.D * opts.T) - X(0)).toFixed(1),
        height: bh - m.t - m.b
      }));
    }

    var band = mk("rect", {
      "class": "range-band",
      x: -100, y: m.t, width: 0,
      height: bh - m.t - m.b,
      visibility: "hidden",
      "aria-hidden": "true"
    });
    svg.appendChild(band);

    // baseline
    svg.appendChild(mk("line", {
      "class": "base",
      x1: m.l, x2: W - m.r, y1: bh - m.b, y2: bh - m.b
    }));

    // dashed reference lines (drawn behind the trace)
    (opts.refs || []).forEach(function (ref) {
      var y = Y(ref.y);
      svg.appendChild(mk("line", { "class": "ref", x1: m.l, x2: W - m.r, y1: y, y2: y }));
    });

    // trace
    var d = "";
    for (var i = 0; i < xs.length; i++) {
      d += (i ? "L" : "M") + X(xs[i]).toFixed(2) + " " + Y(ys[i]).toFixed(2);
    }
    svg.appendChild(mk("path", { "class": "trace" + (opts.drive ? " trace--drive" : ""), d: d }));

    // reference-line names (drawn above the trace with paper halo, clear of cycle-1 cursor)
    var refLabels = (opts.refs || []).filter(function (ref) { return !!ref.segs; }).map(function (ref) {
      return { y: Math.max(m.t + 12, Y(ref.y) - 5), segs: ref.segs };
    }).sort(function (a, b) { return a.y - b.y; });
    var minRefGap = mob ? 18 : 15;
    for (var rf = 1; rf < refLabels.length; rf++) {
      if (refLabels[rf].y - refLabels[rf - 1].y < minRefGap) {
        refLabels[rf].y = Math.min(bh - m.b - 2, refLabels[rf - 1].y + minRefGap);
      }
    }
    refLabels.forEach(function (ref) {
      svg.appendChild(segText("tag", W - m.r - 4, ref.y, ref.segs, "end"));
    });

    // right rail: plain labels with vertical collision avoidance
    var railItems = (opts.rail || []).map(function (rl) {
      return {
        y: Math.max(m.t + 10, Math.min(bh - m.b - 2, Y(rl.y) + 4)),
        segs: rl.segs,
        priority: rl.priority || 0
      };
    }).sort(function (a, b) { return a.y - b.y; });
    var minRailGap = mob ? 19 : 16;
    for (var ri = 1; ri < railItems.length; ri++) {
      if (railItems[ri].y - railItems[ri - 1].y < minRailGap) {
        if (railItems[ri].priority > railItems[ri - 1].priority) {
          railItems[ri - 1].y = railItems[ri].y - minRailGap;
        } else {
          railItems[ri].y = railItems[ri - 1].y + minRailGap;
        }
      }
    }
    railItems.forEach(function (rl) {
      var clampedY = Math.max(m.t + 10, Math.min(bh - m.b - 2, rl.y));
      svg.appendChild(segText("tag", W - 4, clampedY, rl.segs, "end"));
    });

    // right rail: dimension bracket for the headline measurement
    if (opts.bracket) {
      var bx = W - m.r + 6;
      var y1 = Y(opts.bracket.y1), y2 = Y(opts.bracket.y2);
      svg.appendChild(mk("line", { "class": "dim", x1: bx, x2: bx, y1: y1, y2: y2 }));
      [y1, y2].forEach(function (yy) {
        svg.appendChild(mk("line", { "class": "dim", x1: bx - 4, x2: bx + 4, y1: yy, y2: yy }));
      });
      var mid = (y1 + y2) / 2;
      var name = mk("text", { "class": "dim-name", x: W - 4, y: mid - 3, "text-anchor": "end" }, opts.bracket.name);
      if (opts.bracket.sub) {
        name.appendChild(mk("tspan", { dy: 3 }, opts.bracket.sub));
      }
      svg.appendChild(name);
      svg.appendChild(mk("text", { "class": "dim-val", x: W - 4, y: mid + 12, "text-anchor": "end" }, opts.bracket.value));
    }

    // channel label (top-left, doubles as probe readout)
    var chan = segText("chan", m.l + 2, 14, opts.chan);
    var val = mk("tspan", { "class": "val" }, "");
    if (chan.bcPrevSub) { val.setAttribute("dy", -2.5); }
    chan.appendChild(val);
    svg.appendChild(chan);

    // time axis in switching periods
    if (opts.xAxis) {
      var marks = [
        [0, [["0"]]],
        [opts.D * opts.T, [["t"], ["ON", true]]],
        [opts.T, [["T"], ["SW", true]]],
        [2 * opts.T, [["2T"], ["SW", true]]],
        [3 * opts.T, [["3T"], ["SW", true]]]
      ];
      marks.forEach(function (mrk, idx) {
        var isOn = idx === 1;
        var x = X(mrk[0]);
        svg.appendChild(mk("line", {
          "class": "tick" + (isOn ? " tick--on" : ""),
          x1: x, x2: x, y1: bh - m.b, y2: bh - m.b + 5
        }));
        // skip the t_ON label when it would collide with 0 or T_SW
        var minD = mob ? 0.14 : 0.09;
        var maxD = mob ? 0.82 : 0.85;
        if (isOn && (opts.D < minD || opts.D > maxD)) { return; }
        svg.appendChild(segText("tag" + (isOn ? " tag--on" : ""),
          x, bh - m.b + 18, mrk[1], idx === 0 ? "start" : "middle"));
      });
      // cursor time tag (hidden until probe)
      var tTag = mk("text", {
        "class": "tag tag--accent", x: -100, y: bh - m.b + 18, "text-anchor": "middle"
      }, "");
      svg.appendChild(tTag);
      registryCursor[svg.id].tTag = tTag;
    }

    // pinned reference marker (hidden until the user clicks a plot point)
    var deltaLineA = mk("line", { "class": "delta-line delta-line--a", x1: -100, x2: -100, y1: m.t, y2: bh - m.b, visibility: "hidden", "aria-hidden": "true" });
    var deltaDotA = mk("circle", { "class": "delta-dot delta-dot--a", r: 3, cx: -100, cy: m.t, visibility: "hidden", "aria-hidden": "true" });
    svg.appendChild(deltaLineA);
    svg.appendChild(deltaDotA);

    // probe cursor line (hidden until pointermove)
    var cur = mk("line", { "class": "cursor", x1: -100, x2: -100, y1: m.t, y2: bh - m.b, visibility: "hidden" });
    var dot = mk("circle", { "class": "probe-dot", r: 3.4, cx: -100, cy: m.t, visibility: "hidden", "aria-hidden": "true" });
    svg.appendChild(cur);
    svg.appendChild(dot);

    var flagG = mk("g", { "class": "probe-flag", visibility: "hidden", "aria-hidden": "true" });
    var flagRect = mk("rect", { rx: 3, ry: 3, x: -100, y: -100, width: 0, height: flagH });
    var flagTxt = mk("text", {
      x: -100, y: -100,
      "text-anchor": "middle",
      "dominant-baseline": "middle"
    }, "");
    flagG.appendChild(flagRect);
    flagG.appendChild(flagTxt);
    svg.appendChild(flagG);

    registryCursor[svg.id].line = cur;
    registryCursor[svg.id].dot = dot;
    registryCursor[svg.id].flagG = flagG;
    registryCursor[svg.id].flagRect = flagRect;
    registryCursor[svg.id].flagTxt = flagTxt;
    registryCursor[svg.id].flagH = flagH;
    registryCursor[svg.id].cw = flagCw;
    registryCursor[svg.id].band = band;
    registryCursor[svg.id].deltaLineA = deltaLineA;
    registryCursor[svg.id].deltaDotA = deltaDotA;
    registryCursor[svg.id].val = val;
    registryCursor[svg.id].key = opts.probeKey;
    registryCursor[svg.id].unit = opts.probeUnit;
    registryCursor[svg.id].digits = opts.probeDigits;
    registryCursor[svg.id].m = m;
    registryCursor[svg.id].bh = bh;
    registryCursor[svg.id].ymin = opts.ymin;
    registryCursor[svg.id].ymax = opts.ymax;
  }

  /* ---------- element registry ---------- */
  var el = {};
  var paramControls = {};
  Object.keys(PARAMS).forEach(function (k) {
    var nums = [];
    var ranges = [];
    var primaryNum = container.querySelector("#num-" + k);
    var primaryRange = container.querySelector("#sl-" + k);
    if (primaryNum) { nums.push(primaryNum); }
    if (primaryRange) { ranges.push(primaryRange); }
    Array.prototype.slice.call(container.querySelectorAll('input[data-param="' + k + '"]')).forEach(function (node) {
      if (node.type === "range" && ranges.indexOf(node) < 0) { ranges.push(node); }
      if (node.type !== "range" && nums.indexOf(node) < 0) { nums.push(node); }
    });
    paramControls[k] = { nums: nums, ranges: ranges };
    el["sl-" + k] = ranges[0] || null;
    el["num-" + k] = nums[0] || null;
  });
  ["out-d", "out-tsw", "out-dil-label", "out-dil", "out-dil-pct", "out-dv", "out-dv-pct",
   "out-ton", "out-toff-label", "out-toff", "out-toff-note", "out-ipk-label", "out-ipk", "out-ipk-note",
   "out-design-l", "out-design-c", "out-design-l-note", "out-design-c-note", "bc-design-result", "bc-dcm-options",
   "dcm-note", "p-vsw", "p-il", "p-vout", "bc-scope", "bc-probe-slider", "bc-probe-readout",
   "bc-duty-control", "bc-duty-slider", "bc-duty-ticks", "bc-anim-play", "bc-anim-position", "bc-anim-tempo", "bc-anim-schematic", "bc-anim-phase", "bc-anim-desc",
   "bc-anim-duty", "bc-anim-cap", "bc-arm-hs", "bc-arm-ls", "bc-path-high", "bc-path-low", "bc-path-output", "bc-path-load", "bc-path-cap",
   "bc-cycle-on", "bc-cycle-head", "bc-cycle-lab-idle", "bc-ic-arrow", "bc-ic-label",
   "bc-cycle-lab-on", "bc-cycle-lab-off", "bc-dcm-toggle", "bc-il-arrow", "bc-il-label"].forEach(function (id) {
    el[id] = container.querySelector("#" + id);
  });
  var modeButtons = Array.prototype.slice.call(container.querySelectorAll("[data-mode]"));
  var modeFields = Array.prototype.slice.call(container.querySelectorAll("[data-mode-field]"));
  var modeSegmented = container.querySelector(".bc-segmented");
  var dcmExtraControls = Array.prototype.slice.call(container.querySelectorAll("[data-dcm-extra]"));
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var motionHandler = null;
  var raf = window.requestAnimationFrame || function (fn) { return window.setTimeout(fn, 16); };
  var cancelRaf = window.cancelAnimationFrame
    ? function (id) { window.cancelAnimationFrame(id); }
    : function (id) { window.clearTimeout(id); };
  var renderFrame = 0;
  var renderFrameNeedsSync = false;
  var probeFrame = 0;
  var probeClientX = 0;
  var deltaProbe = {
    anchor: null,
    target: null
  };
  var dragState = { active: false, downX: 0, moved: false, hadAnchor: false };
  var frozenX = null;

  function syncInputs() {
    syncRangesOnly();
    Object.keys(PARAMS).forEach(function (k) {
      var p = PARAMS[k];
      var controls = paramControls[k];
      var displayValue = displayParameter(k, state[k]);
      controls.nums.forEach(function (num) {
        num.min = (p.min * p.scale).toString();
        if (isFinite(p.max)) { num.max = (p.max * p.scale).toString(); }
        num.value = displayValue;
      });
    });
  }

  function syncRangesOnly() {
    Object.keys(PARAMS).forEach(function (key) {
      var controls = paramControls[key];
      controls.ranges.forEach(function (range) {
        range.value = toSlider(key, state[key]);
        range.setAttribute("aria-valuetext", parameterValueText(key, state[key]));
      });
    });
  }

  function syncModeUI() {
    modeButtons.forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-mode") === mode ? "true" : "false");
    });
    if (modeSegmented) {
      modeSegmented.setAttribute("data-active-mode", mode);
      modeSegmented.setAttribute("data-active-index", mode === "design" ? "1" : "0");
    }
    modeFields.forEach(function (field) {
      var active = field.getAttribute("data-mode-field") === mode;
      field.hidden = !active;
    });
    el["bc-design-result"].className = "bc-design-result" + (mode === "design" ? " bc-show" : "");
    el["bc-design-result"].setAttribute("aria-hidden", mode === "design" ? "false" : "true");
  }

  function syncDcmUI() {
    if (el["bc-dcm-toggle"]) {
      el["bc-dcm-toggle"].setAttribute("aria-pressed", dcmEnabled ? "true" : "false");
      el["bc-dcm-toggle"].setAttribute("aria-label", dcmEnabled ? "Disable DCM" : "Enable DCM");
      el["bc-dcm-toggle"].setAttribute("title", dcmEnabled ? "Disable DCM" : "Enable DCM");
      el["bc-dcm-toggle"].textContent = "DCM";
    }
    el["bc-dcm-options"].className = "bc-dcm-options" + (dcmEnabled ? " bc-show" : "");
    el["bc-dcm-options"].setAttribute("aria-hidden", dcmEnabled ? "false" : "true");
    dcmExtraControls.forEach(function (node) {
      var active = dcmEnabled;
      node.classList.toggle("bc-show", active);
      node.setAttribute("aria-hidden", active ? "false" : "true");
      Array.prototype.slice.call(node.querySelectorAll("input")).forEach(function (input) {
        input.disabled = !active;
      });
    });
  }

  /* Instructional view: uses the same waveform samples as the plots. */
  var animDutyTickValues = [25, 50, 75];
  var animFrame = 0;
  var animSchematic = {
    ready: false, playing: false, clock: 0, lastT: 0,
    inputs: null, result: null
  };

  function hasAnimatedSchematic() {
    return !!(el["bc-duty-slider"] && el["bc-arm-hs"] && el["bc-arm-ls"]);
  }

  function currentAnimPhase() {
    var m = animSchematic.result;
    var c = animSchematic.clock;
    if (c < m.D) return "on";
    if (!m.dcmValid) return "off";
    return c < m.D + m.D2 ? "decay" : "idle";
  }

  function drawAnimPhase(phase) {
    if (!hasAnimatedSchematic() || !animSchematic.result) { return; }
    var s = animSchematic.inputs, r = animSchematic.result;
    var sample = rawAt(s, r, animSchematic.clock * r.T);
    var iL = sample.il, iC = iL - s.iload;
    var isOn = phase === "on";
    var isLow = phase === "off" || phase === "decay";
    var isIdle = phase === "idle";
    var nonzero = Math.abs(iL) > 1e-9;
    var ringing = isIdle && !!r.idle;
    // Switch state is discrete. Easing contacts would imply overlap conduction.
    el["bc-arm-hs"].setAttribute("transform", "rotate(" + (isOn ? 0 : -28) + " 116 72)");
    el["bc-arm-ls"].setAttribute("transform", "rotate(" + (isLow ? 0 : 28) + " 226 122)");
    el["bc-arm-hs"].classList.toggle("is-conducting", isOn && nonzero);
    el["bc-arm-ls"].classList.toggle("is-conducting", isLow && nonzero);
    [ ["high", isOn && nonzero], ["low", isLow && nonzero],
      ["output", nonzero], ["load", s.iload > 0], ["cap", Math.abs(iC) > 1e-9] ].forEach(function (item) {
      el["bc-path-" + item[0]].style.opacity = item[1] ? "1" : "0";
    });
    el["bc-il-arrow"].style.opacity = nonzero ? "1" : "0";
    if (el["bc-il-label"]) { el["bc-il-label"].style.opacity = nonzero ? "1" : "0"; }
    el["bc-il-arrow"].setAttribute("transform", iL < 0 ? "rotate(180 374 50)" : "");
    el["bc-ic-arrow"].style.opacity = Math.abs(iC) > 1e-9 ? "1" : "0";
    if (el["bc-ic-label"]) { el["bc-ic-label"].style.opacity = Math.abs(iC) > 1e-9 ? "1" : "0"; }
    el["bc-ic-arrow"].setAttribute("transform", iC < 0 ? "rotate(180 458 166)" : "");
    var label = isOn ? "ON time" : isLow ? "OFF time" : ringing ? "Ringing interval" : "Idle interval";
    var desc = isOn ? "The high-side switch is on. The inductor current rises." : isLow
      ? "The low-side switch is on. The inductor current falls." : ringing
      ? "Both switches open. Current exchanges with optional C<sub>SW</sub>, omitted from this ideal schematic. See the waveform below."
      : Math.abs(r.iZc || 0) > 1e-9
        ? "Both switches open. The model retains some current. The schematic omits its idle path."
        : "Both switches open. Inductor current is zero. The output capacitor supplies the load.";
    el["bc-anim-phase"].textContent = label;
    el["bc-anim-desc"].innerHTML = desc;
    el["bc-anim-cap"].innerHTML = "i<sub>L</sub> = " + eng(iL, "A") + " · i<sub>C</sub> = " + eng(iC, "A") + " · capacitor " + (Math.abs(iC) < 1e-9 ? "current zero" : iC > 0 ? "charging" : "discharging");
    el["bc-anim-duty"].textContent = "D = " + (100 * r.D).toFixed(1) + "%";
    el["bc-anim-position"].value = (100 * animSchematic.clock).toFixed(1);
    el["bc-anim-position"].setAttribute("aria-valuetext", (100 * animSchematic.clock).toFixed(1) + "% of cycle; " + label);
    el["bc-cycle-head"].style.left = (100 * animSchematic.clock).toFixed(2) + "%";
    el["bc-cycle-lab-on"].classList.toggle("is-live", isOn);
    el["bc-cycle-lab-off"].classList.toggle("is-live", isLow);
    el["bc-cycle-lab-idle"].classList.toggle("is-live", isIdle);
    var svg = el["bc-anim-schematic"];
    svg.dataset.phase = phase;
    svg.dataset.highClosed = String(isOn);
    svg.dataset.lowClosed = String(isLow);
    svg.dataset.inductorCurrent = String(iL);
    svg.dataset.capacitorCurrent = String(iC);
    svg.dataset.duty = String(r.D);
    svg.dataset.decay = String(r.D2 || 1 - r.D);
    svg.dataset.idle = String(r.D3 || 0);
    drawPlaybackCursor();
  }

  function drawPlaybackCursor() {
    var m = plotMargin();
    var x = m.l + animSchematic.clock / CYCLES * (W - m.l - m.r);
    PANEL_IDS.forEach(function (id) {
      var svg = el[id], meta = registryCursor[id];
      if (!svg || !meta || !meta.bh) { return; }
      var marker = svg.querySelector(".bc-playback-cursor");
      if (!marker) {
        marker = mk("line", { "class": "bc-playback-cursor", "aria-hidden": "true" });
        svg.appendChild(marker);
      }
      marker.setAttribute("x1", x);
      marker.setAttribute("x2", x);
      marker.setAttribute("y1", m.t);
      marker.setAttribute("y2", meta.bh - m.b);
    });
  }

  function drawReducedMotionSchematic() {
    animSchematic.playing = false;
    updatePlaybackControl();
    drawAnimPhase(currentAnimPhase());
  }

  function updatePlaybackControl() {
    var isReduced = !!(reduceMotion && reduceMotion.matches);
    el["bc-anim-play"].textContent = isReduced ? "Next interval" : animSchematic.playing ? "Pause" : "Play cycle";
    el["bc-anim-play"].setAttribute("aria-pressed", String(animSchematic.playing));
    if (el["bc-anim-tempo"]) {
      el["bc-anim-tempo"].textContent = isReduced ? "One interval per step" : "3s per cycle";
    }
  }

  function tickAnimatedSchematic(now) {
    animFrame = 0;
    if (disposed || !animSchematic.playing) { return; }
    if (reduceMotion && reduceMotion.matches) { drawReducedMotionSchematic(); return; }
    var dt = animSchematic.lastT ? Math.min(0.05, (now - animSchematic.lastT) / 1000) : 0;
    animSchematic.lastT = now;
    animSchematic.clock = (animSchematic.clock + dt / 3) % 1;
    drawAnimPhase(currentAnimPhase());
    animFrame = raf(tickAnimatedSchematic);
  }

  function startAnimatedSchematic() {
    if (disposed || !animSchematic.ready) { return; }
    if (reduceMotion && reduceMotion.matches) { drawReducedMotionSchematic(); return; }
    updatePlaybackControl();
    drawAnimPhase(currentAnimPhase());
    if (animSchematic.playing && !animFrame) {
      animSchematic.lastT = 0;
      animFrame = raf(tickAnimatedSchematic);
    }
  }

  function syncAnimatedDutyRail(pct, readonly) {
    if (!hasAnimatedSchematic()) { return; }
    var displayPct = clamp(pct, 0, 96);
    el["bc-duty-slider"].value = displayPct.toFixed(1);
    el["bc-duty-slider"].setAttribute("aria-valuetext", "D = " + displayPct.toFixed(1) + "%");
    el["bc-duty-slider"].setAttribute("aria-disabled", readonly ? "true" : "false");
    el["bc-duty-slider"].tabIndex = readonly ? -1 : 0;
    el["bc-duty-control"].classList.toggle("is-readonly", readonly);
    Array.prototype.slice.call(el["bc-duty-ticks"].querySelectorAll(".bc-duty-tick")).forEach(function (tick) {
      tick.setAttribute("aria-disabled", readonly ? "true" : "false");
    });
    layoutAnimatedCycle(displayPct);
  }

  function layoutAnimatedCycle(pct) {
    if (!el["bc-cycle-on"] || !el["bc-cycle-lab-on"] || !el["bc-cycle-lab-off"]) { return; }
    var displayPct = clamp(pct, 0, 100);
    el["bc-cycle-on"].style.width = displayPct.toFixed(2) + "%";
    el["bc-cycle-lab-on"].style.left = (displayPct / 2).toFixed(2) + "%";
    el["bc-cycle-lab-off"].style.left = (100 * (animSchematic.result.D + animSchematic.result.D2 / 2)).toFixed(2) + "%";
    el["bc-cycle-lab-idle"].hidden = !animSchematic.result.dcmValid;
    el["bc-cycle-lab-idle"].style.left = (100 * (1 - animSchematic.result.D3 / 2)).toFixed(2) + "%";
  }

  function syncAnimatedSchematic(s, r) {
    if (!hasAnimatedSchematic()) { return; }
    // The design note links to the valley just as the high-side switch closes.
    if (!animSchematic.result) animSchematic.clock = requestedPreset === "lt83402" ? 0 : r.D / 2;
    animSchematic.inputs = s;
    animSchematic.result = r;
    syncAnimatedDutyRail(100 * r.D, r.dcmValid);
    startAnimatedSchematic();
  }

  function positionAnimatedDutyTicks() {
    if (!el["bc-duty-ticks"]) { return; }
    var thumb = sliderThumbSize();
    var horizontal = window.matchMedia && window.matchMedia("(max-width: 700px)").matches;
    Array.prototype.slice.call(el["bc-duty-ticks"].querySelectorAll(".bc-duty-tick")).forEach(function (tick) {
      var pct = parseFloat(tick.getAttribute("data-duty"));
      var f = clamp(pct / 96, 0, 1);
      if (horizontal) {
        tick.style.left = "calc(" + (100 * f).toFixed(2) + "% + " + (thumb / 2 - thumb * f).toFixed(1) + "px)";
        tick.style.bottom = "";
      } else {
        tick.style.left = "";
        tick.style.bottom = "calc(" + (100 * f).toFixed(2) + "% + " + (thumb / 2 - thumb * f).toFixed(1) + "px)";
      }
    });
  }

  function applyAnimatedDutyPct(pct) {
    if (!isFinite(pct)) { return; }
    if (animSchematic.result.dcmValid) {
      syncAnimatedDutyRail(100 * animSchematic.result.D, true);
      return;
    }
    var nextD = clamp(roundTo(pct, 0.1) / 100, 0, 0.96);
    state.vout = clampParam("vout", state.vin * nextD);
    enforceBuck("vout");
    hideProbe();
    renderNow();
  }

  function initAnimatedSchematic() {
    if (disposed || !hasAnimatedSchematic() || animSchematic.ready) { return; }
    animSchematic.ready = true;

    animDutyTickValues.forEach(function (pct) {
      var tick = document.createElement("button");
      tick.type = "button";
      tick.className = "bc-duty-tick";
      tick.tabIndex = -1;
      tick.setAttribute("data-duty", pct);
      tick.setAttribute("aria-label", "Set duty cycle to " + pct + "%");
      tick.textContent = pct + "%";
      tick.addEventListener("click", function () {
        if (this.getAttribute("aria-disabled") === "true") { return; }
        applyAnimatedDutyPct(pct);
      });
      el["bc-duty-ticks"].appendChild(tick);
    });
    positionAnimatedDutyTicks();

    el["bc-duty-slider"].addEventListener("input", function () {
      applyAnimatedDutyPct(parseFloat(this.value));
    });

    if (reduceMotion) {
      motionHandler = function () {
        startAnimatedSchematic();
      };
      if (reduceMotion.addEventListener) {
        reduceMotion.addEventListener("change", motionHandler);
      } else if (reduceMotion.addListener) {
        reduceMotion.addListener(motionHandler);
      }
    }
  }

  /* ---------- render ---------- */
  function render() {
    if (disposed) { return; }
    W = plotWidth();
    clearDeltaProbe();
    var s = workingState();
    var d = designValues(state);
    var r = compute(s);
    var w = sampleWaves(s, r);
    var tEnd = CYCLES * r.T;
    var vmin = Math.min.apply(null, w.vc), vmax = Math.max.apply(null, w.vc);
    var displayedDV = vmax - vmin;

    syncModeUI();
    syncDcmUI();
    syncAnimatedSchematic(s, r);
    el["out-design-l"].textContent = eng(d.l, "H");
    el["out-design-c"].textContent = d.capNoSolution ? "No solution" : eng(d.c, "F");
    el["out-design-l-note"].textContent = dcmEnabled ? "CCM ripple sizing reference" : "from current ripple target";
    el["out-design-c-note"].textContent = d.capNoSolution
      ? "ESR ripple exceeds target"
      : (dcmEnabled ? "CCM ripple sizing reference" : "from voltage ripple target");
    el["out-d"].textContent = (100 * r.D).toFixed(1) + "%";
    el["out-tsw"].textContent = eng(r.T, "s");
    el["out-dil-label"].innerHTML = "Current ripple Δi<sub>L</sub>";
    el["out-dil"].textContent = eng(r.iRipple || r.dIL, "A");
    el["out-dil-pct"].textContent = (100 * r.ratio).toFixed(0);
    el["out-dv"].textContent = eng(displayedDV, "V");
    el["out-dv-pct"].textContent = (100 * displayedDV / s.vout).toPrecision(2);
    el["out-ton"].textContent = eng(r.D * r.T, "s");
    el["out-toff-label"].innerHTML = "OFF-time t<sub>OFF</sub>";
    el["out-toff"].textContent = eng((1 - r.D) * r.T, "s");
    el["out-toff-note"].innerHTML = "= (1 − D) · T<sub>SW</sub>";
    el["out-ipk-label"].innerHTML = "i<sub>L</sub> peak / valley";
    el["out-ipk"].textContent = eng(r.iPk, "A") + " / " + eng(r.iVal, "A");
    el["out-ipk-note"].innerHTML = "average = I<sub>O</sub>";

    if (r.dcmValid) {
      el["out-toff-label"].innerHTML = "HS OFF-time";
      el["out-toff"].textContent = eng((r.D2 + r.D3) * r.T, "s");
      el["out-toff-note"].innerHTML = "<span class=\"bc-nowrap\">t<sub>DECAY</sub> = " + eng(r.tDecay, "s") + "</span>; <span class=\"bc-nowrap\">t<sub>IDLE</sub> = " + eng(r.tIdle, "s") + "</span><br><span class=\"bc-nowrap\">D<sub>DECAY</sub> = " + (100 * r.D2).toFixed(1) + "%</span>; <span class=\"bc-nowrap\">D<sub>IDLE</sub> = " + (100 * r.D3).toFixed(1) + "%</span>";
      if (r.idle) {
        el["out-ipk-label"].innerHTML = "i<sub>L</sub> peak / minimum";
        el["out-ipk"].textContent = eng(r.iMax, "A") + " / " + eng(r.iMin, "A");
        el["out-ipk-note"].innerHTML = "I<sub>ZC</sub> = " + eng(r.iZc, "A");
      } else {
        el["out-ipk-label"].innerHTML = "i<sub>L</sub> peak / zero-cross";
        el["out-ipk"].textContent = eng(r.iPk, "A") + " / " + eng(r.iZc, "A");
        el["out-ipk-note"].innerHTML = "I<sub>ZC</sub> threshold";
      }
    }

    var notes = [];
    if (mode === "design" && dcmEnabled) {
      notes.push("The model sizes L<sub>X</sub> and C<sub>O</sub> for the CCM ripple targets, then uses those parts in fixed-frequency DCM at light load.");
    }
    if (mode === "design" && d.capNoSolution) {
      notes.push("ESR alone gives at least " + eng(d.minEsrRipple, "V") + " peak to peak. Lower ESR or raise the ripple target.");
    }
    if (r.requestedDcm && !r.dcmValid) {
      notes.push(r.dcmReason + " The plots show forced CCM.");
    } else if (!dcmEnabled && r.iVal < 0) {
      notes.push("The inductor current reverses because the load draws less than half the ripple current. Enable DCM to open the low-side switch at zero current.");
    }
    if (notes.length) {
      el["dcm-note"].innerHTML = notes.join("<br> ");
      el["dcm-note"].className = "bc-note bc-show";
    } else {
      el["dcm-note"].className = "bc-note";
    }

    var vswRails = [
      { y: s.vin, segs: [["V"], ["IN", true]], priority: 2 },
      { y: 0, segs: [["0"]], priority: 2 }
    ];
    if (r.dcmValid) {
      vswRails.push({ y: s.vout, segs: [["V"], ["OUT", true]], priority: 1 });
    }
    panel(el["p-vsw"], 96, w.t, w.vsw, {
      D: r.D, T: r.T, tEnd: tEnd, drive: true,
      ymin: -0.1 * s.vin, ymax: 1.16 * s.vin,
      chan: [["switch node v"], ["SW", true], ["  "]],
      rail: vswRails,
      probeKey: "vsw", probeUnit: "V"
    });

    var iRipple = r.iRipple || r.dIL;
    var iTop = r.iMax !== undefined ? r.iMax : r.iPk;
    var iBottom = r.iMin !== undefined ? r.iMin : r.iVal;
    var ipad = Math.max(0.2 * iRipple, 0.07 * Math.max(Math.abs(iTop), Math.abs(iBottom), 1e-12));
    var iMin = Math.min(iBottom, s.iload, r.dcmValid ? r.iZc : 0) - ipad;
    var iRefs = [{ y: s.iload, segs: [["I"], ["O", true]] }];
    if (r.dcmValid) {
      iRefs.push({ y: r.iZc, segs: [["I"], ["ZC", true]] });
      if (iBottom < 0 && Math.abs(r.iZc) > 1e-12) {
        iRefs.push({ y: 0, segs: [["0"]] });
      }
    } else if (r.iVal < 0) {
      iRefs.push({ y: 0, segs: [["0"]] });
    }
    panel(el["p-il"], 152, w.t, w.il, {
      D: r.D, T: r.T, tEnd: tEnd,
      ymin: iMin, ymax: iTop + ipad,
      chan: [["inductor current i"], ["L", true], ["  "]],
      refs: iRefs,
      bracket: { y1: iTop, y2: iBottom, name: "Δi", sub: "L", value: eng(iRipple, "A") },
      probeKey: "il", probeUnit: "A"
    });

    var vpad = 0.32 * displayedDV || 1e-9;
    panel(el["p-vout"], 178, w.t, w.vc, {
      D: r.D, T: r.T, tEnd: tEnd, xAxis: true,
      ymin: vmin - vpad, ymax: vmax + vpad,
      chan: [["output voltage v"], ["OUT", true], ["  "]],
      refs: [{ y: s.vout, segs: [["V"], ["OUT", true]] }],
      bracket: { y1: vmax, y2: vmin, name: "Δv", sub: "OUT", value: eng(displayedDV, "V") },
      probeKey: "vc", probeUnit: "V", probeDigits: 4
    });

    var probeClientX = probeClientXFromSlider();
    if (probeClientX !== null) {
      syncProbeControl(probePointFromCoords(probeClientX, null, false));
    }
    drawPlaybackCursor();
  }

  function renderNow() {
    if (disposed) { return; }
    persistBuckHistoryState();
    if (renderFrame) {
      cancelRaf(renderFrame);
      renderFrame = 0;
    }
    renderFrameNeedsSync = false;
    syncInputs();
    render();
  }

  function scheduleRender(shouldSync) {
    if (disposed) { return; }
    persistBuckHistoryState();
    renderFrameNeedsSync = renderFrameNeedsSync || shouldSync !== false;
    if (renderFrame) { return; }
    renderFrame = raf(function () {
      if (disposed) {
        renderFrame = 0;
        renderFrameNeedsSync = false;
        return;
      }
      var needsSync = renderFrameNeedsSync;
      renderFrame = 0;
      renderFrameNeedsSync = false;
      if (needsSync) {
        syncInputs();
      }
      render();
    });
  }

  /* ---------- probe cursor ---------- */
  function pointerOverWaveformPanel(clientY) {
    if (!isFinite(clientY)) { return false; }
    return PANEL_IDS.some(function (id) {
      var svg = el[id];
      if (!svg) { return false; }
      var rect = svg.getBoundingClientRect();
      return rect.height && clientY >= rect.top && clientY <= rect.bottom;
    });
  }

  function probePointFromCoords(clientX, clientY, requirePanelY, snapEdges) {
    if (requirePanelY && !pointerOverWaveformPanel(clientY)) { return null; }
    var rect = el["p-il"].getBoundingClientRect();
    if (!rect.width) { return null; }
    var m = plotMargin();
    var xu = (clientX - rect.left) / rect.width * W;
    if (xu < m.l || xu > W - m.r) { return null; }

    var s = workingState();
    var r = compute(s);
    var tEnd = CYCLES * r.T;
    var t = (xu - m.l) / (W - m.l - m.r) * tEnd;

    if (snapEdges !== false) {
      var pxToU = W / rect.width;
      var snapU = 8 * pxToU;
      var edges = [];
      for (var ci = 0; ci <= CYCLES; ci++) { edges.push(ci * r.T); }
      for (var cj = 0; cj < CYCLES; cj++) { edges.push(cj * r.T + r.D * r.T); }
      var bestD = snapU, snapT = null;
      var xOf = function (tt) { return m.l + (tt / tEnd) * (W - m.l - m.r); };
      edges.forEach(function (et) {
        var dpx = Math.abs(xOf(et) - xu);
        if (dpx < bestD) { bestD = dpx; snapT = et; }
      });
      if (snapT !== null) { t = snapT; xu = xOf(snapT); }
    }

    return { xu: xu, t: t, values: probe(s, r, t) };
  }

  function probeClientXFromSlider() {
    if (!el["bc-probe-slider"] || !el["p-il"]) { return null; }
    var rect = el["p-il"].getBoundingClientRect();
    if (!rect.width) { return null; }
    var m = plotMargin();
    var fraction = clamp(parseFloat(el["bc-probe-slider"].value) / 1000, 0, 1);
    var xu = m.l + fraction * (W - m.l - m.r);
    return rect.left + (xu / W) * rect.width;
  }

  function syncProbeControl(point) {
    if (!point || !el["bc-probe-slider"] || !el["bc-probe-readout"]) { return; }
    var s = workingState();
    var r = compute(s);
    var tEnd = CYCLES * r.T;
    var fraction = tEnd > 0 ? clamp(point.t / tEnd, 0, 1) : 0;
    var text = "Time " + eng(point.t, "s", 2) +
      "; switch node " + eng(point.values.vsw, "V", 3) +
      "; inductor current " + eng(point.values.il, "A", 3) +
      "; output voltage " + eng(point.values.vc, "V", 4);
    el["bc-probe-slider"].value = Math.round(1000 * fraction);
    el["bc-probe-slider"].setAttribute("aria-valuetext", text);
    el["bc-probe-readout"].textContent = text;
  }

  function hideDeltaMarkers() {
    PANEL_IDS.forEach(function (id) {
      var c = registryCursor[id];
      if (!c) { return; }
      ["deltaLineA", "deltaDotA"].forEach(function (key) {
        if (c[key]) { c[key].setAttribute("visibility", "hidden"); }
      });
      if (!deltaProbe.anchor && c.band) { c.band.setAttribute("visibility", "hidden"); }
    });
  }

  function placeDeltaMarker(point) {
    PANEL_IDS.forEach(function (id) {
      var c = registryCursor[id];
      if (!c || !c.deltaLineA || !c.deltaDotA || !c.key) { return; }
      var y = panelY(c, point.values[c.key]);
      c.deltaLineA.setAttribute("x1", point.xu);
      c.deltaLineA.setAttribute("x2", point.xu);
      c.deltaLineA.setAttribute("visibility", "visible");
      c.deltaDotA.setAttribute("cx", point.xu);
      c.deltaDotA.setAttribute("cy", y);
      c.deltaDotA.setAttribute("visibility", "visible");
    });
  }

  function renderDeltaProbe() {
    hideDeltaMarkers();
    if (deltaProbe.anchor) { placeDeltaMarker(deltaProbe.anchor); }
  }

  function clearDeltaProbe() {
    deltaProbe.anchor = null;
    deltaProbe.target = null;
    frozenX = null;
    renderDeltaProbe();
  }

  function placeFlag(c, xu, y, label, cls) {
    if (!c.flagG) { return; }
    c.flagTxt.textContent = label;
    c.flagG.setAttribute("class", "probe-flag" + (cls ? " " + cls : ""));
    var wpx = Math.max(30, label.length * c.cw + 13);
    var fx = xu + 9;
    if (fx + wpx > W - c.m.r + 2) { fx = xu - 9 - wpx; }
    var fy = clamp(y - c.flagH / 2, c.m.t, c.bh - c.m.b - c.flagH);
    c.flagRect.setAttribute("x", fx);
    c.flagRect.setAttribute("y", fy);
    c.flagRect.setAttribute("width", wpx);
    c.flagRect.setAttribute("height", c.flagH);
    c.flagTxt.setAttribute("x", fx + wpx / 2);
    c.flagTxt.setAttribute("y", fy + c.flagH / 2 + 0.5);
    c.flagG.setAttribute("visibility", "visible");
  }

  function hideProbe() {
    PANEL_IDS.forEach(function (id) {
      var c = registryCursor[id];
      if (!c) { return; }
      c.line.setAttribute("visibility", "hidden");
      if (c.dot) { c.dot.setAttribute("visibility", "hidden"); }
      if (c.flagG) { c.flagG.setAttribute("visibility", "hidden"); }
      if (!deltaProbe.anchor && c.band) { c.band.setAttribute("visibility", "hidden"); }
      c.val.textContent = "";
      if (c.tTag) { c.tTag.textContent = ""; }
    });
    if (!deltaProbe.anchor) {
      deltaProbe.target = null;
    }
  }

  function updateProbe(clientX, snapEdges) {
    var point = probePointFromCoords(clientX, null, false, snapEdges);
    if (!point) { hideProbe(); return; }
    deltaProbe.target = point;
    var a = deltaProbe.anchor;
    syncProbeControl(point);

    PANEL_IDS.forEach(function (id) {
      var c = registryCursor[id];
      if (!c || !c.key) { return; }
      var value = point.values[c.key];
      var y = panelY(c, value);
      c.line.setAttribute("x1", point.xu);
      c.line.setAttribute("x2", point.xu);
      c.line.setAttribute("visibility", "visible");
      if (c.dot) {
        c.dot.setAttribute("cx", point.xu);
        c.dot.setAttribute("cy", y);
        c.dot.setAttribute("visibility", "visible");
      }
      c.val.textContent = "· " + eng(value, c.unit, c.digits);
      if (a) {
        var dv = value - a.values[c.key];
        var lbl = (dv >= 0 ? "+" : "\u2212") + eng(Math.abs(dv), c.unit, c.digits);
        placeFlag(c, point.xu, y, lbl, dv >= 0 ? "probe-flag--rise" : "probe-flag--fall");
        if (c.band) {
          var ax = a.xu, bx = point.xu;
          c.band.setAttribute("x", Math.min(ax, bx));
          c.band.setAttribute("width", Math.abs(bx - ax));
          c.band.setAttribute("visibility", "visible");
        }
      } else {
        placeFlag(c, point.xu, y, eng(value, c.unit, c.digits), null);
        if (c.band) { c.band.setAttribute("visibility", "hidden"); }
      }
      if (c.tTag) {
        c.tTag.setAttribute("x", Math.max(c.m.l + 24, Math.min(W - c.m.r - 24, point.xu)));
        c.tTag.textContent = a
          ? ("\u0394t = " + eng(Math.abs(point.t - a.t), "s", 2))
          : ("t = " + eng(point.t, "s", 2));
      }
    });
  }

  function clearProbe() {
    if (probeFrame) {
      cancelRaf(probeFrame);
      probeFrame = 0;
    }
    hideProbe();
  }

  if (el["bc-probe-slider"]) {
    el["bc-probe-slider"].addEventListener("input", function () {
      var clientX = probeClientXFromSlider();
      if (clientX === null) { return; }
      frozenX = clientX;
      updateProbe(clientX, false);
    });
  }

  el["bc-scope"].addEventListener("pointerdown", function (ev) {
    if (ev.target && ev.target.closest && ev.target.closest(".bc-probe-control")) { return; }
    dragState.active = true;
    dragState.downX = ev.clientX;
    dragState.moved = false;
    dragState.hadAnchor = !!deltaProbe.anchor;
    if (el["bc-scope"].setPointerCapture) {
      try { el["bc-scope"].setPointerCapture(ev.pointerId); } catch (e) {}
    }
    frozenX = ev.clientX;
    updateProbe(ev.clientX);
  });

  el["bc-scope"].addEventListener("pointermove", function (ev) {
    probeClientX = ev.clientX;
    if (dragState.active && !dragState.moved && Math.abs(ev.clientX - dragState.downX) > 5) {
      dragState.moved = true;
      var ap = probePointFromCoords(dragState.downX, null, false);
      if (ap) {
        deltaProbe.anchor = ap;
        renderDeltaProbe();
      }
    }
    if (dragState.active) { frozenX = ev.clientX; }
    if (probeFrame) { return; }
    probeFrame = raf(function () {
      probeFrame = 0;
      if (disposed) { return; }
      updateProbe(probeClientX);
    });
  });

  function finishDrag(ev) {
    if (!dragState.active) { return; }
    dragState.active = false;
    if (dragState.moved) {
      frozenX = ev.clientX;
      updateProbe(ev.clientX);
    } else if (dragState.hadAnchor) {
      clearDeltaProbe();
      frozenX = null;
      clearProbe();
    } else {
      frozenX = null;
      clearProbe();
    }
  }
  el["bc-scope"].addEventListener("pointerup", finishDrag);
  el["bc-scope"].addEventListener("pointercancel", finishDrag);

  el["bc-scope"].addEventListener("pointerleave", function () {
    if (dragState.active) { return; }
    if (deltaProbe.anchor && frozenX !== null) { updateProbe(frozenX); }
    else { clearProbe(); }
  });

  function handleDocumentPointerDown(ev) {
    if (el["bc-scope"] && !el["bc-scope"].contains(ev.target)) {
      clearDeltaProbe();
      clearProbe();
    }
  }

  function handleWindowResize() {
    if (disposed) { return; }
    clearDeltaProbe();
    hideProbe();
    positionAnimatedDutyTicks();
    scheduleRender(false);
  }

  document.addEventListener("pointerdown", handleDocumentPointerDown, { signal: pageSignal });
  window.addEventListener("resize", handleWindowResize, { signal: pageSignal });
  pageSignal?.addEventListener("abort", destroyBuckConverter, { once: true });

  /* ---------- constraints ---------- */
  function enforceBuck(changed) {
    // keep v_OUT at least 4% below v_IN so D < 1 stays meaningful
    var cap = 0.96 * state.vin;
    if (state.vout > cap) {
      if (changed === "vout") {
        state.vin = clampParam("vin", state.vout / 0.96);
        cap = 0.96 * state.vin;
        if (state.vout > cap) { state.vout = cap; }  // v_IN hit its own max
      } else {
        state.vout = clampParam("vout", cap);
      }
    }
  }

  el["bc-anim-play"].addEventListener("click", function () {
    // With reduced motion, the same control advances one interval at a time.
    if (reduceMotion && reduceMotion.matches) {
      var m = animSchematic.result, phase = currentAnimPhase();
      animSchematic.clock = phase === "on" ? m.D + m.D2 / 2 : phase !== "idle" && m.D3 > 0 ? 1 - m.D3 / 2 : m.D / 2;
      drawAnimPhase(currentAnimPhase());
      return;
    }
    animSchematic.playing = !animSchematic.playing;
    updatePlaybackControl();
    if (!animSchematic.playing && animFrame) { cancelRaf(animFrame); animFrame = 0; }
    startAnimatedSchematic();
  });
  el["bc-anim-position"].addEventListener("input", function () {
    animSchematic.playing = false;
    if (animFrame) { cancelRaf(animFrame); animFrame = 0; }
    animSchematic.clock = parseFloat(this.value) / 100;
    updatePlaybackControl();
    drawAnimPhase(currentAnimPhase());
  });

  /* ---------- wiring ---------- */
  Object.keys(PARAMS).forEach(function (k) {
    var controls = paramControls[k];
    controls.ranges.forEach(function (range) {
      range.addEventListener("input", function () {
        state[k] = clampParam(k, snapSliderValue(k, fromSlider(k, +this.value)));
        enforceBuck(k);
        scheduleRender();
      });
    });
    controls.nums.forEach(function (num) {
      num.addEventListener("input", function () {
        var p = PARAMS[k];
        var next = parseFloat(this.value);
        if (!isFinite(next)) { return; }
        state[k] = clampParam(k, next / p.scale);
        enforceBuck(k);
        syncRangesOnly();
        hideProbe();
        scheduleRender(false);
      });
      num.addEventListener("change", function () {
        var p = PARAMS[k];
        state[k] = clampParam(k, parseFloat(this.value) / p.scale);
        enforceBuck(k);
        renderNow();
      });
    });
  });

  function sliderThumbSize() {
    var raw = window.getComputedStyle(container).getPropertyValue("--bc-thumb-size");
    var parsed = parseFloat(raw);
    return isFinite(parsed) ? parsed : 15;
  }

  container.querySelectorAll(".bc-ticks").forEach(function (row) {
    var key = row.getAttribute("data-for");
    (TICKS[key] || []).forEach(function (tk) {
      var f = toSlider(key, tk[0]) / 1000;
      var thumb = sliderThumbSize();
      var b = document.createElement("button");
      b.type = "button";
      b.className = "bc-tick";
      b.tabIndex = -1;  // pointer affordance; keyboard users have the number field
      b.setAttribute("aria-label", "Set to " + parameterValueText(key, tk[0]));
      // align with the thumb centre, which travels (track width − thumb) px
      b.style.left = "calc(" + (100 * f).toFixed(2) + "% + " + (thumb / 2 - thumb * f).toFixed(1) + "px)";
      b.textContent = tk[1];
      b.addEventListener("click", function () {
        state[key] = clampParam(key, tk[0]);
        enforceBuck(key);
        renderNow();
      });
      row.appendChild(b);
    });
  });

  modeButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      mode = this.getAttribute("data-mode");
      hideProbe();
      renderNow();
    });
  });

  if (el["bc-dcm-toggle"]) {
    el["bc-dcm-toggle"].addEventListener("click", function () {
      dcmEnabled = !dcmEnabled;
      hideProbe();
      renderNow();
    });
  }

  container.querySelectorAll(".bc-presets button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var preset = PRESETS[this.getAttribute("data-preset")];
      state = Object.assign({}, state, preset);
      renderNow();
    });
  });

  function destroyBuckConverter() {
    if (disposed) { return; }

    // Save only while this history entry still belongs to the Buck tool. During
    // popstate, location/history already point at the destination entry.
    persistBuckHistoryState();
    disposed = true;
    animSchematic.ready = false;

    if (animFrame) {
      cancelRaf(animFrame);
      animFrame = 0;
    }
    if (renderFrame) {
      cancelRaf(renderFrame);
      renderFrame = 0;
    }
    if (probeFrame) {
      cancelRaf(probeFrame);
      probeFrame = 0;
    }
    renderFrameNeedsSync = false;
    if (reduceMotion && motionHandler) {
      if (reduceMotion.removeEventListener) {
        reduceMotion.removeEventListener("change", motionHandler);
      } else if (reduceMotion.removeListener) {
        reduceMotion.removeListener(motionHandler);
      }
    }
    motionHandler = null;
  }

  initAnimatedSchematic();
  syncInputs();
  render();
  container.querySelector(".bc-dek").textContent = requestedPreset === "lt83402"
    ? "The LT83402 example opens at high-side turn-on. Lower the load and watch the inductor current at that instant."
    : "Lower the load until the inductor current reverses. Then enable DCM and watch the switches.";
  container.querySelector(".bc-workbench").hidden = false;
  persistBuckHistoryState();
}
