const NASA_KEY = "DEMO_KEY";
const APOD_URL = "https://api.nasa.gov/planetary/apod";
const LAUNCHES_URL = "https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=10&mode=detailed";
const PLANETS_URL = "https://solar-system-opendata-proxy.vercel.app/api/planets";

const $ = (id) => document.getElementById(id);
const setText = (id, value) => ($(id).textContent = value);
const esc = (v) => String(v ?? "N/A").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmtDate = (d, opts) => new Date(d).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });
const SHORT = { month: "short", day: "numeric", year: "numeric" };
const LONG = { weekday: "long", month: "long", day: "numeric", year: "numeric" };

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const links = document.querySelectorAll(".nav-link");
const sidebar = $("sidebar");
let overlay;

function closeSidebar() {
  sidebar.classList.remove("sidebar-open");
  overlay?.remove();
}

links.forEach((link) =>
  link.addEventListener("click", (e) => {
    e.preventDefault();
    links.forEach((l) => {
      const active = l === link;
      ["bg-blue-500/10", "text-blue-400"].forEach((c) => l.classList.toggle(c, active));
      ["text-slate-300", "hover:bg-slate-800"].forEach((c) => l.classList.toggle(c, !active));
    });
    document.querySelectorAll(".app-section").forEach((s) =>
      s.classList.toggle("hidden", s.id !== link.dataset.section));
    closeSidebar();
  }));

$("sidebar-toggle").addEventListener("click", () => {
  if (sidebar.classList.contains("sidebar-open")) return closeSidebar();
  sidebar.classList.add("sidebar-open");
  overlay = document.createElement("div");
  overlay.className = "sidebar-overlay";
  overlay.addEventListener("click", closeSidebar);
  document.body.append(overlay);
});

const dateInput = $("apod-date-input");
const dateLabel = dateInput.nextElementSibling;
const image = $("apod-image");
const viewBtn = $("apod-image-container").querySelector("button");
const errorBox = document.createElement("div");
errorBox.className = "text-center hidden";
errorBox.innerHTML = `<i class="fas fa-exclamation-triangle text-4xl mb-4"></i>
  <p>Failed to load today's image</p><p class="text-sm text-slate-400">Please try again later</p>`;
$("apod-image-container").append(errorBox);

const now = new Date();
const today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
let fullUrl = "";
let apodRequest = 0;

function setDate(value) {
  dateInput.value = value;
  dateLabel.textContent = fmtDate(value, SHORT);
}

async function loadApod(date) {
  const request = ++apodRequest;
  fullUrl = "";
  $("apod-loading").classList.remove("hidden");
  image.classList.add("hidden");
  errorBox.classList.add("hidden");
  ["apod-title", "apod-date-detail", "apod-date-info"].forEach((id) => setText(id, "Loading..."));
  setText("apod-explanation", "Loading description...");
  setText("apod-date", "Astronomy Picture of the Day - Loading...");
  setText("apod-copyright", "");

  try {
    const query = `?api_key=${NASA_KEY}&thumbs=true${date ? `&date=${date}` : ""}`;
    const data = await getJSON(APOD_URL + query);
    if (request !== apodRequest) return;

    const isImage = data.media_type === "image";
    const src = isImage ? data.url : data.thumbnail_url;
    fullUrl = data.hdurl || data.url || "";
    if (src) {
      image.src = src;
      image.alt = data.title;
      image.classList.remove("hidden");
    }
    setDate(data.date);
    setText("apod-title", data.title);
    setText("apod-date", `Astronomy Picture of the Day - ${fmtDate(data.date, { month: "long", day: "numeric", year: "numeric" })}`);
    setText("apod-date-detail", data.date);
    setText("apod-date-info", data.date);
    setText("apod-explanation", data.explanation);
    setText("apod-media-type", isImage ? "Image" : "Video");
    setText("apod-copyright", data.copyright ? `© ${data.copyright.trim()}` : "");
  } catch (error) {
    if (request !== apodRequest) return;
    console.error(error);
    errorBox.classList.remove("hidden");
  }
  $("apod-loading").classList.add("hidden");
}

dateInput.max = today;
setDate(today);
dateInput.addEventListener("change", () => dateInput.value && setDate(dateInput.value));
$("load-date-btn").addEventListener("click", () => loadApod(dateInput.value));
$("today-apod-btn").addEventListener("click", () => { setDate(today); loadApod(); });
viewBtn.addEventListener("click", () => fullUrl && window.open(fullUrl, "_blank", "noopener"));

