// الاتصال المشترك بخادم قطرة. غيّري الرابط هنا فقط إذا تغير عنوان الخادم.
const QatraAPI = (() => {
    const BASE_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname)
        ? "http://127.0.0.1:8000" : "https://qatra-backend-xp2m.onrender.com";
    const TOKEN_KEY = "qatra_access_token";
    class ApiError extends Error {
        constructor(message, status = 0) {
            super(message);
            this.status = status;
        }
    }

    function clearSession() {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem("qatra_username");
        sessionStorage.removeItem("qatra_role");
        sessionStorage.removeItem("isLoggedIn");
    }

    function getToken() {
        return sessionStorage.getItem(TOKEN_KEY);
    }

    async function request(path, { method = "GET", body, auth = false, form = false } = {}) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 90000);
        const headers = { Accept: "application/json" };
        if (auth) {
            const token = getToken();
            if (!token) {
                clearTimeout(timeout);
                throw new ApiError("يرجى تسجيل الدخول مجدداً.", 401);
            }
            headers.Authorization = "Bearer " + token;
        }
        if (body !== undefined) {
            headers["Content-Type"] = form ? "application/x-www-form-urlencoded" : "application/json";
        }

        try {
            const response = await fetch(BASE_URL + path, {
                method,
                headers,
                body: body === undefined ? undefined : form ? body.toString() : JSON.stringify(body),
                signal: controller.signal,
                credentials: "omit",
                cache: "no-store"
            });
            const raw = await response.text();
            let data = null;
            if (raw) {
                try { data = JSON.parse(raw); } catch (_) { /* non-JSON error response */ }
            }
            if (!response.ok) {
                const detail = data && typeof data.detail === "string" ? data.detail : "";
                const messages = {
                    401: auth ? "انتهت جلسة الدخول. يرجى تسجيل الدخول مجدداً." : "اسم المستخدم أو كلمة المرور غير صحيحة.",
                    403: "ليس لديك صلاحية لتنفيذ هذه العملية.",
                    404: "لم يتم العثور على نقطة المياه المطلوبة.",
                    422: "يرجى مراجعة البيانات المدخلة."
                };
                throw new ApiError(messages[response.status] || detail || "تعذر تنفيذ الطلب، يرجى المحاولة لاحقاً.", response.status);
            }
            return data;
        } catch (error) {
            if (error instanceof ApiError) throw error;
            throw new ApiError(error.name === "AbortError"
                ? "استغرق الخادم وقتاً طويلاً. يرجى إعادة المحاولة."
                : "تعذر الاتصال بالخادم. تحققي من الإنترنت أو إعدادات CORS.");
        } finally {
            clearTimeout(timeout);
        }
    }

    // ترجع الواجهة البرمجية {items, total, limit, offset} وليس مصفوفة مباشرة.
    async function listPoints(filters = {}) {
        const all = [];
        let offset = 0;
        const limit = 100;
        let total = 0;
        do {
            const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
            for (const [key, value] of Object.entries(filters)) {
                if (value && value !== "all") query.set(key, value);
            }
            const data = await request("/api/water-points?" + query.toString());
            if (!data || !Array.isArray(data.items) || !Number.isInteger(data.total) || data.total < 0) {
                throw new ApiError("صيغة بيانات نقاط المياه غير متوقعة.");
            }
            total = data.total;
            all.push(...data.items);
            if (data.items.length === 0) break;
            offset += data.items.length;
        } while (offset < total);
        return all;
    }

    async function login(username, password) {
        const body = new URLSearchParams({ username, password });
        const data = await request("/api/auth/login", { method: "POST", body, form: true });
        if (!data || typeof data.access_token !== "string" || !data.access_token) {
            throw new ApiError("لم يُرجع الخادم رمز تسجيل الدخول.");
        }
        clearSession();
        sessionStorage.setItem(TOKEN_KEY, data.access_token);
        sessionStorage.setItem("qatra_username", data.username || username);
        sessionStorage.setItem("qatra_role", data.role || "");
    }

    // نتحقق من دعم حقول النسخة المطورة في عقد POST وPUT قبل حفظها.
    async function capabilities() {
        try {
            const spec = await request("/openapi.json");
            const advanced = ["governorate", "neighborhood", "address", "latitude", "longitude", "distribution_date", "duration", "status_override", "is_demo", "location_precision"];
            const basic = ["name", "area", "time", "type", "status"];
            function properties(schema, seen = new Set()) {
                if (!schema || seen.has(schema)) return {};
                seen.add(schema);
                const ref = schema.$ref;
                if (ref && ref.startsWith("#/components/schemas/")) {
                    const key = ref.split("/").at(-1);
                    return properties(spec.components?.schemas?.[key], seen);
                }
                return Object.assign({}, ...(schema.allOf || []).map(s => properties(s, seen)), schema.properties || {});
            }
            const post = properties(spec.paths?.["/api/water-points"]?.post?.requestBody?.content?.["application/json"]?.schema);
            const putPath = Object.keys(spec.paths || {}).find(key => /^\/api\/water-points\/\{[^/]+\}$/.test(key));
            const put = properties(spec.paths?.[putPath]?.put?.requestBody?.content?.["application/json"]?.schema);
            const both = key => Object.hasOwn(post, key) && Object.hasOwn(put, key);
            if (advanced.every(both) && basic.every(both)) return "enhanced";
            if (basic.every(both) && advanced.every(key => !Object.hasOwn(post,key) && !Object.hasOwn(put,key))) return "legacy";
            return "unconfirmed";
        } catch (_) { return "unconfirmed"; }
    }

    function fillPointCard(card, point) {
        card.querySelector("h3").textContent = point.name;
        card.querySelector(".area").textContent = "📍 " + QatraData.locationText(point);
        card.querySelector(".time").textContent = "◷ " + QatraData.timeText(point) + (point.distribution_date && Number.isInteger(point.duration) ? " · " + point.duration + " دقيقة" : "");
        card.querySelector(".type").textContent = "💧 " + QatraData.typeLabel(point.type);
        const address = card.querySelector(".address");
        if (address) {
            address.textContent = QatraData.clean(point.address);
            address.hidden = !address.textContent;
        }
        const note = card.querySelector(".point-note");
        if (note) {
            note.textContent = (QatraData.isLegacy(point) ? "سجل تجريبي — بعض تفاصيل الموقع أو الموعد غير مكتملة." : "سجل تجريبي — الحالة حسب الجدول أو تحديث المسؤول.") + " " + QatraData.locationPrecisionText(point) +
                (point.updated_at ? " آخر تحديث مسجل: " + point.updated_at : "");
        }
        const status = card.querySelector(".status");
        status.textContent = QatraData.label(point);
        status.classList.add(QatraData.status(point));
    }

    return {
        getToken, clearSession, listPoints, login, fillPointCard, capabilities,
        stats: () => request("/api/water-points/stats"),
        create: point => request("/api/water-points", { method: "POST", body: point, auth: true }),
        update: (id, point) => request("/api/water-points/" + encodeURIComponent(id), { method: "PUT", body: point, auth: true }),
        remove: id => request("/api/water-points/" + encodeURIComponent(id), { method: "DELETE", auth: true })
    };
})();
