// Caller voice + auto-call settings, shared by the setup screen and the
// in-game menu. Changes save immediately (device-level settings.js).

import { el } from "./render.js";
import { t, getLanguage } from "../i18n.js";
import * as Settings from "../settings.js";
import * as Speech from "../speech.js";

export function settingsPanel(app) {
  const s = Settings.get();
  const lang = getLanguage();

  if (!Speech.supported()) {
    return el("section", { class: "card" }, [el("h2", { text: t("voiceTitle") }), el("p", { class: "muted", text: t("voiceUnsupported") }), autoSection(app, s)]);
  }

  const voices = Speech.voicesFor(lang);
  const voiceSelect = el(
    "select",
    { onchange: (e) => Settings.setVoice(lang, e.target.value) },
    [
      el("option", { value: "", text: t("voiceAuto") }),
      ...voices.map((v) =>
        el("option", { value: v.voiceURI, text: `${v.name} (${v.lang})`, selected: v.voiceURI === s.voiceURI[lang] })
      ),
    ]
  );

  const rateValue = el("span", { class: "range-value", text: `${s.rate.toFixed(2)}×` });

  return el("div", { class: "settings-panel" }, [
    el("section", { class: "card" }, [
      el("h2", { text: t("voiceTitle") }),
      el("label", { class: "check-row" }, [
        el("input", {
          type: "checkbox",
          checked: s.voiceEnabled,
          onchange: (e) => {
            Settings.update({ voiceEnabled: e.target.checked });
            app.rerender();
          },
        }),
        el("span", { text: t("voiceEnabled") }),
      ]),
      s.voiceEnabled &&
        el("div", { class: "field" }, [el("label", { text: t("voicePick") }), voiceSelect]),
      s.voiceEnabled &&
        el("div", { class: "field" }, [
          el("label", { text: t("voiceRate") }),
          el("div", { class: "range-row" }, [
            el("input", {
              type: "range",
              min: "0.6",
              max: "1.3",
              step: "0.05",
              value: String(s.rate),
              oninput: (e) => {
                Settings.update({ rate: Number(e.target.value) });
                rateValue.textContent = `${Number(e.target.value).toFixed(2)}×`;
              },
            }),
            rateValue,
          ]),
        ]),
      el("label", { class: "check-row" }, [
        el("input", {
          type: "checkbox",
          checked: s.nicknames,
          onchange: (e) => {
            Settings.update({ nicknames: e.target.checked });
            app.rerender();
          },
        }),
        el("span", {}, [t("nicknames"), " ", el("small", { class: "muted", text: `(${t("nicknamesNote")})` })]),
      ]),
      s.voiceEnabled && el("button", { class: "secondary", type: "button", text: t("testVoice"), onclick: () => app.testVoice() }),
      el("p", { class: "muted small", text: t("voiceTip") }),
    ]),
    autoSection(app, s),
  ]);
}

function autoSection(app, s) {
  return el("section", { class: "card" }, [
    el("h2", { text: t("autoTitle") }),
    el("div", { class: "field inline" }, [
      el("label", { text: t("autoInterval") }),
      el("div", { class: "stepper" }, [
        el("button", { class: "secondary", type: "button", text: "−", onclick: () => app.changeAutoInterval(-1) }),
        el("span", { class: "stepper-value", text: t("seconds", { n: s.autoInterval }) }),
        el("button", { class: "secondary", type: "button", text: "+", onclick: () => app.changeAutoInterval(1) }),
      ]),
    ]),
  ]);
}
