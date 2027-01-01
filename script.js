// تحديث دوري من الخادم؛ البحث محلياً في السجلات المسترجعة ليدعم الإصدار القديم والجديد.
const $ = id => document.getElementById(id);
const filters = { governorate: $("governorateSelect"), area: $("areaSelect"), neighborhood: $("neighborhoodSelect"), type: $("typeSelect"), status: $("statusSelect") };
const cards = $("cardsContainer");
const mapView = QatraMap.viewer($("waterMap"), $("mapMessage"));
$("fitMapBtn").disabled = mapView.available === false;
let points = [], busy = false, loaded = false, stale = false;

function updateOverview() {
    const counts = {
        homeTotal: points.length,
        homeAvailable: points.filter(point => QatraData.status(point) === "available").length,
        homeSoon: points.filter(point => QatraData.status(point) === "soon").length,
        homeOther: points.filter(point => !["available","soon"].includes(QatraData.status(point))).length
    };
    for (const [id, value] of Object.entries(counts)) $(id).textContent = loaded ? value : "—";
    const state = $("connectionState");
    state.textContent = stale ? (loaded ? "بيانات آخر تحديث" : "تعذر الاتصال") : loaded ? "متصل بالخادم" : "جارٍ الاتصال…";
    state.className = "connection-state" + (stale ? " stale" : loaded ? " connected" : "");
    $("loadingState").hidden = loaded || stale;
}

document.querySelector(".show-btn").addEventListener("click", () => document.querySelector(".water-section").scrollIntoView({ behavior: "smooth" }));

function selected() { return Object.fromEntries(Object.entries(filters).map(([key, select]) => [key, select.value])); }
function fillOptions(select, options, title) {
    const old = select.value;
    select.replaceChildren(new Option(title, "all"), ...options.map(value => new Option(value, value)));
    select.value = options.includes(old) ? old : "all";
}
function refreshGeography() {
    fillOptions(filters.governorate, QatraData.values(points, "governorate"), "جميع المحافظات");
    fillOptions(filters.area, QatraData.values(points, "area", { governorate: filters.governorate.value }), "جميع المناطق");
    fillOptions(filters.neighborhood, QatraData.values(points, "neighborhood", { governorate: filters.governorate.value, area: filters.area.value }), "جميع المواقع التفصيلية");
}
function render(fit = false) {
    const matches = points.filter(p => QatraData.match(p, selected()));
    updateOverview();
    const fragment = document.createDocumentFragment();
    for (const point of matches) {
        const card = document.createElement("div");
        card.className = "water-card";
        card.innerHTML = '<h3></h3><p class="area"></p><p class="address"></p><p class="time"></p><p class="type"></p><span class="status"></span><p class="point-note"></p>';
        QatraAPI.fillPointCard(card, point);
        if (QatraData.coordinates(point) && mapView.available !== false) {
            const button = document.createElement("button");
            button.className = "map-card-link";
            button.type = "button";
            button.textContent = point.location_precision === "area" ? "عرض المنطقة على الخريطة" : "عرض الموقع على الخريطة";
            button.addEventListener("click", () => mapView.focus(point.id));
            card.appendChild(button);
        }
        fragment.appendChild(card);
    }
    cards.replaceChildren(fragment);
    $("noResults").hidden = !loaded || matches.length !== 0;
    $("resultsCount").textContent = (stale ? "نتائج من آخر تحديث: " : "عدد نقاط التوزيع المطابقة: ") + matches.length;
    $("legacyNotice").hidden = !points.some(QatraData.isLegacy);
    mapView.show(matches, fit);
}
async function load(initial = false) {
    if (busy) return;
    busy = true;
    if (!loaded) { stale = false; updateOverview(); $("resultsCount").textContent = "جارٍ تحميل نقاط المياه…"; }
    cards.setAttribute("aria-busy", "true");
    try {
        points = await QatraAPI.listPoints();
        loaded = true;
        stale = false;
        $("loadError").hidden = true;
        $("retryBtn").hidden = true;
        refreshGeography();
        render(initial);
        $("lastUpdated").textContent = "آخر جلب من الخادم: " + new Intl.DateTimeFormat("ar", { timeZone: "Asia/Gaza", dateStyle: "short", timeStyle: "medium" }).format(new Date()) + " (توقيت غزة) — تحديث كل 30 ثانية.";
    } catch (error) {
        stale = true;
        $("loadError").hidden = false;
        $("loadError").textContent = (loaded ? "تعذر تحديث البيانات؛ النتائج قديمة وغير مؤكدة. " : "") + error.message;
        $("retryBtn").hidden = false;
        if (loaded) render();
        else { updateOverview(); $("resultsCount").textContent = ""; $("noResults").hidden = true; }
    } finally {
        busy = false;
        cards.removeAttribute("aria-busy");
    }
}
filters.governorate.addEventListener("change", () => { filters.area.value = "all"; filters.neighborhood.value = "all"; refreshGeography(); render(true); });
filters.area.addEventListener("change", () => { filters.neighborhood.value = "all"; refreshGeography(); render(true); });
for (const select of [filters.neighborhood, filters.type, filters.status]) select.addEventListener("change", () => render(true));
$("searchBtn").addEventListener("click", () => { if (loaded) render(true); else load(true); });
$("resetBtn").addEventListener("click", () => { Object.values(filters).forEach(select => select.value = "all"); refreshGeography(); if (loaded) render(true); else load(true); });
$("fitMapBtn").addEventListener("click", () => mapView.show(points.filter(p => QatraData.match(p, selected())), true));
$("retryBtn").addEventListener("click", () => load(!loaded));
window.addEventListener("pageshow", event => { if (event.persisted) load(false); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(false); });
setInterval(() => { if (!document.hidden) load(false); }, 30000);
load(true);
