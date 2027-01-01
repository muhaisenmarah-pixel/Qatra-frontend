// Leaflet + OpenStreetMap; distinguish locality references from manually chosen coordinates.
const QatraMap = (() => {
    const center = [31.43, 34.37];
    function start(container, notice) {
        if (!container) return null;
        if (typeof L === "undefined") {
            container.textContent = "تعذر تحميل مكتبة الخريطة. يمكنك متابعة استخدام قائمة النقاط.";
            if (notice) notice.textContent = "تحققي من اتصال الإنترنت لإظهار الخريطة.";
            return null;
        }
        const map = L.map(container, { scrollWheelZoom: false }).setView(center, 10);
        const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);
        if (notice) tiles.on("tileerror", () => {
            if (!notice.dataset.tileWarning) {
                notice.dataset.tileWarning = "true";
                notice.textContent += " تعذر تحميل بعض أجزاء الخريطة؛ تحققي من الإنترنت.";
            }
        });
        return map;
    }
    function text(parent, tag, value) {
        if (!value) return;
        const element = document.createElement(tag);
        element.textContent = value;
        parent.appendChild(element);
    }
    function popup(point) {
        const wrap = document.createElement("div");
        wrap.dir = "rtl";
        text(wrap,"strong",point.name || "نقطة توزيع");
        text(wrap,"p","بيانات تجريبية");
        text(wrap,"p",QatraData.locationText(point));
        text(wrap,"p",QatraData.locationPrecisionText(point));
        text(wrap,"p",QatraData.clean(point.address));
        text(wrap,"p",QatraData.timeText(point));
        text(wrap,"p",QatraData.label(point));
        return wrap;
    }
    function areaPopup(points) {
        const wrap = document.createElement("div");
        wrap.dir = "rtl";
        text(wrap,"strong",points[0].governorate + " — " + points[0].area);
        text(wrap,"p","مركز تقريبي للمنطقة؛ ليس مكان أي نقطة توزيع.");
        text(wrap,"p","عدد السجلات التجريبية المطابقة: " + points.length);
        for (const p of points) text(wrap,"p",p.neighborhood + " — " + QatraData.label(p));
        return wrap;
    }
    function viewer(container, notice) {
        const map = start(container, notice);
        if (!map) return { available: false, show: () => {}, focus: () => {} };
        const group = L.layerGroup().addTo(map);
        const markers = new Map();
        let lastSignature = "";
        return {
            available: true,
            show(points, fit = false) {
                const located = points.filter(p => QatraData.coordinates(p));
                const areas = new Map();
                const individual = [];
                for (const point of located) {
                    if (point.location_precision === "area") {
                        const key = JSON.stringify([point.governorate, point.area, QatraData.coordinates(point)]);
                        if (!areas.has(key)) areas.set(key, []);
                        areas.get(key).push(point);
                    } else individual.push(point);
                }
                const signature = JSON.stringify(located);
                if (signature !== lastSignature) {
                    markers.clear(); group.clearLayers();
                    for (const points of areas.values()) {
                        const marker = L.circleMarker(QatraData.coordinates(points[0]), {
                            radius: 15, color: "#475569", weight: 3, dashArray: "4 4",
                            fillColor: "#e2e8f0", fillOpacity: 0.9
                        }).bindPopup(areaPopup(points)).addTo(group);
                        for (const p of points) markers.set(p.id, {marker, area: true});
                    }
                    for (const point of individual) {
                        const selected = point.location_precision === "selected";
                        const marker = L.circleMarker(QatraData.coordinates(point), {
                            radius: 9, color: selected ? "#ffffff" : "#475569", weight: 2,
                            fillColor: selected ? QatraData.colors[QatraData.status(point)] : "#94a3b8",
                            fillOpacity: 1
                        }).bindPopup(popup(point)).addTo(group);
                        markers.set(point.id, {marker, area: false});
                    }
                    lastSignature = signature;
                }
                const missing = points.length - located.length;
                const approximateCount = located.length - individual.length;
                notice.textContent = areas.size + " منطقة تقريبية (" + approximateCount + " سجل) — " +
                    individual.length + " موقع بإحداثيات منفردة" +
                    (missing ? " — " + missing + " سجل بلا إحداثيات." : ".");
                if (notice.dataset.tileWarning) notice.textContent += " تعذر تحميل بعض أجزاء الخريطة.";
                if (fit && located.length) {
                    const unique = new Set(located.map(p => JSON.stringify(QatraData.coordinates(p))));
                    const maxZoom = areas.size ? (unique.size === 1 ? 14 : 15) : 17;
                    map.fitBounds(L.latLngBounds(located.map(QatraData.coordinates)), {padding: [24, 24], maxZoom});
                }
                if (fit && !located.length) map.setView(center, 10);
            },
            focus(id) {
                const item = markers.get(id);
                if (!item) return;
                container.scrollIntoView({behavior:"smooth", block:"center"});
                map.setView(item.marker.getLatLng(), item.area ? 14 : 17);
                item.marker.openPopup();
            }
        };
    }
    function picker(container, notice, onPick) {
        const map = start(container, notice);
        if (!map) return { set: () => {}, clear: () => {}, center: () => {} };
        let marker = null;
        function set(coords, focus = false, precision = "selected") {
            if (!coords) { if (marker) marker.remove(); marker = null; return; }
            if (marker) marker.remove();
            const approximate = precision !== "selected";
            marker = L.circleMarker(coords, { radius: approximate ? 14 : 10,
                fillColor: approximate ? "#e2e8f0" : "#0284c7", fillOpacity: 1,
                color: approximate ? "#475569" : "#fff", weight: 2,
                dashArray: approximate ? "4 4" : null }).addTo(map);
            if (focus) map.setView(coords, approximate ? 14 : 17);
        }
        map.on("click", event => {
            const coords = [Number(event.latlng.lat.toFixed(6)), Number(event.latlng.lng.toFixed(6))];
            if (onPick(coords) !== false) set(coords);
        });
        return { set, clear: () => set(null), center: coords => { if (coords) map.setView(coords, 15); } };
    }
    return { viewer, picker };
})();
