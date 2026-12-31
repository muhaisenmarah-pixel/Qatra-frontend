// أدوات مشتركة: لا نخمّن إحداثيات أو حالة غير مرسلة من الخادم.
const QatraData = (() => {
    const labels = Object.freeze({
        scheduled: "لم يحن الموعد", soon: "قريباً", available: "متوفرة",
        ended: "انتهى موعد التوزيع", empty: "نفدت المياه", nothing: "لن تأتي اليوم"
    });
    const colors = Object.freeze({
        scheduled: "#0284c7", soon: "#ca8a04", available: "#15803d",
        ended: "#7c3aed", empty: "#dc2626", nothing: "#64748b", unknown: "#475569"
    });
    const clean = value => typeof value === "string" ? value.trim() : "";
    function status(point) {
        const value = point.effective_status || point.status;
        return Object.hasOwn(labels, value) ? value : "unknown";
    }
    function label(point) {
        const result = status(point);
        if (result === "available" && point.distribution_date && !point.status_override) return "متوفرة حسب الجدول";
        return labels[result] || "غير محددة";
    }
    function coordinates(point) {
        if (point.latitude === null || point.longitude === null || point.latitude === undefined || point.longitude === undefined ||
            point.latitude === "" || point.longitude === "") return null;
        const lat = Number(point.latitude), lng = Number(point.longitude);
        return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
    }
    function match(point, filters) {
        return Object.entries(filters).every(([key, value]) => !value || value === "all" ||
            (key === "status" ? status(point) : clean(point[key])) === value);
    }
    function values(points, field, filters = {}) {
        return [...new Set(points.filter(p => match(p, filters)).map(p => clean(p[field])).filter(Boolean))]
          .sort((a, b) => a.localeCompare(b, "ar"));
    }
    function locationText(point) {
        return [point.governorate, point.area, point.neighborhood].map(clean).filter((v,i,arr) => v && arr.indexOf(v) === i).join("، ") || "غير محددة";
    }
    function timeText(point) {
        const date = clean(point.distribution_date);
        return [date, clean(point.time)].filter(Boolean).join(" — ") + (date ? " (توقيت غزة)" : " (تاريخ غير محدد)");
    }
    function typeLabel(type) { return type === "مياه استخدام" ? "مياه استخدام منزلي" : type; }
    function locationPrecisionText(point) {
        if (!coordinates(point)) return "لا توجد إحداثيات للموقع.";
        if (point.location_precision === "area") return "الخريطة تشير إلى المنطقة فقط، لا مكان التوزيع.";
        if (point.location_precision === "selected") return "إحداثيات اختارها المسؤول؛ غير مؤكدة ميدانياً.";
        return "إحداثيات قديمة غير محددة الدقة.";
    }
    function isLegacy(point) { return !clean(point.governorate) || !clean(point.neighborhood) || !clean(point.distribution_date); }
    return { labels, colors, clean, status, label, coordinates, match, values, locationText, timeText, typeLabel, isLegacy, locationPrecisionText };
})();
