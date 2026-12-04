const frequencyNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });

export function switchingFrequencyText(frequencyKHz) {
  if (!Number.isFinite(frequencyKHz)) return "—";
  if (frequencyKHz >= 1000) return frequencyNumber.format(frequencyKHz / 1000) + "MHz";
  return frequencyNumber.format(frequencyKHz) + "kHz";
}

// Match number–unit pairs in source conditions and solver messages at display time.
export function compactEngineeringUnits(copy) {
  return String(copy ?? "").replace(
    /(\d)[ \u00a0\u202f]+((?:[fpnµmkMGT]?(?:V|A|H|F|W|J|C|Ω|Hz|s)|°C|%))(?![\p{L}\p{N}])/gu,
    "$1$2"
  );
}

export function deviceName(template) {
  return template.partNumber || `${template.voltageClass}V MOSFET example`;
}

export function deviceSummary(template) {
  return template.catalogKind === "manufacturer"
    ? `${template.voltageClass}V ${template.technology === "gan" ? "GaN" : "MOSFET"} · high-side and low-side`
    : "Illustrative values, not a manufacturer part";
}

export function deviceModelNote(template) {
  if (template.id === "infineon-bsc010n04ls6-4v5") {
    return "25°C data: on-resistance and gate charge use the 4.5V gate-drive test; Miller charge and plateau use the 10V test. QGS2 is estimated as QGS − QG(th). Recovery charge scales from the 10A reference and is limited by charge buildup during dead time.";
  }
  if (template.id === "epc2090") {
    return "25°C data: reference gate charges use the 50V, 16A test. Miller charge is adjusted with switch-node voltage; COSS(ER) is the energy-equivalent capacitance from 0 to 50V.";
  }
  if (template.id === "vishay-si7860dp-tps40071evm") {
    return "25°C Vishay model data and the TI TPS40071EVM design values. Switching times and reverse recovery use first-order approximations; COSS(ER) is not supplied.";
  }
  return "Illustrative 25°C values for comparing loss mechanisms.";
}
