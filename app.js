const DEFAULT_RACE = "Spanish";
const DEFAULT_DISTANCE = "25";

const explorer = document.querySelector("#explorer");
const raceSelect = document.querySelector("#race-select");
const distancePicker = document.querySelector("#distance-picker");
const raceSummary = document.querySelector("#explorer-summary");
const raceAxis = document.querySelector("#race-axis");
const raceRows = document.querySelector("#race-rows");
const huffmanInput = document.querySelector("#huffman-input");
const huffmanOutput = document.querySelector("#huffman-output");

let races = {};

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function places(value) {
  return `${value.toFixed(2)} places`;
}

function renderRace() {
  const race = races[raceSelect.value];
  const inputs = [...distancePicker.querySelectorAll("input")];
  // Some decision points are missing: the model does not cover wet-weather tyres.
  inputs.forEach((input) => { input.disabled = !race.at[input.value]; });
  let chosen = inputs.find((input) => input.checked && !input.disabled);
  if (!chosen) {
    chosen = inputs.find((input) => !input.disabled);
    chosen.checked = true;
  }
  const view = race.at[chosen.value];
  const count = view.cars.length;
  const centre = (place) => ((place - 0.5) / count) * 100;

  const gap = view.hold - view.err;
  const verdict = Math.abs(gap) < 0.005 ? "The two did equally well here."
    : gap > 0 ? "RaceCraft did better here." : "The simple guess did better here.";
  const missing = inputs.some((input) => input.disabled)
    ? " Greyed-out points had cars on wet-weather tyres, which the model doesn’t cover, or missing tyre data." : "";
  raceSummary.innerHTML = `After lap ${view.lap} of ${race.laps}, RaceCraft was off by <strong>${places(view.err)}</strong> on average. Assuming nobody moved was off by <strong>${places(view.hold)}</strong>. ${verdict}${missing}`;

  const ticks = [1, 5, 10, 15, 20].filter((place) => place <= count);
  raceAxis.innerHTML = ticks.map((place) => `<span style="left:${centre(place)}%">${place}</span>`).join("");
  const grid = ticks.map((place) => `<i class="grid-line" style="left:${centre(place)}%"></i>`).join("");
  raceRows.innerHTML = view.cars.map(([driver, forecast, low, high, actual], index) => {
    const now = index + 1;
    return `<tr>
      <th scope="row">${escapeHtml(driver)}<span class="sr-only">, was ${now}</span></th>
      <td><div class="track" aria-hidden="true">${grid}
        <i class="mark-range" style="left:${((low - 1) / count) * 100}%;width:${((high - low + 1) / count) * 100}%"></i>
        <i class="mark-now" style="left:${centre(now)}%"></i>
        <i class="mark-forecast" style="left:${centre(forecast)}%"></i>
        ${actual ? `<i class="mark-actual" style="left:${centre(actual)}%"></i>` : ""}
      </div></td>
      <td>${forecast}</td>
      <td>${actual || '<abbr title="Did not finish">DNF</abbr>'}</td>
    </tr>`;
  }).join("");
}

async function loadRaces() {
  try {
    const response = await fetch("./data/races-2025.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    races = (await response.json()).races;
    raceSelect.innerHTML = Object.keys(races)
      .map((key) => `<option value="${escapeHtml(key)}">${escapeHtml(key)} Grand Prix</option>`).join("");
    raceSelect.value = DEFAULT_RACE;
    distancePicker.querySelector(`[value="${DEFAULT_DISTANCE}"]`).checked = true;
    renderRace();
    explorer.hidden = false;
  } catch {
    document.querySelector("#explorer-error").hidden = false;
  }
}

function buildHuffmanTable(bytes) {
  const frequencies = new Map();
  for (const byte of bytes) frequencies.set(byte, (frequencies.get(byte) || 0) + 1);
  let order = 0;
  const queue = [...frequencies].map(([byte, frequency]) => ({ byte, frequency, order: order++, left: null, right: null }));
  while (queue.length > 1) {
    queue.sort((a, b) => a.frequency - b.frequency || a.order - b.order);
    const left = queue.shift();
    const right = queue.shift();
    queue.push({ byte: null, frequency: left.frequency + right.frequency, order: order++, left, right });
  }
  if (!queue.length) return { frequencies, codes: new Map(), root: null };
  let root = queue[0];
  if (root.byte !== null) root = { byte: null, frequency: root.frequency, order: order++, left: root, right: null };
  const codes = new Map();
  function visit(node, code) {
    if (node.byte !== null) {
      codes.set(node.byte, code || "0");
      return;
    }
    if (node.left) visit(node.left, `${code}0`);
    if (node.right) visit(node.right, `${code}1`);
  }
  visit(root, "");
  return { frequencies, codes, root };
}

function decodeBits(bits, root) {
  const bytes = [];
  let node = root;
  for (const bit of bits) {
    node = bit === "0" ? node.left : node.right;
    if (!node) throw new Error("The encoded bits do not match the generated tree.");
    if (node.byte !== null) {
      bytes.push(node.byte);
      node = root;
    }
  }
  if (node !== root) throw new Error("The encoded bitstream ended before a complete byte was decoded.");
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function byteLabel(byte) {
  if (byte === 0x20) return "space";
  if (byte >= 0x21 && byte <= 0x7e) return String.fromCharCode(byte);
  return `0x${byte.toString(16).padStart(2, "0")}`;
}

function renderHuffman() {
  const text = huffmanInput.value;
  if (!text) {
    huffmanOutput.innerHTML = '<p class="muted">Enter text to build the Huffman tree.</p>';
    huffmanOutput.setAttribute("aria-busy", "false");
    return;
  }
  try {
    const bytes = new TextEncoder().encode(text);
    const { frequencies, codes, root } = buildHuffmanTable(bytes);
    const bits = [...bytes].map((byte) => codes.get(byte)).join("");
    const decoded = decodeBits(bits, root);
    const rows = [...frequencies].map(([byte, count]) => `<tr><td><code>${escapeHtml(byteLabel(byte))}</code></td><td>${count}</td><td><code>${codes.get(byte)}</code></td></tr>`).join("");
    huffmanOutput.innerHTML = `<div class="huffman-stats"><span>Before: ${bytes.length * 8} bits</span><span>After: ${bits.length} bits</span></div><div class="huffman-table-wrap"><table class="huffman-table"><thead><tr><th scope="col">Letter</th><th scope="col">Count</th><th scope="col">Code</th></tr></thead><tbody>${rows}</tbody></table></div><details class="encoded-details"><summary>Show the encoded bits</summary><code class="encoded-bits">${bits || "—"}</code></details><p class="decode-check">${decoded === text ? "Decoding gives back exactly what you typed." : "Decoding did not give back the original text."}</p>`;
    huffmanOutput.setAttribute("aria-busy", "false");
  } catch (error) {
    huffmanOutput.innerHTML = `<p class="repo-message is-error">${escapeHtml(error instanceof Error ? error.message : "Could not encode the text.")}</p>`;
    huffmanOutput.setAttribute("aria-busy", "false");
  }
}

raceSelect.addEventListener("change", renderRace);
distancePicker.addEventListener("change", renderRace);
huffmanInput.addEventListener("input", renderHuffman);

renderHuffman();
loadRaces();