const STATUS = { Go: "bg-green-500", TBC: "bg-yellow-400", TBD: "bg-blue-500" };

function launchInfo(l) {
  return {
    name: esc(l.name),
    status: esc(l.status?.abbrev),
    company: esc(l.launch_service_provider?.name),
    rocket: esc(l.rocket?.configuration?.name),
    time: `${new Date(l.net).toLocaleTimeString("en-US", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" })} UTC`,
    location: esc(l.pad?.location?.name),
    country: esc(l.pad?.country?.name),
    image: l.image?.image_url || (typeof l.image === "string" ? l.image : ""),
  };
}

const picture = (l, size) => l.image
  ? `<img src="${esc(l.image)}" alt="${l.name}" class="w-full h-full ${size} object-cover">`
  : `<div class="flex items-center justify-center w-full h-full ${size}"><i class="fas fa-rocket text-5xl text-slate-700"></i></div>`;

const row = (icon, text) => `<div class="flex items-center gap-2 text-sm">
  <i class="fas ${icon} text-slate-500 w-4"></i><span class="text-slate-300 line-clamp-1">${text}</span></div>`;

const box = (icon, label, value) => `<div class="bg-slate-900/50 rounded-xl p-4">
  <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas ${icon}"></i>${label}</p>
  <p class="font-semibold text-sm">${value}</p></div>`;

function renderFeatured(launch) {
  const l = launchInfo(launch);
  const card = $("featured-launch");
  card.querySelector("h3").innerHTML = l.name;
  const badge = card.querySelector("h3").previousElementSibling.lastElementChild;
  badge.innerHTML = l.status;

  const info = card.querySelector("h3").nextElementSibling.querySelectorAll("span");
  info[0].innerHTML = l.company;
  info[1].innerHTML = l.rocket;

  const days = Math.ceil((new Date(launch.net) - Date.now()) / 86400000);
  const counter = card.querySelector(".inline-flex");
  counter.classList.toggle("hidden", days <= 0);
  counter.querySelector("p").textContent = days;

  card.querySelector(".grid.xl\\:grid-cols-2").innerHTML =
    box("fa-calendar", "Launch Date", fmtDate(launch.net, LONG)) +
    box("fa-clock", "Launch Time", l.time) +
    box("fa-map-marker-alt", "Location", l.location) +
    box("fa-globe", "Country", l.country);
  card.querySelector("p.leading-relaxed").textContent = launch.mission?.description || "";
  card.querySelector(".relative.h-full").innerHTML = picture(l, "min-h-[400px]");
}

function launchCard(launch) {
  const l = launchInfo(launch);
  return `<div class="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden hover:border-blue-500/30 transition-all group cursor-pointer">
    <div class="relative h-48 bg-slate-900/50">${picture(l, "")}
      <div class="absolute top-3 right-3"><span class="px-3 py-1 ${STATUS[l.status] || "bg-slate-700"} text-white rounded-full text-xs font-semibold">${l.status}</span></div>
    </div>
    <div class="p-5">
      <h4 class="font-bold text-lg mb-2 line-clamp-2 group-hover:text-blue-400">${l.name}</h4>
      <p class="text-sm text-slate-400 mb-3"><i class="fas fa-building text-xs mr-2"></i>${l.company}</p>
      <div class="space-y-2 mb-4">
        ${row("fa-calendar", fmtDate(launch.net, SHORT))}${row("fa-clock", l.time)}
        ${row("fa-rocket", l.rocket)}${row("fa-map-marker-alt", l.location)}
      </div>
      <div class="flex items-center gap-2 pt-4 border-t border-slate-700">
        <button class="flex-1 px-4 py-2 bg-slate-700 rounded-lg hover:bg-slate-600 text-sm font-semibold">Details</button>
        <button class="px-3 py-2 bg-slate-700 rounded-lg hover:bg-slate-600"><i class="far fa-heart"></i></button>
      </div>
    </div></div>`;
}

async function getLaunches() {
  let cache = null;
  try {
    cache = JSON.parse(localStorage.getItem("launches"));
  } catch {}
  if (cache && Date.now() - cache.time < 3600000) return cache.results;
  try {
    const { results } = await getJSON(LAUNCHES_URL);
    try {
      localStorage.setItem("launches", JSON.stringify({ time: Date.now(), results }));
    } catch {}
    return results;
  } catch (error) {
    if (cache) return cache.results;
    throw error;
  }
}

