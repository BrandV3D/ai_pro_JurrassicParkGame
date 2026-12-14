(() => {
  "use strict";

  const frames = window.PARK_FRAMES;
  if (!Array.isArray(frames) || frames.length === 0) {
    throw new Error("The screenshot archive is missing. Restore assets.js and the original PNG files.");
  }
  const blackArchiveFrames = new Set([148, 161, 173, 183, 186]);
  const archiveFrameIndices = frames.map((_, index) => index).filter((index) => !blackArchiveFrames.has(index));

  const byId = (id) => document.getElementById(id);
  const image = byId("screen-image");
  const playButton = byId("play-button");
  const timeline = byId("timeline");
  let gameStarted = false;
  let frameIndex = 0;
  let archivePosition = 0;
  let archiveLoopEnabled = false;
  let playback = null;
  let autoPlayEnabled = false;
  let tutorialEnabled = false;
  let tutorialTarget = null;
  let integrity = 82;
  let missionPhase = 0;
  let missionStep = 0;
  let heroIndex = 0;
  let clickedControls = 0;
  let routeStep = 0;
  let carFrameIndex = 0;
  let carPlayback = null;
  let cameraFrameIndex = 0;
  let blueTerminalIndex = 0;
  let paddockScan = 0;
  let operationsScan = 0;
  let subnetScan = 0;
  let shiftScore = 0;
  let shiftAlerts = 0;
  let shiftSeconds = 0;
  let incidentMedals = Array(4).fill("");
  let stageStartAlerts = 0;
  let arcadeTimeout = null;
  const arcadeState = { running: false, started: false, accepting: false, sequence: [], inputPosition: 0, round: 1, lives: 3, score: 0, streak: 0, bestStreak: 0, sessionBest: 0 };

  const heroMoments = [
    { frame: 17, caption: "The island at night" },
    { frame: 26, caption: "The paddock perimeter" },
    { frame: 34, caption: "Welcome to the island" },
    { frame: 153, caption: "A storm is moving in" },
    { frame: 350, caption: "Life finds a way" },
    { frame: 352, caption: "A discovery in amber" }
  ];

  const controlStations = [
    { id: "vehicle", name: "TOUR VEHICLE LINK", tag: "VEHICLE 05 · IDLE", frame: 53, button: "OPEN NAVIGATOR", description: "Take control of the tour route.", output: "EASTERN LOOP · READY", kind: "vehicle" },
    { id: "operations", name: "ISLAND OPERATIONS", tag: "OPERATIONS · ONLINE", frame: 76, button: "RUN DIAGNOSTICS", description: "Check island system status.", output: "DIAGNOSTICS · READY", kind: "scan" },
    { id: "power", name: "POWER GRID", tag: "GENERATOR B · 71%", frame: 116, button: "REROUTE BACKUP", description: "Restore power to the fence.", output: "BACKUP FEED · READY", kind: "mission" },
    { id: "camera", name: "CAMERA ARRAY", tag: "CAM 04 · LIVE", frame: 127, button: "CYCLE CAMERA", description: "Cycle the live park feeds.", output: "18 OF 21 · ONLINE", kind: "camera" },
    { id: "map", name: "ISLAND OVERVIEW", tag: "PARK GIS · 04", frame: 146, button: "SCAN SECTOR", description: "Scope the island perimeter.", output: "SECTOR 04 · STANDBY", kind: "scan" },
    { id: "blue-terminal", name: "BLUE SCREEN TERMINAL", tag: "SYSTEM CONSOLE · READY", frame: 170, button: "CYCLE CONSOLE", description: "Inspect the park system console.", output: "ISLAND LINK · STANDBY", kind: "terminal" },
    { id: "gate", name: "FENCE CONTROLS", tag: "EAST GATE · OPEN", frame: 205, button: "SEAL EAST GATE", description: "Close the east perimeter.", output: "GATE MOTOR · STANDBY", kind: "mission" },
    { id: "access", name: "ACCESS CONTROL", tag: "GATE 03 · MANUAL", frame: 213, button: "VERIFY OVERRIDE", description: "Inspect the manual gate switch.", output: "AUTHORIZATION · PENDING", kind: "access" },
    { id: "paddock-panel", name: "PADDOCK SAFETY PANEL", tag: "T-REX PADDOCK · ALERT", frame: 216, button: "ACKNOWLEDGE ALERT", description: "Acknowledge the paddock fence alert.", output: "FENCE ALERT · UNACKNOWLEDGED", kind: "relay" },
    { id: "tracking", name: "TRACKING GRID", tag: "PADDOCK 02 · SCAN", frame: 253, button: "SCAN PADDOCK", description: "Sweep the paddock tracking grid.", output: "MOTION TRACE · STANDBY", kind: "tracking" },
    { id: "network", name: "NETWORK TERMINAL", tag: "LINK · 64%", frame: 305, button: "REBOOT NETWORK", description: "Bring the island link online.", output: "REBOOT · READY", kind: "mission" },
    { id: "park-network", name: "PARK NETWORK MAP", tag: "SUBNET GRID · LIVE", frame: 311, button: "SCAN SUBNET", description: "Scan the park communications grid.", output: "SUBNET 01 · READY", kind: "scan" }
  ];

  const carFrames = [52, 53, 54, 55];
  const cameraFrames = [62, 64, 66, 68, 70, 72];
  const blueTerminalFrames = [168, 169, 170, 171, 172];
  const monitorFrameOffsets = [-1, 0, 1, 0];
  const routeWaypoints = [
    { left: "15.3%", top: "75.8%", name: "East Gate", instruction: "SELECT WAYPOINT 01 · EAST GATE", distance: "ROUTE 00.0 KM" },
    { left: "53.2%", top: "40.3%", name: "Paddock junction", instruction: "SELECT WAYPOINT 02 · PADDOCK JUNCTION", distance: "ROUTE 04.2 KM" },
    { left: "86.3%", top: "17.1%", name: "Visitor Center", instruction: "SELECT WAYPOINT 03 · VISITOR CENTER", distance: "ROUTE 08.7 KM" }
  ];
  const missionStages = [
    {
      category: "INCIDENT 01 · PERIMETER FAILURE",
      title: ["Restore island", "security."],
      description: "A storm has interrupted the perimeter. Reroute backup power, seal the east gate, and restore the island network.",
      steps: ["Reroute backup power", "Seal the east gate", "Restore park network"],
      objective: "Restore perimeter security"
    },
    {
      category: "INCIDENT 02 · PADDOCK MOTION",
      title: ["Find the", "paddock movement."],
      description: "Motion is reported somewhere along the fence. Find the correct live camera, confirm the trace, and contain the paddock.",
      steps: ["Find CAM 07", "Confirm motion trace", "Seal the paddock"],
      objective: "Track and contain paddock movement"
    },
    {
      category: "INCIDENT 03 · TOUR EVACUATION",
      title: ["Bring them", "home safely."],
      description: "The tour vehicle is off the main loop. Guide it through each checkpoint to escort the passengers to safety.",
      steps: routeWaypoints.map((waypoint) => waypoint.name),
      objective: "Guide the tour vehicle to safety"
    },
    {
      category: "INCIDENT 04 · SYSTEMS DEBRIEF",
      title: ["Bring the park", "back online."],
      description: "The guests are safe, but the island network is still unstable. Restore the blue-screen node, run diagnostics, and verify the park subnet.",
      steps: ["Bring the blue console node online", "Run island diagnostics", "Verify the park subnet"],
      objective: "Restore island communications"
    }
  ];
  const frameTime = (filename) => {
    const match = filename.match(/\(Time (\d+)_(\d+)_(\d+);(\d+)\)/);
    if (!match) return "00:00:00";
    return `${match[1].padStart(2, "0")}:${match[2]}:${match[3]}`;
  };

  const frameRange = (first, last, step = 1) => {
    const result = [];
    for (let frame = first; frame <= last; frame += step) result.push(frame);
    return result;
  };

  const primaryTerminals = [
    { id: "control-ops", group: "control-room", name: "CONTROL ROOM · OPERATIONS", description: "Main control room overview", frames: frameRange(61, 72), game: { type: "sequence", title: "RESTORE THE CONTROL BUS", instruction: "Type each relay command in order, or select its matching control.", controls: ["POWER", "FENCE", "COMMS"], commands: ["ops route power", "ops route fence", "ops route comms"], target: [1, 0, 2] } },
    { id: "control-map", group: "control-room", name: "CONTROL ROOM · ISLAND GIS", description: "Park map and operations display", frames: frameRange(74, 86), game: { type: "sequence", title: "SCAN THE GIS SECTORS", instruction: "Type each sector command in order, or select its matching control.", controls: ["SECTOR 01", "SECTOR 02", "SECTOR 03", "SECTOR 04"], commands: ["map scan sector 01", "map scan sector 02", "map scan sector 03", "map scan sector 04"], target: [1, 3, 0] } },
    { id: "control-tracking", group: "control-room", name: "CONTROL ROOM · TRACKING", description: "Paddock and tracking display", frames: frameRange(93, 100), game: { type: "sequence", layout: "grid", title: "FOLLOW THE TRACKING TRACE", instruction: "Type each grid-cell command in order, or select its matching control.", controls: ["CELL 01", "CELL 02", "CELL 03", "CELL 04", "CELL 05", "CELL 06", "CELL 07", "CELL 08", "CELL 09"], commands: ["track cell 01", "track cell 02", "track cell 03", "track cell 04", "track cell 05", "track cell 06", "track cell 07", "track cell 08", "track cell 09"], target: [2, 4, 8] } },
    { id: "nedry-access", group: "nedry", name: "NEDRY TERMINAL 01 · ACCESS", description: "Access and user control screen", frames: frameRange(157, 160), game: { type: "typing", title: "CHECK THE ACCESS LOG", instruction: "Type the two log queries in order. Press Enter after each command.", commands: ["access security", "access security grid"] } },
    { id: "nedry-system", group: "nedry", name: "NEDRY TERMINAL 02 · SYSTEMS", description: "System menu and status screen", frames: frameRange(162, 167), game: { type: "checklist", title: "RUN A SYSTEMS CHECK", instruction: "Type each subsystem check, then type the run command.", controls: ["MAIN", "AUXILIARY", "SECURITY"], commands: ["system check main", "system check auxiliary", "system check security"], submitCommand: "system diagnostics run" } },
    { id: "nedry-security", group: "nedry", name: "NEDRY TERMINAL 03 · SECURITY GRID", description: "Main security grid terminal", frames: frameRange(168, 172), game: { type: "sequence", title: "REVIEW THE SECURITY GRID", instruction: "Type each security-node command in order, or select its matching control.", controls: ["CAM 07", "FENCE 03", "NETWORK 02"], commands: ["security check cam 07", "security check fence 03", "security check network 02"], target: [0, 1, 2] } }
  ];
  const primaryTerminalStates = new Map(primaryTerminals.map((terminal) => [terminal.id, { position: 0, playback: null, loop: false, game: { progress: 0, checks: terminal.game.type === "checklist" ? terminal.game.controls.map(() => false) : [], transcript: [], complete: false } }]));

  const stopPrimaryTerminalPlayback = (terminalId) => {
    const state = primaryTerminalStates.get(terminalId);
    if (!state || state.playback === null) return;
    window.clearInterval(state.playback);
    state.playback = null;
    const button = byId(`primary-terminal-${terminalId}`).querySelector('[data-terminal-action="play"]');
    button.setAttribute("aria-label", `Play ${primaryTerminals.find((terminal) => terminal.id === terminalId).description} timeline`);
    button.querySelector(".terminal-play-symbol").textContent = "▶";
    button.querySelector(".terminal-play-label").textContent = "PLAY";
    button.closest(".primary-terminal-card").classList.remove("terminal-playing");
  };

  const stopAllPrimaryTerminalPlayback = () => {
    primaryTerminals.forEach((terminal) => stopPrimaryTerminalPlayback(terminal.id));
  };

  const updatePrimaryTerminal = (terminal) => {
    const state = primaryTerminalStates.get(terminal.id);
    const frame = terminal.frames[state.position];
    const filename = frames[frame];
    const card = byId(`primary-terminal-${terminal.id}`);
    const screen = card.querySelector(".primary-terminal-image");
    screen.src = `png/${filename}`;
    screen.alt = `${terminal.description} · screenshot ${frame + 1} · ${frameTime(filename)}`;
    card.querySelector("[data-terminal-time]").textContent = frameTime(filename);
    card.querySelector("[data-terminal-counter]").textContent = `${String(state.position + 1).padStart(2, "0")} / ${String(terminal.frames.length).padStart(2, "0")}`;
    card.querySelector(".primary-terminal-timeline").value = String(state.position);
  };

  const setPrimaryTerminalPosition = (terminal, position) => {
    const state = primaryTerminalStates.get(terminal.id);
    stopPrimaryTerminalPlayback(terminal.id);
    state.position = Math.max(0, Math.min(terminal.frames.length - 1, position));
    updatePrimaryTerminal(terminal);
  };

  const getPrimaryTerminalCommand = (terminal, state) => {
    const game = terminal.game;
    if (state.complete) return null;
    if (game.type === "typing") return { command: game.commands[state.progress], action: "submit-command" };
    if (game.type === "sequence") {
      const index = game.target[state.progress];
      return { command: game.commands[index], action: "sequence", index };
    }
    const index = state.checks.findIndex((checked) => !checked);
    return index < 0
      ? { command: game.submitCommand, action: "submit" }
      : { command: game.commands[index], action: "toggle", index };
  };

  const updatePrimaryTerminalGame = (terminal) => {
    const state = primaryTerminalStates.get(terminal.id)?.game;
    if (!state) return;
    const card = byId(`primary-terminal-${terminal.id}`);
    const game = terminal.game;
    card.querySelector(`[data-primary-game-status="${terminal.id}"]`).textContent = state.complete ? "CLEARED" : "READY";
    card.querySelector(`[data-primary-game-progress="${terminal.id}"]`).textContent = game.type === "checklist"
      ? `${state.checks.filter(Boolean).length} / ${state.checks.length} SYSTEMS`
      : `${state.progress} / ${game.type === "typing" ? game.commands.length : game.target.length} INPUTS`;
    const prompt = card.querySelector(`[data-primary-game-prompt="${terminal.id}"]`);
    const next = getPrimaryTerminalCommand(terminal, state);
    prompt.textContent = state.complete ? "CHALLENGE COMPLETE · MODULE SECURE" : `TYPE COMMAND: ${next.command.toUpperCase()}`;
    const output = card.querySelector(`[data-primary-game-output="${terminal.id}"]`);
    output.textContent = state.transcript.length
      ? state.transcript.slice(-6).join("\n")
      : game.type === "typing" ? "ACCESS LOG · READY" : "TERMINAL COMMAND LINK · READY";
    output.scrollTop = output.scrollHeight;

    card.querySelectorAll(`[data-primary-game-terminal="${terminal.id}"]`).forEach((button) => {
      if (button.dataset.primaryGameAction === "reset") return;
      const index = Number(button.dataset.primaryGameIndex);
      const selected = game.type === "checklist" && state.checks[index];
      button.classList.toggle("selected", Boolean(selected));
      button.classList.toggle("sequence-next", game.type === "sequence" && !state.complete && game.target[state.progress] === index);
      if (button.hasAttribute("aria-pressed")) button.setAttribute("aria-pressed", String(Boolean(selected)));
      button.disabled = state.complete;
    });
    const input = card.querySelector(`[data-primary-game-input="${terminal.id}"]`);
    if (input) {
      stopCommandTyping(input);
      input.disabled = state.complete;
      input.value = "";
      input.placeholder = state.complete ? "CHALLENGE COMPLETE" : "Type command and press Enter";
    }
    const autoType = card.querySelector(".auto-type-button");
    if (autoType) autoType.disabled = state.complete;
    card.querySelectorAll(`[data-primary-game-action][data-primary-game-terminal="${terminal.id}"]`).forEach((button) => {
      if (button.dataset.primaryGameAction === "reset") return;
      button.disabled = state.complete;
    });
  };

  const handlePrimaryTerminalGameAction = (terminalId, action, index = -1) => {
    const terminal = primaryTerminals.find((item) => item.id === terminalId);
    const state = primaryTerminalStates.get(terminalId)?.game;
    if (!terminal || !state) return;
    const game = terminal.game;
    const card = byId(`primary-terminal-${terminalId}`);
    const feedback = card.querySelector(`[data-primary-game-feedback="${terminalId}"]`);

    if (action === "reset") {
      state.progress = 0;
      state.checks = game.type === "checklist" ? game.controls.map(() => false) : [];
      state.transcript = [];
      state.complete = false;
      feedback.textContent = "MINI-GAME READY · COMPLETE THE TERMINAL CHALLENGE.";
      updatePrimaryTerminalGame(terminal);
      return;
    }
    if (state.complete) return;

    if (action === "sequence" && game.type === "sequence") {
      if (index !== game.target[state.progress]) {
        state.progress = 0;
        feedback.textContent = "SEQUENCE ERROR · SIGNAL RESET. FOLLOW THE HIGHLIGHTED CONTROL.";
      } else {
        state.progress += 1;
        feedback.textContent = state.progress === game.target.length
          ? "SEQUENCE ACCEPTED · TERMINAL CHALLENGE CLEARED."
          : `SIGNAL LOCKED · ${state.progress} / ${game.target.length}.`;
      }
    } else if (action === "toggle" && game.type === "checklist") {
      state.checks[index] = !state.checks[index];
      feedback.textContent = `${state.checks.filter(Boolean).length} / ${state.checks.length} SYSTEMS SELECTED.`;
    } else if (action === "submit" && game.type === "checklist") {
      if (!state.checks.every(Boolean)) {
        feedback.textContent = "DIAGNOSTIC HELD · SELECT EACH SYSTEM BEFORE RUNNING THE CHECK.";
        return;
      }
      state.progress = game.controls.length;
      feedback.textContent = "SYSTEMS CHECK PASSED · TERMINAL CHALLENGE CLEARED.";
    } else if (action === "submit-command") {
      const input = card.querySelector(`[data-primary-game-input="${terminalId}"]`);
      const command = normalizeCommand(input.value);
      if (!command) {
        feedback.textContent = "COMMAND REQUIRED · TYPE THE DISPLAYED INSTRUCTION.";
        input.focus();
        return;
      }
      state.transcript.push(`> ${command}`);
      const next = getPrimaryTerminalCommand(terminal, state);
      if (command !== normalizeCommand(next.command)) {
        state.transcript.push(game.type === "typing" ? "ACCESS DENIED." : "COMMAND NOT RECOGNIZED.");
        feedback.textContent = game.type === "typing" ? "QUERY NOT RECOGNIZED · ACCESS DENIED." : `COMMAND NOT RECOGNIZED · TRY: ${next.command.toUpperCase()}.`;
        updatePrimaryTerminalGame(terminal);
        input.focus();
        return;
      }
      input.value = "";
      if (game.type === "typing") {
        state.transcript.push("ACCESS LOG ENTRY · RECORDED.");
        state.progress += 1;
        feedback.textContent = state.progress === game.commands.length
          ? "ACCESS REVIEW COMPLETE · TERMINAL CHALLENGE CLEARED."
          : `QUERY ACCEPTED · ${state.progress} / ${game.commands.length}.`;
      } else {
        state.transcript.push("COMMAND ACCEPTED.");
        handlePrimaryTerminalGameAction(terminalId, next.action, next.index);
        return;
      }
    } else {
      return;
    }

    if (state.progress === (game.type === "checklist" ? game.controls.length : game.type === "typing" ? game.commands.length : game.target.length)) {
      state.complete = true;
      addLog(`${terminal.name} mini-game cleared.`, "MODULE CLEAR");
    }
    updatePrimaryTerminalGame(terminal);
  };

  const renderPrimaryTerminals = () => {
    const bank = byId("primary-terminal-bank");
    const groups = [
      { id: "control-room", number: "01", title: "CONTROL ROOM COMPUTERS", description: "Three park-operations displays · chronological captures" },
      { id: "nedry", number: "02", title: "NEDRY’S COMPUTERS", description: "Three security workstations · chronological captures" }
    ];

    groups.forEach((group) => {
      const section = document.createElement("section");
      section.className = `primary-terminal-group terminal-group-${group.id}`;
      section.setAttribute("aria-label", group.title);
      const heading = document.createElement("div");
      heading.className = "primary-terminal-group-heading";
      heading.innerHTML = `<span>${group.number}</span><div><h3>${group.title}</h3><p>${group.description}</p></div><strong>3 TERMINALS</strong>`;
      const grid = document.createElement("div");
      grid.className = "primary-terminal-grid";

      primaryTerminals.filter((terminal) => terminal.group === group.id).forEach((terminal) => {
        const card = document.createElement("article");
        card.className = "primary-terminal-card";
        card.id = `primary-terminal-${terminal.id}`;
        card.dataset.terminal = terminal.id;
        const heading = document.createElement("div");
        heading.className = "primary-terminal-card-heading";
        const title = document.createElement("h4");
        title.textContent = terminal.name;
        const live = document.createElement("span");
        live.className = "primary-terminal-live";
        live.textContent = "TIMELINE";
        heading.append(title, live);

        const screen = document.createElement("div");
        screen.className = "primary-terminal-screen";
        const image = document.createElement("img");
        image.className = "primary-terminal-image";
        image.loading = "lazy";
        screen.append(image);

        const meta = document.createElement("div");
        meta.className = "primary-terminal-meta";
        const time = document.createElement("span");
        time.dataset.terminalTime = "";
        const counter = document.createElement("strong");
        counter.dataset.terminalCounter = "";
        meta.append(time, counter);

        const controls = document.createElement("div");
        controls.className = "primary-terminal-controls";
        const previous = document.createElement("button");
        previous.type = "button";
        previous.className = "terminal-step";
        previous.dataset.terminalAction = "previous";
        previous.setAttribute("aria-label", `Previous ${terminal.description} screenshot`);
        previous.textContent = "‹";
        const play = document.createElement("button");
        play.type = "button";
        play.className = "terminal-play";
        play.dataset.terminalAction = "play";
        play.setAttribute("aria-label", `Play ${terminal.description} timeline`);
        play.innerHTML = '<span class="terminal-play-symbol" aria-hidden="true">▶</span><span class="terminal-play-label">PLAY</span>';
        const next = document.createElement("button");
        next.type = "button";
        next.className = "terminal-step";
        next.dataset.terminalAction = "next";
        next.setAttribute("aria-label", `Next ${terminal.description} screenshot`);
        next.textContent = "›";
        const loop = document.createElement("button");
        loop.type = "button";
        loop.className = "terminal-loop";
        loop.dataset.terminalAction = "loop";
        loop.setAttribute("aria-label", `Enable looping for ${terminal.description}`);
        loop.setAttribute("aria-pressed", "false");
        loop.textContent = "↻";
        controls.append(previous, play, next, loop);

        const timeline = document.createElement("input");
        timeline.className = "primary-terminal-timeline";
        timeline.type = "range";
        timeline.min = "0";
        timeline.max = String(terminal.frames.length - 1);
        timeline.value = "0";
        timeline.dataset.terminalTimeline = terminal.id;
        timeline.setAttribute("aria-label", `Browse ${terminal.description} screenshots chronologically`);

        const miniGame = document.createElement("section");
        miniGame.className = `primary-terminal-game${terminal.game.layout === "grid" ? " terminal-game-grid" : ""}`;
        miniGame.setAttribute("aria-label", `${terminal.name} mini-game`);
        const gameHeading = document.createElement("div");
        gameHeading.className = "primary-terminal-game-heading";
        const gameTitle = document.createElement("strong");
        gameTitle.textContent = terminal.game.title;
        const gameStatus = document.createElement("span");
        gameStatus.dataset.primaryGameStatus = terminal.id;
        gameHeading.append(gameTitle, gameStatus);
        const gameInstruction = document.createElement("p");
        gameInstruction.className = "primary-terminal-game-instruction";
        gameInstruction.textContent = terminal.game.instruction;
        const gamePrompt = document.createElement("p");
        gamePrompt.className = "primary-terminal-game-prompt";
        gamePrompt.dataset.primaryGamePrompt = terminal.id;
        gamePrompt.setAttribute("aria-live", "polite");
        const gameControls = document.createElement("div");
        gameControls.className = "primary-terminal-game-controls";
        if (terminal.game.type === "typing") {
          const output = document.createElement("pre");
          output.className = "primary-terminal-game-output";
          output.dataset.primaryGameOutput = terminal.id;
          output.setAttribute("aria-live", "polite");
          const form = document.createElement("form");
          form.className = "primary-terminal-game-form";
          form.dataset.primaryGameForm = terminal.id;
          const input = document.createElement("input");
          input.type = "text";
          input.autocomplete = "off";
          input.autocapitalize = "off";
          input.spellcheck = false;
          input.dataset.primaryGameInput = terminal.id;
          input.setAttribute("aria-label", `Type the next ${terminal.name} command`);
          const enter = document.createElement("button");
          enter.type = "submit";
          enter.className = "primary-game-control primary-game-submit";
          enter.textContent = "ENTER";
          const autoType = createAutoTypeButton(input, () => {
            const state = primaryTerminalStates.get(terminal.id).game;
            return getPrimaryTerminalCommand(terminal, state)?.command || "";
          }, "primary-game-control auto-type-button");
          form.append(input, autoType, enter);
          gameControls.append(output, form);
        } else {
          terminal.game.controls.forEach((label, controlIndex) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "primary-game-control";
            button.dataset.primaryGameAction = terminal.game.type === "checklist" ? "toggle" : "sequence";
            button.dataset.primaryGameTerminal = terminal.id;
            button.dataset.primaryGameIndex = String(controlIndex);
            button.textContent = label;
            if (terminal.game.type === "checklist") button.setAttribute("aria-pressed", "false");
            gameControls.append(button);
          });
          if (terminal.game.type === "checklist") {
            const submit = document.createElement("button");
            submit.type = "button";
            submit.className = "primary-game-control primary-game-submit";
            submit.dataset.primaryGameAction = "submit";
            submit.dataset.primaryGameTerminal = terminal.id;
            submit.textContent = "RUN DIAGNOSTIC";
            gameControls.append(submit);
          }
          const output = document.createElement("pre");
          output.className = "primary-terminal-game-output";
          output.dataset.primaryGameOutput = terminal.id;
          output.setAttribute("aria-live", "polite");
          const form = document.createElement("form");
          form.className = "primary-terminal-game-form";
          form.dataset.primaryGameForm = terminal.id;
          const input = document.createElement("input");
          input.type = "text";
          input.autocomplete = "off";
          input.autocapitalize = "off";
          input.spellcheck = false;
          input.dataset.primaryGameInput = terminal.id;
          input.setAttribute("aria-label", `Type the next ${terminal.name} command`);
          const enter = document.createElement("button");
          enter.type = "submit";
          enter.className = "primary-game-control primary-game-submit";
          enter.textContent = "ENTER";
          const autoType = createAutoTypeButton(input, () => {
            const state = primaryTerminalStates.get(terminal.id).game;
            return getPrimaryTerminalCommand(terminal, state)?.command || "";
          }, "primary-game-control auto-type-button");
          form.append(input, autoType, enter);
          gameControls.append(output, form);
        }
        const gameFooter = document.createElement("div");
        gameFooter.className = "primary-terminal-game-footer";
        const gameProgress = document.createElement("span");
        gameProgress.dataset.primaryGameProgress = terminal.id;
        const resetGame = document.createElement("button");
        resetGame.type = "button";
        resetGame.className = "primary-terminal-game-reset";
        resetGame.dataset.primaryGameAction = "reset";
        resetGame.dataset.primaryGameTerminal = terminal.id;
        resetGame.textContent = "RESET GAME";
        gameFooter.append(gameProgress, resetGame);
        const gameFeedback = document.createElement("p");
        gameFeedback.className = "primary-terminal-game-feedback";
        gameFeedback.dataset.primaryGameFeedback = terminal.id;
        gameFeedback.setAttribute("role", "status");
        miniGame.append(gameHeading, gameInstruction, gamePrompt, gameControls, gameFooter, gameFeedback);

        const footer = document.createElement("div");
        footer.className = "primary-terminal-footer";
        footer.append(meta, controls);
        card.append(heading, screen, footer, timeline, miniGame);
        grid.append(card);
      });

      section.append(heading, grid);
      bank.append(section);
      primaryTerminals.filter((terminal) => terminal.group === group.id).forEach((terminal) => {
        updatePrimaryTerminal(terminal);
        updatePrimaryTerminalGame(terminal);
      });
    });

    bank.addEventListener("click", (event) => {
      const gameButton = event.target.closest("[data-primary-game-action]");
      if (gameButton) {
        handlePrimaryTerminalGameAction(gameButton.dataset.primaryGameTerminal, gameButton.dataset.primaryGameAction, Number(gameButton.dataset.primaryGameIndex));
        return;
      }
      const button = event.target.closest("[data-terminal-action]");
      if (!button) return;
      const card = button.closest(".primary-terminal-card");
      const terminal = primaryTerminals.find((item) => item.id === card.dataset.terminal);
      const state = primaryTerminalStates.get(terminal.id);
      if (button.dataset.terminalAction === "previous") {
        setPrimaryTerminalPosition(terminal, state.position - 1);
      } else if (button.dataset.terminalAction === "next") {
        setPrimaryTerminalPosition(terminal, state.position + 1);
      } else if (button.dataset.terminalAction === "loop") {
        state.loop = !state.loop;
        button.setAttribute("aria-pressed", String(state.loop));
        button.setAttribute("aria-label", `${state.loop ? "Disable" : "Enable"} looping for ${terminal.description}`);
      } else if (button.dataset.terminalAction === "play") {
        if (state.playback !== null) {
          stopPrimaryTerminalPlayback(terminal.id);
          return;
        }
        if (state.position >= terminal.frames.length - 1) state.position = -1;
        button.setAttribute("aria-label", `Pause ${terminal.description} timeline`);
        button.querySelector(".terminal-play-symbol").textContent = "Ⅱ";
        button.querySelector(".terminal-play-label").textContent = "PAUSE";
        button.closest(".primary-terminal-card").classList.add("terminal-playing");
        state.playback = window.setInterval(() => {
          if (state.position >= terminal.frames.length - 1) {
            if (state.loop) state.position = -1;
            else {
              stopPrimaryTerminalPlayback(terminal.id);
              return;
            }
          }
          state.position += 1;
          updatePrimaryTerminal(terminal);
        }, 700);
      }
    });

    bank.addEventListener("input", (event) => {
      const timeline = event.target.closest(".primary-terminal-timeline");
      if (!timeline) return;
      const terminal = primaryTerminals.find((item) => item.id === timeline.dataset.terminalTimeline);
      setPrimaryTerminalPosition(terminal, Number(timeline.value));
    });

    bank.addEventListener("submit", (event) => {
      const form = event.target.closest("[data-primary-game-form]");
      if (!form) return;
      event.preventDefault();
      const input = form.querySelector(`[data-primary-game-input="${form.dataset.primaryGameForm}"]`);
      if (commandTypingStates.has(input)) return;
      handlePrimaryTerminalGameAction(form.dataset.primaryGameForm, "submit-command");
    });
  };

  const openImageViewer = (source, alt) => {
    const viewer = byId("image-viewer");
    byId("image-viewer-image").src = source;
    byId("image-viewer-image").alt = alt;
    byId("image-viewer-caption").textContent = alt || "IMAGE VIEWER";
    if (!viewer.open) viewer.showModal();
  };

  const downloadImage = (imageElement) => {
    if (!imageElement.complete || !imageElement.naturalWidth) {
      const message = "Screenshot could not be saved because the image is not loaded.";
      addLog(message, "SAVE FAILED", true);
      byId("monitor-feedback-text").textContent = message.toUpperCase();
      return;
    }
    const imageUrl = new URL(imageElement.currentSrc || imageElement.src, document.baseURI);
    const filename = decodeURIComponent(imageUrl.pathname.split("/").pop() || "screenshot.png");
    const download = document.createElement("a");
    download.href = imageUrl.href;
    download.download = filename;
    download.hidden = true;
    document.body.append(download);
    download.click();
    download.remove();
    addLog(`Screenshot saved: ${filename}`, "SAVED");
    byId("monitor-feedback-text").textContent = `SCREENSHOT DOWNLOAD STARTED · ${imageElement.alt.toUpperCase()}.`;
  };

  const addImageFullscreenButtons = () => {
    document.querySelectorAll("img:not(.image-viewer-image)").forEach((imageElement) => {
      if (imageElement.parentElement.querySelector(":scope > .image-fullscreen-button")) return;
      const host = imageElement.parentElement;
      host.classList.add("image-viewer-host");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "image-fullscreen-button";
      button.dataset.imageFullscreen = "";
      button.setAttribute("aria-label", `View fullscreen: ${imageElement.alt || "image"}`);
      button.title = "View image fullscreen";
      button.textContent = "⛶";
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        openImageViewer(imageElement.currentSrc || imageElement.src, imageElement.alt);
      });
      host.append(button);
    });
  };

  const heroJpeg = (filename) => `jpg/${filename.replace(/\.png$/i, "_result.jpg")}`;

  const setMonitorFrame = (stationId, frameIndex) => {
    const monitor = byId(`monitor-${stationId}`);
    if (!monitor) return;
    const index = Math.max(0, Math.min(frames.length - 1, frameIndex));
    const screenImage = monitor.querySelector(".monitor-image");
    screenImage.src = `png/${frames[index]}`;
    screenImage.alt = `${controlStations.find((station) => station.id === stationId).name} screenshot ${index + 1} · ${frameTime(frames[index])}`;
  };

  const setMonitorAnchor = (stationId, frameIndex) => {
    const monitor = byId(`monitor-${stationId}`);
    if (!monitor) return;
    monitor.dataset.anchorFrame = String(frameIndex);
    monitor.dataset.animationStep = "0";
    setMonitorFrame(stationId, frameIndex);
  };

  const animateMonitorFrames = () => {
    controlStations.forEach((station) => {
      const monitor = byId(`monitor-${station.id}`);
      const anchor = Number(monitor.dataset.anchorFrame);
      const step = Number(monitor.dataset.animationStep || 0);
      setMonitorFrame(station.id, anchor + monitorFrameOffsets[step]);
      monitor.dataset.animationStep = String((step + 1) % monitorFrameOffsets.length);
    });
  };

  const classifyFrame = (index) => {
    if (index <= 7) return "OPENING CREDITS";
    if (index <= 39) return "ISLAND ARRIVAL";
    if (index <= 50) return "FIELD & LAB DISPLAYS";
    if (index <= 60) return "TOUR VEHICLE NAVIGATOR";
    if (index <= 72) return "CONTROL-ROOM MONITORS";
    if (index <= 99) return "PARK OPERATIONS SCREENS";
    if (index <= 113) return "SYSTEMS WORKSTATIONS";
    if (index <= 137) return "NETWORK OVERRIDE TERMINAL";
    if (index <= 173) return "PARK SECURITY NETWORK";
    if (index <= 193) return "SECURITY WORKSTATION";
    if (index <= 219) return "GATE & ACCESS CONTROLS";
    if (index <= 299) return "ISLAND TRACKING GRID";
    if (index <= 343) return "SECURITY REBOOT CONSOLES";
    return "FIELD NOTES";
  };

  const updateFrame = (index) => {
    const requestedFrame = Math.max(0, Math.min(frames.length - 1, index));
    archivePosition = archiveFrameIndices.findIndex((candidate) => candidate >= requestedFrame);
    if (archivePosition < 0) archivePosition = archiveFrameIndices.length - 1;
    frameIndex = archiveFrameIndices[archivePosition];
    const filename = frames[frameIndex];
    image.src = heroMoments.some((moment) => moment.frame === frameIndex)
      ? heroJpeg(filename)
      : `png/${filename}`;
    image.alt = `Screenshot ${frameIndex + 1} of ${frames.length} · ${classifyFrame(frameIndex)} · ${frameTime(filename)}`;
    byId("screen-camera").textContent = classifyFrame(frameIndex);
    byId("screen-time").textContent = frameTime(filename);
    byId("frame-index").textContent = String(archivePosition + 1).padStart(3, "0");
    byId("frame-count").textContent = String(archiveFrameIndices.length);
    byId("frame-timestamp").textContent = frameTime(filename);
    byId("archive-note-count").textContent = `${archivePosition + 1} / ${archiveFrameIndices.length}`;
    timeline.value = String(archivePosition);
    byId("screen-error").hidden = true;
  };

  const setArchivePosition = (position) => {
    const nextPosition = Math.max(0, Math.min(archiveFrameIndices.length - 1, position));
    updateFrame(archiveFrameIndices[nextPosition]);
  };

  const stopPlayback = () => {
    if (playback !== null) window.clearInterval(playback);
    playback = null;
    playButton.setAttribute("aria-label", "Play chronological animation");
    playButton.querySelector(".play-symbol").textContent = "▶";
    playButton.querySelector(".play-label").textContent = "PLAY SEQUENCE";
    playButton.closest(".player-buttons").classList.remove("archive-playing");
  };

  const startPlayback = () => {
    if (playback !== null) {
      if (autoPlayEnabled) setAutoPlay(false);
      else stopPlayback();
      return;
    }
    if (archivePosition >= archiveFrameIndices.length - 1) setArchivePosition(0);
    playButton.setAttribute("aria-label", "Pause chronological animation");
    playButton.querySelector(".play-symbol").textContent = "Ⅱ";
    playButton.querySelector(".play-label").textContent = "PAUSE SEQUENCE";
    playButton.closest(".player-buttons").classList.add("archive-playing");
    playback = window.setInterval(() => {
      if (archivePosition >= archiveFrameIndices.length - 1) {
        if (autoPlayEnabled || archiveLoopEnabled) setArchivePosition(0);
        else {
          stopPlayback();
          return;
        }
      } else setArchivePosition(archivePosition + 1);
    }, Number(byId("play-speed").value));
  };

  const setArchiveLoop = (enabled) => {
    archiveLoopEnabled = enabled;
    const button = byId("archive-loop-toggle");
    button.setAttribute("aria-pressed", String(enabled));
    button.setAttribute("aria-label", `${enabled ? "Disable" : "Enable"} screen archive loop`);
    button.title = `${enabled ? "Disable" : "Enable"} screen archive loop`;
    if (enabled && playback === null) startPlayback();
    else if (!enabled && playback !== null && !autoPlayEnabled && archivePosition === archiveFrameIndices.length - 1) stopPlayback();
  };

  const addLog = (message, status = "LOGGED", warning = false) => {
    const row = document.createElement("li");
    const time = document.createElement("time");
    const event = document.createElement("span");
    const state = document.createElement("span");
    time.textContent = byId("clock").textContent;
    event.textContent = message;
    state.textContent = status;
    state.className = warning ? "event-status warning" : "event-status";
    row.append(time, event, state);
    byId("event-log").prepend(row);
    while (byId("event-log").children.length > 6) {
      byId("event-log").lastElementChild.remove();
    }
  };

  const setIntegrity = (value) => {
    integrity = Math.max(0, Math.min(100, value));
    byId("integrity-value").textContent = `${integrity}%`;
    byId("containment-value").textContent = integrity;
    byId("containment-meter").style.width = `${integrity}%`;
  };

  const setShiftScore = (value) => {
    shiftScore = Math.max(0, value);
    byId("shift-score").textContent = String(shiftScore).padStart(5, "0");
  };

  const updateIncidentAwards = () => {
    const renderAwards = (container) => {
      if (!container) return;
      container.replaceChildren();
      incidentMedals.forEach((medal, index) => {
        const badge = document.createElement("span");
        badge.className = `incident-medal${medal ? ` medal-${medal.toLowerCase()}` : ""}`;
        badge.textContent = `${String(index + 1).padStart(2, "0")} ${medal || (index < missionPhase ? "CLEARED" : "LOCKED")}`;
        container.append(badge);
      });
    };
    renderAwards(byId("incident-awards"));
    renderAwards(byId("victory-awards"));
  };

  const updateArcadeDisplay = () => {
    byId("arcade-score").textContent = String(arcadeState.score).padStart(4, "0");
    byId("arcade-streak").textContent = String(arcadeState.bestStreak);
    byId("arcade-round").textContent = arcadeState.started ? `${String(arcadeState.round).padStart(2, "0")} / 05` : "READY";
    byId("arcade-best").textContent = String(arcadeState.sessionBest).padStart(4, "0");
    byId("arcade-lives").textContent = `${"● ".repeat(arcadeState.lives)}${"○ ".repeat(3 - arcadeState.lives)}`.trim();
  };

  const stopArcadePlayback = () => {
    if (arcadeTimeout !== null) {
      window.clearTimeout(arcadeTimeout);
      arcadeTimeout = null;
    }
    byId("raptor-pads").querySelectorAll(".signal-active").forEach((pad) => pad.classList.remove("signal-active"));
  };

  const playArcadeSequence = (position = 0) => {
    stopArcadePlayback();
    arcadeState.accepting = false;
    if (!arcadeState.running) return;
    if (position === 0) {
      arcadeState.inputPosition = 0;
      byId("arcade-message").textContent = `WATCH THE SIGNAL · ROUND ${arcadeState.round} OF 5`;
    }
    if (position >= arcadeState.sequence.length) {
      arcadeState.accepting = true;
      byId("arcade-message").textContent = "YOUR TURN · REPEAT THE SIGNAL";
      return;
    }
    const pad = byId("raptor-pads").querySelector(`[data-arcade-pad="${arcadeState.sequence[position]}"]`);
    pad.classList.add("signal-active");
    arcadeTimeout = window.setTimeout(() => {
      pad.classList.remove("signal-active");
      arcadeTimeout = window.setTimeout(() => playArcadeSequence(position + 1), 180);
    }, 420);
  };

  const startArcadeChallenge = () => {
    stopArcadePlayback();
    Object.assign(arcadeState, { running: true, started: true, accepting: false, sequence: [], inputPosition: 0, round: 1, lives: 3, score: 0, streak: 0, bestStreak: 0 });
    arcadeState.sequence = Array.from({ length: 3 }, () => Math.floor(Math.random() * 4));
    byId("arcade-message").textContent = "TRACKING GRID ONLINE · WATCH CLOSELY.";
    updateArcadeDisplay();
    arcadeTimeout = window.setTimeout(() => playArcadeSequence(), 550);
  };

  const handleArcadeSignal = (index) => {
    if (!arcadeState.running || !arcadeState.accepting) return;
    const pad = byId("raptor-pads").querySelector(`[data-arcade-pad="${index}"]`);
    pad.classList.add("signal-active");
    window.setTimeout(() => pad.classList.remove("signal-active"), 150);
    if (arcadeState.sequence[arcadeState.inputPosition] !== index) {
      arcadeState.lives -= 1;
      arcadeState.streak = 0;
      arcadeState.accepting = false;
      updateArcadeDisplay();
      if (arcadeState.lives === 0) {
        arcadeState.running = false;
        arcadeState.started = false;
        byId("arcade-message").textContent = `SIGNAL LOST · FINAL SCORE ${String(arcadeState.score).padStart(4, "0")}. START AGAIN?`;
        return;
      }
      byId("arcade-message").textContent = `WRONG SIGNAL · ${arcadeState.lives} ${arcadeState.lives === 1 ? "LIFE" : "LIVES"} LEFT. WATCH AGAIN.`;
      arcadeTimeout = window.setTimeout(() => playArcadeSequence(), 650);
      return;
    }

    arcadeState.inputPosition += 1;
    if (arcadeState.inputPosition < arcadeState.sequence.length) return;
    arcadeState.score += 100 + arcadeState.streak * 25;
    arcadeState.streak += 1;
    arcadeState.bestStreak = Math.max(arcadeState.bestStreak, arcadeState.streak);
    arcadeState.sessionBest = Math.max(arcadeState.sessionBest, arcadeState.score);
    arcadeState.accepting = false;
    updateArcadeDisplay();
    if (arcadeState.round === 5) {
      arcadeState.running = false;
      byId("arcade-message").textContent = `RAPTOR TRACE MASTER · ${String(arcadeState.score).padStart(4, "0")} POINTS!`;
      addLog(`Raptor signal recall cleared with ${arcadeState.score} points and a ${arcadeState.bestStreak}-round streak.`, "ARCADE WIN");
      updateArcadeDisplay();
      return;
    }
    byId("arcade-message").textContent = `TRACE HELD · +${100 + (arcadeState.streak - 1) * 25} POINTS. NEXT ROUND INCOMING.`;
    arcadeState.round += 1;
    arcadeState.sequence.push(Math.floor(Math.random() * 4));
    updateArcadeDisplay();
    arcadeTimeout = window.setTimeout(() => playArcadeSequence(), 650);
  };

  const awardIncidentMedal = () => {
    const mistakes = shiftAlerts - stageStartAlerts;
    const medal = mistakes === 0 ? "GOLD" : mistakes <= 2 ? "SILVER" : "BRONZE";
    const bonus = medal === "GOLD" ? 250 : medal === "SILVER" ? 150 : 75;
    incidentMedals[missionPhase] = medal;
    setShiftScore(shiftScore + bonus);
    addLog(`${missionStages[missionPhase].category} award: ${medal}. +${bonus} points.`, `${medal} MEDAL`);
    updateIncidentAwards();
  };

  const updateCampaignProgress = () => {
    const total = missionStages.reduce((sum, stage) => sum + stage.steps.length, 0);
    const completedBeforePhase = missionStages.slice(0, missionPhase).reduce((sum, stage) => sum + stage.steps.length, 0);
    const completed = Math.min(total, completedBeforePhase + missionStep);
    const percent = Math.round(completed / total * 100);
    const missionFailed = integrity === 0 && missionPhase < missionStages.length;
    const progressBar = document.querySelector(".campaign-track[role='progressbar']");
    byId("campaign-progress-bar").style.width = `${completed / total * 100}%`;
    progressBar.setAttribute("aria-valuenow", String(completed));
    byId("campaign-status").textContent = `${completed} / ${total} TASKS COMPLETE`;
    byId("campaign-percent").textContent = `${percent}%`;
    if (missionPhase < missionStages.length) {
      const stage = missionStages[missionPhase];
      const stationId = [
        ["power", "gate", "network"],
        ["camera", "tracking", "gate"],
        ["vehicle", "vehicle", "vehicle"],
        ["blue-terminal", "operations", "park-network"]
      ][missionPhase][missionStep];
      const stationName = stationGameSpecs[stationId]?.name || "Park control";
      byId("active-incident-number").textContent = `${String(missionPhase + 1).padStart(2, "0")} / ${String(missionStages.length).padStart(2, "0")}`;
      byId("active-objective").textContent = stage.objective;
      byId("active-task-kicker").textContent = missionFailed ? "DRILL FAILED" : `NEXT TASK · ${String(missionStep + 1).padStart(2, "0")} / ${String(stage.steps.length).padStart(2, "0")}`;
      byId("active-task").textContent = missionFailed ? "Reset the drill to try again" : stage.steps[missionStep];
      byId("active-task-link").dataset.focusStation = stationId;
      byId("active-task-link").disabled = false;
      byId("active-task-action").textContent = missionFailed ? "RESET DRILL" : "GO TO CONTROL";
      byId("active-task-link").setAttribute("aria-label", missionFailed
        ? "Reset the failed drill and start again"
        : `Go to next task: ${stage.steps[missionStep]} at ${stationName}`);
      progressBar.setAttribute("aria-valuetext", missionFailed
        ? `${completed} of ${total} tasks complete. Drill failed during incident ${missionPhase + 1} of ${missionStages.length}. Reset the drill to try again.`
        : `${completed} of ${total} tasks complete. Incident ${missionPhase + 1} of ${missionStages.length}: ${stage.objective}. Next: ${stage.steps[missionStep]}.`);
    } else {
      byId("active-incident-number").textContent = `${String(missionStages.length).padStart(2, "0")} / ${String(missionStages.length).padStart(2, "0")}`;
      byId("active-objective").textContent = "Night shift complete";
      byId("active-task-kicker").textContent = "ALL INCIDENTS RESOLVED";
      byId("active-task").textContent = "Island secure · guests safe";
      byId("active-task-link").dataset.focusStation = "";
      byId("active-task-link").disabled = true;
      byId("active-task-link").setAttribute("aria-label", "All campaign objectives complete");
      progressBar.setAttribute("aria-valuetext", `${total} of ${total} tasks complete. Night shift complete. Island secure.`);
    }
    document.querySelectorAll(".campaign-chapters [data-campaign-phase]").forEach((chapter, index) => {
      const status = chapter.querySelector("small");
      const isComplete = missionPhase >= missionStages.length || index < missionPhase;
      const isCurrent = missionPhase < missionStages.length && index === missionPhase;
      chapter.classList.toggle("complete", isComplete);
      chapter.classList.toggle("current", isCurrent);
      if (isCurrent) chapter.setAttribute("aria-current", "step");
      else chapter.removeAttribute("aria-current");
      status.textContent = isComplete ? "DONE" : isCurrent && missionFailed ? "FAILED" : isCurrent ? `${missionStep + 1}/${missionStages[index].steps.length}` : index === missionPhase + 1 ? "UP NEXT" : "LOCKED";
      chapter.classList.toggle("failed", isCurrent && missionFailed);
    });
  };

  const updateMission = () => {
    const steps = [...byId("mission-steps").children];
    const missionComplete = missionPhase >= missionStages.length;
    const missionFailed = integrity === 0 && !missionComplete;
    const stage = missionStages[Math.min(missionPhase, missionStages.length - 1)];
    byId("mission-category").textContent = missionComplete ? "SHIFT COMPLETE · ISLAND SECURE" : missionFailed ? "DRILL FAILED · RESET TO RETRY" : stage.category;
    byId("mission-description").textContent = missionComplete
      ? "Every incident is resolved. The paddock is contained, the tour passengers are safe, and the park network is restored."
      : missionFailed
        ? "Containment integrity has reached zero. Reset the drill to retry this incident; your completed-task progress will start over."
        : stage.description;
    byId("mission-title").innerHTML = missionComplete
      ? "Island secure.<br>Nice work."
      : missionFailed
        ? "Drill failed.<br>Try again."
        : `${stage.title[0]}<br>${stage.title[1]}`;
    byId("control-objective").textContent = missionComplete
      ? "ALL INCIDENTS RESOLVED"
      : missionPhase === 0
        ? "01 POWER → 02 FENCE → 03 NETWORK"
        : missionPhase === 1
          ? "01 CAMERA → 02 TRACK → 03 PADDOCK"
            : missionPhase === 2
              ? "01 EAST GATE → 02 PADDOCK → 03 VISITOR"
              : "01 BLUE NODE → 02 DIAGNOSTICS → 03 SUBNET";
    steps.forEach((step, index) => {
      step.classList.toggle("complete", missionComplete || index < missionStep);
      step.classList.toggle("current", index === missionStep && missionStep < steps.length && !missionComplete);
      step.querySelector(".mission-step-button span:nth-child(2)").textContent = stage.steps[index];
      step.querySelector(".step-state").textContent = missionComplete || index < missionStep ? "DONE" : index === missionStep && missionStep < steps.length ? "NEXT" : "QUEUED";
      step.querySelector(".mission-step-button").dataset.focusStation = missionComplete ? "" : [
        ["power", "gate", "network"],
        ["camera", "tracking", "gate"],
        ["vehicle", "vehicle", "vehicle"],
        ["blue-terminal", "operations", "park-network"]
      ][missionPhase]?.[index] || "";
      step.querySelector(".mission-step-button").setAttribute("aria-label", `View objective ${index + 1}: ${stage.steps[index]}`);
    });
    const visibleStep = missionComplete ? steps.length : missionStep;
    byId("mission-progress-text").textContent = `${visibleStep} / ${steps.length}`;
    byId("mission-progress-bar").style.width = `${visibleStep / steps.length * 100}%`;
    document.querySelector(".mission-actions").hidden = missionComplete || missionPhase !== 0;
    byId("mission-complete").hidden = !missionComplete;
    byId("mission-card").classList.toggle("resolved", missionComplete);
    document.querySelectorAll(".action-button").forEach((button) => { button.disabled = missionComplete || integrity === 0 || missionPhase !== 0; });
    updateIncidentAwards();
    updateCampaignProgress();
    updateMonitorMission();
  };

  const finishMissionStage = () => {
    awardIncidentMedal();
    addLog(`${missionStages[missionPhase].category} resolved.`, "SECURE");
    missionPhase += 1;
    missionStep = 0;
    stageStartAlerts = shiftAlerts;
    resetStationGamesForPhase(missionPhase);
    if (missionPhase === 2) {
      resetRoute();
      if (autoPlayEnabled) startCarPlayback();
      byId("vehicle-game").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (missionPhase === 3) {
      blueTerminalIndex = 0;
      setMonitorAnchor("blue-terminal", blueTerminalFrames[blueTerminalIndex]);
      setMonitorOutput("blue-terminal", "ISLAND LINK · STANDBY", "SYSTEM CONSOLE · READY");
      byId("control-center").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (missionPhase === missionStages.length) {
      stopAllPrimaryTerminalPlayback();
      setShiftScore(shiftScore + Math.max(0, 1000 - shiftAlerts * 100 + integrity * 5));
      addLog("All incidents resolved. Night shift complete.", "SHIFT CLEAR");
      byId("victory-score").textContent = String(shiftScore).padStart(5, "0");
      byId("victory-time").textContent = byId("shift-elapsed").textContent;
      byId("victory-alerts").textContent = String(shiftAlerts).padStart(2, "0");
      byId("victory-screen").hidden = false;
      document.body.classList.add("menu-open");
    }
    updateMission();
    byId("monitor-feedback-text").textContent = missionPhase === missionStages.length
      ? "ALL INCIDENTS RESOLVED · ISLAND SECURE · SHIFT COMPLETE."
      : `${missionStages[missionPhase].category} · NEW OBJECTIVE RECEIVED.`;
  };

  const advanceMissionStep = (message) => {
    missionStep += 1;
    setShiftScore(shiftScore + 100);
    setIntegrity(integrity + 3);
    if (missionStep === missionStages[missionPhase].steps.length) finishMissionStage();
    else updateMission();
    if (message) byId("monitor-feedback-text").textContent = message;
  };

  const actionHandlers = {
    power() {
      byId("power-value").textContent = "88";
      byId("power-meter").style.width = "88%";
      byId("system-power-status").textContent = "BACKUP ONLINE";
      byId("system-power-note").textContent = "Generator B rerouted";
      byId("system-power-indicator").classList.remove("warning-indicator");
      addLog("Backup power rerouted to the perimeter.", "ONLINE");
    },
    gate() {
      byId("system-fence-status").textContent = "EAST GATE SEALED";
      byId("system-fence-note").textContent = "Perimeter holding";
      byId("system-fence-indicator").classList.remove("warning-indicator");
      addLog("East gate sealed. Perimeter holding.", "SEALED");
    },
    network() {
      byId("network-value").textContent = "100";
      byId("network-meter").style.width = "100%";
      byId("system-network-status").textContent = "NETWORK ONLINE";
      byId("system-network-note").textContent = "Island link restored";
      byId("system-network-indicator").classList.remove("warning-indicator");
      addLog("Island communications restored.", "ONLINE");
    }
  };

  const setMonitorOutput = (id, message, tag) => {
    const monitor = byId(`monitor-${id}`);
    if (!monitor) return;
    monitor.querySelector(".monitor-output").textContent = message;
    if (tag) monitor.querySelector(".monitor-tag").textContent = tag;
    monitor.classList.remove("monitor-clicked");
    void monitor.offsetWidth;
    monitor.classList.add("monitor-clicked");
    window.setTimeout(() => monitor.classList.remove("monitor-clicked"), 700);
  };

  const stationGameSpecs = {
    vehicle: { mode: "vehicle", name: "Tour vehicle navigator", instruction: "Type OPEN NAVIGATOR to access the route challenge below.", openCommand: "open navigator", imageFrames: carFrames },
    operations: { mode: "checklist", name: "Island diagnostics", instruction: "Type each subsystem check, then run the systems check.", controls: ["POWER", "FENCE", "COMMS"], commands: ["diagnostics check power", "diagnostics check fence", "diagnostics check comms"], submitCommand: "diagnostics run", imageFrames: [76, 77, 78] },
    power: { mode: "switches", name: "Power reroute", instruction: "Type the breaker commands to set ON · OFF · ON, then transmit the reroute.", controls: ["GEN A", "GEN B", "FENCE"], commands: ["power set gen a on", "power set gen b off", "power set fence on"], submitCommand: "power transmit", target: [true, false, true], imageFrames: frameRange(116, 120) },
    camera: { mode: "choice", name: "Camera search", instruction: "Type the camera selection command, then verify the feed.", controls: ["CAM 04", "CAM 05", "CAM 06", "CAM 07", "CAM 08", "CAM 09"], commands: ["camera select cam 04", "camera select cam 05", "camera select cam 06", "camera select cam 07", "camera select cam 08", "camera select cam 09"], submitCommand: "camera verify", target: 3, imageFrames: cameraFrames },
    map: { mode: "sequence", name: "Island sector sweep", instruction: "Type each sector command in order: 02 → 04 → 01.", controls: ["SECTOR 01", "SECTOR 02", "SECTOR 03", "SECTOR 04"], commands: ["map scan sector 01", "map scan sector 02", "map scan sector 03", "map scan sector 04"], target: [1, 3, 0], imageFrames: [...frameRange(138, 141), ...frameRange(143, 150)] },
    "blue-terminal": { mode: "typing", name: "Blue-screen console", instruction: "Transcribe the three commands shown in the console, then watch the system response.", commands: ["access security", "access security grid", "access main security grid"], imageFrames: [168, 172, 174] },
    gate: { mode: "sequence", name: "Fence gate controls", instruction: "Type the three lock commands in order: NORTH → EAST → SOUTH.", controls: ["NORTH LOCK", "EAST LOCK", "SOUTH LOCK"], commands: ["gate lock north", "gate lock east", "gate lock south"], target: [0, 1, 2], imageFrames: frameRange(204, 210) },
    access: { mode: "sequence", name: "Access authorization", instruction: "Type the access-key commands in order: OPS → GATE → VERIFY.", controls: ["OPS KEY", "GATE KEY", "VERIFY"], commands: ["access key ops", "access key gate", "access verify"], target: [0, 1, 2], imageFrames: frameRange(211, 215) },
    "paddock-panel": { mode: "sequence", name: "Paddock alert relay", instruction: "Type the alert inspection command, then acknowledge it.", controls: ["INSPECT ALERT", "ACKNOWLEDGE"], commands: ["paddock inspect alert", "paddock acknowledge"], target: [0, 1], imageFrames: frameRange(216, 220) },
    tracking: { mode: "sequence", name: "Paddock tracking grid", instruction: "Type the tracking commands for cells 03 → 05 → 09.", controls: ["CELL 01", "CELL 02", "CELL 03", "CELL 04", "CELL 05", "CELL 06", "CELL 07", "CELL 08", "CELL 09"], commands: ["track cell 01", "track cell 02", "track cell 03", "track cell 04", "track cell 05", "track cell 06", "track cell 07", "track cell 08", "track cell 09"], target: [2, 4, 8], imageFrames: [253, 255, 257, 260, 264, 268, 272, 276, 280] },
    network: { mode: "sequence", name: "Network reboot", instruction: "Type the relay-node commands in order: NODE 01 → NODE 03 → NODE 02.", controls: ["NODE 01", "NODE 02", "NODE 03"], commands: ["network reconnect node 01", "network reconnect node 02", "network reconnect node 03"], target: [0, 2, 1], imageFrames: frameRange(305, 310) },
    "park-network": { mode: "sequence", name: "Park subnet scan", instruction: "Type subnet commands 01 → 02 → 03 to restore island communications.", controls: ["SUBNET 01", "SUBNET 02", "SUBNET 03"], commands: ["network scan subnet 01", "network scan subnet 02", "network scan subnet 03"], target: [0, 1, 2], imageFrames: frameRange(311, 339, 2) }
  };
  const stationGameState = {};

  const normalizeCommand = (command) => command.trim().replace(/\s+/g, " ").toLowerCase();
  const commandTypingStates = new WeakMap();

  const stopCommandTyping = (input) => {
    const typing = commandTypingStates.get(input);
    if (!typing) return;
    window.clearTimeout(typing.timeout);
    commandTypingStates.delete(input);
    input.readOnly = false;
    typing.button.disabled = input.disabled;
    typing.button.textContent = "AUTO-TYPE";
  };

  const typeCommandIntoInput = (input, button, command) => {
    if (input.disabled || !command) return;
    stopCommandTyping(input);
    input.value = "";
    input.readOnly = true;
    button.disabled = true;
    button.textContent = "TYPING...";
    const typing = { timeout: null };
    commandTypingStates.set(input, typing);
    let position = 0;
    const typeNextCharacter = () => {
      if (commandTypingStates.get(input) !== typing) return;
      position += 1;
      input.value = command.slice(0, position);
      if (position === command.length) {
        commandTypingStates.delete(input);
        input.readOnly = false;
        button.disabled = input.disabled;
        button.textContent = "AUTO-TYPE";
        input.focus();
        return;
      }
      typing.timeout = window.setTimeout(typeNextCharacter, 24);
    };
    typing.timeout = window.setTimeout(typeNextCharacter, 24);
  };

  const createAutoTypeButton = (input, commandProvider, className = "auto-type-button") => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = "AUTO-TYPE";
    button.setAttribute("aria-label", "Type the displayed command automatically");
    button.addEventListener("click", () => typeCommandIntoInput(input, button, commandProvider()));
    return button;
  };

  const getStationCommandAction = (stationId) => {
    const spec = stationGameSpecs[stationId];
    const state = stationGameState[stationId];
    if (!spec || !state) return null;
    if (spec.mode === "vehicle") return { command: spec.openCommand, action: "open-vehicle" };
    if (spec.mode === "typing") return { command: spec.commands[state.progress], action: "submit-command" };
    if (spec.mode === "sequence") {
      const index = spec.target[state.progress];
      return { command: spec.commands[index], action: "sequence", index };
    }
    if (spec.mode === "switches") {
      const index = state.toggles.findIndex((value, controlIndex) => value !== spec.target[controlIndex]);
      return index < 0
        ? { command: spec.submitCommand, action: "submit-switches" }
        : { command: spec.commands[index], action: "toggle-switch", index };
    }
    if (spec.mode === "checklist") {
      const index = state.checks.findIndex((checked) => !checked);
      return index < 0
        ? { command: spec.submitCommand, action: "submit-checklist" }
        : { command: spec.commands[index], action: "toggle-check", index };
    }
    if (spec.mode === "choice") {
      return state.selected === spec.target
        ? { command: spec.submitCommand, action: "submit-choice" }
        : { command: spec.commands[spec.target], action: "select-choice", index: spec.target };
    }
    return null;
  };

  const setStationGameFrame = (stationId, frameIndex) => {
    const spec = stationGameSpecs[stationId];
    const screen = byId(`station-game-${stationId}`)?.querySelector(".station-game-display img");
    if (!spec || !screen || !frames[frameIndex]) return;
    screen.src = `png/${frames[frameIndex]}`;
    screen.alt = `${spec.name} screenshot ${frameIndex + 1} · ${frameTime(frames[frameIndex])}`;
  };

  const updateStationGameImage = (stationId) => {
    const spec = stationGameSpecs[stationId];
    const state = stationGameState[stationId];
    if (!spec || !state) return;
    const imageFrames = spec.imageFrames;
    setStationGameFrame(stationId, imageFrames[Math.min(state.imageStep, imageFrames.length - 1)]);
  };

  const createGameButton = (stationId, label, action, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "station-game-control";
    button.dataset.gameStation = stationId;
    button.dataset.gameAction = action;
    if (index !== undefined) button.dataset.gameIndex = String(index);
    button.textContent = label;
    return button;
  };

  const createStationCommandPanel = (stationId, name) => {
    const panel = document.createElement("div");
    panel.className = "station-command-panel";
    const prompt = document.createElement("p");
    prompt.className = "station-command-prompt";
    prompt.dataset.stationCommandPrompt = stationId;
    prompt.setAttribute("aria-live", "polite");
    const output = document.createElement("pre");
    output.className = "station-command-output";
    output.dataset.stationCommandOutput = stationId;
    output.setAttribute("aria-live", "polite");
    output.textContent = `${name.toUpperCase()} · READY`;
    const form = document.createElement("form");
    form.className = "station-command-form";
    form.dataset.stationCommandForm = stationId;
    const input = document.createElement("input");
    input.className = "station-command-input";
    input.type = "text";
    input.autocomplete = "off";
    input.autocapitalize = "off";
    input.spellcheck = false;
    input.dataset.stationCommandInput = stationId;
    input.setAttribute("aria-label", `Type the next ${name} command`);
    input.placeholder = "Type command and press Enter";
    const autoType = createAutoTypeButton(input, () => getStationCommandAction(stationId)?.command || "");
    autoType.classList.add("station-command-auto-type");
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "station-game-control station-game-primary";
    submit.textContent = "ENTER";
    form.append(input, autoType, submit);
    panel.append(prompt, output, form);
    return panel;
  };

  const createStationGame = (station, index) => {
    const spec = stationGameSpecs[station.id];
    const card = document.createElement("article");
    card.className = "station-game-card";
    if (station.id === "blue-terminal") card.classList.add("blue-terminal-game");
    card.id = `station-game-${station.id}`;
    card.dataset.station = station.id;
    card.tabIndex = -1;
    card.setAttribute("aria-label", `${station.name} mini-game`);

    const heading = document.createElement("div");
    heading.className = "station-game-card-heading";
    const number = document.createElement("span");
    number.className = "station-game-number";
    number.textContent = String(index + 1).padStart(2, "0");
    const title = document.createElement("h3");
    title.textContent = spec.name;
    const status = document.createElement("span");
    status.className = "station-game-status";
    status.dataset.gameStatus = station.id;
    status.textContent = "READY";
    heading.append(number, title, status);

    const display = document.createElement("div");
    display.className = "station-game-display";
    const screen = document.createElement("img");
    screen.src = `png/${frames[spec.imageFrames[0]]}`;
    screen.alt = `${spec.name} reference screenshot`;
    screen.loading = "lazy";
    if (spec.mode === "typing") {
      display.classList.add("blue-terminal-display");
      screen.className = "blue-terminal-reference";
      screen.alt = "Original blue-screen security console screenshot";
      const console = document.createElement("div");
      console.className = "blue-terminal-console";
      const consoleHeading = document.createElement("div");
      consoleHeading.className = "blue-terminal-console-heading";
      consoleHeading.textContent = "CENTRAL PARK CONTROL CONSOLE";
      const output = document.createElement("pre");
      output.className = "blue-terminal-output";
      output.dataset.terminalOutput = station.id;
      output.setAttribute("aria-live", "polite");
      console.append(consoleHeading, output);
      display.append(screen, console);
    } else {
      const glass = document.createElement("span");
      glass.className = "station-game-glass";
      glass.setAttribute("aria-hidden", "true");
      const stationLabel = document.createElement("span");
      stationLabel.className = "station-game-screen-label";
      stationLabel.textContent = station.name;
      display.append(screen, glass, stationLabel);
    }

    const instruction = document.createElement("p");
    instruction.className = "station-game-instruction";
    instruction.textContent = spec.instruction;
    const controls = document.createElement("div");
    controls.className = `station-game-controls ${spec.mode}-controls`;

    const state = { progress: 0, selected: -1, toggles: spec.mode === "switches" ? [false, false, false] : [], checks: spec.mode === "checklist" ? [false, false, false] : [], transcript: [], commandTranscript: [], imageStep: 0, complete: false };
    stationGameState[station.id] = state;
    if (spec.mode === "vehicle") {
      const open = createGameButton(station.id, "OPEN TOUR NAVIGATOR", "open-vehicle");
      open.classList.add("station-game-primary");
      controls.append(open);
    } else if (spec.mode === "switches") {
      spec.controls.forEach((label, controlIndex) => {
        const button = createGameButton(station.id, label, "toggle-switch", controlIndex);
        button.setAttribute("aria-pressed", "false");
        controls.append(button);
      });
      controls.append(createGameButton(station.id, "TRANSMIT REROUTE", "submit-switches"));
    } else if (spec.mode === "checklist") {
      spec.controls.forEach((label, controlIndex) => {
        const button = createGameButton(station.id, label, "toggle-check", controlIndex);
        button.setAttribute("aria-pressed", "false");
        controls.append(button);
      });
      controls.append(createGameButton(station.id, "RUN DIAGNOSTICS", "submit-checklist"));
    } else if (spec.mode === "choice") {
      spec.controls.forEach((label, controlIndex) => controls.append(createGameButton(station.id, label, "select-choice", controlIndex)));
      controls.append(createGameButton(station.id, "VERIFY CAMERA", "submit-choice"));
    } else if (spec.mode === "typing") {
      const target = document.createElement("span");
      target.className = "blue-terminal-current-command";
      target.dataset.terminalTarget = station.id;
      controls.append(target);
      const form = document.createElement("form");
      form.className = "blue-terminal-command-form";
      form.dataset.terminalForm = station.id;
      const prompt = document.createElement("span");
      prompt.className = "blue-terminal-prompt";
      prompt.textContent = ">";
      prompt.setAttribute("aria-hidden", "true");
      const input = document.createElement("input");
      input.className = "blue-terminal-command-input";
      input.type = "text";
      input.autocomplete = "off";
      input.autocapitalize = "off";
      input.spellcheck = false;
      input.dataset.terminalInput = station.id;
      input.setAttribute("aria-label", "Type the next Central Park Control Console command");
      const autoType = createAutoTypeButton(input, () => spec.commands[stationGameState[station.id].progress], "station-game-control auto-type-button");
      const submit = createGameButton(station.id, "ENTER", "submit-command");
      submit.type = "submit";
      submit.classList.add("station-game-primary");
      form.append(prompt, input, autoType, submit);
      controls.append(form);
    } else {
      spec.controls.forEach((label, controlIndex) => controls.append(createGameButton(station.id, label, "sequence", controlIndex)));
    }
    if (spec.mode !== "typing") controls.append(createStationCommandPanel(station.id, spec.name));

    const footer = document.createElement("div");
    footer.className = "station-game-card-footer";
    const progress = document.createElement("span");
    progress.dataset.gameProgress = station.id;
    progress.textContent = spec.mode === "vehicle" ? "ROUTE GAME" : "0 INPUTS";
    const reset = createGameButton(station.id, "RESET MODULE", "reset");
    reset.className = "station-game-reset";
    footer.append(progress, reset);
    const feedback = document.createElement("p");
    feedback.className = "station-game-feedback";
    feedback.dataset.gameFeedback = station.id;
    feedback.setAttribute("role", "status");
    feedback.textContent = spec.mode === "vehicle" ? "The navigator has its own full play area below." : "MODULE READY · BEGIN THE STATION CHALLENGE.";
    card.append(heading, display, instruction, controls, footer, feedback);
    byId("station-game-grid").append(card);
    updateStationGameCard(station.id);
  };

  const updateBlueTerminalConsole = (stationId) => {
    const state = stationGameState[stationId];
    const spec = stationGameSpecs[stationId];
    const card = byId(`station-game-${stationId}`);
    if (!state || !spec || !card) return;
    const lines = [
      "Jurassic Park, System Security Interface",
      "Version 4.0.5, Alpha E",
      "Ready...",
      ...state.transcript
    ];
    const output = card.querySelector(`[data-terminal-output="${stationId}"]`);
    output.textContent = lines.join("\n");
    output.scrollTop = output.scrollHeight;
    const command = spec.commands[state.progress];
    card.querySelector(`[data-terminal-target="${stationId}"]`).textContent = state.complete
      ? "CONSOLE SEQUENCE COMPLETE"
      : `TYPE COMMAND ${state.progress + 1} OF ${spec.commands.length}: ${command}`;
    const input = card.querySelector(`[data-terminal-input="${stationId}"]`);
    stopCommandTyping(input);
    input.value = "";
    input.disabled = state.complete;
    input.placeholder = state.complete ? "SEQUENCE COMPLETE" : "Type command and press Enter";
    card.querySelector(".auto-type-button").disabled = state.complete;
  };

  const renderStationGames = () => {
    controlStations.forEach(createStationGame);
    byId("station-game-grid").addEventListener("click", (event) => {
      const control = event.target.closest("[data-game-station]");
      if (!control) return;
      const stationId = control.dataset.gameStation;
      const spec = stationGameSpecs[stationId];
      const state = stationGameState[stationId];
      if (!spec || !state) return;
      if (control.dataset.gameAction === "open-vehicle") {
        state.imageStep = Math.min(state.imageStep + 1, spec.imageFrames.length - 1);
        updateStationGameImage(stationId);
        byId("vehicle-game").scrollIntoView({ behavior: "smooth", block: "start" });
        byId("vehicle-game").focus({ preventScroll: true });
        return;
      }
      if (control.dataset.gameAction === "reset") {
        state.progress = 0;
        state.selected = -1;
        state.imageStep = 0;
        state.complete = false;
        state.transcript = [];
        state.commandTranscript = [];
        state.toggles = spec.mode === "switches" ? [false, false, false] : [];
        state.checks = spec.mode === "checklist" ? [false, false, false] : [];
        updateStationGameImage(stationId);
        updateStationGameCard(stationId);
        return;
      }
      if (control.dataset.gameAction === "submit-command") {
        event.preventDefault();
        submitBlueTerminalCommand(stationId);
        return;
      }
      if (state.complete) return;
      const controlIndex = Number(control.dataset.gameIndex);
      if (control.dataset.gameAction === "select-choice") state.imageStep = controlIndex;
      else if (control.dataset.gameAction !== "submit-choice") state.imageStep = Math.min(state.imageStep + 1, spec.imageFrames.length - 1);
      updateStationGameImage(stationId);
      const feedback = byId(`station-game-${stationId}`).querySelector(`[data-game-feedback="${stationId}"]`);
      if (control.dataset.gameAction === "toggle-switch") {
        state.toggles[controlIndex] = !state.toggles[controlIndex];
        feedback.textContent = `BREAKERS · ${state.toggles.map((value) => value ? "ON" : "OFF").join(" · ")}`;
        updateStationGameCard(stationId);
      } else if (control.dataset.gameAction === "submit-switches") {
        if (state.toggles.every((value, i) => value === spec.target[i])) finishStationGame(stationId);
        else feedback.textContent = "BREAKER PATTERN INCORRECT · SET ON · OFF · ON.";
      } else if (control.dataset.gameAction === "toggle-check") {
        state.checks[controlIndex] = !state.checks[controlIndex];
        feedback.textContent = `${state.checks.filter(Boolean).length} / ${state.checks.length} DIAGNOSTIC SYSTEMS READY.`;
        updateStationGameCard(stationId);
      } else if (control.dataset.gameAction === "submit-checklist") {
        if (state.checks.every(Boolean)) finishStationGame(stationId);
        else feedback.textContent = "DIAGNOSTICS HELD · BRING ALL THREE SYSTEMS ONLINE.";
      } else if (control.dataset.gameAction === "select-choice") {
        state.selected = controlIndex;
        feedback.textContent = `CAMERA SELECTED · ${spec.controls[controlIndex]}. VERIFY THE FEED.`;
        updateStationGameCard(stationId);
      } else if (control.dataset.gameAction === "submit-choice") {
        if (state.selected === spec.target) finishStationGame(stationId);
        else feedback.textContent = "NO MATCH · SEARCH THE LIVE CAMERAS FOR THE PADDOCK TRACE.";
      } else if (control.dataset.gameAction === "sequence") {
        const expected = spec.target[state.progress];
        if (controlIndex !== expected) {
          state.progress = 0;
          feedback.textContent = "SEQUENCE MISMATCH · ROUTE RESET TO THE FIRST STEP.";
        } else {
          state.progress += 1;
          if (state.progress === spec.target.length) {
            finishStationGame(stationId);
            return;
          }
          feedback.textContent = `SEQUENCE ACCEPTED · ${state.progress} / ${spec.target.length}.`;
        }
        updateStationGameCard(stationId);
      }
    });
    byId("station-game-grid").addEventListener("submit", (event) => {
      const form = event.target.closest("[data-terminal-form]");
      if (form) {
        event.preventDefault();
        const input = form.querySelector(`[data-terminal-input="${form.dataset.terminalForm}"]`);
        if (commandTypingStates.has(input)) return;
        submitBlueTerminalCommand(form.dataset.terminalForm);
        return;
      }
      const commandForm = event.target.closest("[data-station-command-form]");
      if (!commandForm) return;
      event.preventDefault();
      const input = commandForm.querySelector(`[data-station-command-input="${commandForm.dataset.stationCommandForm}"]`);
      if (commandTypingStates.has(input)) return;
      submitStationModuleCommand(commandForm.dataset.stationCommandForm);
    });
  };

  const submitStationModuleCommand = (stationId) => {
    const state = stationGameState[stationId];
    const card = byId(`station-game-${stationId}`);
    const input = card?.querySelector(`[data-station-command-input="${stationId}"]`);
    const output = card?.querySelector(`[data-station-command-output="${stationId}"]`);
    const feedback = card?.querySelector(`[data-game-feedback="${stationId}"]`);
    const next = getStationCommandAction(stationId);
    if (!state || !input || !output || !feedback || !next || state.complete) return;
    if (commandTypingStates.has(input)) return;
    const command = normalizeCommand(input.value);
    if (!command) {
      feedback.textContent = "COMMAND REQUIRED · TYPE THE DISPLAYED INSTRUCTION.";
      input.focus();
      return;
    }

    state.commandTranscript.push(`> ${command}`);
    if (command !== normalizeCommand(next.command)) {
      state.commandTranscript.push("COMMAND NOT RECOGNIZED.");
      output.textContent = state.commandTranscript.slice(-6).join("\n");
      output.scrollTop = output.scrollHeight;
      input.value = "";
      feedback.textContent = `COMMAND NOT RECOGNIZED · TRY: ${next.command.toUpperCase()}.`;
      input.focus();
      return;
    }

    state.commandTranscript.push("COMMAND ACCEPTED.");
    output.textContent = state.commandTranscript.slice(-6).join("\n");
    output.scrollTop = output.scrollHeight;
    input.value = "";
    const selector = next.index === undefined
      ? `[data-game-action="${next.action}"]`
      : `[data-game-action="${next.action}"][data-game-index="${next.index}"]`;
    const control = card.querySelector(selector);
    if (!control) throw new Error(`Missing ${next.action} control for station ${stationId}.`);
    control.click();
    if (next.action === "open-vehicle") feedback.textContent = "NAVIGATOR OPENED · TYPE THE ROUTE COMMAND BELOW.";
    updateStationGameCard(stationId);
    updateTutorial(true);
    if (next.action !== "open-vehicle") input.focus();
  };

  const submitBlueTerminalCommand = (stationId) => {
    const spec = stationGameSpecs[stationId];
    const state = stationGameState[stationId];
    if (!spec || spec.mode !== "typing" || !state || state.complete) return;
    const card = byId(`station-game-${stationId}`);
    const input = card.querySelector(`[data-terminal-input="${stationId}"]`);
    if (commandTypingStates.has(input)) return;
    const command = input.value.trim().replace(/\s+/g, " ");
    const feedback = card.querySelector(`[data-game-feedback="${stationId}"]`);
    if (!command) {
      feedback.textContent = "COMMAND REQUIRED · TYPE THE BLUE-SCREEN PROMPT.";
      input.focus();
      return;
    }

    state.transcript.push(`> ${command}`);
    const expected = spec.commands[state.progress];
    if (command.toLowerCase() !== expected) {
      state.transcript.push("access: PERMISSION DENIED.");
      feedback.textContent = "ACCESS DENIED · CHECK THE COMMAND AND TRY AGAIN.";
      input.value = "";
      updateBlueTerminalConsole(stationId);
      input.focus();
      return;
    }

    if (state.progress === spec.commands.length - 1) {
      state.transcript.push("access: PERMISSION DENIED....and...");
      state.transcript.push("YOU DIDN'T SAY THE MAGIC WORD!");
      state.transcript.push("YOU DIDN'T SAY THE MAGIC WORD!");
    } else {
      state.transcript.push("access: PERMISSION DENIED.");
    }
    state.progress += 1;
    state.imageStep = Math.min(state.imageStep + 1, spec.imageFrames.length - 1);
    input.value = "";
    updateStationGameImage(stationId);
    updateBlueTerminalConsole(stationId);
    updateStationGameCard(stationId);

    if (state.progress === spec.commands.length) {
      feedback.textContent = "TRANSCRIPT COMPLETE · SECURITY RESPONSE RECORDED.";
      finishStationGame(stationId);
      return;
    }

    feedback.textContent = `COMMAND ${state.progress} OF ${spec.commands.length} ACCEPTED · CONSOLE RESPONSE RECORDED.`;
    input.focus();
    updateTutorial(true);
  };

  const updateStationGameCard = (stationId) => {
    const spec = stationGameSpecs[stationId];
    const state = stationGameState[stationId];
    const card = byId(`station-game-${stationId}`);
    if (!card || !spec || !state) return;
    card.classList.toggle("game-complete", state.complete);
    card.querySelector(`[data-game-status="${stationId}"]`).textContent = state.complete ? "CLEARED" : "READY";
    const progress = card.querySelector(`[data-game-progress="${stationId}"]`);
    if (spec.mode === "switches") progress.textContent = `${state.toggles.map((value) => value ? "ON" : "OFF").join(" · ")}`;
    else if (spec.mode === "checklist") progress.textContent = `${state.checks.filter(Boolean).length} / ${state.checks.length} SYSTEMS`;
    else if (spec.mode === "choice") progress.textContent = state.selected < 0 ? "NO CAMERA SELECTED" : spec.controls[state.selected];
    else if (spec.mode === "typing") progress.textContent = `${state.progress} / ${spec.commands.length} COMMANDS`;
    else if (spec.mode !== "vehicle") progress.textContent = `${state.progress} / ${spec.target.length} INPUTS`;
    card.querySelectorAll(".station-game-control").forEach((button) => {
      if (button.dataset.gameAction === "reset") return;
      const index = Number(button.dataset.gameIndex);
      const pressed = button.dataset.gameAction === "toggle-switch" && state.toggles[index]
        || button.dataset.gameAction === "toggle-check" && state.checks[index]
        || button.dataset.gameAction === "select-choice" && state.selected === index;
      button.classList.toggle("selected", Boolean(pressed));
      if (button.hasAttribute("aria-pressed")) button.setAttribute("aria-pressed", String(Boolean(pressed)));
      button.disabled = state.complete;
      if (button.dataset.gameAction === "sequence" && spec.mode === "sequence") {
        button.classList.toggle("sequence-next", !state.complete && spec.target[state.progress] === index);
      }
    });
    if (spec.mode === "typing") {
      card.querySelector(`[data-terminal-input="${stationId}"]`).disabled = state.complete;
      updateBlueTerminalConsole(stationId);
    } else {
      const next = getStationCommandAction(stationId);
      const prompt = card.querySelector(`[data-station-command-prompt="${stationId}"]`);
      const output = card.querySelector(`[data-station-command-output="${stationId}"]`);
      const input = card.querySelector(`[data-station-command-input="${stationId}"]`);
      stopCommandTyping(input);
      prompt.textContent = state.complete ? "MODULE COMPLETE" : `TYPE COMMAND: ${next.command.toUpperCase()}`;
      output.textContent = state.commandTranscript.length
        ? state.commandTranscript.slice(-6).join("\n")
        : `${spec.name.toUpperCase()} · READY`;
      input.disabled = state.complete;
      input.placeholder = state.complete ? "MODULE COMPLETE" : "Type command and press Enter";
      card.querySelector(".auto-type-button").disabled = state.complete;
    }
  };

  const stationMatchesActiveObjective = (stationId) => {
    if (missionPhase === 0) return ["power", "gate", "network"][missionStep] === stationId;
    if (missionPhase === 1) return ["camera", "tracking", "gate"][missionStep] === stationId;
    if (missionPhase === 3) return ["blue-terminal", "operations", "park-network"][missionStep] === stationId;
    return false;
  };

  const finishStationGame = (stationId) => {
    const state = stationGameState[stationId];
    if (!state || state.complete) return;
    state.complete = true;
    const feedback = byId(`station-game-${stationId}`).querySelector(`[data-game-feedback="${stationId}"]`);
    feedback.textContent = `${stationGameSpecs[stationId].name.toUpperCase()} · MODULE CLEARED.`;
    updateStationGameCard(stationId);
    addLog(`${stationGameSpecs[stationId].name} mini-game cleared.`, "MODULE CLEAR");
    byId("monitor-feedback-text").textContent = `${stationGameSpecs[stationId].name.toUpperCase()} · MODULE CLEARED.`;
    const monitorControl = byId(`monitor-${stationId}`)?.querySelector(".monitor-hit-target");
    if (stationMatchesActiveObjective(stationId) && monitorControl && !monitorControl.disabled) {
      if (stationId === "camera") cameraFrameIndex = 2;
      if (stationId === "tracking") paddockScan = 1;
      if (stationId === "blue-terminal") blueTerminalIndex = 2;
      monitorControl.click();
    } else {
      feedback.textContent += " PRACTICE CLEAR · MODULES DO NOT ALTER LOCKED INCIDENTS.";
    }
  };

  const resetStationGamesForPhase = (phase) => {
    const stations = [
      ["power", "gate", "network"],
      ["camera", "tracking", "gate"],
      ["vehicle"],
      ["blue-terminal", "operations", "park-network"]
    ][phase] || [];
    stations.forEach((stationId) => {
      const state = stationGameState[stationId];
      const spec = stationGameSpecs[stationId];
      state.progress = 0;
      state.selected = -1;
      state.imageStep = 0;
      state.complete = false;
      state.transcript = [];
      state.commandTranscript = [];
      state.toggles = spec.mode === "switches" ? [false, false, false] : [];
      state.checks = spec.mode === "checklist" ? [false, false, false] : [];
      updateStationGameImage(stationId);
      updateStationGameCard(stationId);
      byId(`station-game-${stationId}`).querySelector(`[data-game-feedback="${stationId}"]`).textContent =
        "MODULE READY · BEGIN THE INCIDENT CHALLENGE.";
    });
  };

  const tutorialCue = () => {
    const cue = (selector, task, instruction, number) => ({ selector, task, instruction, number });
    if (missionPhase >= missionStages.length) return null;
    if (integrity === 0) {
      return cue("#reset-drill", "The drill has failed", "Containment reached zero. Click Reset Drill to start the campaign again.", 1);
    }

    if (missionPhase === 0 && missionStep === 0) {
      const state = stationGameState.power;
      const nextSwitch = state.toggles.findIndex((value, index) => value !== stationGameSpecs.power.target[index]);
      if (nextSwitch >= 0) {
        const label = stationGameSpecs.power.controls[nextSwitch];
        const number = 1 + Number(state.toggles[0]) + Number(state.toggles[2]);
        const command = getStationCommandAction("power").command;
        return cue("#station-game-power [data-station-command-input]", `POWER REROUTE · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to set ${label} correctly. The final breaker pattern is ON · OFF · ON.`, number);
      }
      const command = getStationCommandAction("power").command;
      return cue("#station-game-power [data-station-command-input]", `POWER REROUTE · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to power the perimeter.`, 3);
    }
    if (missionPhase === 0 && missionStep === 1) {
      const state = stationGameState.gate;
      const command = getStationCommandAction("gate").command;
      return cue("#station-game-gate [data-station-command-input]", `SEAL THE EAST GATE · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to secure the perimeter gate.`, 4 + state.progress);
    }
    if (missionPhase === 0 && missionStep === 2) {
      const state = stationGameState.network;
      const command = getStationCommandAction("network").command;
      return cue("#station-game-network [data-station-command-input]", `RESTORE NETWORK · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to reconnect the park relay.`, 7 + state.progress);
    }
    if (missionPhase === 1 && missionStep === 0) {
      const state = stationGameState.camera;
      if (state.selected !== stationGameSpecs.camera.target) {
        const command = getStationCommandAction("camera").command;
        return cue("#station-game-camera [data-station-command-input]", `FIND THE PADDOCK MOTION · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to select the camera feed with movement near the paddock.`, 10);
      }
      const command = getStationCommandAction("camera").command;
      return cue("#station-game-camera [data-station-command-input]", `CONFIRM THE CAMERA FEED · TYPE ${command.toUpperCase()}`, `CAM 07 is selected. Type "${command}" and press Enter to verify the motion.`, 11);
    }
    if (missionPhase === 1 && missionStep === 1) {
      const state = stationGameState.tracking;
      const command = getStationCommandAction("tracking").command;
      return cue("#station-game-tracking [data-station-command-input]", `CONFIRM MOTION · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to follow the trace.`, 12 + state.progress);
    }
    if (missionPhase === 1 && missionStep === 2) {
      const state = stationGameState.gate;
      const command = getStationCommandAction("gate").command;
      return cue("#station-game-gate [data-station-command-input]", `CONTAIN THE PADDOCK · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to seal the paddock fence.`, 15 + state.progress);
    }
    if (missionPhase === 2) {
      const waypoint = routeWaypoints[routeStep];
      const command = `navigate ${waypoint.name.toLowerCase()}`;
      return cue("#route-command-input", `TOUR EVACUATION · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to guide the vehicle along the safe route.`, 18 + routeStep);
    }
    if (missionPhase === 3 && missionStep === 0) {
      const state = stationGameState["blue-terminal"];
      const command = stationGameSpecs["blue-terminal"].commands[state.progress];
      return cue("#station-game-blue-terminal [data-terminal-input]", `TYPE COMMAND ${state.progress + 1} OF 3`, `Type "${command}" exactly, then press Enter or select ENTER. The console responds just like the screenshot sequence.`, 21 + state.progress);
    }
    if (missionPhase === 3 && missionStep === 1) {
      const state = stationGameState.operations;
      const unchecked = state.checks.findIndex((checked) => !checked);
      if (unchecked >= 0) {
        const command = getStationCommandAction("operations").command;
        return cue("#station-game-operations [data-station-command-input]", `ISLAND DIAGNOSTICS · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to include the system in the diagnostic.`, 24 + state.checks.filter(Boolean).length);
      }
      const command = getStationCommandAction("operations").command;
      return cue("#station-game-operations [data-station-command-input]", `ISLAND DIAGNOSTICS · TYPE ${command.toUpperCase()}`, `All three systems are selected. Type "${command}" and press Enter to test them.`, 27);
    }
    if (missionPhase === 3 && missionStep === 2) {
      const state = stationGameState["park-network"];
      const command = getStationCommandAction("park-network").command;
      return cue("#station-game-park-network [data-station-command-input]", `VERIFY THE SUBNET · TYPE ${command.toUpperCase()}`, `Type "${command}" and press Enter to confirm the park network.`, 28 + state.progress);
    }
    return null;
  };

  const updateTutorial = (scrollToTarget = false) => {
    const panel = byId("tutorial-guide");
    const previousTarget = tutorialTarget;
    if (tutorialTarget) document.querySelector(tutorialTarget)?.classList.remove("tutorial-target");
    tutorialTarget = null;
    if (!tutorialEnabled || !gameStarted) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const cue = tutorialCue();
    if (!cue) {
      byId("tutorial-kicker").textContent = "GUIDED TUTORIAL · COMPLETE";
      byId("tutorial-heading").textContent = "You’re ready for the night shift.";
      byId("tutorial-task").textContent = "ALL 30 GUIDED ACTIONS COMPLETE";
      byId("tutorial-instruction").textContent = "You restored the perimeter, contained the paddock, guided the evacuation, and brought the island network back online.";
      byId("tutorial-progress").textContent = "30 / 30 · COMPLETE";
      byId("tutorial-show-control").hidden = true;
      return;
    }
    byId("tutorial-kicker").textContent = `GUIDED TUTORIAL · INCIDENT ${String(missionPhase + 1).padStart(2, "0")} OF 04`;
    byId("tutorial-heading").textContent = cue.task;
    byId("tutorial-task").textContent = "COMPLETE THE HIGHLIGHTED ACTION";
    byId("tutorial-instruction").textContent = cue.instruction;
    byId("tutorial-progress").textContent = `ACTION ${cue.number} / 30`;
    byId("tutorial-show-control").hidden = false;
    const target = document.querySelector(cue.selector);
    if (target && !target.disabled) {
      tutorialTarget = cue.selector;
      target.classList.add("tutorial-target");
      if (scrollToTarget || previousTarget !== tutorialTarget) target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const startTutorial = () => {
    tutorialEnabled = true;
    updateTutorial(true);
  };

  const stopTutorial = () => {
    tutorialEnabled = false;
    updateTutorial();
  };

  const refreshAutoPlayControl = () => {
    const status = byId("autoplay-status");
    document.querySelectorAll("[data-autoplay-toggle]").forEach((button) => {
      button.setAttribute("aria-pressed", String(autoPlayEnabled));
      button.setAttribute("aria-label", autoPlayEnabled ? "Pause screenshot autoplay" : "Play screenshots automatically");
      const label = button.querySelector("[data-autoplay-label]");
      if (label) label.textContent = autoPlayEnabled ? "PAUSE SCREENSHOTS" : "PLAY SCREENSHOTS";
      const symbol = button.querySelector("[data-autoplay-symbol]");
      if (symbol) symbol.textContent = autoPlayEnabled ? "Ⅱ" : "▶";
    });
    if (autoPlayEnabled) {
      status.textContent = "SCREENSHOT ARCHIVE PLAYING · CAMPAIGN IS PLAYER-CONTROLLED";
      status.className = "autoplay-status";
    } else {
      status.textContent = "SCREENSHOT AUTOPLAY PAUSED · PLAY THE CAMPAIGN YOURSELF";
      status.className = "autoplay-status paused";
    }
  };

  const setAutoPlay = (enabled) => {
    autoPlayEnabled = enabled;
    if (enabled) {
      if (playback === null) startPlayback();
    } else {
      stopPlayback();
    }
    refreshAutoPlayControl();
  };

  const updateMonitorMission = () => {
    const phaseZeroActions = ["power", "gate", "network"];
    const targetLabels = {
      power: [["BACKUP FEED · READY", "GENERATOR B · 71%"], ["PERIMETER FEED · LIVE", "GENERATOR B · ONLINE"]],
      gate: [["GATE MOTOR · STANDBY", "EAST GATE · OPEN"], ["GATE SEALED · HOLDING", "EAST GATE · SECURE"]],
      network: [["REBOOT · READY", "LINK · 64%"], ["NETWORK · RESTORED", "LINK · 100%"]]
    };
    phaseZeroActions.forEach((action, index) => {
      const state = targetLabels[action][missionPhase === 0 && missionStep > index || missionPhase > 0 ? 1 : 0];
      setMonitorOutput(action, state[0], state[1]);
      const button = byId(`monitor-${action}`).querySelector(".monitor-hit-target");
      button.disabled = missionPhase !== 0 || missionStep > index || integrity === 0 || missionPhase >= missionStages.length;
      button.classList.toggle("target-current", missionPhase === 0 && missionStep === index);
    });
    const cameraTarget = missionPhase === 1 && missionStep === 0;
    const trackingTarget = missionPhase === 1 && missionStep === 1;
    const paddockGateTarget = missionPhase === 1 && missionStep === 2;
    const cameraButton = byId("monitor-camera").querySelector(".monitor-hit-target");
    cameraButton.disabled = !cameraTarget || integrity === 0 || missionPhase >= missionStages.length;
    cameraButton.classList.toggle("target-current", cameraTarget);
    const trackingButton = byId("monitor-tracking").querySelector(".monitor-hit-target");
    trackingButton.disabled = !trackingTarget || integrity === 0 || missionPhase >= missionStages.length;
    trackingButton.classList.toggle("target-current", trackingTarget);
    const gateButton = byId("monitor-gate").querySelector(".monitor-hit-target");
    gateButton.disabled = missionPhase === 1
      ? !paddockGateTarget || integrity === 0
      : missionPhase !== 0 || missionStep > 1 || integrity === 0 || missionPhase >= missionStages.length;
    gateButton.classList.toggle("target-current", paddockGateTarget || missionPhase === 0 && missionStep === 1);
    const blueTerminalButton = byId("monitor-blue-terminal").querySelector(".monitor-hit-target");
    blueTerminalButton.disabled = missionPhase >= missionStages.length || missionPhase === 3 && (missionStep !== 0 || integrity === 0);
    blueTerminalButton.classList.toggle("target-current", missionPhase === 3 && missionStep === 0);
    const operationsButton = byId("monitor-operations").querySelector(".monitor-hit-target");
    operationsButton.disabled = missionPhase >= missionStages.length || missionPhase === 3 && (missionStep !== 1 || integrity === 0);
    operationsButton.classList.toggle("target-current", missionPhase === 3 && missionStep === 1);
    const parkNetworkButton = byId("monitor-park-network").querySelector(".monitor-hit-target");
    parkNetworkButton.disabled = missionPhase >= missionStages.length || missionPhase === 3 && (missionStep !== 2 || integrity === 0);
    parkNetworkButton.classList.toggle("target-current", missionPhase === 3 && missionStep === 2);
  };

  function attemptMissionAction(action) {
    const expected = ["power", "gate", "network"][missionStep];
    if (missionPhase !== 0 || missionStep >= missionStages[missionPhase].steps.length || integrity === 0) return false;
    if (action !== expected) {
      shiftAlerts += 1;
      byId("shift-alerts").textContent = String(shiftAlerts).padStart(2, "0");
      setIntegrity(integrity - 8);
      addLog("Incorrect sequence. Containment integrity reduced.", "CAUTION", true);
      byId("monitor-feedback-text").textContent = "WRONG SEQUENCE · CHECK THE DRILL ORDER.";
      if (integrity === 0) {
        byId("mission-title").innerHTML = "Drill failed.<br>Try again.";
        addLog("Containment drill failed. Reset to try again.", "FAILED", true);
        document.querySelectorAll(".action-button").forEach((item) => { item.disabled = true; });
      }
      if (integrity === 0) updateMission();
      else updateMonitorMission();
      return false;
    }
    actionHandlers[action]();
    advanceMissionStep(`SYSTEM CONFIRMED · ${action.toUpperCase()} RESTORED.`);
    return true;
  }

  const renderControlRoom = () => {
    const grid = byId("monitor-grid");
    controlStations.forEach((station, index) => {
      const card = document.createElement("article");
      card.className = "monitor-card";
      card.id = `monitor-${station.id}`;
      card.dataset.station = station.id;
      card.tabIndex = 0;
      card.setAttribute("role", "group");
      card.setAttribute("aria-label", `${station.name}. Activate to ${station.button.toLowerCase()}.`);

      const header = document.createElement("div");
      header.className = "monitor-header";
      const title = document.createElement("div");
      title.className = "monitor-title";
      const number = document.createElement("span");
      number.className = "monitor-number";
      number.textContent = String(index + 1).padStart(2, "0");
      const heading = document.createElement("h3");
      heading.textContent = station.name;
      const tag = document.createElement("span");
      tag.className = "monitor-tag";
      tag.textContent = station.tag;
      title.append(number, heading, tag);
      const live = document.createElement("span");
      live.className = "monitor-live";
      live.setAttribute("aria-label", "Station online");
      header.append(title, live);

      const screen = document.createElement("div");
      screen.className = "monitor-display";
      const screenImage = document.createElement("img");
      screenImage.className = "monitor-image";
      screenImage.alt = `${station.name} archival computer-screen reference`;
      screenImage.loading = "lazy";
      const glass = document.createElement("span");
      glass.className = "monitor-glass";
      glass.setAttribute("aria-hidden", "true");
      const interfaceLabel = document.createElement("span");
      interfaceLabel.className = "monitor-interface-label";
      interfaceLabel.textContent = "ISLAND SECURITY";
      const target = document.createElement("button");
      target.className = "monitor-hit-target";
      target.type = "button";
      target.dataset.station = station.id;
      target.setAttribute("aria-label", `${station.button}: ${station.description}`);
      target.title = `${station.button} — ${station.description}`;
      target.innerHTML = '<span class="target-crosshair" aria-hidden="true">⌖</span><span class="target-word">CLICK</span>';
      screen.append(screenImage, glass, interfaceLabel, target);

      const footer = document.createElement("div");
      footer.className = "monitor-footer";
      const output = document.createElement("span");
      output.className = "monitor-output";
      output.textContent = station.output;
      const command = document.createElement("span");
      command.className = "monitor-command";
      command.textContent = station.button;
      footer.append(output, command);

      const detail = document.createElement("p");
      detail.className = "monitor-description";
      detail.textContent = station.description;
      card.append(header, screen, footer, detail);
      grid.append(card);
      setMonitorAnchor(station.id, station.frame);
    });
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.setInterval(animateMonitorFrames, 900);
    }

    grid.addEventListener("click", (event) => {
      const target = event.target.closest(".monitor-hit-target");
      if (!target || target.disabled) return;
      const station = controlStations.find((item) => item.id === target.dataset.station);
      if (!station) return;
      clickedControls += 1;
      byId("screen-click-count").textContent = `${clickedControls} ${clickedControls === 1 ? "ACTION" : "ACTIONS"}`;
      if (station.kind === "mission") {
        if (missionPhase === 1 && station.id === "gate" && missionStep === 2) {
          byId("system-fence-status").textContent = "PADDOCK SEALED";
          byId("system-fence-note").textContent = "Animal safely contained";
          byId("system-fence-indicator").classList.remove("warning-indicator");
          setMonitorOutput("gate", "PADDOCK · SECURE", "PADDOCK 02 · SEALED");
          addLog("Paddock sealed. Movement contained.", "SECURE");
          advanceMissionStep("PADDOCK SEALED · MOVEMENT CONTAINED.");
          return;
        }
        const successful = attemptMissionAction(station.id);
        if (successful) setMonitorOutput(station.id, "COMMAND ACCEPTED · LIVE", "SYSTEM · ONLINE");
        return;
      }
      if (station.kind === "scan") {
        const scan = Number(byId(`monitor-${station.id}`).dataset.scan || 0) + 1;
        byId(`monitor-${station.id}`).dataset.scan = String(scan);
        const isMap = station.id === "map";
        if (station.id === "operations") operationsScan = scan;
        if (station.id === "park-network") subnetScan = scan;
        const result = isMap ? `SECTOR ${String(scan).padStart(2, "0")} · CLEAR` : `SCAN ${String(scan).padStart(2, "0")} · CLEAR`;
        setMonitorOutput(station.id, result, `${station.tag.split(" · ")[0]} · ${String(scan).padStart(2, "0")}`);
        byId("monitor-feedback-text").textContent = `${station.name} SCAN COMPLETE · ${scan} ${isMap ? "SECTORS" : "CHECKS"} CLEAR.`;
        addLog(`${station.name} scan complete. ${scan} ${isMap ? "sectors" : "checks"} clear.`, "SCANNED");
        if (missionPhase === 3 && station.id === "operations" && missionStep === 1) {
          advanceMissionStep("ISLAND DIAGNOSTICS COMPLETE · VERIFY THE PARK SUBNET.");
        } else if (missionPhase === 3 && station.id === "park-network" && missionStep === 2) {
          advanceMissionStep("PARK SUBNET VERIFIED · SHIFT COMPLETE.");
        }
      } else if (station.kind === "camera") {
        cameraFrameIndex = (cameraFrameIndex + 1) % cameraFrames.length;
        setMonitorAnchor("camera", cameraFrames[cameraFrameIndex]);
        setMonitorOutput("camera", `CAM ${String(cameraFrameIndex + 4).padStart(2, "0")} · LIVE`, `CAMERA ${cameraFrameIndex + 4} · LIVE`);
        const foundMotion = missionPhase === 1 && missionStep === 0 && cameraFrameIndex === 3;
        byId("monitor-feedback-text").textContent = foundMotion
          ? "MOTION LOCATED · CAM 07 · SCAN THE PADDOCK TRACKING GRID."
          : missionPhase === 1 && missionStep === 0
            ? `CAM ${String(cameraFrameIndex + 4).padStart(2, "0")} CLEAR · KEEP SEARCHING FOR CAM 07.`
            : `CAMERA FEED CYCLED · CAM ${cameraFrameIndex + 4} IS LIVE.`;
        addLog(`Camera feed switched to channel ${cameraFrameIndex + 4}.`, "LIVE");
        if (foundMotion) {
          addLog("Motion located on camera 07. Confirm on the tracking grid.", "TARGET");
          advanceMissionStep("MOTION LOCATED · CONFIRM THE TRACE ON THE TRACKING GRID.");
        }
      } else if (station.kind === "vehicle") {
        byId("monitor-feedback-text").textContent = "TOUR VEHICLE LINKED · NAVIGATOR READY.";
        setMonitorOutput("vehicle", "NAVIGATOR LINKED · READY", "VEHICLE 05 · ONLINE");
        addLog("Tour vehicle 05 linked to the park navigator.", "LINKED");
        startCarPlayback();
        byId("vehicle-game").scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (station.kind === "access") {
        const armed = byId("monitor-access").dataset.verified === "true";
        byId("monitor-access").dataset.verified = String(!armed);
        const label = armed ? "AUTHORIZATION · PENDING" : "OVERRIDE · VERIFIED";
        setMonitorOutput("access", label, armed ? "GATE 03 · MANUAL" : "GATE 03 · VERIFIED");
        byId("monitor-feedback-text").textContent = armed ? "MANUAL OVERRIDE RETURNED TO STANDBY." : "ACCESS CONTROL VERIFIED · MANUAL SWITCH SAFE.";
        addLog(armed ? "Manual override returned to standby." : "Manual gate override verified.", armed ? "STANDBY" : "VERIFIED");
      } else if (station.kind === "terminal") {
        blueTerminalIndex = (blueTerminalIndex + 1) % blueTerminalFrames.length;
        setMonitorAnchor(station.id, blueTerminalFrames[blueTerminalIndex]);
        const states = ["ISLAND LINK · STANDBY", "SYSTEM LOG · REVIEW", "ACCESS TABLE · READY", "PARK NODE · ONLINE", "ISLAND LINK · ACTIVE"];
        const state = states[blueTerminalIndex];
        setMonitorOutput(station.id, state, `CONSOLE ${String(blueTerminalIndex + 1).padStart(2, "0")} · ACTIVE`);
        byId("monitor-feedback-text").textContent = `BLUE SCREEN CONSOLE · ${state}.`;
        addLog(`Blue-screen terminal switched to ${state.toLowerCase()}.`, "CONSOLE");
        if (missionPhase === 3 && missionStep === 0 && blueTerminalIndex === 3) {
          advanceMissionStep("PARK NODE ONLINE · RUN ISLAND DIAGNOSTICS.");
        }
      } else if (station.kind === "relay") {
        const panel = byId(`monitor-${station.id}`);
        const acknowledged = panel.dataset.acknowledged !== "true";
        panel.dataset.acknowledged = String(acknowledged);
        setMonitorOutput(station.id, acknowledged ? "FENCE ALERT · ACKNOWLEDGED" : "FENCE ALERT · UNACKNOWLEDGED", acknowledged ? "T-REX PADDOCK · REVIEW" : "T-REX PADDOCK · ALERT");
        byId("monitor-feedback-text").textContent = acknowledged
          ? "PADDOCK FENCE ALERT ACKNOWLEDGED · CHECK THE TRACKING GRID."
          : "PADDOCK FENCE ALERT RETURNED TO UNACKNOWLEDGED.";
        addLog(acknowledged ? "T-Rex paddock fence alert acknowledged." : "T-Rex paddock alert returned to standby.", acknowledged ? "ACKNOWLEDGED" : "ALERT");
      } else if (station.kind === "tracking") {
        paddockScan += 1;
        const detected = paddockScan % 2 === 0;
        setMonitorOutput("tracking", detected ? "MOTION TRACE · DETECTED" : "MOTION TRACE · CLEAR", `PADDOCK 0${2 + (paddockScan % 4)} · SCAN`);
        byId("monitor-feedback-text").textContent = detected
          ? "MOVEMENT CONFIRMED · SEAL THE PADDOCK FENCE."
          : missionPhase === 1 && missionStep === 1
            ? "NO TRACE YET · SCAN AGAIN TO CONFIRM THE MOTION."
            : "PADDOCK GRID SWEPT · NO MOVEMENT.";
        addLog(detected ? "Motion trace detected in the paddock grid." : "Paddock grid sweep complete. No movement.", detected ? "DETECTED" : "CLEAR", detected);
        if (missionPhase === 1 && missionStep === 1 && detected) {
          advanceMissionStep("MOVEMENT CONFIRMED · SEAL THE PADDOCK FENCE.");
        }
      }
    });
  };

  document.querySelectorAll(".action-button").forEach((button) => {
    button.addEventListener("click", () => attemptMissionAction(button.dataset.action));
  });

  const resetDrill = () => {
    stopAllPrimaryTerminalPlayback();
    stopArcadePlayback();
    arcadeState.running = false;
    arcadeState.accepting = false;
    arcadeState.round = 1;
    arcadeState.lives = 3;
    arcadeState.score = 0;
    arcadeState.streak = 0;
    arcadeState.bestStreak = 0;
    arcadeState.sequence = [];
    arcadeState.inputPosition = 0;
    byId("arcade-message").textContent = "Ready when you are, operator.";
    updateArcadeDisplay();
    if (autoPlayEnabled) setAutoPlay(false);
    stopPlayback();
    stopCarPlayback();
    missionPhase = 0;
    missionStep = 0;
    heroIndex = 0;
    shiftAlerts = 0;
    stageStartAlerts = 0;
    shiftSeconds = 0;
    incidentMedals = Array(missionStages.length).fill("");
    setShiftScore(0);
    byId("shift-alerts").textContent = "00";
    byId("shift-elapsed").textContent = "00:00";
    setIntegrity(82);
    byId("mission-title").innerHTML = "Restore island<br>security.";
    byId("mission-card").classList.remove("resolved");
    byId("power-value").textContent = "71";
    byId("power-meter").style.width = "71%";
    byId("system-power-status").textContent = "GENERATOR B";
    byId("system-power-note").textContent = "Backup circuit available";
    byId("system-power-indicator").classList.add("warning-indicator");
    byId("system-fence-status").textContent = "NORTH CIRCUIT";
    byId("system-fence-note").textContent = "East gate requires attention";
    byId("system-fence-indicator").classList.add("warning-indicator");
    byId("network-value").textContent = "64";
    byId("network-meter").style.width = "64%";
    byId("system-network-status").textContent = "BACKUP LINK";
    byId("system-network-note").textContent = "Park network intermittent";
    byId("system-network-indicator").classList.add("warning-indicator");
    document.querySelectorAll(".action-button").forEach((button) => { button.disabled = false; });
    if (byId("monitor-camera")) {
      cameraFrameIndex = 0;
      setMonitorOutput("camera", "18 OF 21 · ONLINE", "CAM 04 · LIVE");
    }
    if (byId("monitor-access")) {
      byId("monitor-access").dataset.verified = "false";
      setMonitorOutput("access", "AUTHORIZATION · PENDING", "GATE 03 · MANUAL");
    }
    if (byId("monitor-tracking")) {
      setMonitorOutput("tracking", "MOTION TRACE · STANDBY", "PADDOCK 02 · SCAN");
    }
    paddockScan = 0;
    operationsScan = 0;
    subnetScan = 0;
    blueTerminalIndex = 0;
    if (byId("monitor-operations")) {
      byId("monitor-operations").dataset.scan = "0";
      setMonitorOutput("operations", "DIAGNOSTICS · READY", "OPERATIONS · ONLINE");
    }
    if (byId("monitor-blue-terminal")) {
      byId("monitor-blue-terminal").dataset.acknowledged = "false";
      setMonitorAnchor("blue-terminal", controlStations.find((station) => station.id === "blue-terminal").frame);
      setMonitorOutput("blue-terminal", "ISLAND LINK · STANDBY", "SYSTEM CONSOLE · READY");
    }
    if (byId("monitor-paddock-panel")) {
      byId("monitor-paddock-panel").dataset.acknowledged = "false";
      setMonitorOutput("paddock-panel", "FENCE ALERT · UNACKNOWLEDGED", "T-REX PADDOCK · ALERT");
    }
    if (byId("monitor-park-network")) {
      byId("monitor-park-network").dataset.scan = "0";
      setMonitorOutput("park-network", "SUBNET 01 · READY", "SUBNET GRID · LIVE");
    }
    Object.keys(stationGameSpecs).forEach((stationId) => {
      const state = stationGameState[stationId];
      state.progress = 0;
      state.selected = -1;
      state.imageStep = 0;
      state.complete = false;
      state.transcript = [];
      state.commandTranscript = [];
      state.toggles = stationGameSpecs[stationId].mode === "switches" ? [false, false, false] : [];
      state.checks = stationGameSpecs[stationId].mode === "checklist" ? [false, false, false] : [];
      updateStationGameImage(stationId);
      updateStationGameCard(stationId);
      byId(`station-game-${stationId}`).querySelector(`[data-game-feedback="${stationId}"]`).textContent =
        stationGameSpecs[stationId].mode === "vehicle" ? "The navigator has its own full play area below." : "MODULE READY · BEGIN THE STATION CHALLENGE.";
    });
    byId("victory-screen").hidden = true;
    document.body.classList.remove("menu-open");
    if (byId("monitor-power")) setMonitorOutput("power", "BACKUP FEED · READY", "GENERATOR B · 71%");
    if (byId("monitor-gate")) setMonitorOutput("gate", "GATE MOTOR · STANDBY", "EAST GATE · OPEN");
    if (byId("monitor-network")) setMonitorOutput("network", "REBOOT · READY", "LINK · 64%");
    if (byId("monitor-map")) setMonitorOutput("map", "SECTOR 04 · STANDBY", "PARK GIS · 04");
    if (byId("monitor-map")) byId("monitor-map").dataset.scan = "0";
    if (byId("monitor-camera")) setMonitorAnchor("camera", controlStations.find((station) => station.id === "camera").frame);
    if (byId("monitor-vehicle")) {
      setMonitorOutput("vehicle", "EASTERN LOOP · READY", "VEHICLE 05 · IDLE");
    }
    clickedControls = 0;
    byId("screen-click-count").textContent = "0 ACTIONS";
    byId("monitor-feedback-text").textContent = "SELECT A LIT CONTROL TO INTERACT WITH THE PARK SYSTEM.";
    byId("event-log").replaceChildren();
    addLog("Night-shift drill initialized. Perimeter network unstable.", "ATTENTION", true);
    updateSystemsFromProgress();
    resetRoute();
    updateFrame(0);
    renderHero();
    updateMission();
  };

  const setCarFrame = (position) => {
    carFrameIndex = (position + carFrames.length) % carFrames.length;
    const filename = frames[carFrames[carFrameIndex]];
    byId("car-capture-image").src = `png/${filename}`;
    byId("car-capture-image").alt = `Tour vehicle navigator screenshot ${carFrameIndex + 1} of ${carFrames.length} · ${frameTime(filename)}`;
    setStationGameFrame("vehicle", carFrames[carFrameIndex]);
    byId("car-reference-image").src = `png/${filename}`;
    byId("car-reference-image").alt = `Original tour-vehicle screenshot from ${frameTime(filename)}`;
    byId("car-capture-count").textContent = `CAPTURE ${String(carFrameIndex + 1).padStart(2, "0")} / ${String(carFrames.length).padStart(2, "0")}`;
  };

  const updateSystemsFromProgress = () => {
    const powerRestored = missionPhase > 0 || missionPhase === 0 && missionStep > 0;
    const gateSealed = missionPhase > 0 || missionPhase === 0 && missionStep > 1;
    const networkRestored = missionPhase > 0 || missionPhase === 0 && missionStep > 2;
    byId("power-value").textContent = powerRestored ? "88" : "71";
    byId("power-meter").style.width = `${powerRestored ? 88 : 71}%`;
    byId("system-power-status").textContent = powerRestored ? "BACKUP ONLINE" : "GENERATOR B";
    byId("system-power-note").textContent = powerRestored ? "Generator B rerouted" : "Backup circuit available";
    byId("system-power-indicator").classList.toggle("warning-indicator", !powerRestored);
    byId("system-fence-status").textContent = gateSealed ? "EAST GATE SEALED" : "NORTH CIRCUIT";
    byId("system-fence-note").textContent = gateSealed ? "Perimeter holding" : "East gate requires attention";
    byId("system-fence-indicator").classList.toggle("warning-indicator", !gateSealed);
    byId("network-value").textContent = networkRestored ? "100" : "64";
    byId("network-meter").style.width = `${networkRestored ? 100 : 64}%`;
    byId("system-network-status").textContent = networkRestored ? "NETWORK ONLINE" : "BACKUP LINK";
    byId("system-network-note").textContent = networkRestored ? "Island link restored" : "Park network intermittent";
    byId("system-network-indicator").classList.toggle("warning-indicator", !networkRestored);
  };

  const setElapsedClock = () => {
    const hours = Math.floor(shiftSeconds / 3600);
    const minutes = Math.floor(shiftSeconds / 60) % 60;
    const seconds = shiftSeconds % 60;
    byId("shift-elapsed").textContent = hours > 0
      ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  const saveKey = "jurassicParkNightShift.save.v1";
  const saveStatus = (message) => { byId("menu-save-status").textContent = message; };
  const readStoredGame = () => {
    try {
      const serialized = localStorage.getItem(saveKey);
      if (!serialized) return { state: null, error: null };
      let state = JSON.parse(serialized);
      if (state?.version === 1) {
        state = {
          ...state,
          version: 3,
          missionPhase: state.missionPhase === 3 ? missionStages.length : state.missionPhase,
          blueTerminalIndex: 0,
          operationsScan: 0,
          subnetScan: 0,
          incidentMedals: Array(missionStages.length).fill(""),
          stageStartAlerts: state.shiftAlerts
        };
      } else if (state?.version === 2) {
        state = {
          ...state,
          version: 3,
          incidentMedals: Array(missionStages.length).fill(""),
          stageStartAlerts: state.shiftAlerts
        };
      }
      const integerInRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
      const valid = state && state.version === 3
        && integerInRange(state.missionPhase, 0, missionStages.length)
        && integerInRange(state.missionStep, 0, Math.max(...missionStages.map((stage) => stage.steps.length)) - 1)
        && integerInRange(state.integrity, 0, 100)
        && integerInRange(state.shiftScore, 0, 10000000)
        && integerInRange(state.shiftAlerts, 0, 100000)
        && integerInRange(state.stageStartAlerts, 0, state.shiftAlerts)
        && integerInRange(state.shiftSeconds, 0, 100000000)
        && integerInRange(state.routeStep, 0, routeWaypoints.length)
        && integerInRange(state.cameraFrameIndex, 0, 5)
        && integerInRange(state.blueTerminalIndex, 0, blueTerminalFrames.length - 1)
        && integerInRange(state.paddockScan, 0, 100000)
        && integerInRange(state.operationsScan, 0, 100000)
        && integerInRange(state.subnetScan, 0, 100000)
        && integerInRange(state.frameIndex, 0, frames.length - 1)
        && integerInRange(state.heroIndex, 0, heroMoments.length - 1)
        && Array.isArray(state.incidentMedals)
        && state.incidentMedals.length === missionStages.length
        && state.incidentMedals.every((medal) => ["", "GOLD", "SILVER", "BRONZE"].includes(medal));
      return valid ? { state, error: null } : { state: null, error: "Save data is invalid or from an unsupported version." };
    } catch (error) {
      return { state: null, error: `Could not read the save: ${error.message}` };
    }
  };

  const refreshMenu = () => {
    const stored = readStoredGame();
    byId("menu-load-button").disabled = stored.state === null;
    byId("menu-save-button").disabled = !gameStarted;
    byId("title-resume").hidden = !gameStarted;
    if (stored.error) saveStatus(stored.error);
    else if (stored.state) {
      const stage = Math.min(stored.state.missionPhase + 1, missionStages.length);
      saveStatus(`SHIFT ${String(stage).padStart(2, "0")} · SAVED ${new Date(stored.state.savedAt).toLocaleString()}`);
    } else saveStatus("NO SAVE DATA FOUND");
  };

  const collectSave = () => ({
    version: 3,
    savedAt: new Date().toISOString(),
    missionPhase,
    missionStep,
    integrity,
    shiftScore,
    shiftAlerts,
    stageStartAlerts,
    incidentMedals,
    shiftSeconds,
    routeStep,
    cameraFrameIndex,
    blueTerminalIndex,
    paddockScan,
    operationsScan,
    subnetScan,
    clickedControls,
    frameIndex,
    heroIndex
  });

  const saveGame = () => {
    if (!gameStarted) {
      saveStatus("START A SHIFT BEFORE SAVING");
      return false;
    }
    try {
      localStorage.setItem(saveKey, JSON.stringify(collectSave()));
    } catch (error) {
      saveStatus(`SAVE FAILED · ${error.message}`);
      return false;
    }
    refreshMenu();
    saveStatus(`GAME SAVED · ${new Date().toLocaleTimeString()}`);
    addLog("Night shift saved to this browser.", "SAVED");
    return true;
  };

  const restoreGame = (state) => {
    stopPlayback();
    stopCarPlayback();
    missionPhase = state.missionPhase;
    missionStep = state.missionStep;
    routeStep = state.routeStep;
    cameraFrameIndex = state.cameraFrameIndex;
    blueTerminalIndex = state.blueTerminalIndex;
    paddockScan = state.paddockScan;
    operationsScan = state.operationsScan;
    subnetScan = state.subnetScan;
    clickedControls = state.clickedControls;
    shiftAlerts = state.shiftAlerts;
    stageStartAlerts = state.stageStartAlerts;
    incidentMedals = [...state.incidentMedals];
    shiftSeconds = state.shiftSeconds;
    heroIndex = state.heroIndex;
    setShiftScore(state.shiftScore);
    setIntegrity(state.integrity);
    byId("shift-alerts").textContent = String(shiftAlerts).padStart(2, "0");
    updateIncidentAwards();
    setElapsedClock();
    byId("screen-click-count").textContent = `${clickedControls} ${clickedControls === 1 ? "ACTION" : "ACTIONS"}`;
    byId("monitor-map").dataset.scan = "0";
    setMonitorOutput("map", "SECTOR 04 · STANDBY", "PARK GIS · 04");
    byId("monitor-operations").dataset.scan = String(operationsScan);
    if (operationsScan > 0) setMonitorOutput("operations", `SCAN ${String(operationsScan).padStart(2, "0")} · CLEAR`, `OPERATIONS · ${String(operationsScan).padStart(2, "0")}`);
    byId("monitor-park-network").dataset.scan = String(subnetScan);
    if (subnetScan > 0) setMonitorOutput("park-network", `SCAN ${String(subnetScan).padStart(2, "0")} · CLEAR`, `SUBNET GRID · ${String(subnetScan).padStart(2, "0")}`);
    setMonitorAnchor("blue-terminal", blueTerminalFrames[blueTerminalIndex]);
    if (blueTerminalIndex > 0) {
      const terminalStates = ["ISLAND LINK · STANDBY", "SYSTEM LOG · REVIEW", "ACCESS TABLE · READY", "PARK NODE · ONLINE", "ISLAND LINK · ACTIVE"];
      setMonitorOutput("blue-terminal", terminalStates[blueTerminalIndex], `CONSOLE ${String(blueTerminalIndex + 1).padStart(2, "0")} · ACTIVE`);
    }
    if (missionPhase > 0 || missionPhase === 1 && missionStep > 0) {
      const feedFrames = [62, 64, 66, 68, 70, 72];
      setMonitorAnchor("camera", feedFrames[cameraFrameIndex]);
    }
    if (paddockScan > 0) {
      const detected = paddockScan % 2 === 0;
      setMonitorOutput("tracking", detected ? "MOTION TRACE · DETECTED" : "MOTION TRACE · CLEAR", `PADDOCK 0${2 + (paddockScan % 4)} · SCAN`);
    }
    updateSystemsFromProgress();
    const vehiclePosition = routeStep === 0 ? routeWaypoints[0] : routeWaypoints[routeStep - 1];
    byId("route-vehicle").style.left = vehiclePosition.left;
    byId("route-vehicle").style.top = vehiclePosition.top;
    byId("car-cursor").style.left = vehiclePosition.left;
    byId("car-cursor").style.top = vehiclePosition.top;
    setCarFrame(routeStep);
    refreshRoute();
    updateMission();
    updateFrame(state.frameIndex);
    renderHero();
    byId("event-log").replaceChildren();
    addLog(`Save restored · ${missionStages[Math.min(missionPhase, missionStages.length - 1)].category}.`, "LOADED");
    gameStarted = true;
    byId("title-screen").hidden = true;
    if (missionPhase === missionStages.length) {
      byId("victory-score").textContent = String(shiftScore).padStart(5, "0");
      byId("victory-time").textContent = byId("shift-elapsed").textContent;
      byId("victory-alerts").textContent = String(shiftAlerts).padStart(2, "0");
      byId("victory-screen").hidden = false;
      document.body.classList.add("menu-open");
    } else {
      byId("victory-screen").hidden = true;
      document.body.classList.remove("menu-open");
    }
  };

  const loadGame = () => {
    const stored = readStoredGame();
    if (stored.error) {
      saveStatus(stored.error);
      return false;
    }
    if (!stored.state) {
      saveStatus("NO SAVE FOUND · START A NEW GAME");
      return false;
    }
    restoreGame(stored.state);
    setAutoPlay(true);
    startTutorial();
    return true;
  };

  const openTitleMenu = () => {
    stopAllPrimaryTerminalPlayback();
    if (autoPlayEnabled) setAutoPlay(false);
    refreshMenu();
    byId("victory-screen").hidden = true;
    byId("exit-screen").hidden = true;
    byId("title-screen").hidden = false;
    document.body.classList.add("menu-open");
  };

  const closeTitleMenu = () => {
    byId("title-screen").hidden = true;
    document.body.classList.remove("menu-open");
  };

  const stopCarPlayback = () => {
    if (carPlayback !== null) window.clearInterval(carPlayback);
    carPlayback = null;
    byId("car-play-button").setAttribute("aria-label", "Play in-car screen animation");
    byId("car-play-button").querySelector(".play-symbol").textContent = "▶";
    byId("car-play-button").querySelector(".play-label").textContent = "ANIMATE";
  };

  const startCarPlayback = () => {
    if (carPlayback !== null) {
      stopCarPlayback();
      return;
    }
    byId("car-play-button").setAttribute("aria-label", "Pause in-car screen animation");
    byId("car-play-button").querySelector(".play-symbol").textContent = "Ⅱ";
    byId("car-play-button").querySelector(".play-label").textContent = "PAUSE";
    carPlayback = window.setInterval(() => setCarFrame(carFrameIndex + 1), 850);
  };

  const refreshRoute = () => {
    document.querySelectorAll(".waypoint").forEach((button, index) => {
      button.classList.toggle("complete", index < routeStep);
      button.classList.toggle("current", index === routeStep && routeStep < routeWaypoints.length);
      button.disabled = missionPhase !== 2 || integrity === 0 || routeStep === routeWaypoints.length;
    });
    document.querySelectorAll(".route-step").forEach((row, index) => {
      row.classList.toggle("complete", index < routeStep);
      row.classList.toggle("current", index === routeStep && routeStep < routeWaypoints.length);
      row.querySelector("strong").textContent = index < routeStep ? "CLEAR" : index === routeStep && routeStep < routeWaypoints.length ? "NEXT" : "LOCKED";
    });
    byId("route-safe").style.strokeDashoffset = String(100 - routeStep / routeWaypoints.length * 100);
    if (routeStep < routeWaypoints.length) {
      const current = routeWaypoints[routeStep];
      byId("route-instruction").textContent = current.instruction;
      byId("route-command-prompt").textContent = `TYPE COMMAND: NAVIGATE ${current.name.toUpperCase()}`;
      byId("route-distance").textContent = current.distance;
      byId("vehicle-state").classList.remove("route-arrived");
      byId("vehicle-state").classList.toggle("route-warning", routeStep > 0);
      byId("vehicle-state").querySelector("span:last-child").textContent = routeStep > 0 ? "ROUTE IN PROGRESS" : "VEHICLE LINKED";
      byId("route-complete").hidden = true;
    } else {
      byId("route-instruction").textContent = "DESTINATION REACHED · VEHICLE SECURE";
      byId("route-command-prompt").textContent = "ROUTE COMPLETE · PASSENGERS SAFE";
      byId("route-distance").textContent = "ROUTE 08.7 KM";
      byId("vehicle-state").classList.remove("route-warning");
      byId("vehicle-state").classList.add("route-arrived");
      byId("vehicle-state").querySelector("span:last-child").textContent = "PASSENGERS SAFE";
      byId("route-complete").hidden = false;
    }
    const routeInput = byId("route-command-input");
    routeInput.disabled = missionPhase !== 2 || integrity === 0 || routeStep === routeWaypoints.length;
    routeInput.placeholder = routeStep === routeWaypoints.length ? "ROUTE COMPLETE" : "Type route command and press Enter";
    const routeAutoType = byId("route-command-auto-type");
    stopCommandTyping(routeInput);
    routeAutoType.disabled = routeInput.disabled;
  };

  const resetRoute = () => {
    routeStep = 0;
    const start = routeWaypoints[0];
    byId("route-vehicle").style.left = start.left;
    byId("route-vehicle").style.top = start.top;
    byId("car-cursor").style.left = start.left;
    byId("car-cursor").style.top = start.top;
    byId("car-cursor").classList.remove("clicking");
    setCarFrame(0);
    refreshRoute();
  };

  const chooseWaypoint = (index) => {
    if (missionPhase !== 2 || integrity === 0 || routeStep >= routeWaypoints.length) return;
    const waypoint = routeWaypoints[index];
    if (index !== routeStep) {
      shiftAlerts += 1;
      byId("shift-alerts").textContent = String(shiftAlerts).padStart(2, "0");
      setIntegrity(integrity - 5);
      byId("vehicle-state").classList.add("route-warning");
      byId("vehicle-state").querySelector("span:last-child").textContent = "WRONG WAYPOINT · REROUTE";
      byId("route-instruction").textContent = "ROUTE MISMATCH · ENTER THE LIT WAYPOINT COMMAND.";
      byId("monitor-feedback-text").textContent = "TOUR VEHICLE ROUTE MISMATCH · FOLLOW THE LIT WAYPOINT.";
      addLog(`Tour route mismatch. ${waypoint.name} is locked until the next stop.`, "REROUTE", true);
      refreshRoute();
      if (integrity === 0) updateMission();
      return;
    }
    routeStep += 1;
    byId("car-cursor").style.left = waypoint.left;
    byId("car-cursor").style.top = waypoint.top;
    byId("car-cursor").classList.remove("clicking");
    void byId("car-cursor").offsetWidth;
    byId("car-cursor").classList.add("clicking");
    byId("route-vehicle").style.left = waypoint.left;
    byId("route-vehicle").style.top = waypoint.top;
    setCarFrame(routeStep);
    refreshRoute();
    byId("monitor-feedback-text").textContent = `NAVIGATOR CHECKPOINT CONFIRMED · ${waypoint.name.toUpperCase()}.`;
    addLog(`Tour vehicle reached waypoint ${routeStep}: ${waypoint.name}.`, routeStep === routeWaypoints.length ? "ARRIVED" : "ROUTE");
    advanceMissionStep();
  };

  const submitVehicleRouteCommand = () => {
    const input = byId("route-command-input");
    const feedback = byId("route-command-feedback");
    if (commandTypingStates.has(input)) return;
    const command = normalizeCommand(input.value);
    if (!command) {
      feedback.textContent = "COMMAND REQUIRED · TYPE THE DISPLAYED WAYPOINT.";
      input.focus();
      return;
    }
    if (missionPhase !== 2 || routeStep >= routeWaypoints.length) {
      feedback.textContent = "NAVIGATOR STANDBY · ROUTE COMMANDS ARE NOT CURRENTLY ACTIVE.";
      input.value = "";
      return;
    }
    const waypoint = routeWaypoints[routeStep];
    const expected = normalizeCommand(`navigate ${waypoint.name}`);
    if (command !== expected) {
      feedback.textContent = `COMMAND NOT RECOGNIZED · TRY: ${expected.toUpperCase()}.`;
      input.value = "";
      input.focus();
      return;
    }
    feedback.textContent = `ROUTE COMMAND ACCEPTED · ${waypoint.name.toUpperCase()}.`;
    input.value = "";
    chooseWaypoint(routeStep);
    updateTutorial(true);
    input.focus();
  };

  const renderHero = () => {
    const moment = heroMoments[heroIndex];
    byId("hero-image").src = heroJpeg(frames[moment.frame]);
    byId("hero-image").alt = moment.caption;
    byId("hero-caption").textContent = moment.caption;
    byId("hero-counter").textContent = `${String(heroIndex + 1).padStart(2, "0")} / ${String(heroMoments.length).padStart(2, "0")}`;
  };

  const focusStation = (stationId) => {
    if (stationId === "vehicle") {
      byId("vehicle-game").scrollIntoView({ behavior: "smooth", block: "start" });
      byId("reset-route").focus({ preventScroll: true });
      return;
    }
    const card = byId(`station-game-${stationId}`);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    const target = card.querySelector(".station-game-control:not(:disabled)");
    if (target) target.focus({ preventScroll: true });
    else card.focus({ preventScroll: true });
  };

  const showNextHero = () => {
    heroIndex = (heroIndex + 1) % heroMoments.length;
    renderHero();
  };

  image.addEventListener("error", () => { byId("screen-error").hidden = false; });
  byId("previous-frame").addEventListener("click", () => {
    if (autoPlayEnabled) setAutoPlay(false);
    else stopPlayback();
    setArchivePosition(archivePosition - 1);
  });
  byId("next-frame").addEventListener("click", () => {
    if (autoPlayEnabled) setAutoPlay(false);
    else stopPlayback();
    setArchivePosition(archivePosition + 1);
  });
  playButton.addEventListener("click", () => {
    if (autoPlayEnabled) setAutoPlay(false);
    else startPlayback();
  });
  byId("archive-loop-toggle").addEventListener("click", () => setArchiveLoop(!archiveLoopEnabled));
  timeline.addEventListener("input", () => {
    if (autoPlayEnabled) setAutoPlay(false);
    else stopPlayback();
    setArchivePosition(Number(timeline.value));
  });
  byId("device-jump").addEventListener("change", (event) => {
    if (event.target.value === "") return;
    if (autoPlayEnabled) setAutoPlay(false);
    else stopPlayback();
    updateFrame(Number(event.target.value));
    event.target.value = "";
  });
  byId("play-speed").addEventListener("change", () => {
    if (playback !== null) {
      stopPlayback();
      startPlayback();
    }
  });
  document.querySelectorAll("[data-autoplay-toggle]").forEach((button) => {
    button.addEventListener("click", () => setAutoPlay(!autoPlayEnabled));
  });
  byId("next-hero").addEventListener("click", showNextHero);
  byId("hero-caption").addEventListener("click", showNextHero);
  byId("archive-screen-frame").addEventListener("click", () => {
    if (autoPlayEnabled) setAutoPlay(false);
    else stopPlayback();
    setArchivePosition(archivePosition + 1);
  });
  byId("archive-screen-frame").addEventListener("keydown", (event) => {
    if (event.target.closest("button")) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    if (autoPlayEnabled) setAutoPlay(false);
    else stopPlayback();
    setArchivePosition(archivePosition + 1);
  });
  document.querySelectorAll("[data-focus-station]").forEach((control) => {
    control.addEventListener("click", () => {
      if (control.id === "active-task-link" && integrity === 0) resetDrill();
      else focusStation(control.dataset.focusStation);
    });
    control.addEventListener("keydown", (event) => {
      if (control.tagName === "BUTTON" || event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      focusStation(control.dataset.focusStation);
    });
  });
  byId("control-objective-link").addEventListener("click", () => {
    byId("response").scrollIntoView({ behavior: "smooth", block: "center" });
    document.querySelector(".mission-steps li.current .mission-step-button")?.focus({ preventScroll: true });
  });
  byId("mission-steps").addEventListener("click", (event) => {
    const step = event.target.closest(".mission-step-button");
    if (step?.dataset.focusStation) focusStation(step.dataset.focusStation);
  });
  byId("car-play-button").addEventListener("click", startCarPlayback);
  byId("arcade-start").addEventListener("click", startArcadeChallenge);
  byId("raptor-pads").addEventListener("click", (event) => {
    const pad = event.target.closest("[data-arcade-pad]");
    if (pad) handleArcadeSignal(Number(pad.dataset.arcadePad));
  });
  const imageViewer = byId("image-viewer");
  byId("archive-save-button").addEventListener("click", () => downloadImage(image));
  byId("image-viewer-save").addEventListener("click", () => {
    const viewerImage = byId("image-viewer-image");
    downloadImage(viewerImage);
  });
  byId("image-viewer-close").addEventListener("click", () => imageViewer.close());
  imageViewer.addEventListener("cancel", (event) => {
    event.preventDefault();
    imageViewer.close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !imageViewer.open) return;
    event.preventDefault();
    imageViewer.close();
  }, true);
  imageViewer.addEventListener("click", (event) => {
    if (event.target === imageViewer) imageViewer.close();
  });
  byId("previous-car-frame").addEventListener("click", () => {
    stopCarPlayback();
    setCarFrame(carFrameIndex - 1);
  });
  byId("next-car-frame").addEventListener("click", () => {
    stopCarPlayback();
    setCarFrame(carFrameIndex + 1);
  });
  byId("reset-route").addEventListener("click", () => {
    resetRoute();
    if (missionPhase === 2) {
      missionStep = 0;
      updateMission();
    }
  });
  byId("route-command-form").addEventListener("submit", (event) => {
    event.preventDefault();
    submitVehicleRouteCommand();
  });
  byId("route-command-auto-type").addEventListener("click", () => {
    const waypoint = routeWaypoints[routeStep];
    if (missionPhase !== 2 || !waypoint) return;
    typeCommandIntoInput(byId("route-command-input"), byId("route-command-auto-type"), `navigate ${waypoint.name}`);
  });
  document.querySelectorAll(".waypoint").forEach((button) => {
    button.addEventListener("click", () => chooseWaypoint(Number(button.dataset.waypoint)));
  });
  byId("monitor-grid").addEventListener("click", (event) => {
    const card = event.target.closest(".monitor-card");
    if (!card || event.target.closest(".monitor-hit-target")) return;
    focusStation(card.dataset.station);
  });
  byId("monitor-grid").addEventListener("keydown", (event) => {
    if (!event.target.matches(".monitor-card") || event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    focusStation(event.target.dataset.station);
  });
  byId("reset-drill").addEventListener("click", resetDrill);
  byId("open-title-menu").addEventListener("click", openTitleMenu);
  byId("title-resume").addEventListener("click", closeTitleMenu);
  byId("return-to-menu").addEventListener("click", openTitleMenu);
  byId("victory-return-menu").addEventListener("click", () => {
    byId("victory-screen").hidden = true;
    openTitleMenu();
  });
  byId("play-again").addEventListener("click", () => {
    resetDrill();
    gameStarted = true;
    closeTitleMenu();
    addLog("New night shift started. Four linked incidents await response.", "SHIFT START");
    setAutoPlay(true);
    startTutorial();
  });
  document.querySelectorAll("[data-menu-action]").forEach((button) => {
    button.addEventListener("click", () => {
      switch (button.dataset.menuAction) {
        case "new":
          resetDrill();
          gameStarted = true;
          closeTitleMenu();
          addLog("New night shift started. Four linked incidents await response.", "SHIFT START");
          setAutoPlay(true);
          startTutorial();
          break;
        case "load":
          loadGame();
          break;
        case "save":
          saveGame();
          break;
        case "exit":
          byId("title-screen").hidden = true;
          byId("exit-screen").hidden = false;
          document.body.classList.add("menu-open");
          break;
        default:
          throw new Error(`Unknown game menu action: ${button.dataset.menuAction}`);
      }
    });
    byId("tutorial-toggle").addEventListener("click", startTutorial);
    byId("tutorial-end").addEventListener("click", stopTutorial);
    byId("tutorial-show-control").addEventListener("click", () => updateTutorial(true));
    document.addEventListener("click", () => window.setTimeout(() => updateTutorial(), 0));
  });
  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      saveGame();
      return;
    }
    if (event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey || /INPUT|SELECT|TEXTAREA|BUTTON|A/.test(event.target.tagName)) return;
    if (event.code === "Space") {
      event.preventDefault();
      if (autoPlayEnabled) setAutoPlay(false);
      else startPlayback();
    } else if (event.key === "ArrowLeft") {
      if (autoPlayEnabled) setAutoPlay(false);
      else stopPlayback();
      setArchivePosition(archivePosition - 1);
    } else if (event.key === "ArrowRight") {
      if (autoPlayEnabled) setAutoPlay(false);
      else stopPlayback();
      setArchivePosition(archivePosition + 1);
    }
  });

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".nav-link").forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
    });
  });

  const updateClock = () => {
    const now = new Date();
    byId("clock").textContent = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
    if (gameStarted && byId("title-screen").hidden && byId("exit-screen").hidden && byId("victory-screen").hidden) {
      shiftSeconds += 1;
      setElapsedClock();
    }
  };

  byId("frame-total").textContent = `${archiveFrameIndices.length} FRAMES`;
  byId("frame-count").textContent = String(archiveFrameIndices.length);
  byId("nav-frame-count").textContent = String(archiveFrameIndices.length);
  byId("archive-description").textContent = `All ${archiveFrameIndices.length} available screenshots, in timestamp order, with black transition frames skipped. Use the timeline, arrow keys, or play the full sequence.`;
  timeline.max = String(archiveFrameIndices.length - 1);
  renderPrimaryTerminals();
  renderControlRoom();
  renderStationGames();
  addImageFullscreenButtons();
  byId("event-log").replaceChildren();
  updateMission();
  resetRoute();
  updateFrame(0);
  renderHero();
  updateClock();
  updateTutorial();
  refreshAutoPlayControl();
  refreshMenu();
  document.body.classList.add("menu-open");
  window.setInterval(updateClock, 1000);
})();
