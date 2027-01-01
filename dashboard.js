// لوحة التحكم: نحتفظ بالـ CRUD القديم ونفعّل الحقول الجديدة عند دعمها من الخادم.
(() => {
    if (!QatraAPI.getToken()) { window.location.replace("login.html"); return; }
    const $ = id => document.getElementById(id);
    const form = $("waterForm"), save = $("saveBtn"), cancel = $("cancelEditBtn");
    const fields = {
        name: $("pointName"), area: $("pointArea"), time: $("pointTime"), type: $("waterType"),
        status: $("pointStatus"), governorate: $("pointGovernorate"), neighborhood: $("pointNeighborhood"),
        address: $("pointAddress"), distribution_date: $("pointDate"), duration: $("pointDuration"),
        status_override: $("pointOverride"), latitude: $("pointLat"), longitude: $("pointLng")
    };
    const pointsContainer = $("pointsContainer"), refresh = $("refreshBtn");
    const advanced = $("advancedFields"), legacy = $("legacyStatus"), notice = $("contractNotice");
    const statKeys = { total: "totalPoints", available: "availablePoints", soon: "soonPoints", scheduled: "scheduledPoints",
        ended: "endedPoints", empty: "emptyPoints", nothing: "nothingPoints" };
    let editing = null, ready = false, busy = false, contract = "unconfirmed", contractChecked = false;
    let allPoints = [], locationPrecision = "unknown";
    function precisionNotice() {
        $("locationPrecisionNotice").textContent = QatraData.locationPrecisionText({
            latitude: fields.latitude.value, longitude: fields.longitude.value, location_precision: locationPrecision
        });
    }
    function resetLocation() {
        locationPrecision = "unknown";
        fields.latitude.value = ""; fields.longitude.value = "";
        picker.clear();
        precisionNotice();
    }
    function suggestions() {
        const byGov = fields.governorate.value ? {governorate:fields.governorate.value} : {};
        const byArea = { ...byGov, area: fields.area.value };
        $("areaOptions").replaceChildren(...QatraData.values(allPoints,"area",byGov).map(v => new Option(v)));
        $("detailOptions").replaceChildren(...QatraData.values(allPoints,"neighborhood",byArea).map(v => new Option(v)));
    }
    function focusArea() {
        const example = allPoints.find(p => p.governorate === fields.governorate.value &&
            p.area === fields.area.value && p.location_precision === "area" && QatraData.coordinates(p));
        if (example) picker.center(QatraData.coordinates(example));
    }
    const picker = QatraMap.picker($("locationMap"), $("mapPickerNotice"), coords => {
        if (busy) return false;
        fields.latitude.value = String(coords[0]);
        fields.longitude.value = String(coords[1]);
        locationPrecision = "selected";
        precisionNotice();
        if (contract !== "enhanced") message($("formMessage"), "معاينة الموقع فقط — لا يدعم الخادم الحالي حفظ الإحداثيات الجديدة.", true);
        return true;
    });
    $("clearLocationBtn").addEventListener("click", () => {
        if (!busy) {
            resetLocation();
        }
    });

    fields.governorate.addEventListener("change", () => {
        if (busy) return;
        fields.area.value = ""; fields.neighborhood.value = "";
        resetLocation(); suggestions();
    });
    fields.area.addEventListener("change", () => {
        if (busy || contract !== "enhanced") return;
        fields.neighborhood.value = ""; resetLocation(); suggestions(); focusArea();
    });
    fields.neighborhood.addEventListener("change", () => {
        // If editing a selected point, a newly named site requires a new selection.
        if (editing && locationPrecision === "selected" && fields.neighborhood.value !== editing.neighborhood) {
            resetLocation(); focusArea();
        }
    });

    function message(el, text, isError = false) {
        el.textContent = text;
        el.hidden = !text;
        el.classList.toggle("error-text", isError);
    }
    function setBusy(value) {
        busy = value;
        save.disabled = busy || !ready || contract === "unconfirmed";
        cancel.disabled = value;
        refresh.disabled = value;
        $("clearLocationBtn").disabled = value;
        for (const button of pointsContainer.querySelectorAll("button")) button.disabled = busy || !ready || contract === "unconfirmed";
    }
    function showContract() {
        const isNew = contract === "enhanced";
        advanced.disabled = !isNew;
        fields.governorate.disabled = !isNew;
        fields.governorate.required = isNew;
        fields.status.disabled = isNew;
        fields.status.required = !isNew;
        legacy.hidden = isNew;
        notice.textContent = isNew
            ? "تم التعرف على عقد النسخة المطورة. تحفظ الحقول الجديدة مع بقية البيانات."
            : contract === "legacy"
                ? "الخادم ما زال بالإصدار السابق. يمكنك إدارة الحقول القديمة فقط؛ اختيار موقع الخريطة للمعاينة ولن يُحفظ حتى تحديث الخادم."
                : "تعذر تأكيد عقد الحفظ. البيانات متاحة للعرض، وتم إيقاف الحفظ والحذف احتياطياً حتى التحقق من الخادم. اضغطي تحديث البيانات.";
    }
    function resetForm() {
        editing = null;
        form.reset();
        fields.type.querySelectorAll("[data-temporary]").forEach(option => option.remove());
        fields.governorate.querySelectorAll("[data-temporary]").forEach(option => option.remove());
        fields.duration.value = "20";
        resetLocation();
        suggestions();
        $("formTitle").textContent = "إضافة نقطة توزيع جديدة";
        save.textContent = "إضافة نقطة توزيع";
        cancel.hidden = true;
    }
    function selectValue(select, value) {
        if (!value) { select.value = ""; return; }
        if (![...select.options].some(option => option.value === value)) {
            const option = new Option(value, value);
            option.dataset.temporary = "true";
            select.add(option);
        }
        select.value = value;
    }
    function needLogin(error) {
        if (error.status !== 401) return false;
        QatraAPI.clearSession();
        window.location.replace("login.html?expired=1");
        return true;
    }
    function chart(stats) {
        const container = $("statusChart");
        const note = $("chartNote");
        container.replaceChildren();
        if (!stats) { note.textContent = "تعذر تحديث الرسم البياني."; return; }
        note.textContent = "حالات جميع نقاط التوزيع بحسب آخر استجابة من الخادم.";
        for (const key of ["available","soon","scheduled","ended","empty","nothing"]) {
            const row = document.createElement("div"), label = document.createElement("span"),
                track = document.createElement("div"), fill = document.createElement("div"), count = document.createElement("span");
            row.className = "chart-row"; label.textContent = QatraData.labels[key];
            track.className = "chart-track"; fill.className = "chart-fill"; count.className = "chart-count";
            const known = Number.isInteger(stats[key]) && stats[key] >= 0;
            count.textContent = known ? String(stats[key]) : "—";
            const width = known && stats.total > 0 ? Math.max(0, Math.min(100, stats[key] / stats.total * 100)) : 0;
            fill.setAttribute("style", "width:" + width + "%;background:" + QatraData.colors[key]);
            track.appendChild(fill); row.appendChild(label); row.appendChild(track); row.appendChild(count); container.appendChild(row);
        }
    }
    function render(points) {
        const text = $("managementSearch").value.trim().toLocaleLowerCase("ar");
        const matched = text ? points.filter(point => [point.name, point.governorate, point.area, point.neighborhood, point.address, point.type].some(value => String(value || "").toLocaleLowerCase("ar").includes(text))) : points;
        const fragment = document.createDocumentFragment();
        for (const point of matched) {
            const card = document.createElement("div");
            card.className = "point-card";
            card.innerHTML = '<h3></h3><p class="area"></p><p class="address"></p><p class="time"></p><p class="type"></p><span class="status"></span><p class="point-note"></p><div class="card-actions"><button type="button" class="edit-btn">تعديل</button><button type="button" class="delete-btn">حذف</button></div>';
            QatraAPI.fillPointCard(card, point);
            card.querySelector(".edit-btn").addEventListener("click", () => editPoint(point));
            card.querySelector(".delete-btn").addEventListener("click", () => deletePoint(point));
            fragment.appendChild(card);
        }
        pointsContainer.replaceChildren(fragment);
        message($("pointsMessage"), points.length ? "عرض " + matched.length + " من " + points.length + " نقطة — تحديث كل 30 ثانية." : "لا توجد نقاط توزيع حالياً.");
        if (text && !matched.length) message($("pointsMessage"), "لا توجد نقاط تطابق البحث.");
    }
    async function loadDashboard(checkContract = false, silent = false) {
        setBusy(true);
        if (!silent) message($("pointsMessage"), "جارٍ تحميل نقاط المياه…");
        if (!silent) message($("dashboardMessage"), "");
        try {
            const check = checkContract || !contractChecked;
            const [points, stats, version] = await Promise.all([
                QatraAPI.listPoints(), QatraAPI.stats(), check ? QatraAPI.capabilities() : Promise.resolve(contract)
            ]);
            contract = version;
            contractChecked = true;
            showContract();
            if (!stats || ![stats.total, stats.available, stats.empty].every(Number.isInteger)) throw new Error("صيغة الإحصائيات غير متوقعة.");
            for (const [key, id] of Object.entries(statKeys)) {
                $(id).textContent = Number.isInteger(stats[key]) ? stats[key] : "—";
            }
            chart(stats);
            allPoints = points;
            suggestions();
            render(points);
            ready = true;
        } catch (error) {
            ready = false;
            for (const id of Object.values(statKeys)) $(id).textContent = "—";
            chart(null);
            message($("pointsMessage"), "تعذر تحديث البيانات. قد تكون القائمة المعروضة قديمة.", true);
            message($("dashboardMessage"), error.message + " اضغطي تحديث البيانات.", true);
            if (!contractChecked) showContract();
        } finally {
            setBusy(false);
        }
        return ready;
    }
    function editPoint(point) {
        if (busy || !ready || contract === "unconfirmed") return;
        resetForm();
        editing = point;
        fields.name.value = point.name;
        fields.area.value = point.area;
        fields.time.value = point.time;
        selectValue(fields.type, point.type);
        selectValue(fields.status, ["available","soon","empty","nothing"].includes(point.status) ? point.status : "soon");
        if (contract === "enhanced") {
            selectValue(fields.governorate, point.governorate);
            fields.neighborhood.value = point.neighborhood || "";
            suggestions();
            fields.address.value = point.address || "";
            fields.distribution_date.value = point.distribution_date || "";
            fields.duration.value = Number.isInteger(point.duration) ? String(point.duration) : "20";
            fields.status_override.value = point.status_override || "";
            const coords = QatraData.coordinates(point);
            if (coords) {
                fields.latitude.value = String(coords[0]); fields.longitude.value = String(coords[1]);
                locationPrecision = point.location_precision || "unknown";
                picker.set(coords, true, locationPrecision);
                precisionNotice();
            }
        }
        $("formTitle").textContent = "تعديل نقطة توزيع";
        save.textContent = "حفظ التعديلات";
        cancel.hidden = false;
        message($("formMessage"), "");
        form.scrollIntoView({ behavior: "smooth" });
    }
    function payload() {
        const point = { name: fields.name.value.trim(), area: fields.area.value.trim(), time: fields.time.value,
            type: fields.type.value, status: fields.status.value };
        if (contract === "enhanced") {
            const override = fields.status_override.value || null;
            const coords = QatraData.coordinates({ latitude: fields.latitude.value, longitude: fields.longitude.value });
            const duration = Number(fields.duration.value);
            if (!fields.governorate.value || !fields.neighborhood.value.trim() || !fields.distribution_date.value ||
                !Number.isInteger(duration) || duration < 1 || duration > 1440) {
                throw new Error("يرجى إدخال المحافظة والمنطقة والموقع التفصيلي والتاريخ والمدة.");
            }
            // status حقل التوافق القديم، والحالة الفعلية يحسبها الخادم وفق الجدول وstatus_override.
            Object.assign(point, {
                status: override || "soon", governorate: fields.governorate.value, neighborhood: fields.neighborhood.value.trim(),
                address: fields.address.value.trim(), distribution_date: fields.distribution_date.value,
                duration, status_override: override, latitude: coords ? coords[0] : null, longitude: coords ? coords[1] : null,
                location_precision: coords ? locationPrecision : "unknown", is_demo: editing?.is_demo !== false
            });
        }
        if (point.name.length < 2 || point.area.length < 2 || !point.time || !point.type || !point.status) {
            throw new Error("يرجى تعبئة جميع الحقول الأساسية.");
        }
        return point;
    }
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (busy || !ready || contract === "unconfirmed") return;
        let point;
        try { point = payload(); } catch (error) { message($("formMessage"), error.message, true); return; }
        const updating = editing !== null;
        setBusy(true);
        message($("formMessage"), "جارٍ الحفظ…");
        let result;
        try {
            result = updating ? await QatraAPI.update(editing.id, point) : await QatraAPI.create(point);
        } catch (error) {
            if (!needLogin(error)) message($("formMessage"), error.message + " إذا انقطع الاتصال حدّثي البيانات قبل إعادة العملية.", true);
            setBusy(false); return;
        }
        // لا ندّعي تخزين الحقول الجديدة إذا لم يرجعها الخادم في نتيجة العملية.
        const enhancedWrite = contract === "enhanced";
        const verified = !enhancedWrite || (result && ["governorate","neighborhood","distribution_date","latitude","longitude","duration","status_override","is_demo","location_precision"]
            .every(key => Object.hasOwn(result,key)));
        resetForm();
        const refreshed = await loadDashboard(false);
        const text = verified ? (updating ? "تم تعديل النقطة بنجاح." : "تمت إضافة النقطة بنجاح.")
            : "استجاب الخادم لطلب الحفظ، لكن لم يؤكد إرجاع الحقول الجديدة. راجعي النقطة قبل إعادة المحاولة.";
        message($("formMessage"), text + (refreshed ? "" : " تعذر تحديث القائمة."), !verified);
    });
    async function deletePoint(point) {
        if (busy || !ready || contract === "unconfirmed" || !confirm("هل أنت متأكدة من حذف نقطة التوزيع؟")) return;
        setBusy(true);
        try { await QatraAPI.remove(point.id); }
        catch (error) {
            if (!needLogin(error)) message($("pointsMessage"), error.message + " حدّثي البيانات قبل إعادة المحاولة.", true);
            setBusy(false); return;
        }
        if (editing?.id === point.id) resetForm();
        const refreshed = await loadDashboard(false);
        message($("dashboardMessage"), refreshed ? "تم حذف النقطة." : "تم الحذف، لكن تعذر تحديث القائمة.");
    }
    cancel.addEventListener("click", () => { if (!busy) { resetForm(); message($("formMessage"), ""); } });
    $("managementSearch").addEventListener("input", () => { if (ready && !busy) render(allPoints); });
    refresh.addEventListener("click", () => { if (!busy) loadDashboard(true); });
    $("logoutBtn").addEventListener("click", () => { QatraAPI.clearSession(); window.location.replace("login.html"); });
    window.addEventListener("pageshow", event => {
        if (event.persisted && !QatraAPI.getToken()) window.location.replace("login.html");
    });
    setInterval(() => {
        if (!document.hidden && !busy) loadDashboard(false, true);
    }, 30000);
    loadDashboard(true);
})();
