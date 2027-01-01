const SEASON = "./data/2026";
const DEFAULT_RACE = "italian";

const explorer = document.querySelector("#explorer");
const explorerError = document.querySelector("#explorer-error");
const raceSelect = document.querySelector("#race-select");
const lapSlider = document.querySelector("#lap-slider");
const lapOutput = document.querySelector("#lap-output");
const playButton = document.querySelector("#play");
const raceSummary = document.querySelector("#explorer-summary");
const raceAxis = document.querySelector("#race-axis");
const raceRows = document.querySelector("#race-rows");
const huffmanInput = document.querySelector("#huffman-input");
const huffmanOutput = document.querySelector("#huffman-output");

let race = null;
let playing = null;

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function places(value) {
  return `${value.toFixed(2)} places`;
}

function renderLap() {
  const lap = Number(lapSlider.value);
  const cars = race.at[lap];
  const count = cars.length;
  const centre = (place) => ((place - 0.5) / count) * 100;
  lapOutput.textContent = `${lap} of ${race.laps}`;
  lapSlider.setAttribute("aria-valuetext", `Lap ${lap} of ${race.laps}`);

  let missed = 0;
  let simpleMissed = 0;
  let finished = 0;
  cars.forEach(([, forecast, , , actual], index) => {
    if (!actual) return;
    finished += 1;
    missed += Math.abs(forecast - actual);
    simpleMissed += Math.abs(index + 1 - actual);
  });
  const error = missed / finished;
  const simple = simpleMissed / finished;
  const verdict = Math.abs(simple - error) < 0.005 ? "The two did equally well here."
    : simple > error ? "RaceCraft did better here." : "The simple guess did better here.";
  raceSummary.innerHTML = `RaceCraft was off by <strong>${places(error)}</strong> on average. Assuming nobody moved was off by <strong>${places(simple)}</strong>. ${verdict}`;

  const ticks = [1, 5, 10, 15, 20].filter((place) => place <= count);
  raceAxis.innerHTML = ticks.map((place) => `<span style="left:${centre(place)}%">${place}</span>`).join("");
  const grid = ticks.map((place) => `<i class="grid-line" style="left:${centre(place)}%"></i>`).join("");
  raceRows.innerHTML = cars.map(([driver, forecast, low, high, actual], index) => {
    const now = index + 1;
    return `<tr>
      <th scope="row">${escapeHtml(race.drivers[driver])}<span class="sr-only">, was ${now}</span></th>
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

function stopPlaying() {
  clearInterval(playing);
  playing = null;
  playButton.textContent = "Play";
}

function togglePlaying() {
  if (playing) {
    stopPlaying();
    return;
  }
  if (lapSlider.value === lapSlider.max) lapSlider.value = lapSlider.min;
  playButton.textContent = "Pause";
  playing = setInterval(() => {
    lapSlider.value = Number(lapSlider.value) + 1;
    renderLap();
    if (lapSlider.value === lapSlider.max) stopPlaying();
  }, 350);
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function showRace() {
  stopPlaying();
  const wanted = raceSelect.value;
  try {
    const loaded = await getJson(`${SEASON}/${encodeURIComponent(wanted)}.json`);
    if (raceSelect.value !== wanted) return; // another race was picked meanwhile
    race = loaded;
    const laps = Object.keys(race.at).map(Number);
    lapSlider.min = Math.min(...laps);
    lapSlider.max = Math.max(...laps);
    lapSlider.value = Math.round(race.laps / 3);
    renderLap();
    explorer.hidden = false;
    explorerError.hidden = true;
  } catch {
    explorerError.hidden = false;
  }
}

async function loadRaces() {
  try {
    const list = await getJson(`${SEASON}/races.json`);
    raceSelect.innerHTML = list
      .map(([name, file]) => `<option value="${escapeHtml(file)}">${escapeHtml(name)} Grand Prix</option>`).join("");
    raceSelect.value = DEFAULT_RACE;
  } catch {
    explorerError.hidden = false;
    return;
  }
  await showRace();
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

raceSelect.addEventListener("change", showRace);
lapSlider.addEventListener("input", () => { stopPlaying(); renderLap(); });
playButton.addEventListener("click", togglePlaying);
huffmanInput.addEventListener("input", renderHuffman);

renderHuffman();
loadRaces();
