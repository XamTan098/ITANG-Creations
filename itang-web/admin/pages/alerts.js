// Tells the team about a new order: a sound, a pop-up from the computer, a message on the
// page and the title of the tab. It works while this site is open in any tab, also when
// another tab or program is in front. The choices are kept on each device.
import { dayText, pesos } from "./common.js";

export const alerts = (() => {
  const $ = id => document.getElementById(id);
  const read = name => { try { return localStorage.getItem("itang-" + name); } catch { return null; } };
  const keep = (name, value) => { try { localStorage.setItem("itang-" + name, value); } catch {} };
  const canPop = "Notification" in window;
  let soundOn = read("sound") !== "off", popOn = read("pop-up") !== "off";
  let audio, known, unseen = [], waiting = 0, open = false, show = () => {};

  // Browsers allow sound only after someone pressed something on the page
  const unlock = () => {
    try { audio ||= new AudioContext(); audio.resume(); } catch {}
    $("sound-locked").hidden = true;
  };
  addEventListener("click", unlock);
  addEventListener("keydown", unlock);

  // Two bell tones, played twice
  const ring = () => {
    if (!audio) return;
    audio.resume();
    [[880, 0], [659, .22], [880, .8], [659, 1.02]].forEach(([tone, at]) => {
      const start = audio.currentTime + .05 + at, wave = audio.createOscillator(), volume = audio.createGain();
      wave.frequency.value = tone;
      volume.gain.setValueAtTime(.0001, start);
      volume.gain.exponentialRampToValueAtTime(.4, start + .015);
      volume.gain.exponentialRampToValueAtTime(.0001, start + .5);
      wave.connect(volume).connect(audio.destination);
      wave.start(start);
      wave.stop(start + .55);
    });
  };
  // Some phones have pop-ups only for installed apps and refuse here
  const pop = (title, body, press, tag) => {
    try {
      const n = new Notification(title, { body, tag, icon: "images/logo.png" });
      n.onclick = () => { window.focus(); press(); n.close(); };
      return true;
    } catch { return false; }
  };
  const allowed = () => canPop && popOn && Notification.permission === "granted";

  const refresh = () => {
    const n = unseen.length;
    document.title = !open ? "ITANG admin" : n ? `New order (${n}) | ITANG admin` : waiting ? `(${waiting}) ITANG admin` : "ITANG admin";
    $("new-alert").hidden = !n;
    const text = n === 1 ? `New order from ${unseen[0].name}, ${pesos(unseen[0].total + unseen[0].fee)}.` : `${n} new orders.`;
    if (n && $("new-alert").firstElementChild.textContent !== text) {
      $("new-alert").firstElementChild.textContent = text;
      $("see-new").textContent = n === 1 ? "See the order" : "See them";
    }
    $("alert-ask").hidden = !canPop || Notification.permission !== "default" || !popOn || read("asked") === "yes";
    $("sound-locked").hidden = !open || !soundOn || Boolean(audio) || navigator.userActivation?.hasBeenActive !== false;
    $("set-sound").checked = soundOn;
    $("set-pop").checked = allowed();
    $("set-pop").disabled = !canPop;
  };
  const see = () => { const them = unseen; unseen = []; refresh(); if (them.length) show(them); };
  const close = () => { unseen = []; refresh(); };
  $("see-new").addEventListener("click", see);
  $("close-new").addEventListener("click", close);

  const askPop = async () => {
    popOn = true;
    keep("pop-up", "on");
    const answer = canPop ? await Notification.requestPermission() : "denied";
    keep("asked", "yes");
    refresh();
    return answer === "granted";
  };
  const BLOCKED = "This browser blocks pop-ups from this site. Allow notifications for it in the browser's site settings, then try again. The sound still works.";
  $("ask-yes").addEventListener("click", async () => {
    if (!await askPop()) { $("alert-status").textContent = BLOCKED; location.hash = "settings"; }
  });
  $("ask-no").addEventListener("click", () => { keep("asked", "yes"); refresh(); });

  $("set-sound").addEventListener("change", e => {
    soundOn = e.target.checked;
    keep("sound", soundOn ? "on" : "off");
    $("alert-status").textContent = "";
    refresh();
  });
  $("set-pop").addEventListener("change", async e => {
    $("alert-status").textContent = "";
    if (e.target.checked) { if (!await askPop()) $("alert-status").textContent = BLOCKED; }
    else { popOn = false; keep("pop-up", "off"); refresh(); }
  });
  $("try-alert").addEventListener("click", () => {
    if (soundOn) ring();
    const popped = allowed() && pop("Alerts are on", "Each new order shows up like this.", () => {}, "alerts");
    $("alert-status").textContent = !soundOn && !allowed() ? "Both are off, so only this page shows a new order."
      : allowed() && !popped ? "This device can't show pop-ups. Keep this page in front, and it plays the sound."
      : `You should now ${[soundOn && "hear a bell", popped && "see a pop-up"].filter(Boolean).join(" and ")}.`;
  });

  return {
    onSee: run => { show = run; },
    // Gets the new orders of customers each time the page looks for news
    check: orders => {
      open = true;
      waiting = orders.length;
      const fresh = known ? orders.filter(o => !known.has(o.key)) : [];
      known = new Set([...(known || []), ...orders.map(o => o.key)]);
      // An order that someone already confirmed needs no message
      unseen = [...unseen.map(o => orders.find(x => x.key === o.key)).filter(Boolean), ...fresh];
      refresh();
      if (!fresh.length) return;
      if (soundOn) ring();
      if (allowed() && !(document.visibilityState === "visible" && document.hasFocus()))
        fresh.slice(0, 3).forEach(o => pop("New order", `${o.name}, ${o.jars} ${o.jars === 1 ? "jar" : "jars"}, ${pesos(o.total + o.fee)}. ${o.outside ? `Delivery to ${o.province || "outside the city"}` : o.way === "Delivery" ? "Delivery in Butuan City" : `Pick-up on ${dayText(o.day)}`}.`, see, o.key));
    },
    stop: () => {
      // Nobody hears of new orders while signed out, so the tab says it
      const was = open;
      open = false;
      unseen = [];
      refresh();
      if (was) document.title = "Signed out | ITANG admin";
    },
    refresh
  };
})();
