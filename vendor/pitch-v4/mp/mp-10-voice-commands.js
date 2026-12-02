/* mp-10-voice-commands: browser speech recognition (Web Speech API, not MediaPipe: the web MediaPipe build has no speech task). Default OFF.
   Chrome and Safari send the audio to their own speech service, so turning this on needs 39's yes and the microphone permission.
   Commands: "tethers on", "tethers off", "open", "close", "brighter", "softer". It can never approve, send or publish. Latency is untested. */
(function () {
  var rec, run = false;
  HZ_MP.register({ id: "mp-10-voice-commands", task: null,
    start: function (H) {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { H.err["mp-10-voice-commands"] = "no speech recognition in this browser"; H.emit("module.error", { id: "mp-10-voice-commands" }); return; }
      rec = new SR(); rec.continuous = true; rec.interimResults = false; rec.lang = "en-US"; run = true;
      rec.onresult = function (e) {
        var s = e.results[e.results.length - 1][0].transcript.toLowerCase().trim(), I = window.__ironoj, E = window.HZ_ENERGY, did = "";
        if (/tethers? on|energy on/.test(s)) { if (E) E.set(true); did = "tethers.on"; } else if (/tethers? off|energy off/.test(s)) { if (E) E.set(false); did = "tethers.off"; }
        else if (/\bopen\b/.test(s)) { try { I.setSpread(1); did = "open"; } catch (x) {} } else if (/\bclose\b/.test(s)) { try { I.setSpread(0); did = "close"; } catch (x) {} }
        else if (/bright/.test(s)) { if (E) E.S.glow = Math.min(4, E.S.glow * 1.25); did = "glow.up"; } else if (/soft|dim/.test(s)) { if (E) E.S.glow = Math.max(0.2, E.S.glow * 0.8); did = "glow.down"; }
        H.state.heard = s; if (did) H.emit("voice", { said: s, did: did });
      };
      rec.onend = function () { if (run) { try { rec.start(); } catch (x) {} } };
      rec.onerror = function (e) { if (e.error === "not-allowed" || e.error === "service-not-allowed") { run = false; H.err["mp-10-voice-commands"] = e.error; } };
      try { rec.start(); } catch (x) {}
    },
    stop: function (H) { run = false; try { if (rec) rec.stop(); } catch (x) {} rec = null; H.state.heard = ""; } });
})();
