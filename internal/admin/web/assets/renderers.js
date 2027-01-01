import { formatSchedulerReason } from "./actions-core.js";
import { checked, esc, field, setMessageFilter, formatDate, formatDuration, formatValue, secondsToDuration, selectHtml, state, t, val } from "./app-core.js";
import { KioskMateUI } from "./ui-components.js";
import { icon } from "./icons.js";

function renderPages(pages) {
        if (!pages.length) {
          return `<div class="empty empty-action"><strong>${esc(t("noPagesConfigured"))}</strong><button class="primary" data-action="page-add-ha">${esc(t("addHomeAssistant"))}</button></div>`;
        }
        const filter = String(state.pageFilter || "").trim().toLowerCase();
        return `<div class="page-list">${pages
          .map((page, index) => {
            const matches = !filter || String(page.name || "").toLowerCase().includes(filter) || String(page.url || "").toLowerCase().includes(filter);
            return `
            <article class="page-item ${state.status?.browser?.active === index ? "active" : ""}" data-page-index="${index}" ${matches ? "" : "hidden"}>
              <div class="page-item-index">${index + 1}</div>
              <div class="page-item-content">
                <div class="page-item-fields">
                  ${field(`page-name-${index}`, t("pageName"), "text", "", page.name || "")}
                  ${field(`page-url-${index}`, t("pageUrl"), "url", "", page.url || "")}
                </div>
                <div class="page-item-footer">
                  <div class="page-selectors">
                    <label class="inline-choice"><input data-page-active value="${index}" name="active-page" type="radio" ${state.status?.browser?.active === index ? "checked" : ""}><span>${esc(t("selectPage"))}</span></label>
                    <label class="inline-choice"><input id="page-disabled-${index}" type="checkbox" ${page.disabled ? "checked" : ""}><span>${esc(t("disabled"))}</span></label>
                  </div>
                  <div class="actions page-order-actions">
                    <button title="${esc(t("moveUp"))}" aria-label="${esc(t("moveUp"))}" data-page-move="${index}" data-direction="-1" ${index === 0 ? "disabled" : ""}>↑</button>
                    <button title="${esc(t("moveDown"))}" aria-label="${esc(t("moveDown"))}" data-page-move="${index}" data-direction="1" ${index === pages.length - 1 ? "disabled" : ""}>↓</button>
                    <button data-page-duplicate="${index}">${esc(t("duplicate"))}</button>
                    <button data-page-remove="${index}" class="danger-ghost">${esc(t("remove"))}</button>
                  </div>
                </div>
              </div>
            </article>`;
          })
          .join("")}</div>`;
      }

      function renderSchedulerStatus(scheduler) {
        return `
          <div class="status-grid">
            ${metric(t("schedulerStatus"), scheduler.enabled ? t("enabled") : t("disabled"), formatSchedulerReason(scheduler.reason))}
            ${metric(t("nextSwitch"), formatDate(scheduler.next_switch), scheduler.active_rule ? `${t("activeRule")}: ${scheduler.active_rule}` : `${t("mode")}: ${scheduler.mode || "-"}`)}
          </div>`;
      }

      export function renderActionLog() {
		const persisted = (state.operations || []).slice(-4).reverse().map((item) => ({
		  title: item.action || "browser",
		  detail: item.error || item.state || "",
		  type: item.state === "failed" ? "error" : item.state === "running" ? "warn" : "ok",
		  at: item.finished || item.started,
		}));
		const journal = (state.events || []).slice(-6).map((item) => ({
		  title: [item.component, item.action].filter(Boolean).join("/") || "runtime",
		  detail: item.message || item.status || "",
		  type: item.status === "error" || item.status === "failed" || item.status === "blocked" ? "error" : item.status === "running" ? "warn" : "ok",
		  at: item.at,
		}));
		const entries = [...state.actionLog, ...persisted, ...journal].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 4);
		if (!entries.length) return "";
        return `
          <div class="grid">
            <strong>${esc(t("recentActions"))}</strong>
            <div class="workflow-line">
			  ${entries.map((item) => `<span class="chip ${item.type === "error" ? "bad" : item.type === "warn" ? "warn" : "ok"}" title="${esc(item.detail)}">${esc(item.title)} - ${esc(new Date(item.at).toLocaleTimeString(state.lang || undefined))}</span>`).join("")}
            </div>
          </div>`;
      }

      export function renderRotation(items) {
        const pages = normalizePages(state.config?.kiosk?.pages, state.config?.kiosk?.urls);
        if (!items.length) return `<div class="empty">${esc(t("noData"))}</div>`;
        return items.map((item, index) => `
          <div class="rotation-row">
            ${selectHtml(`rotation-page-${index}`, t("pages"), String(item.page || 0), pages.map((p, i) => [String(i), p.name || p.url || String(i)]))}
            ${field(`rotation-duration-${index}`, t("duration"), "number", "", item.duration_seconds || 3600)}
            <button data-rotation-remove="${index}" class="danger">${esc(t("remove"))}</button>
          </div>`).join("");
      }

      export function renderRules(items) {
        const pages = normalizePages(state.config?.kiosk?.pages, state.config?.kiosk?.urls);
        if (!items.length) return `<div class="empty">${esc(t("noData"))}</div>`;
        return items.map((item, index) => `
          <div class="rule-row">
            ${field(`rule-name-${index}`, t("ruleName"), "text", "", item.name || "")}
            ${selectHtml(`rule-page-${index}`, t("pages"), String(item.page || 0), pages.map((p, i) => [String(i), p.name || p.url || String(i)]))}
            ${field(`rule-start-${index}`, t("start"), "time", "", item.start || "13:00")}
            ${field(`rule-end-${index}`, t("end"), "time", "", item.end || "14:00")}
            ${renderDayPicker(index, item.days || [])}
            <label class="switch"><span>${esc(t("disabled"))}</span><input id="rule-disabled-${index}" type="checkbox" ${item.disabled ? "checked" : ""}></label>
            <button data-rule-remove="${index}" class="danger">${esc(t("remove"))}</button>
          </div>`).join("");
      }

      function renderDayPicker(index, selected) {
        const active = new Set((selected || []).map((day) => String(day).slice(0, 3).toLowerCase()));
        const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
        return `
          <fieldset class="day-picker">
            <legend>${esc(t("days"))}</legend>
            <div>${days.map((day) => `<label title="${esc(t(`day_${day}`))}"><input id="rule-day-${index}-${day}" type="checkbox" ${active.has(day) ? "checked" : ""}><span>${esc(t(`dayShort_${day}`))}</span></label>`).join("")}</div>
          </fieldset>`;
      }

      function renderWorkflowPreview(kiosk) {
        const pages = normalizePages(kiosk?.pages, kiosk?.urls);
        const rotations = kiosk?.rotation || [];
        const rules = kiosk?.time_rules || [];
        const pageLabel = (index) => {
          const page = pages[Number(index) || 0];
          return page?.name || page?.url || `${t("pages")} ${index}`;
        };
        const rotationHtml = rotations.length
          ? rotations.map((item, index) => `
              <div class="workflow-step">
                <strong>${esc(index + 1)}. ${esc(pageLabel(item.page))}</strong>
                <span class="hint">${esc(formatDuration(item.duration_seconds || 0))}</span>
              </div>`).join("")
          : `<div class="empty">${esc(t("noData"))}</div>`;
        const ruleHtml = rules.length
          ? rules.map((rule) => `<span class="chip ${rule.disabled ? "" : "ok"}">${esc(rule.name || pageLabel(rule.page))}: ${esc(rule.start || "--:--")} - ${esc(rule.end || "--:--")}</span>`).join("")
          : `<span class="hint">${esc(t("noData"))}</span>`;
        return `
          <div class="workflow-strip">
            <div class="workflow-line">${rotationHtml}</div>
            <div class="workflow-line">${ruleHtml}</div>
          </div>`;
      }

      function renderRecoveryHints(browser) {
        const hints = [
          [t("reloadBrowser"), t("reloadBrowserHint")],
          [t("repairHA"), t("repairHAHint")],
          [t("resetSession"), t("resetSessionHint")],
          [t("restartBrowser"), t("restartBrowserHint")],
        ];
        if (browser?.last_error) hints.unshift([t("lastError"), humanizeMessage(browser.last_error)]);
        return `
          <div class="recovery-list">
            ${hints.map(([title, text]) => `<div class="recovery-step"><strong>${esc(title)}</strong><span class="hint">${esc(text)}</span></div>`).join("")}
          </div>`;
      }

      export function renderSessions() {
        if (!state.sessions.length) return `<div class="empty">${esc(t("noData"))}</div>`;
        return table([t("device"), t("start"), t("lastExit")], state.sessions.map((s) => [s.remote || "-", formatDate(s.created), formatDate(s.last_seen)]));
      }

      export function renderBackups() {
        if (!state.backups.length) return `<div class="empty">${esc(t("noData"))}</div>`;
        return table([t("configFile"), t("lastExit"), ""], state.backups.map((b) => [b.name || b.path, formatDate(b.modified), `<button data-restore="${esc(b.path)}">${esc(t("restore"))}</button>`]), true);
      }

      export function renderRepair() {
        const issues = (state.repair?.issues || []).filter((issue) => issue.id !== "ok");
        if (!issues.length) return `<div class="empty">${esc(t("noConfigIssues"))}</div>`;
        return table([t("diagnostics"), t("status")], issues.map((issue) => [
          issue.message || issue.id || "-",
          issue.fixed ? t("repairChanged") : t("noRepairIssues"),
        ]));
      }

      function renderJobs() {
        if (!state.jobs.length) return t("noData");
        return state.jobs.map((job) => {
          const result = job.finished ? `exit ${job.exit_code}` : t("jobRunning");
          return `$ ${job.name} (${result})\n${(job.output || []).join("\n")}`;
        }).join("\n\n");
      }

      export function renderJobsHTML() {
        if (!state.jobs.length) return `<div class="empty empty-action"><strong>${esc(t("noJobsYet"))}</strong><span>${esc(t("noJobsYetHint"))}</span></div>`;
        return renderJobList(state.jobs);
      }

      export function renderUpdateJobsHTML() {
        if (!state.updateJobs.length) return `<div class="empty">${esc(t("noUpdateJobs"))}</div>`;
        return renderJobList(state.updateJobs, true);
      }

      export function renderUpdatePreflight() {
        const report = state.updatePreflight;
        if (!report) return "";
        return `<div class="preflight ${report.ok ? "ok" : "bad"}">
          <strong>${esc(report.ok ? t("updatePreflightPassed") : t("updatePreflightFailed"))}</strong>
          <div>${(report.checks || []).map((check) => `<span class="${check.ok ? "ok" : "bad"}"><b>${check.ok ? "✓" : "×"}</b>${esc(t("preflight_" + check.id))}: ${esc(formatPreflightCheck(check, report))}</span>`).join("")}</div>
        </div>`;
      }

      function formatPreflightCheck(check, report) {
        const result = check.ok ? "ok" : "failed";
        if (check.id === "release") return check.ok ? t("preflightResult_release_ok").replace("{version}", report.target_version || "-") : t("preflightResult_release_failed");
        if (check.id === "platform") return check.ok ? t("preflightResult_platform_ok").replace("{platform}", check.message || "Linux") : t("preflightResult_platform_failed").replace("{platform}", check.message || "-");
        if (check.id === "asset") return check.ok ? check.message || t("ready") : t("preflightResult_asset_failed");
        if (check.id === "disk") return check.ok
          ? t("preflightResult_disk_ok").replace("{available}", formatBytes(report.available_bytes)).replace("{required}", formatBytes(report.required_bytes))
          : t("preflightResult_disk_failed").replace("{available}", formatBytes(report.available_bytes)).replace("{required}", formatBytes(report.required_bytes));
        if (check.id === "privilege") return t("preflightResult_privilege_" + result);
        if (check.id.startsWith("command_")) return t("preflightResult_command_" + result);
        return check.message || "-";
      }

      function formatBytes(value) {
        const bytes = Number(value || 0);
        if (!Number.isFinite(bytes) || bytes <= 0) return "0 MiB";
        return `${Math.ceil(bytes / (1 << 20))} MiB`;
      }

      export function renderUpdateHistory() {
        const entries = state.updateHistory?.entries || [];
        if (!entries.length) return `<div class="empty">${esc(t("noUpdateHistory"))}</div>`;
        return `<div class="history-list">${entries.map((entry) => `<article>
          <div><strong>${esc(entry.action === "rollback" ? t("rollback") : t("update"))}: ${esc(entry.from_version || "-")} → ${esc(entry.target_version || "-")}</strong><span>${esc(formatDate(entry.started))}</span></div>
          <span class="chip ${entry.status === "installed" ? "ok" : entry.status === "failed" ? "bad" : "warn"}">${esc(t("updateHistory_" + entry.status))}</span>
          ${entry.error ? `<small>${esc(entry.error)}</small>` : ""}
        </article>`).join("")}</div>`;
      }

      function renderJobList(jobs, updateJob = false) {
        if (!jobs.length) return `<div class="empty">${esc(t("noData"))}</div>`;
        return jobs.map((job) => {
          const running = !job.finished;
          const duration = Math.max(0, Math.round(((job.finished ? new Date(job.finished) : new Date()) - new Date(job.started)) / 1000));
          return `<article class="job-item">
            <div class="job-head"><div><strong>${esc(updateJob ? job.name === "update-rollback" ? t("rollback") : t("installUpdate") : job.name || "-")}</strong><span>${esc(updateJob && job.stage ? t("updateStage_" + job.stage) : formatDate(job.started))} · ${esc(formatDuration(duration))}</span></div><span class="chip ${running ? "warn" : job.exit_code === 0 ? "ok" : "bad"}">${esc(running ? t("jobRunning") : job.exit_code === 0 ? t("success") : t("failed"))}</span></div>
            <pre class="logbox compact-log">${esc((job.output || []).join("\n") || t("waitingForOutput"))}</pre>
          </article>`;
        }).join("");
      }

      export function validationError(id, message) {
        const input = document.getElementById(id);
        if (input) {
          input.setCustomValidity(message);
          input.reportValidity();
          input.focus();
          input.addEventListener("input", () => input.setCustomValidity(""), { once: true });
        }
        throw new Error(message);
      }

      export function validatePages(pages) {
        const enabled = pages.filter((page) => !page.disabled);
        if (!enabled.length) throw new Error(t("validationEnabledPage"));
        pages.forEach((page, index) => {
          if (page.disabled && !page.name && !page.url) return;
          if (!page.name.trim()) validationError(`page-name-${index}`, t("validationPageName"));
          if (isLocalSource(page.source_type)) return;
          if (!page.url.trim()) validationError(`page-url-${index}`, t("validationPageUrl"));
          try {
            const parsed = new URL(page.url);
            if (!["http:", "https:", "file:"].includes(parsed.protocol)) throw new Error("protocol");
          } catch {
            validationError(`page-url-${index}`, t("validationPageUrl"));
          }
          if (page.display_mode === "mqtt" && !String(page.trigger?.topic || "").trim()) {
            throw new Error(t("validationMQTTTopic"));
          }
        });
      }

      export function validateScheduler(kiosk) {
        const pages = normalizePages(kiosk.pages, kiosk.urls);
        const mode = kiosk.scheduler?.mode || "rotation";
        const rotation = kiosk.rotation || [];
        const rules = kiosk.time_rules || [];
        if (secondsToDuration(kiosk.scheduler?.tick_interval, 0) < 1) validationError("scheduler-tick", t("validationTick"));
        if (mode !== "time") {
          rotation.forEach((item, index) => {
            if (item.page < 0 || item.page >= pages.length) validationError(`rotation-page-${index}`, t("validationPageReference"));
            if (Number(item.duration_seconds) < 5) validationError(`rotation-duration-${index}`, t("validationDuration"));
          });
        }
        if (mode !== "rotation") {
          rules.forEach((rule, index) => {
            if (rule.disabled) return;
            if (!rule.name.trim()) validationError(`rule-name-${index}`, t("validationRuleName"));
            if (rule.page < 0 || rule.page >= pages.length) validationError(`rule-page-${index}`, t("validationPageReference"));
            if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(rule.start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(rule.end)) {
              validationError(`rule-start-${index}`, t("validationTime"));
            }
          });
        }
        if (!kiosk.scheduler?.enabled) return;
        const activeRules = rules.filter((rule) => !rule.disabled);
        const mqttTriggers = pages.filter((page) => !page.disabled && page.display_mode === "mqtt" && page.trigger?.topic).length;
        if (!mqttTriggers && ((mode === "rotation" && !rotation.length) || (mode === "time" && !activeRules.length) || (mode === "hybrid" && !rotation.length && !activeRules.length))) {
          throw new Error(t("validationScheduleEmpty"));
        }
      }

      export function validateMQTT(mqtt) {
        if (!mqtt.enabled) return;
        try {
          const parsed = new URL(mqtt.url);
		  if (!["mqtt:", "mqtts:"].includes(parsed.protocol)) throw new Error("protocol");
        } catch {
          validationError("mqtt-url", t("validationBrokerUrl"));
        }
        if (!String(mqtt.node || "").trim()) validationError("mqtt-node", t("validationMQTTNode"));
        if (!String(mqtt.base_topic || "").trim()) validationError("mqtt-base-topic", t("validationMQTTTopic"));
		if (!!String(mqtt.cert_file || "").trim() !== !!String(mqtt.key_file || "").trim()) {
		  validationError("mqtt-cert-file", t("validationMQTTCertificatePair"));
		}
		const maximum = Number(mqtt.maximum_packet_size || 1048576);
		if (!Number.isFinite(maximum) || maximum < 1024 || maximum > 268435456) {
		  validationError("mqtt-max-packet", t("validationMQTTMaximumPacket"));
		}
      }

      export function collectPages() {
        const existing = normalizePages(state.config?.kiosk?.pages, state.config?.kiosk?.urls);
        if (!document.getElementById("page-name-0")) return existing.map((page) => ({ ...page }));
        return existing.map((_, index) => ({
          ...existing[index],
          name: val(`page-name-${index}`),
          url: val(`page-url-${index}`),
          disabled: checked(`page-disabled-${index}`),
        })).filter((page) => page.name || page.url);
      }

      export function collectRotation() {
        const items = state.config?.kiosk?.rotation || [];
        if (!document.getElementById("rotation-page-0")) return items.map((item) => ({ ...item }));
        return items.map((_, index) => ({ page: Number(val(`rotation-page-${index}`) || 0), duration_seconds: Number(val(`rotation-duration-${index}`) || 3600) }));
      }

      export function collectRules() {
        const items = state.config?.kiosk?.time_rules || [];
        if (!document.getElementById("rule-name-0")) return items.map((item) => ({ ...item, days: [...(item.days || [])] }));
        const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
        return items.map((_, index) => ({
          name: val(`rule-name-${index}`),
          page: Number(val(`rule-page-${index}`) || 0),
          start: val(`rule-start-${index}`),
          end: val(`rule-end-${index}`),
          days: days.filter((day) => checked(`rule-day-${index}-${day}`)),
          disabled: checked(`rule-disabled-${index}`),
        }));
      }

      export function normalizePages(pages, urls) {
        if (Array.isArray(pages) && pages.length) return pages.map((p, i) => ({
          ...p,
          page_id: p.page_id || `page_${i + 1}`,
          name: p.name || `Page ${i + 1}`,
          url: p.url || "",
          source_type: p.source_type || (String(p.url || "").includes(":8123") ? "home_assistant" : "url"),
          display_mode: p.display_mode || "duration",
          duration_seconds: Number(p.duration_seconds || 3600),
          schedule: { start: p.schedule?.start || "08:00", end: p.schedule?.end || "18:00", days: [...(p.schedule?.days || [])] },
          trigger: { topic: p.trigger?.topic || "", payload: p.trigger?.payload || "ON" },
          display_options: {
            power_off_after: (p.display_mode || "duration") === "schedule"
              ? p.display_options?.power_off_after !== false
              : !!p.display_options?.power_off_after,
            screensaver: !!p.display_options?.screensaver,
            brightness: Number(p.display_options?.brightness ?? 100),
          },
          disabled: !!p.disabled,
        }));
        return (urls || []).map((url, i) => ({ page_id: `page_${i + 1}`, name: `Page ${i + 1}`, url, source_type: String(url).includes(":8123") ? "home_assistant" : "url", display_mode: "duration", duration_seconds: 3600, schedule: { start: "08:00", end: "18:00", days: [] }, trigger: { topic: "", payload: "ON" }, display_options: { brightness: 100 }, disabled: false }));
      }

      export function lines(id) {
        return val(id).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      }

      export function commandTopic() {
        const base = String(val("mqtt-base-topic") || state.config?.mqtt?.base_topic || "kioskmate").replace(/^\/+|\/+$/g, "");
        const node = String(val("mqtt-node") || state.config?.mqtt?.node || "kioskmate").replace(/^\/+|\/+$/g, "");
        return `${base}/${node}/command`;
      }

      export function browserPresetOptions() {
        return [
          ["chromium", t("chromium")],
          ["chromium-lite", t("chromiumLite")],
          ["firefox", t("firefox")],
          ["webkit-cog", t("webkitCog")],
          ["epiphany", t("epiphany")],
          ["midori", t("midori")],
          ["custom", t("custom")],
        ];
      }

      export function objectEntries(obj) {
        return Object.entries(obj || {}).map(([key, value]) => [key.replaceAll("_", " "), formatValue(value)]);
      }

      // Chromium CPU is summed over all cores (171 % on a Pi 4 = 43 % of the
      // board). Shown as a share of the whole device plus the cores in use.
      export function cpuCores() {
        return Number(state.hardware?.system?.processor_count || 0);
      }

      export function cpuShareValue(percent) {
        const cores = cpuCores();
        const value = Number(percent);
        if (percent === null || percent === undefined || !Number.isFinite(value)) return null;
        return Math.round(cores ? value / cores : value);
      }

      export function cpuShare(percent) {
        return formatValue(cpuShareValue(percent), " %");
      }

      // Browser load per process role, so a busy page renderer (software
      // video decoding) can be told apart from the GPU process.
      export function processSplit(groups) {
        const list = (groups || []).filter((group) => group && group.name);
        if (!list.length) return "";
        return `${t("processSplit")}: ${list.map((group) => `${t(`processGroup_${group.name}`)} ${cpuShare(group.cpu_percent)} (${formatValue(group.mb, " MB")})`).join(" · ")}`;
      }

      export function cpuCoresUsed(percent) {
        const cores = cpuCores();
        const value = Number(percent);
        if (!cores || !Number.isFinite(value)) return t("cpuCoresHint");
        return `${formatValue(value / 100)} / ${cores} ${t("cpuCoresUnit")}`;
      }

      // A weak supply throttles the board and drops USB devices (touch!), and
      // is otherwise only visible in dmesg.
      export function powerBanner() {
        const power = state.hardware?.system?.power;
        if (!power) return "";
        if (power.undervoltage_now) return stateBanner("bad", t("undervoltageNow"), t("undervoltageHint"));
        if (power.undervoltage_since_boot) return stateBanner("warn", t("undervoltageSinceBoot"), t("undervoltageHint"));
        return "";
      }

      function powerText(power) {
        if (!power) return "-";
        if (power.undervoltage_now) return t("undervoltageNow");
        if (power.undervoltage_since_boot) return t("undervoltageSinceBoot");
        return t("powerOk");
      }

      function hardwareValue(key, value) {
        switch (key) {
          case "disk_usage":
            return value ? `${formatValue(value.used_gb)} / ${formatValue(value.total_gb, " GB")} (${formatValue(value.percent, " %")})` : "-";
          case "power":
            return powerText(value);
          case "touch_devices":
            return Array.isArray(value) && value.length ? value.join(", ") : t("noTouchDevice");
          case "uptime_minutes":
            if (value == null) return "-";
            return Number(value) < 1440 ? `${formatValue(Number(value) / 60)} h` : `${formatValue(Number(value) / 1440)} ${t("days")}`;
          case "memory_size_gib":
            return formatValue(value, " GiB");
          case "processor_cores_percent":
            return Array.isArray(value) && value.length ? value.map((item) => formatValue(item, " %")).join(" · ") : "-";
          case "touch_devices_missing":
            return Array.isArray(value) ? value.join(", ") : "-";
          case "touch_last_seen":
            return value ? new Date(value).toLocaleString(state.lang || undefined) : "-";
          case "memory_usage_percent":
          case "processor_usage_percent":
          case "battery_level":
            return formatValue(value, " %");
          case "processor_temperature_c":
            return formatValue(value, " °C");
          default:
            return formatValue(value);
        }
      }

      // Hardware tables: translated labels and readable values instead of raw
      // snake_case keys and JSON.
      export function hardwareEntries(obj) {
        return Object.entries(obj || {}).map(([key, value]) => {
          const label = t(`hw_${key}`);
          return [label === `hw_${key}` ? key.replaceAll("_", " ") : label, hardwareValue(key, value)];
        });
      }

      export function metric(title, value, hint = "") {
        return `<div class="metric"><span class="muted">${esc(title)}</span><strong>${esc(value)}</strong><span class="hint">${esc(hint)}</span></div>`;
      }

      export function statusTile(title, value, stateClass = "", meta = "", iconName = "") {
        return `<div class="status-tile ${esc(stateClass)}${iconName ? " has-icon" : ""}">${iconName ? `<i class="status-icon" aria-hidden="true">${icon(iconName, 18)}</i>` : ""}<span>${esc(title)}</span><strong>${esc(value)}</strong><small>${esc(meta)}</small></div>`;
      }

	  export function renderTelemetryChart(samples) {
		const points = (samples || []).slice(-48);
		if (!points.length) return `<div class="telemetry-empty">${esc(t("telemetryCollecting"))}</div>`;
		const cpuMax = Math.max(1, ...points.map((item) => Number(item.cpu_percent || 0)));
		const rssMax = Math.max(1, ...points.map((item) => Number(item.rss_mb || 0)));
		return `<div class="telemetry-chart" role="img" aria-label="${esc(t("runtimeTelemetry"))}">${points.map((item) => {
		  const level = Math.max(4, Math.round(Math.max(Number(item.cpu_percent || 0) / cpuMax, Number(item.rss_mb || 0) / rssMax) * 100));
		  return `<i data-height="${level}" title="${esc(`${formatDate(item.at)} · ${cpuShare(item.cpu_percent)} CPU · ${formatValue(item.rss_mb, " MB")}`)}"></i>`;
		}).join("")}</div>`;
	  }

	  // Averages of the split fields over the kept samples, plus the
	  // per-version comparison that survives updates.
	  export function renderTelemetrySplit(history) {
		const samples = (history?.samples || []).filter((item) => item.pages_cpu != null || item.core_mb != null || item.memory_percent != null);
		const average = (key) => {
		  const values = samples.map((item) => Number(item[key])).filter((value) => Number.isFinite(value) && value > 0);
		  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
		};
		const versions = history?.versions || [];
		const pages = history?.pages || [];
		if (!samples.length && !versions.length && !pages.length) return "";
		const tiles = samples.length ? `<div class="telemetry-panel">
		  ${statusTile(t("averagePagesCpu"), cpuShare(average("pages_cpu")), Number(cpuShareValue(average("pages_cpu")) || 0) >= 40 ? "warn" : "", t("averagePagesCpuHint"))}
		  ${statusTile(t("averageCoreMemory"), formatValue(average("core_mb"), " MB"), "", `${cpuShare(average("core_cpu"))} CPU`)}
		  ${statusTile(t("averageSystemMemory"), formatValue(average("memory_percent"), " %"), Number(average("memory_percent") || 0) >= 85 ? "warn" : "", "")}
		  ${statusTile(t("averageTemperature"), formatValue(average("temperature_c"), " °C"), Number(average("temperature_c") || 0) >= 75 ? "warn" : "", "")}
		</div>` : "";
		const rows = versions.slice().reverse().map((item) => [
		  item.gpu_mode ? `${item.version} · ${t("gpuShort")} ${item.gpu_mode}` : item.version,
		  `${shortDay(item.since)} – ${shortDay(item.until)}`,
		  cpuShare(item.cpu_average),
		  cpuShare(item.pages_cpu_average),
		  formatValue(item.rss_average_mb, " MB"),
		  item.memory_average ? formatValue(item.memory_average, " %") : "-",
		]);
		const comparison = versions.length ? `<div class="body"><h4>${esc(t("versionComparison"))}</h4><p class="hint">${esc(t("versionComparisonHint"))}</p>${table([t("versionColumn"), t("periodColumn"), t("browserCpuColumn"), t("pagesCpuColumn"), t("browserMemoryColumn"), t("systemMemoryColumn")], rows)}</div>` : "";
		return `<div class="telemetry-split">${tiles ? `<div class="body"><h4>${esc(t("telemetrySplit"))}</h4>${tiles}</div>` : ""}${renderPageCpu(pages)}${comparison}</div>`;
	  }

	  // CPU per page: which page costs the most while it is on screen.
	  export function renderPageCpu(pages) {
		if (!pages?.length) return "";
		const seconds = Number(state.config?.watchdog?.check_interval || 15e9) / 1e9 || 15;
		const max = Math.max(1, ...pages.map((item) => Number(item.pages_cpu_average || 0)));
		const rows = pages.map((item) => {
		  const share = Number(cpuShareValue(item.pages_cpu_average) || 0);
		  const width = Math.max(2, Math.round(Number(item.pages_cpu_average || 0) / max * 100));
		  return `<tr class="${share >= 40 ? "warn" : ""}"><td>${esc(item.name || item.page_id)}</td><td><span class="page-cpu-bar" aria-hidden="true"><i data-width="${width}"></i></span> ${esc(cpuShare(item.pages_cpu_average))}${share >= 40 ? ` <span class="tag warn">${esc(t("pageCpuHigh"))}</span>` : ""}</td><td>${esc(cpuShare(item.cpu_average))}</td><td>${esc(formatValue(item.rss_average_mb, " MB"))}</td><td>${esc(measuredFor(item.samples * seconds))}</td></tr>`;
		}).join("");
		return `<div class="body page-cpu"><h4>${esc(t("pageCpuTitle"))}</h4><p class="hint">${esc(t("pageCpuHint"))}</p><div class="table-wrap"><table><thead><tr><th>${esc(t("pageColumn"))}</th><th>${esc(t("pagesCpuColumn"))}</th><th>${esc(t("browserCpuColumn"))}</th><th>${esc(t("browserMemoryColumn"))}</th><th>${esc(t("measuredColumn"))}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
	  }

	  function measuredFor(seconds) {
		const minutes = Math.round(seconds / 60);
		if (minutes < 60) return `${minutes} min`;
		const hours = minutes / 60;
		return hours < 48 ? `${formatValue(Math.round(hours * 10) / 10)} h` : `${Math.round(hours / 24)} ${t("daysShort")}`;
	  }

	  function shortDay(value) {
		const date = new Date(value);
		return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString(state.lang || undefined, { day: "numeric", month: "numeric" });
	  }

      export function stateBanner(tone, title, message, action = "") {
        return `<section class="state-banner ${esc(tone)}" role="status">
          <div class="state-indicator" aria-hidden="true">${icon(tone === "ok" ? "check" : tone === "bad" || tone === "warn" ? "warn" : "info", 18)}</div>
          <div><strong>${esc(title)}</strong><span>${esc(message)}</span></div>
          ${action ? `<div class="actions">${action}</div>` : ""}
        </section>`;
      }

      export function readinessItem(label, ready, detail) {
        return `<div class="readiness-item ${ready ? "ok" : "warn"}">
          <span class="readiness-mark" aria-hidden="true">${ready ? "✓" : "!"}</span>
          <div><strong>${esc(label)}</strong><span>${esc(detail)}</span></div>
        </div>`;
      }

      export function healthRow(title, value, stateClass = "") {
        return `<div class="health-row"><span>${esc(title)}</span><strong class="status-text ${esc(stateClass)}">${esc(value)}</strong></div>`;
      }

      export function kvTable(rows) {
        return table(["", ""], rows.map(([a, b]) => [a, formatValue(b)]));
      }

      function table(headers, rows, raw = false) {
        const head = headers.some(Boolean) ? `<thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>` : "";
        return `<div class="table-wrap"><table>${head}<tbody>${rows
          .map((row) => `<tr>${row.map((cell) => `<td>${raw ? cell : esc(cell)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table></div>`;
      }

      export function unsupportedControl(label) {
        return `<div class="unsupported-control"><label>${esc(label)}</label><span>${esc(t("notSupportedOnDevice"))}</span></div>`;
      }

      export const LOCAL_SOURCES = ["clock", "weather", "countdown", "news", "camera", "slideshow", "immich", "html"];

      export function isLocalSource(type) {
        return LOCAL_SOURCES.includes(type);
      }

      // Icon badge for a page source. The text mark stays as a tooltip, the
      // label next to it names the source for screen readers.
      const SOURCE_ICONS = { home_assistant: "home", clock: "clock", slideshow: "image", html: "code", weather: "weather", countdown: "hourglass", news: "rss", camera: "camera", immich: "images" };
      export function sourceBadge(type, size = 18) {
        const known = SOURCE_ICONS[type] ? type : "url";
        return `<span class="source-mark src-${esc(known)}" title="${esc(sourceLabel(type))}">${icon(SOURCE_ICONS[type] || "globe", size)}</span>`;
      }

      export function sourceLabel(type) {
        return t({ home_assistant: "homeAssistantDashboard", clock: "sourceClock", slideshow: "sourceSlideshow", html: "sourceHtml", weather: "sourceWeather", countdown: "sourceCountdown", news: "sourceNews", camera: "sourceCamera", immich: "sourceImmich" }[type] || "webAddress");
      }

      export function textarea(id, label, value = "") {
        return `<div><label for="${esc(id)}">${esc(label)}</label><textarea id="${esc(id)}">${esc(value)}</textarea></div>`;
      }

      export function button(labelKey, action, cls = "") {
		return KioskMateUI.button(labelKey, action, cls, t);
      }

      // Go durations ("10m0s", "2ms", "1h30m0s") as "10 min", "2 ms", "1 h 30 min".
      export function humanizeGoDuration(value) {
        const text = String(value || "").trim();
        if (/^\d+(\.\d+)?(ms|µs|us|ns)$/.test(text)) return text.replace(/(\d)(ms|µs|us|ns)$/, "$1 $2");
        const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?$/.exec(text);
        if (!match || !text) return text;
        const [, hours, minutes, seconds] = match;
        const parts = [];
        if (Number(hours)) parts.push(`${hours} h`);
        if (Number(minutes)) parts.push(`${minutes} min`);
        if (Number(seconds) && !Number(hours)) parts.push(`${Math.round(Number(seconds))} s`);
        return parts.join(" ") || "0 s";
      }

      // Status messages from the browser supervisor are English and terse;
      // the known ones get a readable translation, anything else stays as is.
      const MESSAGE_PATTERNS = [
        [/^browser exited after (\S+) without error$/, "msgBrowserExitedClean"],
        [/^browser exited after (\S+): (.+)$/, "msgBrowserExited"],
        [/^restart scheduled after (\S+)$/, "msgRestartScheduled"],
        [/^browser stopped normally$/, "msgBrowserStopped"],
        [/^page control connected$/, "msgPageControlConnected"],
        [/^browser process started; connecting page control$/, "msgBrowserStarting"],
        [/^kiosk page stopped responding$/, "msgPageNotResponding"],
        [/^automatic recovery budget exhausted$/, "msgRecoveryExhausted"],
        [/^Chromium control disconnected$/, "msgControlDisconnected"],
        [/^no supported browser found$/, "msgNoBrowser"],
        [/^browser start failed$/, "msgBrowserStartFailed"],
        [/^browser is not running$/, "msgBrowserNotRunning"],
        [/^rss (\d+)MB > (\d+)MB$/, "msgMemoryLimit"],
        [/^cpu ([\d.]+)% > ([\d.]+)%$/, "msgCPULimit"],
        [/Missing X server/i, "msgMissingXServer"],
        [/^display power control unsupported: install wlopm/, "msgDisplayPowerWlopm"],
        [/^display power control unsupported$/, "msgDisplayPowerUnsupported"],
        [/^brightness control unsupported$/, "msgBrightnessUnsupported"],
        [/^too many attempts$/, "msgTooManyAttempts"],
        [/^invalid credentials$/, "msgInvalidCredentials"],
        [/^invalid current password$/, "msgInvalidCurrentPassword"],
        [/^password required$/, "msgPasswordRequired"],
        [/^page index out of range$/, "msgPageIndexOutOfRange"],
        [/^mqtt service unavailable$/, "msgMQTTUnavailable"],
        [/^the running Chromium session is not connected to DevTools$/, "msgNoDevTools"],
        [/^only http and https URLs can be (checked|rendered)$/, "msgOnlyHTTP"],
        [/^request body too large/, "msgBodyTooLarge"],
        [/^Failed to fetch$|^NetworkError|^Load failed$/, "msgNetwork"],
        [/x509: certificate signed by unknown authority/, "msgTLSUnknownCA"],
        [/x509: certificate is valid for/, "msgTLSWrongName"],
        [/x509: certificate has expired/, "msgTLSExpired"],
        [/tls: first record does not look like a TLS handshake/, "msgTLSPlainServer"],
        [/connect: connection refused/, "msgConnectionRefused"],
        [/no such host/, "msgNoSuchHost"],
        [/i\/o timeout|context deadline exceeded/, "msgTimeout"],
        [/not authori[sz]ed|bad user ?name or password/i, "msgBrokerAuth"],
      ];

      // Workflow and job results list failures as "2 display: <message>";
      // each part is translated on its own.
      export function humanizeMessages(message) {
        const text = String(message || "");
        const parts = text.split(/;\s+/);
        return parts.map((part) => {
          const match = /^(\d+) ([a-z_]+): (.+)$/.exec(part);
          return match ? `${match[1]} ${match[2]}: ${humanizeMessage(match[3])}` : humanizeMessage(part);
        }).join("; ");
      }
      setMessageFilter(humanizeMessages);

      export function humanizeMessage(message) {
        const text = String(message || "").trim();
        for (const [pattern, key] of MESSAGE_PATTERNS) {
          const match = pattern.exec(text);
          if (!match) continue;
          return t(key).replace("{1}", humanizeGoDuration(match[1] || "")).replace("{2}", match[2] || "").replace("{raw}", text);
        }
        return text;
      }
