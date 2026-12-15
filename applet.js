const Applet = imports.ui.applet;
const Mainloop = imports.mainloop;
const PopupMenu = imports.ui.popupMenu;
const Settings = imports.ui.settings;
const Gio = imports.gi.Gio;

const UUID = "pbzin-theme-scheduler@local";

class ThemeSchedulerApplet extends Applet.IconApplet {
    constructor(orientation, panelHeight, instanceId) {
        super(orientation, panelHeight, instanceId);

        this.settings = new Settings.AppletSettings(this, UUID, instanceId);
        this.migrateLegacyTimeSetting("light-time");
        this.migrateLegacyTimeSetting("dark-time");
        this.settings.bind("schedule-enabled", "scheduleEnabled", () => this.onSettingsChanged());
        this.settings.bind("light-time", "lightTime", () => this.onSettingsChanged());
        this.settings.bind("dark-time", "darkTime", () => this.onSettingsChanged());
        this.settings.bind("light-theme", "lightTheme", () => this.onSettingsChanged());
        this.settings.bind("dark-theme", "darkTheme", () => this.onSettingsChanged());

        this.cinnamonSettings = Gio.Settings.new("org.cinnamon.desktop.interface");
        this.cinnamonThemeSettings = Gio.Settings.new("org.cinnamon.theme");
        this.gnomeSettings = Gio.Settings.new("org.gnome.desktop.interface");
        // Cinnamon's Themes panel uses the XApp portal when available.
        const portalSchema = Gio.SettingsSchemaSource.get_default().lookup("org.x.apps.portal", true);
        this.portalSettings = portalSchema && portalSchema.has_key("color-scheme")
            ? Gio.Settings.new("org.x.apps.portal") : null;

        this.menuManager = new PopupMenu.PopupMenuManager(this);
        this.menu = new Applet.AppletPopupMenu(this, orientation);
        this.menuManager.addMenu(this.menu);

        this.statusItem = new PopupMenu.PopupMenuItem("", { reactive: false, focusOnHover: false });
        this.menu.addMenuItem(this.statusItem);
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this.applyNowItem = new PopupMenu.PopupMenuItem("Aplicar tema do horário atual");
        this.applyNowItem.connect("activate", () => this.updateSchedule(true));
        this.menu.addMenuItem(this.applyNowItem);

        this._timerId = 0;
        try {
            this.onSettingsChanged();
        } catch (error) {
            this.settings.finalize();
            throw error;
        }

        this._sleepSignal = 0;
        try {
            this._sleepSignal = Gio.DBus.system.signal_subscribe(
                "org.freedesktop.login1", "org.freedesktop.login1.Manager",
                "PrepareForSleep", "/org/freedesktop/login1", null,
                Gio.DBusSignalFlags.NONE, (_bus, _sender, _path, _iface, _signal, params) => {
                    const [sleeping] = params.deep_unpack();
                    if (sleeping || !this.scheduleEnabled) {
                        return;
                    }
                    // The monotonic timeout pauses during suspend on Linux.
                    global.log(UUID + " retomada em " + new Date().toString());
                    try {
                        this.updateSchedule(true);
                    } finally {
                        this.scheduleNextTransition();
                    }
                });
        } catch (error) {
            global.logError("Agendador de tema: falha ao monitorar a retomada: " + error);
        }
    }

    migrateLegacyTimeSetting(key) {
        const value = this.settings.getValue(key);
        if (!value || typeof value !== "object") {
            return;
        }

        const hour = Number(value.h);
        const minute = Number(value.m);
        const isValid = Number.isInteger(hour) && hour >= 0 && hour <= 23 &&
            Number.isInteger(minute) && minute >= 0 && minute <= 59;
        const migrated = isValid
            ? String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0")
            : this.settings.getDefaultValue(key);
        this.settings.setValue(key, migrated);
    }

    parseTime(time) {
        if (time && typeof time === "object") {
            const hour = Number(time.h);
            const minute = Number(time.m);
            if (Number.isInteger(hour) && hour >= 0 && hour <= 23 &&
                Number.isInteger(minute) && minute >= 0 && minute <= 59) {
                return { h: hour, m: minute };
            }
            return null;
        }

        if (typeof time !== "string") {
            return null;
        }

        const match = /^(\d{1,2}):(\d{1,2})$/.exec(time.trim());
        if (!match) {
            return null;
        }

        const hour = Number(match[1]);
        const minute = Number(match[2]);
        if (hour > 23 || minute > 59) {
            return null;
        }
        return { h: hour, m: minute };
    }

    getMinutes(time) {
        const parsed = this.parseTime(time);
        return parsed ? parsed.h * 60 + parsed.m : null;
    }

    getScheduledMode(now) {
        const current = now.getHours() * 60 + now.getMinutes();
        const darkStart = this.getMinutes(this.darkTime);
        const lightStart = this.getMinutes(this.lightTime);
        if (darkStart === null || lightStart === null) {
            return null;
        }

        // The dark interval normally crosses midnight (for example 19:00–07:00).
        const isDark = darkStart === lightStart || (darkStart > lightStart
            ? current >= darkStart || current < lightStart
            : current >= darkStart && current < lightStart);
        return isDark ? "dark" : "light";
    }

