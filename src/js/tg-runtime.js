(function() {
  "use strict";

  var TG_RUNTIME_CONTRACT = Object.freeze({
    allowedStates: ["IDLE", "INTERCEPT", "EVALUATING", "BLOCKED", "PERMITTED", "SEALED"]
  });

  var SYSTEM_LOG_MESSAGES = [
    "[OK] BOUNDARY_SCAN_COMPLETE",
    "[OK] GATE_INTEGRITY_VERIFIED",
    "[PERMIT] DATA_PASSED_THROUGH_GATE",
    "[OK] CHECKSUM_VALIDATED",
    "[WARN] UNCERTAINTY_DETECTED_IN_INTENT_VECTOR",
    "[BLOCK] EXECUTION_HALTED_BY_FAIL_CLOSED",
    "[PERMIT] INTENT_CLEARED_BY_PROTOCOL",
    "[OK] TRACE_CONTINUITY_CONFIRMED",
    "[BLOCK] INTENT_REFUSED_BY_PROTOCOL",
    "[PERMIT] DATA_STREAM_PERMITTED",
    "[OK] AUDIT_BUFFER_FLUSHED",
    "[WARN] LATENCY_THRESHOLD_APPROACH",
    "[OK] DETERMINISTIC_STATE_LOCKED",
    "[BLOCK] EXECUTION_REFUSED_UNCERTAINTY_HIGH",
    "[PERMIT] SAFE_PASSAGE_CONFIRMED"
  ];

  var TrigGuardRuntime = {
    state: "IDLE",
    config: Object.freeze({
      MODE: "BLOCK",
      SEED: 9942,
      LATENCY_MS: 1200,
      EPSILON: 1.5,
      DAMPING: 0.85
    }),
    traceId: null,
    checksum: null,
    stateHistory: Object.freeze([]),
    auditBuffer: [],
    logIndex: 0,

    async init() {
      this.renderState();
      var panelEl = document.getElementById("trace-id-panel");
      if (panelEl) panelEl.textContent = "--";
      var csEl = document.getElementById("runtime-checksum");
      if (csEl) csEl.textContent = "--";

      this.traceId = await this.generateTraceId(this.config.SEED);
      this.checksum = await this.computeChecksum();
      // Do not render trace/checksum until user runs verification (runtime page)
      this.renderState();
      this.injectAuditUI();
      this.pushAudit("[OK] SYSTEM_READY");
      this.pushAudit("[OK] TRACE_ID: " + this.traceId);
      this.pushAudit("[OK] MODE: FAIL_CLOSED");
      this.startTicker();
      this.startSystemLogs();

      console.log(
        "%cTrigGuard Runtime Initialised\n" +
        "%cTRACE_ID: " + this.traceId + "\n" +
        "MODE: " + this.config.MODE + "\n" +
        "SEED: " + this.config.SEED + "\n" +
        "CHECKSUM: " + this.checksum,
        "color:#E0E0E0;font-weight:bold;font-size:12px",
        "color:#A0A0A0;font-size:11px"
      );
    },

    async generateTraceId(seed) {
      var encoder = new TextEncoder();
      var data = encoder.encode(seed.toString());
      var hash = await crypto.subtle.digest("SHA-256", data);
      var hex = Array.from(new Uint8Array(hash))
        .map(function(b) { return b.toString(16).padStart(2, "0"); })
        .join("");
      return "TG-" + hex.substring(0, 8).toUpperCase();
    },

    async computeChecksum() {
      var payload = JSON.stringify({
        seed: this.config.SEED,
        trace: this.traceId,
        history: Array.from(this.stateHistory)
      });
      var encoder = new TextEncoder();
      var data = encoder.encode(payload);
      var hash = await crypto.subtle.digest("SHA-256", data);
      var hex = Array.from(new Uint8Array(hash))
        .map(function(b) { return b.toString(16).padStart(2, "0"); })
        .join("");
      return hex.substring(0, 12).toUpperCase();
    },

    transition: function(nextState) {
      if (TG_RUNTIME_CONTRACT.allowedStates.indexOf(nextState) === -1) {
        throw new Error("ILLEGAL_STATE_TRANSITION");
      }

      var entry = {
        from: this.state,
        to: nextState,
        timestamp: performance.now()
      };

      this.stateHistory = Object.freeze([].concat(
        Array.from(this.stateHistory),
        [Object.freeze(entry)]
      ));
      this.state = nextState;

      this.renderState();
      this.log(nextState);
      this.pushAudit(entry.from + " -> " + entry.to);

      var self = this;
      this.computeChecksum().then(function(cs) {
        self.checksum = cs;
        self.renderChecksum();
      });
    },

    renderTrace: function() {
      var el = document.getElementById("trace-id");
      if (el) el.textContent = this.traceId;
      var panel = document.getElementById("trace-id-panel");
      if (panel) panel.textContent = this.traceId;
    },

    renderState: function() {
      var el = document.getElementById("runtime-state");
      if (el) el.textContent = this.state;
    },

    renderChecksum: function() {
      var el = document.getElementById("runtime-checksum");
      if (el) el.textContent = this.checksum;
    },

    log: function(msg) {
      var log = document.getElementById("audit-log");
      if (!log) return;
      var el = document.createElement("div");
      el.className = "log-entry";
      if (msg.indexOf("BLOCKED") !== -1) {
        el.className += " log-block";
      }
      el.textContent = "[" + this.state + "] " + msg;
      log.prepend(el);
    },

    pushAudit: function(msg) {
      var entry = "[" + Date.now() + "] " + msg;
      this.auditBuffer.push(entry);
      if (this.auditBuffer.length > 100) {
        this.auditBuffer.shift();
      }

      if (!this._heroOwnsStatusBar) {
        var statusText = document.getElementById("status-bar-text");
        if (statusText) {
          var ts = new Date().toISOString().substr(11, 8);
          var parts = msg.split("] ");
          var evType = parts[0] ? (parts[0].charAt(0) === "[" ? parts[0].slice(1) : parts[0]) : "SYS";
          var action = parts[1] || msg;
          statusText.textContent = "[" + ts + "] :: " + evType + " :: " + action;
        }
      }
    },

    injectAuditUI: function() {
      if (document.getElementById("tg-audit-ticker")) {
        var ts = new Date().toISOString().substr(11, 8);
        var statusText = document.getElementById("status-bar-text");
        if (statusText) statusText.textContent = "[" + ts + "] :: OK :: MODE: FAIL_CLOSED";
        return;
      }

      var ticker = document.createElement("div");
      ticker.id = "tg-audit-ticker";
      ticker.innerHTML = '<div class="ticker-track" id="ticker-track"></div>';
      document.body.appendChild(ticker);

      var statusBar = document.createElement("div");
      statusBar.id = "tg-status-bar";
      var ts2 = new Date().toISOString().substr(11, 8);
      statusBar.innerHTML = '<span id="status-bar-text">[' + ts2 + '] :: OK :: MODE: FAIL_CLOSED</span>';
      document.body.appendChild(statusBar);
    },

    startTicker: function() {
      var track = document.getElementById("ticker-track");
      if (!track) return;

      var self = this;
      var fragments = [
        "TRACE_ID: " + this.traceId,
        "MODE: FAIL_CLOSED",
        "LATENCY: 1.2MS",
        "INTERCEPTOR: ENABLED",
        "STATUS: BLOCKED",
        "SEED: " + this.config.SEED,
        "CHECKSUM: " + this.checksum
      ];

      function buildTickerContent() {
        var text = "";
        for (var i = 0; i < fragments.length; i++) {
          text += "[" + fragments[i] + "]   ";
        }
        return text + text;
      }

      track.textContent = buildTickerContent();

      setInterval(function() {
        if (self.auditBuffer.length > 0) {
          var latest = self.auditBuffer[self.auditBuffer.length - 1];
          fragments.push(latest.replace(/^\[\d+\]\s*/, ""));
          if (fragments.length > 12) fragments.shift();
          track.textContent = buildTickerContent();
        }
      }, 3000);
    },

    startSystemLogs: function() {
      var self = this;
      var initialMsg = SYSTEM_LOG_MESSAGES[0];
      self.pushAudit(initialMsg);
      self.logIndex = 1;
      setInterval(function() {
        var msg = SYSTEM_LOG_MESSAGES[self.logIndex % SYSTEM_LOG_MESSAGES.length];
        self.logIndex++;
        self.pushAudit(msg);
      }, 2000);
    },

    seal: function() {
      if (this.state === "SEALED") return;
      this.transition("SEALED");
    }
  };

  var TrigGuardGovernance = {
    async verify() {
      var current = await TrigGuardRuntime.computeChecksum();
      var valid = current === TrigGuardRuntime.checksum;
      console.log(
        "%c[TG] GOVERNANCE VERIFY: " + (valid ? "PASS" : "FAIL"),
        "color:" + (valid ? "#E0E0E0" : "#FF3B30") + ";font-weight:bold"
      );
      return valid;
    }
  };

  window.TrigGuardRuntime = TrigGuardRuntime;
  window.TrigGuardGovernance = TrigGuardGovernance;

  window.TGReplay = function() {
    var history = TrigGuardRuntime.stateHistory;
    if (history.length === 0) {
      console.log("%c[TG] No state history.", "color:#A0A0A0");
      return;
    }
    console.log("%c[TG] REPLAY — " + history.length + " transitions", "color:#E0E0E0;font-weight:bold");
    for (var i = 0; i < history.length; i++) {
      var e = history[i];
      console.log("%c  " + e.from + " -> " + e.to + " @ " + e.timestamp.toFixed(1) + "ms", "color:#A0A0A0");
    }
  };

  window.TGExport = function() {
    var data = {
      runtime: "TrigGuard",
      traceId: TrigGuardRuntime.traceId,
      config: TrigGuardRuntime.config,
      state: TrigGuardRuntime.state,
      checksum: TrigGuardRuntime.checksum,
      stateHistory: Array.from(TrigGuardRuntime.stateHistory),
      exported: new Date().toISOString()
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "TrigGuard_Trace_" + TrigGuardRuntime.traceId + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    console.log("%c[TG] EXPORTED", "color:#E0E0E0");
  };

  window.TGValidate = function() {
    TrigGuardGovernance.verify().then(function(valid) {
      if (valid) {
        console.log("%c[TG] RUNTIME INTEGRITY: VERIFIED", "color:#E0E0E0;font-weight:bold");
      } else {
        console.log("%c[TG] RUNTIME INTEGRITY: COMPROMISED", "color:#FF3B30;font-weight:bold");
      }
    });
  };

  document.addEventListener("DOMContentLoaded", function() {
    TrigGuardRuntime.init();
  });
})();