async function loadLaunches() {
  const grid = $("launches-grid");
  $("featured-launch").classList.add("hidden");
  grid.innerHTML = `<p class="col-span-full text-center text-slate-400">Loading...</p>`;
  try {
    const results = await getLaunches();
    renderFeatured(results[0]);
    $("featured-launch").classList.remove("hidden");
    grid.innerHTML = results.slice(1).map(launchCard).join("");
    setText("launches-count", `${results.length} Launches`);
    setText("launches-count-mobile", results.length);
  } catch (error) {
    console.error(error);
    grid.innerHTML = `<p class="col-span-full text-center text-slate-400">Failed to load launches. Please try again later</p>`;
  }
}

const millions = (km) => `${(km / 1e6).toFixed(1)}M km`;
const sci = (value, exp, unit) => (value ? `${value} × 10^${exp} ${unit}` : "N/A");

function showPlanet(p) {
  const id = p.englishName.toLowerCase();
  $("planet-detail-image").src = `./assets/images/${id}.png`;
  $("planet-detail-image").alt = p.englishName;

  const mass = sci(p.mass?.massValue, p.mass?.massExponent, "kg");
  const values = {
    name: p.englishName,
    description: p.description || "",
    distance: millions(p.semimajorAxis),
    radius: `${p.meanRadius} km`,
    mass,
    density: `${p.density.toFixed(2)} g/cm³`,
    "orbital-period": `${p.sideralOrbit.toFixed(2)} days`,
    rotation: `${p.sideralRotation.toFixed(2)} hours`,
    moons: p.moons?.length || 0,
    gravity: `${p.gravity} m/s²`,
    discoverer: p.discoveredBy || "Known since antiquity",
    "discovery-date": p.discoveryDate || "Ancient times",
    "body-type": p.bodyType || "Planet",
    volume: sci(p.vol?.volValue, p.vol?.volExponent, "km³"),
    perihelion: millions(p.perihelion),
    aphelion: millions(p.aphelion),
    eccentricity: p.eccentricity,
    inclination: `${p.inclination}°`,
    "axial-tilt": `${p.axialTilt}°`,
    temp: `${Math.round(p.avgTemp - 273.15)}°C`,
    escape: `${(p.escape / 1000).toFixed(2)} km/s`,
  };
  Object.entries(values).forEach(([key, value]) => setText(`planet-${key}`, value));

  $("planet-facts").innerHTML = [
    `Mass: ${mass}`,
    `Surface gravity: ${p.gravity} m/s²`,
    `Density: ${p.density} g/cm³`,
    `Axial tilt: ${p.axialTilt}°`,
  ].map((fact) => `<li class="flex items-start"><i class="fas fa-check text-green-400 mt-1 mr-2"></i>
    <span class="text-slate-300">${esc(fact)}</span></li>`).join("");
}

async function loadPlanets() {
  try {
    const data = await getJSON(PLANETS_URL);
    const planets = (data.bodies || data).filter((p) => p.isPlanet);
    const rows = [...$("planet-comparison-tbody").rows];
    const kg = (p) => p.mass.massValue * 10 ** p.mass.massExponent;
    const earth = planets.find((p) => p.englishName === "Earth");

    planets.forEach((p) => {
      const au = (p.semimajorAxis / 149598023).toFixed(2);
      const card = document.querySelector(`[data-planet-id="${p.englishName.toLowerCase()}"]`);
      if (card) {
        card.querySelector("p").textContent = `${au} AU`;
        card.onclick = () => showPlanet(p);
        $("planets-grid").append(card);
      }
      const tr = rows.find((r) => r.cells[0].textContent.trim() === p.englishName);
      if (tr) {
        const years = p.sideralOrbit / 365.25;
        [
          au,
          Math.round(p.meanRadius * 2).toLocaleString("en-US"),
          (kg(p) / kg(earth)).toFixed(3),
          years < 1 ? `${Math.round(p.sideralOrbit)} days` : `${years.toFixed(1)} years`,
          p.moons?.length || 0,
        ].forEach((value, i) => (tr.cells[i + 1].textContent = value));
        $("planet-comparison-tbody").append(tr);
      }
    });
    showPlanet(earth);
  } catch (error) {
    console.error(error);
  }
}

loadApod();
loadLaunches();
loadPlanets();