    getSecondsUntilNextTransition(now) {
        const lightTime = this.lightTime || {};
        const darkTime = this.darkTime || {};
        const lightStart = this.getMinutes(lightTime);
        const darkStart = this.getMinutes(darkTime);
        if (lightStart === null || darkStart === null || lightStart === darkStart) {
            return null;
        }

        const today = new Date(now);
        today.setHours(0, 0, 0, 0);
        let nextTransition = null;

        for (let dayOffset = 0; dayOffset <= 1; dayOffset++) {
            const day = new Date(today);
            day.setDate(day.getDate() + dayOffset);
            for (const time of [lightTime, darkTime]) {
                const parsed = this.parseTime(time);
                if (!parsed) {
                    continue;
                }
                const transition = new Date(day);
                transition.setHours(parsed.h, parsed.m, 0, 0);
                if (transition > now && (!nextTransition || transition < nextTransition)) {
                    nextTransition = transition;
                }
            }
        }

        return nextTransition
            ? Math.max(1, Math.ceil((nextTransition.getTime() - now.getTime()) / 1000))
            : null;
    }

    scheduleNextTransition() {
        if (this._timerId) {
            Mainloop.source_remove(this._timerId);
            this._timerId = 0;
        }
        if (!this.scheduleEnabled) {
            return;
        }

        const delay = this.getSecondsUntilNextTransition(new Date());
        if (delay === null) {
            return;
        }

        this._timerId = Mainloop.timeout_add_seconds(delay, () => {
            this._timerId = 0;
            try {
                this.updateSchedule(false);
            } catch (error) {
                global.logError("Agendador de tema: falha ao aplicar a mudança programada: " + error);
            }
            this.scheduleNextTransition();
            return false;
        });
    }

    themeExists(themeName) {
        const GLib = imports.gi.GLib;
        const home = GLib.get_home_dir();
        const paths = [
            home + "/.themes/" + themeName,
            home + "/.local/share/themes/" + themeName,
            "/usr/share/themes/" + themeName,
            "/usr/share/cinnamon/themes/" + themeName
        ];
        return paths.some(path => Gio.File.new_for_path(path).query_exists(null));
    }

    setStringIfDifferent(settings, key, value) {
        if (settings.settings_schema.has_key(key) && settings.get_string(key) !== value) {
            settings.set_string(key, value);
        }
    }

    applyMode(mode) {
        const themeName = mode === "dark" ? this.darkTheme : this.lightTheme;
        if (!themeName || !this.themeExists(themeName)) {
            global.logError("Agendador de tema: o tema '" + themeName + "' não foi encontrado.");
            this.set_applet_tooltip("Tema não encontrado: " + themeName);
            return;
        }

        this.setStringIfDifferent(this.cinnamonSettings, "gtk-theme", themeName);
        this.setStringIfDifferent(this.cinnamonThemeSettings, "name", themeName);
        this.setStringIfDifferent(this.gnomeSettings, "gtk-theme", themeName);
        const scheme = mode === "dark" ? "prefer-dark" : "prefer-light";
        this.setStringIfDifferent(this.gnomeSettings, "color-scheme", scheme);
        if (this.portalSettings) {
            this.setStringIfDifferent(this.portalSettings, "color-scheme", scheme);
        }

        this.currentMode = mode;
        const modeLabel = mode === "dark" ? "Escuro" : "Claro";
        this.set_applet_icon_symbolic_name(mode === "dark"
            ? "weather-clear-night-symbolic" : "weather-clear-symbolic");
        this.set_applet_tooltip("Modo " + modeLabel + " — tema " + themeName);
        this.statusItem.label.set_text("Modo " + modeLabel + " — tema " + themeName);
    }

    updateSchedule(force) {
        if (!this.scheduleEnabled) {
            this.set_applet_icon_symbolic_name("preferences-system-symbolic");
            this.set_applet_tooltip("Troca automática pausada");
            this.statusItem.label.set_text("Troca automática pausada");
            return;
        }

        const mode = this.getScheduledMode(new Date());
        if (mode === null) {
            this.set_applet_icon_symbolic_name("dialog-warning-symbolic");
            this.set_applet_tooltip("Horário inválido — use H:MM ou HH:MM (24 horas)");
            this.statusItem.label.set_text("Horário inválido — use H:MM ou HH:MM");
            return;
        }

        const themeName = mode === "dark" ? this.darkTheme : this.lightTheme;
        const currentGtkTheme = this.cinnamonSettings.get_string("gtk-theme");
        const currentCinnamonTheme = this.cinnamonThemeSettings.get_string("name");
        const expectedScheme = mode === "dark" ? "prefer-dark" : "prefer-light";
        if (force || this.currentMode !== mode || currentGtkTheme !== themeName ||
            currentCinnamonTheme !== themeName ||
            this.gnomeSettings.get_string("color-scheme") !== expectedScheme ||
            (this.portalSettings && this.portalSettings.get_string("color-scheme") !== expectedScheme)) {
            this.applyMode(mode);
        }
    }

    onSettingsChanged() {
        this.updateSchedule(false);
        this.scheduleNextTransition();
    }

    on_applet_clicked() {
        this.menu.toggle();
    }

    on_applet_removed_from_panel() {
        if (this._sleepSignal) {
            Gio.DBus.system.signal_unsubscribe(this._sleepSignal);
            this._sleepSignal = 0;
        }
        if (this._timerId) {
            Mainloop.source_remove(this._timerId);
            this._timerId = 0;
        }
        this.settings.finalize();
    }
}

function main(metadata, orientation, panelHeight, instanceId) {
    return new ThemeSchedulerApplet(orientation, panelHeight, instanceId);
}
