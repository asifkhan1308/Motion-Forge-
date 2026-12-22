/*
 * MF.host is the one surface studios use to reach After Effects, the
 * filesystem and the host theme. It picks a backend at load time:
 *
 *   ae-cep   inside After Effects' CEP runtime  (panel/js/backends/cep.js)
 *   preview  in a normal browser for UI preview (panel/js/backends/preview.js)
 *   ae-uxp   reserved for the UXP port          (added in step 2)
 *
 * The studios never name CSInterface, __adobe_cep__, cep.fs, cep_node or
 * SystemPath. Everything host-specific is behind MF.host.*.
 *
 * MF.host.call(fn, args) returns a Promise that resolves with the host's
 * `data` or rejects with an Error carrying a plain-language reason.
 */
(function (MF) {
  "use strict";

  var HOST_VERSION = "0.2.1";

  var backend = (MF.backends && MF.backends.uxp && MF.backends.uxp()) ||
                (MF.backends && MF.backends.cep && MF.backends.cep()) ||
                (MF.backends && MF.backends.preview && MF.backends.preview()) ||
                null;

  function unavailable() {
    return Promise.reject(new Error("No MotionForge backend loaded."));
  }

  if (!backend) {
    backend = {
      kind: "none",
      callProject: unavailable,
      theme: { read: function () { return null; }, onChange: function () { return function () {}; } },
      fs: {
        userDataFile: function () { return null; },
        saveDialog: function () { return Promise.resolve({ saved: false, reason: "no backend" }); },
        openDialog: function () { return Promise.resolve(null); }
      }
    };
  }

  function handshake() {
    return backend.callProject("mfPing").then(function (d) {
      if (d.version !== HOST_VERSION) {
        return "MotionForge's panel (" + HOST_VERSION + ") and host script (" + d.version + ") are out of step. Reinstall MotionForge.";
      }
      return null;
    }, function (e) { return e.message; });
  }

  MF.host = {
    kind: backend.kind,                     /* "ae-cep" | "ae-uxp" | "preview" | "none" */
    version: HOST_VERSION,
    call: backend.callProject,              /* raw RPC, used by the studios */
    handshake: handshake,
    theme: backend.theme,                   /* { read(), onChange(fn) -> unsubscribe } */
    fs: backend.fs,                         /* { userDataFile(name), saveDialog(opts), openDialog(opts) } */
    net: backend.net || { postForm: function () { return Promise.resolve({ status: 0, body: null }); } },
    openURL: backend.openURL || function () {}
  };
})(window.MF);
